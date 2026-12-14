import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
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
 const result=await page.evaluate(async ({capture})=>{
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
   async function load(slug){
    return readPreset(await(await fetch('./previews/'+slug+'.prisma.json')).text()).state;
   }
   const s=await load('trama-nebulosa'),field=await load('campo-fluido-granelli');
   const draw=(name,patch={})=>frame(name,{...s,sceneGrains:1,...patch},0,true);
   const main=await draw('base');
   const ordinary=r.impl.grainProgram();
   for(const [key,patch] of Object.entries({flow:{pReentry:1.04},etched:{surfaceTexture:.06},polished:{coat:.4}})){
    const changed=await draw(key,patch),again=await draw(key+'-off');
    out[key]={active:mae(changed,main),rest:mae(again,main),peak:maxDiff(again,main)};
    if(key==='flow')out[key].sameProgram=ordinary===r.impl.grainProgram();
   }
   const mix={...field,sceneGrains:1};
   const a=await frame('glass',mix,0),b=await frame('dry',{...mix,dispersion:0},0),c=await frame('back',mix,0);
   out.glass={active:mae(a,b),peak:maxDiff(a,c),separate:!!r.impl.scatterPoints&&r.impl.scatterPoints!==r.impl.points};
   const final=await draw('return');
   out.order={peak:maxDiff(main,final),rest:mae(main,final)};
   return out;
  }finally{r.dispose()}
 },{capture:!!folder});
 console.log(JSON.stringify(result));
 assert(result.flow.sameProgram);
 assert(result.glass.separate&&result.glass.active>0);
 for(const [id,diff] of Object.entries(result))assert.equal(diff.peak,0,id);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
