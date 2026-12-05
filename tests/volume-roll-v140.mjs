import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),host='http://localhost:8418/';
 await page.route(host+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(host);
 const results=await page.evaluate(async()=>{
  const [{Renderer},{readPreset}]=await Promise.all([import('./renderer.js'),import('./preset-files.js')]);
  const preset=readPreset(await (await fetch('./previews/studio-film-02.prisma.json')).json()).state;
  const renderer=new Renderer(document.querySelector('canvas')),gl=renderer.gl;
  const options={preview:true,quality:'fast',cooperative:false},width=150,height=210;
  async function frame(state,time){
   if(!await renderer.prepareAsync(state,time,options)||!renderer.draw(state,time,width,height,options)||
      !await renderer.waitForGpu(options)||gl.getError()!==gl.NO_ERROR)throw Error('Incomplete GPU frame');
   return renderer.pixels().slice();
  }
  function difference(a,b){
   let sum=0;
   for(let i=0;i<a.length;i+=4)sum+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
   return sum/(width*height*3);
  }
  const opening=await frame(preset,0),motion=difference(opening,await frame(preset,3.8));
  const seam=difference(opening,await frame(preset,Math.PI*2));
  const staticPose={...preset,motions:{},pTravel:0,pVortex:0,pVolumeSmoke:0,pBreath:0};
  async function signedEffect(state){
   const neutral=await frame({...state,pVolumeRoll:0},0);
   const positive=await frame({...state,pVolumeRoll:1},0);
   const negative=await frame({...state,pVolumeRoll:-1},0);
   return {positive:difference(neutral,positive),negative:difference(neutral,negative),direction:difference(positive,negative)};
  }
  const solid=await signedEffect(staticPose);
  const grains=await signedEffect({...staticPose,engine:'particles',grainSource:'cloud',pVolumeSource:2,
   pCount:13000,scale:1.04,positionY:0,stretchX:1.4,stretchY:.75,pFill:.65,pTravel:0,pOpening:.5});
  renderer.dispose();
  return {motion,seam,solid,grains,roll:preset.pVolumeRoll};
 });
 assert(results.roll>.5&&results.motion>2&&results.seam<.25,'Preset movement or loop failed');
 for(const source of [results.solid,results.grains])for(const amount of Object.values(source))assert(amount>.4,'Signed curl has no visible effect');
 console.log(results);
}finally{await browser.close();}
