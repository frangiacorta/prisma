import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(path=>new URL(path,import.meta.url)).find(p=>existsSync(new URL('renderer.js',p)));
const load=file=>import(new URL(file,studio));
const [{newCreation,normalizeCreation},{applyFlowMotion,captureFlowMotion,scaleFlowMotion},{sampleFrame},{applyFlowStudy}]=await Promise.all(
 ['creative-model.js','flow-motion.js','solid-renderer.js','flow-studies.js'].map(load));
const studies=['nacre','mineral','knot','quills','veil','petals','reaction','plates','blossom','web','current','tide','nebula','drift','lattice'];
const voices=new Set(),clocks=new Set();
for(const [i,studyId] of studies.entries())for(const mood of ['calm','organic','electric']){
 const settings={studyId,mood,seed:552+i,intensity:.7,variety:.88};
 const compose=()=>applyFlowMotion(applyFlowStudy(newCreation(),studyId,settings),settings);
 const creation=compose(),s=normalizeCreation(creation);
 assert.deepEqual(s,normalizeCreation(compose()));
 const group=Object.entries(s.motions).filter(([,t])=>t.enabled);
 if(s.pLinks>0){
  // These controls change the rest graph and require synchronous GPU readback.
  // Link positions remain free to move under the live trajectory controls.
  const topology=['pGrainSpacing','pGroupSpacing','pDistributionCells','pLinkNodes','pLinkReach','pLinkMinReach','pLinkNeighbors','pOpening','pThickness','pFill','pClumps','pLobes','pLobeDepth','pNeural','pNodes','pConnect'];
  assert(group.every(([key])=>!topology.includes(key)),studyId+' rebuilds its rest graph every frame');
 }
 voices.add(group.map(([k])=>k).join());clocks.add(s.duration);
 assert(group.length>=3,studyId);
 const start=sampleFrame(s,0),end=sampleFrame(s,2*Math.PI);
 for(const [key,t] of group){
  assert(t.points.length>=6&&t.mode==='points',studyId+'/'+key);
  assert.equal(start[key],end[key]);
  assert(t.points.every((p,i,all)=>p.at>=0&&p.at<1&&(!i||all[i-1].at<p.at)));
  assert(t.points.every(p=>Number.isFinite(p.offset)));
 }
 assert.deepEqual(start.lights,end.lights);
 const frames=Array.from({length:16},(_,n)=>sampleFrame(s,n/16*2*Math.PI));
 assert(group.every(([k])=>new Set(frames.map(f=>f[k].toFixed(5))).size>3),studyId+' inactive track');
 const capture=captureFlowMotion(s),copy=structuredClone(s.motions);
 assert(scaleFlowMotion(capture,1.3));assert.equal(scaleFlowMotion(capture,1.3),false);
 assert(scaleFlowMotion(capture,1));assert.deepEqual(s.motions,copy);
}
assert(voices.size>=15&&clocks.size>=35);
const {flowScene}=await load('playground-flow.js'),{normalizeFlow}=await load('flow-model.js');
const foldedMedia=new Set();let unwarped=0;
for(let step=0;step<64;step++){
 const settings=normalizeFlow({seed:141,step,variety:.83,intensity:.86});
 const {state,score}=flowScene(settings);
 if(!state.motions.flowWarpAmount?.enabled){unwarped++;continue;}
 foldedMedia.add(score.recipe.medium);
 assert.deepEqual(flowScene(settings).state.motions.flowWarpAmount,state.motions.flowWarpAmount);
 const values=[0,.18,.42,.71,1].map(t=>sampleFrame(state,t*2*Math.PI).flowWarpAmount);
 assert.equal(values[0],values.at(-1));assert(Math.max(...values)-Math.min(...values)>.04);
}
assert.deepEqual([...foldedMedia].sort(),['body','botanical','cloud']);
assert(unwarped>0);
console.log('PASS 45 scene/mood combinations: per-study motion, loop closure, moving lights, intensity and preset round trip.');
if(process.argv.includes('--model-only'))process.exit(0);

const browser=await chromium.launch({channel:'chrome',headless:true}),origin='http://localhost:8418/';
try{
 const page=await browser.newPage({viewport:{width:960,height:540}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(!file)return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin);
 if(process.argv.includes('--crystal-parity')){
  const result=await page.evaluate(async()=>{
   const [{applyFlowStudy},{newCreation},{Renderer},{implicitSurfaceSource}]=await Promise.all(
    ['./flow-studies.js','./creative-model.js','./renderer.js','./solid-renderer.js'].map(file=>import(file)));
   const state=applyFlowStudy(newCreation(),'mineral',{seed:1660,variety:.88,intensity:.65});
   const control=structuredClone(state);
   // A registered zero-offset track retains the full material program, with
   // exactly the same sampled values as the specialised one.
   control.motions.subsurface={enabled:true,mode:'points',points:[{at:0,offset:0},{at:.5,offset:0}],cycles:1,amplitude:0,phase:0,direction:1};
   const variant=s=>implicitSurfaceSource(s,{accumulate:true}).includes('layer<1;layer++');
   const render=async s=>{
    const r=new Renderer(document.createElement('canvas')),gl=r.gl,w=384,h=216,phase=.7;
    const options={preview:true,quality:'fast',liveDynamics:true,geometryBudget:.65};
    try{
     if(!await r.prepareAsync(s,phase,options)||!r.draw(s,phase,w,h,options)||!await r.waitForGpu(options))throw Error('Cristallo incompleto');
     const bytes=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
     if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL');
     return bytes;
    }finally{r.dispose();}
   };
   const a=await render(state),b=await render(control);
   let active=0,changed=0,total=0,max=0;
   for(let i=0;i<a.length;i+=4){
    if(Math.max(a[i],a[i+1],a[i+2],b[i],b[i+1],b[i+2])<=12)continue;
    active++;let diff=0;
    for(let c=0;c<3;c++){const d=Math.abs(a[i+c]-b[i+c]);diff+=d;max=Math.max(max,d);}
    total+=diff;if(diff)changed++;
   }
   return {active,changed,max,mean:total/(3*active),variants:[variant(state),variant(control),variant({...state,transparency:.5}),variant({...state,fiberPile:.3})]};
  });
  assert.deepEqual(result.variants,[true,false,false,false]);assert(result.active>1000&&result.mean<.5,JSON.stringify(result));
  assert.deepEqual(errors,[]);console.log('Cristallo con vetro e granelli alla stessa fase:',JSON.stringify(result));await browser.close();process.exit(0);
 }
 const filamentParity=await page.evaluate(async()=>{
  const [{Renderer},{newCreation,normalizeCreation},{applyFlowMotion},{applyFlowStudy}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./flow-motion.js','./flow-studies.js'].map(path=>import(path)));
  const settings={studyId:'quills',seed:1321,variety:.88,intensity:.65,mood:'organic'};
  const s=normalizeCreation(applyFlowMotion(applyFlowStudy(newCreation(),'quills',settings),settings));
  const w=540,h=304,options={preview:true,quality:'fast',liveDynamics:true,geometryBudget:.7};
  const render=async (flow,state=s)=>{
   const r=new Renderer(document.createElement('canvas'));r.flowPlayback=flow;
   try{
    const phase=.4;
    if(!await r.prepareAsync(state,phase,options)||!r.draw(state,phase,w,h,options)||!await r.waitForGpu(options))throw Error('Spine incomplete');
    const gl=r.gl,data=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return {data,ellipsoid:r.filamentPass.ellipsoid,error:gl.getError()};
   }finally{r.dispose();}
  };
  const normal=await render(false),direct=await render(true);
  let union=0,intersection=0,error=0,active=0;
  for(let i=0;i<normal.data.length;i+=4){
   const a=Math.max(...normal.data.subarray(i,i+3))>90,b=Math.max(...direct.data.subarray(i,i+3))>90;
   if(a||b)union++;
   if(a&&b)intersection++;
   if(a||b){active++;for(let c=0;c<3;c++)error+=Math.abs(normal.data[i+c]-direct.data[i+c]);}
  }
  const deformed=await render(true,{...s,deform:.19});
  return {samples:active,maskIoU:intersection/union,meanActiveDifference:error/(3*active),variants:[normal.ellipsoid,direct.ellipsoid,deformed.ellipsoid],
   errors:[normal.error,direct.error,deformed.error]};
 });
 // A sphere now uses its exact surface in both applications.
 assert.deepEqual(filamentParity.variants,[true,true,false]);
 assert.deepEqual(filamentParity.errors,[0,0,0]);
 assert(filamentParity.samples>1500&&filamentParity.maskIoU>.94&&filamentParity.meanActiveDifference<5,JSON.stringify(filamentParity));
 console.log('Spine, contorno e materiale a fase identica:',JSON.stringify(filamentParity));
 if(process.argv.includes('--filament-parity')){assert.deepEqual(errors,[]);await browser.close();process.exit(0);}
 const results=await page.evaluate(async()=>{
  const [{Renderer},{newCreation,normalizeCreation},{applyFlowMotion},{applyFlowStudy}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./flow-motion.js','./flow-studies.js'].map(path=>import(path)));
  const r=new Renderer(document.querySelector('canvas')),gl=r.gl,w=384,h=216,results=[];
  // Keep the frame time fixed in each A/B. The measured difference can only
  // come from the shape and light automation, independent of the native clock.
  const frame=async state=>{
   const options={preview:true,quality:'fast',liveDynamics:true,geometryBudget:.65};
   if(!await r.prepareAsync(state,0,options)||!r.draw(state,0,w,h,options)||!await r.waitForGpu(options))throw Error('Frame incompleto');
   const bytes=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;
  };
  try{
   const {sampleFrame}=await import('./solid-renderer.js');
   for(const studyId of ['mineral','knot','current','blossom','web']){
    const settings={studyId,seed:77,intensity:.82,variety:.8};
    const s=normalizeCreation(applyFlowMotion(applyFlowStudy(newCreation(),studyId,settings),settings));
    const freeze=turn=>{
     const sample=sampleFrame(s,turn*2*Math.PI);
     sample.motions={};
     sample.lights=sample.lights.map(l=>({...l,orbit:{...l.orbit,enabled:false},pulse:{...l.pulse,enabled:false}}));
     return sample;
    };
    const before=await frame(freeze(.12)),after=await frame(freeze(.56));
    let active=0,changed=0,total=0;
    for(let i=0;i<before.length;i+=4){
     if(Math.max(before[i],before[i+1],before[i+2],after[i],after[i+1],after[i+2])<=12)continue;
     const delta=Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2]);
     active++;if(delta>15)changed++;total+=delta/3;
    }
    results.push({studyId,active,changed:changed/active,meanDifference:total/active,error:gl.getError()});
   }
  }finally{r.dispose();}
  return results;
 });
 for(const rec of results){assert(rec.active>200,JSON.stringify(rec));assert(rec.changed>.025&&rec.meanDifference>1,JSON.stringify(rec));assert.equal(rec.error,0);}
 assert.deepEqual(errors,[]);console.log(JSON.stringify(results));
}finally{await browser.close();}
