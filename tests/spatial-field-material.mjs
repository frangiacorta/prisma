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
  const r=new Renderer(document.querySelector('canvas')),gl=r.gl,w=128,h=112;
  const base=normalizeCreation(newCreation());
  for(const light of base.lights){light.orbit.enabled=false;light.pulse.enabled=false;}
  Object.assign(base,{motions:{},palette:['#1434a1','#eeeeef','#e96c29'],background:'#000000',bgMode:'solid',sceneGrains:0,
   pCount:2600,pSize:2,pOpacity:0,volume:1,scale:.98,stretchX:1.07,stretchY:.85,
   rotateX:0,rotateY:0,rotateZ:0,pTravel:0,pVortex:0,pSignal:0,pBreath:0,pWarpCycles:0,
   pVolumeContinuity:0,fieldPattern:0,fieldRadius:1.24,fieldSoftness:.67,fieldX:0,fieldY:0,fieldZ:.26});
  async function frame(s,t=0,final=false){
   const options={preview:!final,quality:final?'balanced':'fast',geometryBudget:1,cooperative:false};
   if(!await r.prepareAsync(s,t,options))throw Error('Preparazione interrotta');
   const ok=final?await r.drawTiled(s,t,w,h,options):r.draw(s,t,w,h,options);
   if(!ok||!await r.waitForGpu(options)||gl.getError()!==gl.NO_ERROR)throw Error('Fotogramma incompleto');
   const p=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;
  }
  function diff(a,b){
   let pixels=0,weight=0,x=0;
   for(let i=0;i<a.length;i+=4){
    const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    if(d>2){pixels++;weight+=d;x+=d*((i/4)%w);}
   }
   return {pixels,x:weight?x/weight:0};
  }
  function energy(p){let sum=0;for(let i=0;i<p.length;i+=4)sum+=p[i]+p[i+1]+p[i+2];return Math.round(sum);}
  const result={};
  try{
   const neutral=await frame(base),untouched=await frame({...base,fieldX:.7,fieldPattern:2,fieldRadius:.14});
   result.neutral=diff(neutral,untouched).pixels;
   const tinted={...base,fieldTint:1};
   const left=await frame({...tinted,fieldX:-.68}),right=await frame({...tinted,fieldX:.68});
   const reverse=await frame({...tinted,fieldX:-.68,fieldTint:-1});
   result.tint={left:diff(neutral,left),right:diff(neutral,right),signed:diff(left,reverse).pixels};
   const moving={...tinted,fieldX:-.6,motions:{fieldX:{enabled:true,mode:'wave',amplitude:1.2,cycles:1,phase:0,clock:'loop',curve:'sine',direction:1}}};
   const a=await frame(moving),b=await frame(moving,Math.PI/2),c=await frame(moving,2*Math.PI);
   result.motion=diff(a,b).pixels;result.seam=diff(a,c).pixels;
   result.export=diff(await frame(base,0,true),await frame(tinted,0,true)).pixels;
   for(const source of [1,2]){
    const s={...base,grainSource:'cloud',sceneGrains:1,pVolumeSource:source,pVolumeContinuity:1,pVolumeDensity:2,
     pVolumeFilaments:.15,pVolumeTurbulence:.43,pVolumePorosity:.37,pVolumeGrain:.35,pVolumeShadow:.72,fieldRadius:1.32,
     fieldZ:0,fieldSoftness:.7,fieldPattern:0,pCloudRadius:.83,pVolumeSmoke:0,fieldDensity:0,fieldTint:0};
    const empty=await frame(s),bake=r.impl.medium.key;
    const denser=await frame({...s,fieldDensity:.95}),thinner=await frame({...s,fieldDensity:-1});
    const warm=await frame({...s,fieldTint:1}),cool=await frame({...s,fieldTint:-1});
    const rotated={...s,rotateY:46,rotateX:-15,positionX:.16,fieldDensity:-1};
    const reference=await frame({...rotated,fieldDensity:0});
    const l=diff(reference,await frame({...rotated,fieldX:-.68})),rr=diff(reference,await frame({...rotated,fieldX:.68}));
    result['volume'+source]={dense:diff(empty,denser).pixels,thin:diff(empty,thinner).pixels,colors:diff(warm,cool).pixels,
     energies:[energy(thinner),energy(empty),energy(denser)],left:l,right:rr};
    if(source===1)result.bodyAtlasReused=r.impl.medium.key===bake;
   if(source===2){
    for(const origin of ['cloud','body']){
     const stationary={...s,grainSource:origin,grainMotion:false,pVolumeDensity:1};
     await frame(stationary);await frame(stationary);
     const surface=r.impl.cloudSurface,revision=surface.revision;
     const base=await frame(stationary),optical=await frame({...stationary,pVolumeDensity:2.5});
     const reused=surface.stats.samplesReused&&surface.revision===revision;
     await frame({...stationary,pSize:stationary.pSize*2});
     result['sampleCache'+origin]={reused,pixels:diff(base,optical).pixels,newDiameter:surface.revision!==revision};
    }
   }
   }
   const mist={...base,grainSource:'cloud',sceneGrains:1,pVolumeContinuity:0,scattering:1,pOpacity:.47,pSize:2,
    pCount:10500,pVolumeShadow:0,pSelfShadow:0,fieldRadius:1.55};
   result.slicedMist=diff(await frame({...mist,fieldDensity:-1}),await frame({...mist,fieldDensity:1})).pixels;
   const lightMass=async amount=>{
    await frame({...mist,fieldDensity:amount,pSelfShadow:1,pVolumeShadow:1});
    const map=r.impl.optics.volumeMap,voxels=new Float32Array(map.w*map.h*4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,map.fbo);
    gl.readPixels(0,0,map.w,map.h,gl.RGBA,gl.FLOAT,voxels);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
    return voxels.reduce((total,x)=>total+x,0);
   };
   result.lightMass=[await lightMass(-1),await lightMass(1)];
   for(const name of ['crescita-botanica','veli-aureole']){
    const project=await (await fetch('./previews/'+name+'.prisma.json')).json();
    const s={...normalizeCreation(project.state),fieldRadius:8,fieldSoftness:.3,fieldPattern:0,fieldX:0,fieldY:0,fieldZ:0,
     palette:['#1425c8','#f56d21'],finishEnabled:false,pVolumeContinuity:0};
    result[name]=diff(await frame({...s,fieldTint:1},2),await frame({...s,fieldTint:-1},2)).pixels;
   }
  }finally{r.dispose();}
  return result;
 });
 console.log(JSON.stringify(results));
 assert.equal(results.neutral,0);assert.equal(results.seam,0);assert(results.motion>100&&results.export>100);
 assert(results.tint.signed>100&&results.tint.left.pixels>100&&results.tint.right.x>results.tint.left.x+8);
 for(const vol of [results.volume1,results.volume2]){
  assert(vol.dense>100&&vol.thin>100&&vol.colors>100);
  assert(vol.energies[0]<vol.energies[1]&&vol.energies[1]<vol.energies[2]);
  assert(vol.right.x>vol.left.x+5);
 }
 assert.equal(results.bodyAtlasReused,true);
 for(const key of ['sampleCachecloud','sampleCachebody'])assert(results[key].reused&&results[key].pixels>40&&results[key].newDiameter,key);
 assert(results.lightMass[0]>0&&results.lightMass[1]>1.05*results.lightMass[0]);
 for(const key of ['slicedMist','crescita-botanica','veli-aureole'])assert(results[key]>40,key);
}finally{await browser.close();}
