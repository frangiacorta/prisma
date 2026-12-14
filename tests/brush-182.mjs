import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu-shader-disk-cache','--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const root=new URL(process.env.PRISMA_URL||server.url);
 const url=new URL('brush-test',root).href;
 // Pages may still serve an old, unversioned module during a rollout.
 // Pin both entry modules to the same build as the app and its imports.
 const build=root.searchParams.get('build');
 const imports={};
 if(build){
  assert.match(build,/^[a-f0-9]{12}$/);
  for(const name of ['./renderer.js','./creative-model.js','./spatial-deformation.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.text().slice(-240));});
 const tests=await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation}=await import('./creative-model.js');
  const {changeStrokes}=await import('./spatial-deformation.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const source={...newCreation(),sceneGrains:0,volume:.94,scale:1.19,iridescence:.81,roughness:.27,seed:487,
   palette:['#74c5c6','#c9deff','#ad86c5'],exposure:.63,scattering:0,pVolumeContinuity:0};
  const first={fieldX:.75,fieldY:0,fieldZ:.5,fieldRadius:.74,fieldSoftness:.56,fieldAngle:49,fieldTilt:-12,fieldShift:.68,fieldTwist:19,fieldPattern:0};
  const fixed={...first};changeStrokes(fixed,'pin');
  const second={...fixed,fieldX:-.68,fieldY:.2,fieldZ:.52,fieldAngle:171,fieldShift:.54};
  changeStrokes(second,'pin');
  const link=gl.linkProgram.bind(gl);let links=0;
  gl.linkProgram=(...args)=>{links++;return link(...args);};
  async function render(patch,preview=true){
   const state={...source,...patch},t=performance.now(),pixels=new Uint8Array(400*320*4);
   const opts={preview,quality:preview?'fast':'high',cooperative:false};
   if(!await r.prepareAsync(state,.3,opts)||!r.draw(state,.3,400,320,opts))throw Error('Missing draw');
   gl.readPixels(0,0,400,320,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const error=gl.getError();if(error||gl.isContextLost())throw Error('Invalid readback '+error+' '+r.impl.implicitFamily+' '+[state.structFan,state.transparency,preview,gl.isContextLost()]);
   return {pixels,ms:Math.round(performance.now()-t),links};
  }
  function delta(x,y,mask=false){
   let count=0;
   for(let i=0;i<x.pixels.length;i+=4){
    const l=a=>Math.max(a.pixels[i],a.pixels[i+1],a.pixels[i+2]);
    if(mask?((l(x)>16)!==(l(y)>16)):x.pixels[i]!==y.pixels[i]||x.pixels[i+1]!==y.pixels[i+1]||x.pixels[i+2]!==y.pixels[i+2])count++;
   }
   return count;
  }
  const tests=[],glass={thinShell:1,transparency:.68,fiberPile:.03,cellPearl:.53};
  let fast;
  for(const [name,q] of Object.entries({crown:{petalAmount:1},fan:{structFan:1},full:{structFan:1,waves:.00002},
    glass:{structFan:1,...glass},folds:{structFan:.73,structCurl:.2,structShell:.4,structRadial:.39,structPetalCount:13,rotateX:21,...glass},petal:{petalAmount:1,thinShell:1,transparency:.6,cellPearl:.53}})){
   const original=await render(q);
   const pass=r.impl.implicitHit;
   if(!pass)throw Error('Missing implicit pass');
   r.primeBrush({...source,...q},.3);
   const moved=await render({...q,...first}),pinned=await render({...q,...fixed}),twice=await render({...q,...second});
   const restored=await render(q),again=await render({...q,...first});
   if(pass!==r.impl.implicitHit)throw Error('Unexpected shape swap');
   const row={name,initial:original.ms,gesture:moved.ms,links:again.links-original.links,
    moved:delta(original,moved,true),second:delta(twice,moved,true),pin:delta(pinned,moved),undo:delta(restored,original),repeat:delta(again,moved)};
   if(name==='fan')fast=moved;
   if(name==='full')row.chart=delta(fast,moved,true);
   if(name==='glass'||name==='petal'||name==='folds'){
    // Export keeps the integrated four-layer program. Inspect the same rays.
    const reference=await render({...q,...first},false);
    row.exportMask=delta(reference,moved,true);row.exportRGB=delta(reference,moved);
   }
   tests.push(row);
  }
  return tests;
 });
 console.table(tests);
 for(const test of tests){
  for(const value of ['links','pin','undo','repeat'])assert.equal(test[value],0,test.name+' '+value);
  assert(test.moved>20&&test.second>20,test.name+' silhouette');
  if(test.chart!=null)assert(test.chart<20,'inconsistent sheet mapping');
  if(test.exportMask!=null){
   assert(test.exportMask<20,'export shape');
   assert(test.exportRGB<200,'export radiance');
  }
 }
}finally{await b.close();server?.server.close()}
