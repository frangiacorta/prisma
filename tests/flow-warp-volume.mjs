import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(path=>new URL(path,import.meta.url)).find(url=>existsSync(new URL('renderer.js',url)));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();
 const origin='http://localhost:8416/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const [{Renderer},{newCreation,normalizeCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
  const renderer=new Renderer(document.querySelector('canvas')),gl=renderer.gl,w=160,h=144;
  const state=normalizeCreation(newCreation());
  for(const light of state.lights){light.orbit.enabled=false;light.pulse.enabled=false;}
  for(const track of Object.values(state.motions))track.enabled=false;
  Object.assign(state,{positionX:.16,positionY:-.14,rotateX:22,rotateZ:-17,scale:.91,stretchX:1.28,stretchY:.75,
   pVolumeContinuity:1,pVolumeDensity:2.1,pVolumeFilaments:.4,pVolumeTurbulence:.45,pVolumePorosity:.34,
   pVolumeGrain:.51,pVolumePleat:.18,pVolumeShadow:.55,pVolumeSmoke:0,pTravel:0,pVortex:0,pSignal:0,pVolumeRoll:0,
   pCount:3800,pOpacity:0,pTrailCount:0,pLinks:0,pSkin:0,pBreath:0,pPulse:0,pWarpCycles:0,sceneGrains:1,grainSource:'cloud',
   background:'#000000',flowWarpScale:1.22,flowWarpDetail:.58,flowWarpCycles:1});
  async function frame(source,t,final=false){
   const options={preview:!final,quality:final?'balanced':'fast',geometryBudget:1,cooperative:false};
   if(!await renderer.prepareAsync(source,t,options))throw Error('Preparazione interrotta');
   const drawn=final?await renderer.drawTiled(source,t,w,h,options):renderer.draw(source,t,w,h,options);
   if(!drawn||!await renderer.waitForGpu(options)||gl.getError()!==gl.NO_ERROR)throw Error('Fotogramma incompleto');
   const pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   return pixels;
  }
  function difference(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])))>3)n++;return n;}
  const results=[];
  try{
   // The editable shape supplies an object-space density atlas. The grain
   // source supplies a world-space atlas of already deformed samples.
   for(const source of [1,2]){
    const s={...state,pVolumeSource:source};
    const off=await frame({...s,flowWarpAmount:0},0);
    const offDetails=await frame({...s,flowWarpAmount:0,flowWarpScale:2.8,flowWarpDetail:1},0);
    const on={...s,flowWarpAmount:.73};
    const front=await frame(on,0),bakeKey=renderer.impl.medium.key;
    const turn=await frame(on,Math.PI*.61),reused=renderer.impl.medium.key===bakeKey;
    const seam=await frame(on,2*Math.PI);
    const final=source===1?difference(await frame({...s,flowWarpAmount:0},0,true),await frame(on,0,true)):null;
    results.push({source,disabled:difference(off,offDetails),shape:difference(off,front),motion:difference(front,turn),seam:difference(front,seam),reused,final});
   }
  }finally{renderer.dispose();}
  return results;
 });
 for(const r of results){
  console.log(r);assert.equal(r.disabled,0);assert(r.shape>200&&r.motion>200);assert.equal(r.seam,0);
  if(r.source===1){assert(r.reused,'The static source density should remain resident');assert(r.final>200);}
 }
}finally{await browser.close();}
