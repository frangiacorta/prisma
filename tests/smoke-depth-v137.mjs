import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(s=>fileURLToPath(new URL(s,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const {newCreation,normalizeCreation}=await import(pathToFileURL(path.join(source,'creative-model.js')));
const {sliderTransfer}=await import(pathToFileURL(path.join(source,'parameter-scales.js')));
const scale=sliderTransfer('pVolumeDensity',0,12,.01,'multiplier');
assert.equal(scale.fromFraction(.5),1);
for(const density of [0,.03,.2,1,2.4,6,12]){
 assert.equal(normalizeCreation({...newCreation(),pVolumeDensity:density}).pVolumeDensity,density);
 assert.equal(scale.fromFraction(scale.toFraction(density)),density);
}
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),origin='http://localhost:8419/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(source,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const common={...newCreation(),pVolumeContinuity:1,sceneGrains:0,pCount:0,pOpacity:0,pLinks:0,
   pTrailOpacity:0,pVolumeGrain:.44,pVolumePorosity:.42,pVolumeFilaments:.5,pVolumeSmoke:.48,
   bgMode:'solid',background:'#ffffff',background2:'#ffffff',palette:['#111111'],
   lights:[],environmentPower:0,emission:0,scattering:.6,absorption:.7,glow:0,grain:0,pSignal:0,finishEnabled:false};
  const w=168,h=132,opts={preview:false,cooperative:false},results=[];
  for(const [name,settings] of [['Corpo',{pVolumeSource:1,grainSource:'body'}],
   ['Granelli',{pVolumeSource:2,grainSource:'cloud',sceneGrains:1,engine:'particles',pCount:8800}]]){
   const r=new Renderer(document.createElement('canvas')),gl=r.gl;
   try{
    const readings=[];
    for(const density of [0,.2,1,4,12,0]){
     const state=normalizeCreation({...common,...settings,pVolumeDensity:density});
     if(!await r.prepareAsync(state,.7,opts)||!r.draw(state,.7,w,h,opts)||!await r.waitForGpu(opts))throw Error(name);
     const bytes=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
     if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL '+name);
     let total=0;for(let i=0;i<bytes.length;i+=4)total+=bytes[i];
     readings.push(total/(w*h));
    }
    results.push({name,readings});
   }finally{r.dispose();}
  }
  return results;
 });
 for(const {name,readings} of results){
  assert.equal(readings[0],readings.at(-1),name+' zero after a dense frame');
  for(let i=1;i<=4;i++)assert(readings[i]<readings[i-1]-.02,name+' density: '+readings);
  assert(readings[0]-readings[4]>3,name+' measurable extinction');
 }
 console.log(results);
}finally{await browser.close();}
