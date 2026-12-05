import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

// Use a copy of the v133 release for the left-hand image. Both sides use
// the same scene seed, start phase, palette, time step and resolution.
// In the public checkout, pass --before=<v133 checkout> --before --after
// --film --gallery --assemble. FFMPEG_PATH may point to a local encoder.
const args=process.argv.slice(2);
const option=(key,fallback)=>args.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)||fallback;
const out=path.resolve(option('output','local/flow-134'));
const previous=path.resolve(option('before',path.join(out,'baseline-runtime')));
const defaultSource=['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const current=path.resolve(option('after',defaultSource));
const versions=['before','after'].filter(v=>args.includes('--'+v));
const root=path.resolve(option('publish-to',path.join(current,'previews')));
const selection=option('ids','').split(',').filter(Boolean);
const featured=option('featured','current,plates,quills,nebula').split(',');
const fps=20,frames=70,w=576,h=324;
const ffmpeg=process.env.FFMPEG_PATH||(existsSync('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')?
 path.resolve('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'):'ffmpeg');
const manifestFile=path.join(out,'comparison.json');
const imageFile=(v,id)=>path.join(out,v,id+'.jpg');
const asJpeg=s=>Buffer.from(s,'base64');
const imgUri=async p=>'data:image/jpeg;base64,'+(await readFile(p)).toString('base64');
await mkdir(out,{recursive:true});
if(!existsSync(manifestFile)&&!versions.includes('before'))throw Error('Generate the baseline with --before first.');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 let manifest=existsSync(manifestFile)?JSON.parse(await readFile(manifestFile,'utf8')):null;
 for(const version of versions){
  const source=version==='before'?previous:current;
  assert(existsSync(path.join(source,'renderer.js')),'Missing runtime '+source);
  const page=await browser.newPage({viewport:{width:w,height:h}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const origin='http://localhost:8418/';
  await page.route(origin+'**',async route=>{
   const file=new URL(route.request().url()).pathname.slice(1);
   if(!file)return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
   return route.fulfill({path:path.join(source,file)}).catch(()=>route.fulfill({status:404}));
  });
  await page.goto(origin);
  if(!manifest){
   manifest=await page.evaluate(async()=>{
    const [{flowChoice,normalizeFlow},{flowScene}]=await Promise.all([import('./flow-model.js'),import('./playground-flow.js')]);
    return Array.from({length:15},(_,step)=>{
     const f=normalizeFlow({step,seed:417,mood:'organic',colors:'auto',variety:.88,intensity:.65});
     const scene=flowScene(f),study=flowChoice(f);
     return {id:study.id,name:study.name,step,seed:scene.state.seed,phase:scene.phase,palette:scene.state.palette,duration:scene.state.duration};
    });
   });
   assert.equal(new Set(manifest.map(m=>m.id)).size,15);await writeFile(manifestFile,JSON.stringify(manifest,null,2));
  }
  await mkdir(path.join(out,version),{recursive:true});
  for(const entry of manifest.filter(x=>!selection.length||selection.includes(x.id))){
   const video=args.includes('--film')&&featured.includes(entry.id);
   const info=await page.evaluate(async entry=>{
    const [{flowChoice,normalizeFlow},{flowScene},{normalizeCreation},{Renderer}]=await Promise.all(
     ['./flow-model.js','./playground-flow.js','./creative-model.js','./renderer.js'].map(u=>import(u)));
    if(window.r)window.r.dispose();
    const f=normalizeFlow({step:entry.step,seed:417,mood:'organic',colors:'custom',palette:entry.palette,variety:.88,intensity:.65});
    const scene=flowScene(f);window.s=normalizeCreation(scene.state);
    const canvas=document.createElement('canvas');window.r=new Renderer(canvas);window.r.flowPlayback=true;
    window.draw=async function(p,w,h){
     const opts={preview:true,quality:'fast',liveDynamics:true,geometryBudget:1,cooperative:false};
     const r=window.r,s=window.s;
     if(!await r.prepareAsync(s,p,opts)||!r.draw(s,p,w,h,opts)||!await r.waitForGpu(opts))throw Error('Incomplete projection');
     if(r.gl.getError()!==r.gl.NO_ERROR)throw Error('WebGL error');
     return canvas.toDataURL('image/jpeg',.97).split(',')[1];
    };
    return {seed:scene.state.seed,study:flowChoice(f).id,palette:scene.state.palette};
   },entry);
   assert.equal(info.study,entry.id);assert.equal(info.seed,entry.seed);assert.deepEqual(info.palette,entry.palette);
   const begin=performance.now();
   const render=t=>page.evaluate(({p,w,h})=>window.draw(p,w,h),{p:entry.phase+Math.PI*2*t/entry.duration,w,h});
   if(video){
    const dir=path.join(out,version,entry.id);await mkdir(dir,{recursive:true});
    for(let i=0;i<frames;i++){
     const frame=asJpeg(await render(i/fps));await writeFile(path.join(dir,String(i).padStart(3,'0')+'.jpg'),frame);
     if(i===20)await writeFile(imageFile(version,entry.id),frame);
    }
   }else await writeFile(imageFile(version,entry.id),asJpeg(await render(1)));
   console.log(version,entry.id,video?frames:1,'frames',Math.round(performance.now()-begin)+'ms');
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 if(args.includes('--gallery')||args.includes('--baseline-sheet')){
  const sheet=await browser.newPage();
  for(const variant of (args.includes('--baseline-sheet')?['before']:['before','after','comparison'])){
   const side=variant==='comparison',entries=side?featured.map(id=>manifest.find(e=>e.id===id)):manifest;
   const cards=[];
   for(const e of entries){
    if(!e)throw Error('Unknown featured study');
    for(const v of side?['before','after']:[variant])cards.push({name:e.name,version:v,image:await imgUri(imageFile(v,e.id))});
   }
   const {data,metrics}=await sheet.evaluate(async({side,cards})=>{
    const columns=side?2:3,cellW=side?576:352,cellH=Math.round(cellW*9/16),labelH=30,gap=3;
    const canvas=document.createElement('canvas');canvas.width=columns*cellW+(columns-1)*gap;canvas.height=Math.ceil(cards.length/columns)*(cellH+labelH+gap)-gap;
    const g=canvas.getContext('2d',{willReadFrequently:true}),metrics=[];g.fillStyle='#111318';g.fillRect(0,0,canvas.width,canvas.height);
    for(const [i,c] of cards.entries()){
     const im=new Image();im.src=c.image;await im.decode();
     const x=(i%columns)*(cellW+gap),y=Math.floor(i/columns)*(cellH+labelH+gap);
     g.drawImage(im,x,y+labelH,cellW,cellH);
     const px=g.getImageData(x,y+labelH,cellW,cellH).data;
     let sum=0,squares=0,detail=0,white=0,black=0;const covered=new Set();
     for(let row=1;row<cellH;row++)for(let col=1;col<cellW;col++){
      const k=(row*cellW+col)*4,v=.2126*px[k]+.7152*px[k+1]+.0722*px[k+2];
      let delta=0;for(let ch=0;ch<3;ch++)delta=Math.max(delta,Math.abs(px[k+ch]-px[k-4+ch]),Math.abs(px[k+ch]-px[k-cellW*4+ch]));
      if(delta>12){detail++;covered.add((row>>4)*100+(col>>4));}
      sum+=v;squares+=v*v;white+=v>250;black+=v<4;
     }
     const area=(cellH-1)*(cellW-1),mean=sum/area;
     metrics.push({name:c.name,version:c.version,lumaSD:+Math.sqrt(squares/area-mean*mean).toFixed(2),detailRatio:+(detail/area).toFixed(3),
      occupiedTiles:+(covered.size/(Math.ceil(cellW/16)*Math.ceil(cellH/16))).toFixed(3),nearWhite:+(white/area).toFixed(3),nearBlack:+(black/area).toFixed(3)});
     g.fillStyle='#ebeae6';g.font='14px Segoe UI, sans-serif';
     g.fillText(c.name,x+10,y+20);if(side){g.fillStyle='#a5afba';g.textAlign='right';g.fillText(c.version==='before'?'v133':'v134',x+cellW-10,y+20);g.textAlign='left';}
    }
    return {data:canvas.toDataURL('image/webp',.94).split(',')[1],metrics};
   },{side,cards});
   await writeFile(path.join(out,'gallery-'+variant+'.webp'),Buffer.from(data,'base64'));
   await writeFile(path.join(out,'metrics-'+variant+'.json'),JSON.stringify(metrics,null,2));
   assert(metrics.every(m=>m.lumaSD>3&&m.occupiedTiles>.02),'Empty or unreadable render in '+variant);
   if(side&&args.includes('--publish'))await writeFile(path.join(root,'flow-confronto-v134.webp'),Buffer.from(data,'base64'));
   if(variant==='after'&&args.includes('--publish'))await writeFile(path.join(root,'flow-studi-v134.webp'),Buffer.from(data,'base64'));
  }await sheet.close();
 }
 if(args.includes('--assemble')){
  // Drawing the text strip separately keeps source frames and their aspect
  // ratio intact. Retain the intermediate clips so the edit is reproducible.
  const page=await browser.newPage();
  const names=[];
  for(const id of featured){
   const e=manifest.find(e=>e.id===id);assert(e,id);
   const label=await page.evaluate(({name,w})=>{
    const canvas=document.createElement('canvas');canvas.width=2*w;canvas.height=42;
    const g=canvas.getContext('2d');g.fillStyle='#111318';g.fillRect(0,0,w*2,42);g.font='16px Segoe UI, sans-serif';g.fillStyle='#f0eee7';
    for(let i=0;i<2;i++){g.textAlign='left';g.fillText(name,i*w+13,27);g.textAlign='right';g.fillStyle='#bbc3cd';g.fillText(i?'Flow v134':'Flow v133',(i+1)*w-12,27);g.fillStyle='#f0eee7';}
    return canvas.toDataURL('image/png').split(',')[1];
   },{name:e.name,w});
   const strip=path.join(out,'label-'+id+'.png');await writeFile(strip,Buffer.from(label,'base64'));
   const clip=path.join(out,id+'.mp4');
   execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i',path.join(out,'before',id,'%03d.jpg'),'-framerate',String(fps),'-i',path.join(out,'after',id,'%03d.jpg'),'-loop','1','-framerate',String(fps),'-i',strip,'-filter_complex','[0:v][1:v]hstack=inputs=2[pair];[2:v][pair]vstack=inputs=2:shortest=1,setsar=1,format=yuv420p[v]','-map','[v]','-frames:v',String(frames),'-c:v','libx264','-preset','fast','-crf','17','-an',clip]);
   names.push("file '"+id+".mp4'");
  }
  await page.close();
  const list=path.join(out,'edit.txt');await writeFile(list,names.join('\n')+'\n');
  const film=path.join(args.includes('--publish')?root:out,'flow-confronto-v134.mp4');
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',film]);
  const hashes=execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-i',film,'-f','framemd5','-'],{encoding:'utf8'}).split(/\r?\n/)
   .filter(line=>line.startsWith('0,')).map(line=>line.split(',').at(-1).trim());
  assert.equal(hashes.length,featured.length*frames,'Incomplete video');
  assert(new Set(hashes).size>hashes.length*.95,'Repeated frames in the montage');
  console.log('Verified',film,hashes.length,'frames,',featured.length*frames/fps,'seconds');
 }
}finally{await browser.close();}
