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
 // Exercise both versions of the shader in the same context.
 await page.route(/\/solid-renderer\.js(?:\?|$)/,async route=>{
  const response=await route.fetch(),src=await response.text();
  assert(src.includes('function opaqueHitOnly(s){'));
  await route.fulfill({response,body:src.replace('function opaqueHitOnly(s){','function opaqueHitOnly(s){if(globalThis.forceMRT)return false;')});
 });
 await page.goto(url);
 page.on('console',m=>{if(m.text().startsWith('{')||m.type()==='error')console.log(m.text().slice(-420));});

 const folder=process.env.PRISMA_CAPTURES;
 if(folder)mkdirSync(folder,{recursive:true});
 await page.exposeFunction('savePreview',(id,data)=>writeFileSync(folder+'/'+id+'.png',Buffer.from(data.split(',')[1],'base64')));
 const sample=process.env.PRISMA_CASE?JSON.parse(readFileSync(process.env.PRISMA_CASE,'utf8')):null;
 const result=await page.evaluate(async ({capture,sample})=>{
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
   const {newCreation}=await import('./creative-model.js');
   const s=sample||{...newCreation(),growthAmount:.86,growthExtrusion:.042,growthOpening:.42,growthDepth:-.6,growthScale:2.4,
    structSlices:.61,structSliceCount:10,structFold:.17,structCurl:.23,structFlap:-.12,twist:-.9,iridescence:.6,cellPearl:.32,
    rotateY:35,pCount:40000,pSize:2,transparency:0,fiberPile:0,structFibres:0,sceneGrains:0};
   const frames=[];
   for(const base of [true,false]){
    window.forceMRT=base;
    let j=0;
    for(const phase of [.2,1.88])for(const amount of [0,.5,1]){
     const id=(base?'reference-':'compact-')+j;
     const t=performance.now(),pixels=await frame(id,{...s,sceneGrains:amount},phase,phase===.2);
     const solid=r.implementations?.solid||r.impl;
     if(solid.implicitSingleOutput!==!base||solid.implicitHit.layers!==(base?4:1))throw Error('Missing layout '+id);
     out[id]={time:Math.round(performance.now()-t),peak:base?0:maxDiff(frames[j],pixels),mean:base?0:mae(frames[j],pixels)};
     if(base)frames.push(pixels);
     j++;
    }
   }
   out.steps=[mae(frames[0],frames[1]),mae(frames[1],frames[2])];
   const pile=await frame('pile',{...s,fiberPile:.6},.2);
   if((r.implementations?.solid||r.impl).implicitSingleOutput)throw Error('Missing fibre scattering');
   out.restore=maxDiff(await frame('return',s,.2),frames[0]);
   return out;
  }finally{r.dispose()}
 },{capture:!!folder,sample});
 console.log(JSON.stringify(result));
 assert(result.steps.every(x=>x>0));
 assert.equal(result.restore,0);
 for(const [key,diff] of Object.entries(result))if(key.startsWith('compact'))assert.equal(diff.peak,0,key);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
