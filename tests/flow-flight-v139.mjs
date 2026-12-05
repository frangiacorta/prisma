import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

// --film --publish exports the live mix at a fixed frame rate. With no flags,
// sample the same uninterrupted run at lower resolution for a quick visual check.
const args=process.argv.slice(2),film=args.includes('--film');
const number=(key,defaultValue)=>Number(args.find(x=>x.startsWith('--'+key+'='))?.split('=')[1]??defaultValue);
const seed=number('seed',311),step=number('step',2);
const source=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const fps=film?24:5,height=film?360:216;
const out=path.resolve('local','flow-139',seed+'-'+step+(film?'-film':'-scout'));
const publicDir=args.includes('--publish')&&film?path.join(source,'previews'):out;
const slug='flow-traversata-v139',filename=n=>path.join(out,'frame-'+String(n).padStart(4,'0')+'.jpg');
const ffmpeg=process.env.FFMPEG_PATH||(existsSync('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')?
 path.resolve('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'):'ffmpeg');
const ff=(args)=>execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],{maxBuffer:30e6});
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:960,height:540},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const origin='http://localhost:8418/';
 const signatures=new Map();
 const signature=bytes=>createHash('sha256').update(bytes).digest('hex');
 await page.route(origin+'**',async route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(file.endsWith('.js')){
   const bytes=await readFile(path.join(source,file));signatures.set(file,signature(bytes));
   return route.fulfill({contentType:'text/javascript',body:bytes});
  }
  return file?route.fulfill({path:path.join(source,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 await page.evaluate(async({seed,step,height})=>{
  const [{PlaygroundEngine},{normalizePlayground},{newCreation}]=await Promise.all(
   ['./playground-engine.js','./playground-model.js','./creative-model.js'].map(u=>import(u)));
  const base={name:'Sfera',state:newCreation(),phase:0,ratio:16/9,playing:true};
  const config=normalizePlayground({decks:{A:base,B:base},autoQuality:false,mix:0,
   flow:{seed,step,mood:'organic',colors:'auto',variety:.88,intensity:.65,speed:2.5,cameraMode:'forward'}});
  if(config.flow.cameraMode!=='forward')throw Error('Missing persistent forward mode');
  config.resolution=height;
  const engine=new PlaygroundEngine(document.querySelector('canvas'),config,(event,id,msg)=>{
   if(event==='error')throw Error((id||'Output')+': '+msg);
  });
  cancelAnimationFrame(engine.raf);
  // The actual engine, deck scheduler and mixer run every frame. Drive their
  // clock independently of GPU compilation/encoding time on the capture machine.
  engine.animationWindow={requestAnimationFrame:()=>0,cancelAnimationFrame:()=>{}};
  if(!(await Promise.all(['A','B'].map(id=>engine.load(id,config.decks[id])))).every(Boolean))throw Error('Failed to prime decks');
  const loads=new Set(),load=engine.load.bind(engine);
  engine.load=(...args)=>{
   const promise=load(...args);
   loads.add(promise);promise.finally(()=>loads.delete(promise));return promise;
  };
  const scaled=document.createElement('canvas');scaled.width=32;scaled.height=18;
  const g=scaled.getContext('2d',{willReadFrequently:true});
  let time=10000;
  const tick=async(dt,capture)=>{
   engine.tick(time+=dt*1000);
   if(loads.size)await Promise.all([...loads]);
   for(const deck of Object.values(engine.decks)){
    if(deck?.submitted&&!await deck.renderer.waitForGpu({}))throw Error('Lost render '+deck.name);
   }
   if(engine.flow.phase==='error'||engine.lastRenderError)throw Error(engine.flow.error||engine.lastRenderError);
   if(!capture)return;
   const deck=engine.decks[engine.config.mix<.5?'A':'B'];
   const {canvas,gl}=engine.mixer;
   if(gl.getError()!==gl.NO_ERROR)throw Error('Mixer WebGL error');
   g.drawImage(canvas,0,0,32,18);
   const data=g.getImageData(0,0,32,18).data;
   const luma=Array.from({length:32*18},(_,i)=>Math.round(.2126*data[i*4]+.7152*data[i*4+1]+.0722*data[i*4+2])).sort((a,b)=>a-b);
   return {cycles:engine.flow.cycles,name:deck.name,seed:deck.state.seed,
    distance:engine.flow.status().distance,depth:engine.flow.cameraDepth(deck),
    mix:engine.config.mix,style:engine.config.flowMixStyle?.id,
    cameras:Object.values(engine.decks).map(d=>({seed:d.state.seed,z:engine.flow.cameraDepth(d)})),
    range:luma.at(-3)-luma[2],image:canvas.toDataURL('image/jpeg',.965).split(',')[1]};
  };
  engine.config.flow.enabled=true;
  for(let n=0;n<150&&engine.flow.cycles<1;n++)await tick(.1,false);
  if(engine.flow.cycles!==1)throw Error('No first live take');
  window.flowProjection=tick;
  window.closeProjection=()=>engine.dispose();
 },{seed,step,height});
 const frames=[];
 let lastCycles=1,endFrame=Infinity;
 for(let i=0;i<fps*40&&i<endFrame;i++){
  const {image,...frame}=await page.evaluate(dt=>window.flowProjection(dt,true),1/fps);
  assert(Number.isFinite(frame.distance)&&Number.isFinite(frame.depth),'Camera telemetry missing');
  assert(!frames.length||frame.distance>=frames.at(-1).distance-1e-8,'Camera reversed');
  await writeFile(filename(i),Buffer.from(image,'base64'));
  frames.push(frame);
  if(frame.cycles!==lastCycles||i===0)console.log('Frame',i,'scene',frame.name,'depth',frame.depth.toFixed(2));
  if(frame.cycles>=4&&lastCycles<4)endFrame=i+fps;
  lastCycles=frame.cycles;
 }
 await page.evaluate(()=>window.closeProjection());
 // Refuse to publish a recording of a stale shader, scene or camera path.
 for(const [file,hash] of signatures)assert.equal(signature(await readFile(path.join(source,file))),hash,'Source changed during capture: '+file);
 const names=new Set(frames.map(f=>f.seed)),mixes=frames.filter(f=>f.mix>.02&&f.mix<.98);
 assert(lastCycles>=4&&names.size>=4,'Missing a full set of consecutive worlds');
 assert(mixes.length>=fps&&mixes.every(f=>f.style==='passage'),'Missing through-camera transitions');
 let movingTogether=0;
 for(let i=1;i<frames.length;i++){
  const p=frames[i-1],q=frames[i];
  if(p.mix<.02||p.mix>.98||q.mix<.02||q.mix>.98)continue;
  const dz=q.cameras.map((cam,k)=>cam.seed===p.cameras[k].seed?cam.z-p.cameras[k].z:0);
  assert(dz.every(x=>x>=-1e-8),'A visible layer retreated during a take');
  if(dz.every(x=>x>1e-7))movingTogether++;
 }
 assert(movingTogether>fps*.5,'The two visible layers never advanced together during a take');
 assert(frames.at(-1).distance-frames[0].distance>1,'Insufficient progression');
 assert(frames.filter(f=>f.range>=16).length>frames.length*.8,'Too many projections without readable relief');
 const sheetRows=[];
 // Select consecutive instants on each side of the three seams. The film
 // always includes everything between them in the original order.
 const takes=[0,1,2,3].map(offset=>frames.findIndex(f=>f.cycles===offset+1));
 for(let j=0;j<takes.length;j++){
  const start=takes[j],length=(takes[j+1]??frames.length)-start;
  for(const fraction of [.22,.74]){
   const n=start+Math.floor(length*fraction),f=frames[n];
   sheetRows.push({label:(n/fps).toLocaleString('it-IT',{maximumFractionDigits:1})+' s   '+f.name.replace(/^Flow · /,''),
    image:(await readFile(filename(n))).toString('base64')});
  }
 }
 const webp=await page.evaluate(async rows=>{
  const canvas=document.createElement('canvas'),w=300,h=169,caption=29;
  canvas.width=4*w;canvas.height=2*(h+caption);const g=canvas.getContext('2d');
  g.fillStyle='#111318';g.fillRect(0,0,canvas.width,canvas.height);g.fillStyle='#e7e8eb';g.font='13px Segoe UI,sans-serif';
  for(const [i,row] of rows.entries()){
   const im=new Image();im.src='data:image/jpeg;base64,'+row.image;await im.decode();
   const x=(i%4)*w,y=Math.floor(i/4)*(h+caption);
   g.drawImage(im,x,y,w,h);g.fillText(row.label,x+8,y+h+19,w-16);
  }
  return canvas.toDataURL('image/webp',.94).split(',')[1];
 },sheetRows);
 await writeFile(path.join(publicDir,slug+'.webp'),Buffer.from(webp,'base64'));
 await writeFile(path.join(out,'trajectory.json'),JSON.stringify(frames));
 if(film){
  const movie=path.join(publicDir,slug+'.mp4');
  ff(['-framerate',String(fps),'-i',path.join(out,'frame-%04d.jpg'),'-frames:v',String(frames.length),
   '-c:v','libx264','-preset','medium','-crf','16','-pix_fmt','yuv420p','-an','-movflags','+faststart',movie]);
  const hashes=ff(['-i',movie,'-f','framemd5','-']).toString().split(/\r?\n/).filter(l=>l.startsWith('0,')).map(l=>l.split(',').at(-1).trim());
  assert.equal(hashes.length,frames.length);assert(new Set(hashes).size>frames.length*.96,'Frozen frames');
 }
 console.log('Verified',frames.length,'frames,',names.size,'generated worlds,',mixes.length,'overlapping projections.');
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
