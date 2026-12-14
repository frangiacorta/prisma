import {readdirSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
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
 page.on('console',m=>{if(m.text().startsWith('{')||m.type()==='error')console.log(m.text().slice(-420));});

 const folder=process.env.PRISMA_CAPTURES;
 if(folder)mkdirSync(folder,{recursive:true});
 await page.exposeFunction('savePreview',(id,data)=>writeFileSync(folder+'/'+id+'.png',Buffer.from(data.split(',')[1],'base64')));
 const tests=JSON.parse(process.env.PRISMA_CASES||'null')||readdirSync(existsSync('web/studio/previews')?'web/studio/previews':'previews').filter(x=>x.endsWith('.prisma.json')).map(x=>x.split('.')[0]);
 const result=await page.evaluate(async ({capture,tests,build,optics})=>{
  const {Renderer}=await import('./renderer.js');
  const {readPreset}=await import('./preset-files.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const w=264,h=210;
  async function frame(id,patch={},phase=.8,preview=true,base={}){
   // Each sample starts from the same empty feedback history.
   r.resetLiveDynamics();
   const s={...base,...patch},opt={preview,quality:preview?'fast':'high',cooperative:false};
   if(!await r.prepareAsync(s,phase,opt)||!(preview?r.draw(s,phase,w,h,opt):await r.drawTiled(s,phase,w,h,opt))||!await r.waitForGpu(opt))throw Error('Missing '+id);
   const img=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,img);
   if(gl.isContextLost()||gl.getError())throw Error('GPU error on '+id);
   if(!img.some((channel,i)=>i%4!==3&&channel))throw Error('Empty frame '+id);
   if(capture&&id)await window.savePreview(id,r.canvas.toDataURL());
   return img;
  }
  const bright=(a,i)=>Math.max(a[i],a[i+1],a[i+2]);
  function mae(a,b){
   let sum=0;
   for(let i=0;i<a.length;i+=4)sum+=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
   return sum/(a.length/4);
  }
  function maxDiff(a,b){
   let delta=0;
   for(let i=0;i<a.length;i++)if(i%4!==3)delta=Math.max(delta,Math.abs(a[i]-b[i]));
   return delta;
  }
  const out={};
  try{
   for(const slug of tests){
    const res=await fetch('./previews/'+slug+'.prisma.json'+(build?'?v='+build:''));
    const {state:s,phase}=readPreset(await res.text());
    const time=Number.isFinite(phase)?phase:1.9;
    if(s.motions?.sceneGrains?.enabled)s.motions.sceneGrains.enabled=false;
    const run=(suffix,mix,patch={})=>frame(suffix?slug+'-'+suffix:'',{...s,sceneGrains:mix,...patch},time,true);
    const q={time};
    const t=performance.now();
    try{
     const a=await run('a',0);
     q.cold=+(performance.now()-t).toFixed(0);
     const mid=await run('m',.5);
     const b=await run('b',1);
     q.steps=[mae(a,mid),mae(mid,b),mae(a,b)].map(x=>+x.toFixed(5));
     const hit=await run('c',1,{fieldRadius:1.56,fieldShift:.25,fieldTwist:22});
     q.gesture=+mae(hit,b).toFixed(5);
     if(slug==='rifrazione-scene'&&optics){
      q.reactivate={};
      for(const [k,v] of [['colorWaveAmount',1],['lightWrap',1],['cellPearl',1],['fieldTint',.85],['loopBands',.92],['colorLayers',1]]){
       q.reactivate[k]=+mae(a,await run(k,0,{[k]:v})).toFixed(5);
      }
     }
     const back=await run('',0);
     q.restore=+mae(a,back).toFixed(5);
     q.peak=maxDiff(a,back);
     if(q.peak){
      // Some hardware resolves multisampled translucent hairs to adjacent
      // 8-bit values on consecutive identical frames. Measure that floor
      // separately. Do not mask a persistent difference or a larger error.
      const still=await run('',0);
      q.repeat=+mae(back,still).toFixed(5);
      q.repeatPeak=maxDiff(back,still);
      q.returnPeak=maxDiff(a,still);
     }
     q.range=[a,mid,b].map(img=>{
      let hi=0,lo=255;
      for(let i=0;i<img.length;i+=4){const x=bright(img,i);hi=Math.max(hi,x);lo=Math.min(lo,x);}
      return hi-lo;
     });
    }catch(error){q.error=error.message}
    out[slug]=q;
    console.log(JSON.stringify({slug,...q}));
   }
   return out;
  }finally{r.dispose()}
 },{capture:!!folder,tests,build,optics:!!process.env.PRISMA_OPTICS});
 for(const [name,q] of Object.entries(result)){
  assert(!q.error,name+' — '+q.error);
  assert(q.steps.every(n=>n>0),name+' — material');
  if(q.reactivate)assert(Object.values(q.reactivate).every(v=>v>0),name+' — material variants');
  assert(q.gesture>0,name+' — local deformation');
  const identical=q.peak===0;
  const rounding=q.peak===1&&q.repeatPeak===1&&q.returnPeak<=1&&q.restore<.005&&q.repeat<.005;
  assert(identical||rounding,name+' — restore');
  assert(Math.min(...q.range)>6,name+' — contrast');
 }
 console.log(JSON.stringify(result));
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
