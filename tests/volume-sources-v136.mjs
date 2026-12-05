import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=process.env.PRISMA_STUDIO_ROOT?path.resolve(process.env.PRISMA_STUDIO_ROOT):
 ['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();
 const origin='http://localhost:8418/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const [{newCreation,normalizeCreation},{Renderer},{newForcePath},{mediumSource}]=await Promise.all(
   ['./creative-model.js','./renderer.js','./particle-paths.js','./particle-medium.js'].map(u=>import(u)));
  const renderer=new Renderer(document.querySelector('canvas')),gl=renderer.gl,w=224,h=160;
  const scene=normalizeCreation(newCreation()),preview={preview:true,quality:'fast',geometryBudget:.8,cooperative:false};
  async function frame(s,phase=0,exportFrame=false){
   const o=exportFrame?{...preview,preview:false}:preview;
   if(!await renderer.prepareAsync(s,phase,o))throw Error('Preparation did not finish');
   const ready=exportFrame?await renderer.drawTiled(s,phase,w,h,o):renderer.draw(s,phase,w,h,o);
   if(!ready||!await renderer.waitForGpu(o)||gl.getError()!==gl.NO_ERROR)throw Error('Incomplete GPU frame');
   const pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;
  }
  const delta=(a,b)=>{let sum=0;for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)sum+=Math.abs(a[i+k]-b[i+k]);return sum/(w*h*3);};
  await frame(scene);
  const disabledAllocated=!!renderer.impl.medium||!!renderer.bodySamples;
  const s={...scene,engine:'solid',sceneGrains:0,grainSource:'body',pVolumeContinuity:1,
   pVolumePorosity:.85,pVolumeGrain:.74,pVolumeScale:1.04,pVolumeSmoke:.62,pVolumeDensity:1.6,
   pVolumeTurbulence:.83,pVolumeShadow:.5,scattering:.8,scale:1.25,seed:772};
  const first=await frame(s),next=await frame(s,.91),last=await frame(s,Math.PI*2);
  const cube={...s,baseForm:2,stretchX:1.6,stretchY:.64,rotateZ:19};
  const block=await frame(cube),exported=await frame(cube,0,true);
  const bowed=newForcePath(s,[{x:-3.3,y:-.22},{x:-1.3,y:.1},{x:.25,y:1.38},{x:2.1,y:.3},{x:3.3,y:.05}]);
  Object.assign(bowed,{strength:3,coverage:100,orbitRadius:.18});
  const cloud={...s,engine:'particles',grainSource:'cloud',sceneGrains:1,pVolumeSource:2,
   pCount:2050,pOpacity:0,pLinks:0,pTrailCount:0,forcePaths:[bowed],pVolumePorosity:.25};
  const real=await frame(cloud),captured=renderer.impl.cloudSurface.stats.count;
  const bodyInstead=await frame({...cloud,pVolumeSource:1});
  const empty=await frame({...cloud,pCount:0});
  const veil={...cloud,pLiving:4,pVeilMorph:1,pVeilSourceKind:0,pVeilFromForm:1,pVeilOpacity:.18};
  const veilOff=await frame({...veil,pVolumeSource:0}),veilSeeds=await frame(veil);
  renderer.dispose();
  return {disabledAllocated,changed:delta(first,next),loop:delta(first,last),shape:delta(first,block),
   exportError:delta(block,exported),captured,geometry:delta(real,bodyInstead),empty:delta(real,empty),
   veil:delta(veilOff,veilSeeds),legacy:mediumSource({engine:'particles',pVolumeContinuity:.9}),
   automatic:mediumSource({engine:'particles',pVolumeContinuity:.9,volumeSourceVersion:1})};
 });
 assert(!results.disabledAllocated&&results.changed>.5&&results.loop<.1&&results.shape>2);
 assert(results.exportError<results.shape&&results.captured===2050);
 assert(results.geometry>1&&results.empty>.5&&results.veil>.5);
 assert.equal(results.legacy,'legacy');assert.equal(results.automatic,'grains');
 console.log(results);
}finally{await browser.close();}
