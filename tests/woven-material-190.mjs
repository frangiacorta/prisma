import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu-shader-disk-cache','--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const root=new URL(process.env.PRISMA_URL||server.url);
 const url=new URL('material-test',root).href;
 // Pages may still serve an old, unversioned module during a rollout.
 // Pin both entry modules to the same build as the app and its imports.
 const release=new URL('../release.json',import.meta.url);
 const build=root.searchParams.get('build')||(!process.env.PRISMA_URL&&existsSync(release)?JSON.parse(readFileSync(release,'utf8')).hash:null);
 const imports={};
 if(build){
  assert.match(build,/^[a-f0-9]{12}$/);
  for(const name of ['./renderer.js','./creative-model.js','./preset-files.js','./scene-pick.js','./particle-forces.js','./control-help.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 page.on('console',m=>{if(m.text().startsWith('{')||m.type()==='error')console.log(m.text().slice(-240));});

 const folder=process.env.PRISMA_CAPTURES;
 if(folder)mkdirSync(folder,{recursive:true});
 await page.exposeFunction('saveVeil',(id,data)=>writeFileSync(folder+'/'+id+'.png',Buffer.from(data.split(',')[1],'base64')));
 const tests=['fibre-vive','tessuto-connesso','spigoli-tessuto','dinamica-superficie','membrana-viva','membrana-contatto','spigoli-membrana','ombre-caustiche'];
 const result=await page.evaluate(async ({capture,tests,build})=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const {presetDocument,readPreset}=await import('./preset-files.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const w=400,h=320,link=gl.linkProgram.bind(gl);
  let links=0;gl.linkProgram=(...a)=>{links++;return link(...a);};
  async function frame(id,patch={},phase=.8,preview=true,base={}){
   const s={...base,...patch},opt={preview,quality:preview?'fast':'high',cooperative:false};
   if(!await r.prepareAsync(s,phase,opt)||!(preview?r.draw(s,phase,w,h,opt):await r.drawTiled(s,phase,w,h,opt))||!await r.waitForGpu(opt))throw Error('Missing '+id);
   const img=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,img);
   if(gl.isContextLost()||gl.getError())throw Error('GPU error on '+id);
   if(capture&&id)await window.saveVeil(id,r.canvas.toDataURL());
   return img;
  }
  const bright=(a,i)=>Math.max(a[i],a[i+1],a[i+2]);
  const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n};
  function mae(a,b){
   let sum=0;
   for(let i=0;i<a.length;i+=4)sum+=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
   return sum/(a.length/4);
  }
  const lit=a=>{let n=0;for(let i=0;i<a.length;i+=4)if(bright(a,i)>12)n++;return n};
  function outside(a,b){
   let misses=0;
   for(let i=0;i<a.length;i+=4)if(bright(a,i)>12){
    let hit=false;
    for(let y=-3;y<=3&&!hit;y++)for(let x=-3;x<=3;x++)if(bright(b,i+4*(w*y+x))>3){hit=true;break;}
    if(!hit)misses++;
   }
   return misses/Math.max(1,lit(a));
  }
  const out={};
  try{
   for(const slug of tests){
    const res=await fetch('./previews/'+slug+'.prisma.json'+(build?'?v='+build:''));
    const {state:s}=readPreset(await res.text());
    if(s.pCount===0||s.sceneGrains!==0||s.pLivingBlend!==1)throw Error('Missing layer in '+slug);
    const render=(part,mix,patch={},phase=.8,preview=true)=>frame(part?slug+'-'+part:'',{...s,sceneGrains:mix,...patch},phase,preview);
    const a=await render('sheet',0),start=links,b=await render('mix',.5),c=await render('grains',1);
    const q={surface:lit(a),mix:lit(b),grains:lit(c),half:diff(a,b),last:diff(b,c),outside:outside(c,a),links:links-start};
    q.back=diff(a,await render('',0));
    const flat={background:'#000000',background2:'#000000',bgMode:'solid',glow:0,pShadow:0,pCaustic:0,finishEnabled:false};
    const sheet=await render('silhouette',0,flat),dust=await render('dust',1,flat);
    q.outside=outside(dust,sheet);q.grains=lit(dust);q.surface=lit(sheet);q.mix=lit(await render('',.5,flat));
    q.pigment=diff(dust,await render('',1,{...flat,pLumaVar:1}));
    if(s.pLiving!==3)q.width=diff(dust,await render('',1,{...flat,pThreadWidth:14}));
    q.endStep=mae(dust,await render('almost',.999,flat));
    q.empty=lit(await render('',1,{...flat,pOpacity:0}));
    q.startStep=mae(sheet,await render('',.001,flat));
    q.count=diff(c,await render('few',1,{pCount:5000}));
    q.diameter=diff(c,await render('wide',1,{pSize:5}));
    q.alpha=diff(c,await render('empty',1,{pOpacity:0}));
    q.rewind=diff(c,await render('',1));
    const d=await render('motion',1,{},2.2);
    q.motion=diff(c,d);q.motionOutside=outside(await render('',1,flat,2.2),await render('next',0,flat,2.2));
    const empty=await render('',1,{pCount:0});
    q.noPopulation=diff(a,empty);
    if(['fibre-vive','tessuto-connesso','membrana-viva'].includes(slug)){
     const track={...s,sceneGrains:.5,motions:{...s.motions,sceneGrains:{...s.motions.sceneGrains,enabled:true,mode:'wave',phase:270,amplitude:.5,cycles:1,direction:1,curve:'sine'}}};
     const saved=readPreset(JSON.stringify(presetDocument({state:track,name:'Test',ratio:w/h,phase:0}))).state;
     q.loop=diff(await frame('',{},0,true,saved),await frame('',{},Math.PI*2,true,saved));
     q.mid=diff(await frame('',{},Math.PI,true,saved),await render('',1,{},Math.PI));
     const brush={fieldX:.38,fieldY:-.14,fieldZ:.03,fieldRadius:1.04,fieldSoftness:.56,fieldAngle:59,fieldTilt:-12,fieldShift:.61,fieldTwist:39};
     const moved=await render('brush',1,brush);
     q.brush=diff(c,moved);q.brushOutside=outside(await render('',1,{...flat,...brush}),await render('brushSheet',0,{...flat,...brush}));
     q.export=lit(await render('export',1,{},.8,false));
    }
    out[slug]=q;
    console.log(JSON.stringify({slug,...q}));
   }
   return out;
  }finally{r.dispose()}
 },{capture:!!folder,tests,build});
 console.log(JSON.stringify(result));
 for(const [name,q] of Object.entries(result)){
  for(const key of ['surface','mix','grains','half','last','diameter','count','pigment','alpha'])assert(q[key]>50,name+' '+key);
  for(const key of ['links','back','rewind','noPopulation','mid','empty','loop'])if(key in q)assert.equal(q[key],0,name+' '+key);
  if('width' in q)assert(q.width>50,name+' width');
  for(const k of ['outside','motionOutside','brushOutside'])if(k in q)assert(q[k]<.06,name+' '+k);
  assert(q.grains>300&&q.startStep<1.15&&q.endStep<1.15,name+' continuity');
  if(q.export!==undefined)assert(q.export>50&&q.brush>50,name);
 }
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
