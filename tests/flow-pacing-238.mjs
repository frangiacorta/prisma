import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=8ebd98b0900c';
import {FlowPacing} from '../flow-pacing.js?v=8ebd98b0900c';
import {PlaygroundEngine} from '../playground-engine.js?v=8ebd98b0900c';
import {Renderer} from '../renderer.js?v=8ebd98b0900c';
import {localVeilGrid,veilPoint} from '../veil-geometry.js?v=8ebd98b0900c';
import {makeSourceVeilMesh,resampleSourceVeil,updateSourceVeilMesh} from '../veil-source.js?v=8ebd98b0900c';
import {BodySamples,rootSampleTexels} from '../body-samples.js?v=8ebd98b0900c';
import {rng} from '../particle-model.js?v=8ebd98b0900c';
import {surfaceWebAnchorCount} from '../surface-web-model.js?v=8ebd98b0900c';
import {botanicalRootCount} from '../botanical-space.js?v=8ebd98b0900c';

// CPU-only facsimile. Keep real routing, veil conversion, endpoint selection
// and layer plans. Only hooks that issue GL commands are substituted.
const source={...newCreation(),sceneGrains:.2,finishEnabled:false,focusBlur:0};
const options=()=>({preview:true,quality:'fast',liveDynamics:true,retainFields:true,reuseLivePlan:true});
let ready=true,plans=0,poses=0,background=0,drawn;
const r=Object.assign(Object.create(Renderer.prototype),{
 context:{},freePair(){},needsCooperative:()=>false,pollGpuTime(){},fence(){},
 physicalState(s){poses++;return s;},
 prepareLayers(plan){plans++;return ready;},
 drawLayers(plan,p,w,h){drawn={plan,p,w,h};return true;},
 applyFocus(){},finishPreview(){},
 select(s){return {canUseImplicit:()=>false,prepareBodyField:()=>true,prepare(){if(s.pLiving===4)background++;return true;}};}
});
const o=options();
assert(r.prepare(source,.2,o));
assert(r.draw(source,.2,1920,1080,o));
assert.deepEqual([plans,poses],[1,1]);
assert.deepEqual([drawn.w,drawn.h],[1920,1080]);
assert.equal(drawn.plan.mix,.2);
assert(r.draw(source,.2,1920,1080,o));
assert.deepEqual([plans,poses],[2,2],'a live plan must be consumed exactly once');
for(const [state,t,opts] of [[source,.3,o],[source,.2,options()],[{...source,sceneGrains:.6},.2,o]]){
 const before=plans;
 assert(r.prepare(source,.2,o));
 assert(r.draw(state,t,1920,1080,opts));
 assert.equal(plans,before+2,'a different phase, options or source must not borrow a plan');
 assert.equal(drawn.plan.mix,state.sceneGrains);
}
ready=false;
const veil={...source,veilAmount:.988,cellMorph:.5};
for(let i=0;i<32;i++)assert.equal(r.prepare(veil,i/60,options()),false,'new source still linking');
assert.equal(background,32,'link the veil in parallel with the source');
assert(r.prepare({...veil,veilAmount:1},.6,options()),'completed veil does not need its source drawn');
ready=true;
assert(r.prepare(veil,.7,options()));

// Solo glass can reuse the native depth target. A mixed surface, filaments,
// an animated filament pass or a non-live export keep their own focus.
const glass={...source,sceneGrains:0,focusBlur:.45,renderVersion:2,transparency:.7,engine:'solid'};
assert(r.layerPlan(glass,.2,o)?.focusLayer);
assert(!r.layerPlan(glass,.2,{...o,reuseLivePlan:false})?.focusLayer);
assert(!r.layerPlan({...glass,sceneGrains:.2},.2,o)?.focusLayer);
for(const more of [{focusBlur:0,pSelfShadow:.5},{filLength:.5},{motions:{filLength:{...source.motions.filLength,enabled:true}}}]){
 assert(r.layerPlan({...glass,...more},.2,o)?.focusLayer);
}

// Cached local sheet positions still match the per-vertex path at every
// style and interpolation. Resampling reuses the topology and updates holes.
const field={rows:4,columns:6,radii:new Float32Array(35).fill(1),valid:new Float32Array(35).fill(1)};
const mesh=makeSourceVeilMesh(field,3,0,9,6),ids=mesh.triangles;
const sheet={...source,pVeilLayers:3,pVeilCrease:.63,pVeilSourceKind:0,pVeilMorph:.8,
 scale:1,volume:1,stretchX:1,stretchY:1,stretchZ:1,positionX:0,positionY:0,rotateX:0,rotateY:0,rotateZ:0};
for(const pVeilStyle of [0,.45,1,1.8,2]){
 const state={...sheet,pVeilStyle};
 const grid=localVeilGrid(mesh,state,.61);
 for(let i=0;i<grid.length;i+=3){
  const expected=veilPoint(state,mesh.coords[i],mesh.coords[i+1],mesh.coords[i+2],.61);
  for(let k=0;k<3;k++)assert(Math.abs(grid[i+k]-expected[k])<1e-12);
 }
}
field.valid[0]=field.radii[0]=0;
resampleSourceVeil(mesh,field);
assert.equal(mesh.valid[0],0);assert.equal(mesh.valid.at(-1),1);
assert.equal(mesh.triangles,ids);
updateSourceVeilMesh(mesh,sheet,.22,false);
assert(mesh.vertices.every(Number.isFinite));

// Compare all 13,000 candidate addresses to the GLSL hash, independently
// using BigInt to wrap at each iteration rather than Math.imul.
const seed=3737472221,random=rng(seed),view=new DataView(new ArrayBuffer(4));
const bits=()=>{view.setFloat32(0,random());return BigInt(view.getUint32(0));};
const addresses=rootSampleTexels(seed,650);
let offset=0;
for(let root=0;root<650;root++){
 const x=bits(),y=bits();bits();const w=bits();
 let h=x^(y*1664525n)^w;
 for(let i=1n;i<=20n;i++){
  h=BigInt.asUintN(32,(h^i)*747796405n+2891336453n);
  const index=Number(h>>8n);
  assert.equal(addresses[offset++],index%512);
  assert.equal(addresses[offset++],Math.floor(index/512)%192);
 }
}
assert.equal(offset,addresses.length);
const draws=[],uploads=[];
const gl=new Proxy({
 POINTS:0,TRIANGLES:4,FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>1,
 createVertexArray:()=>({}),createFramebuffer:()=>({}),
 drawArrays:(...args)=>draws.push(args),bufferData:(_,data)=>uploads.push(data.length)
},{get:(target,key)=>target[key]??(()=>{})});
const samples=new BodySamples(gl),fieldSolid={webReferenceKey:()=>null,bodyField:()=>({key:'body'})};
const web=Object.assign(Object.create(Renderer.prototype),{webSamples:samples,bodySamples:{update:()=>({})}});
function route(overrides,preview=true){
 const frame={seed,grainSource:'body',bioTree:1,_surfaceWebOnly:true,structDensity:20,structWeaveNodes:.5,...overrides};
 return web.bodyAttachments(fieldSolid,frame,{frame,grains:frame,mix:0},0,{preview}).webAttachment.key;
}
const defaultCount=surfaceWebAnchorCount({structDensity:20});
route({});route({});route({structDensity:256});route({structDensity:0});route({motions:{structDensity:{enabled:true}}});
route({},false);
assert.deepEqual(draws,[[0,0,20*defaultCount],[0,0,13000],[0,0,480],[0,0,13000],[4,0,3]]);
assert.deepEqual(uploads,[40*defaultCount,26000,960,26000]);
for(const condition of [{_surfaceWebOnly:false},{bioCubes:.2},{botGrowth:.2},{ultra:{enabled:true}},{pSelfShadow:1},
 {pShadow:.1},{pLiving:1},{grainSource:'cloud'},{_cloudSurfaceActive:true}]){
 assert(route(condition).endsWith('|all'),JSON.stringify(condition));
}
const bodyMist={_surfaceWebOnly:false,_sceneMedium:true,pVolumeContinuity:.0005,pVolumeSource:1,
 pOpacity:0,pLinks:0,pTrailOpacity:0,pSkin:0,pThreadOpacity:0,pSelfShadow:0,pShadow:0,pCaustic:0};
assert(route(bodyMist).includes('|roots:'));
assert(route({...bodyMist,pVolumeSource:2}).endsWith('|all'));
assert(route({...bodyMist,pOpacity:.1}).endsWith('|all'));
assert(route({...bodyMist,motions:{pOpacity:{enabled:true}}}).endsWith('|all'));
const plant={bioTree:0,structWeaveNodes:0,botGrowth:.6,botFlowerGrowth:.76,botAttach:.9};
for(let botShoots=1;botShoots<=15;botShoots++){
 const host={...plant,botShoots};
 assert.equal(botanicalRootCount({studioLayer:{webAttachment:{}}},host),Math.min(12,botShoots));
 assert(route(host).endsWith(':24'));
 assert(route({...bodyMist,...host,bioTree:.8}).endsWith(':24'));
}
assert(route({...bodyMist,...plant,pVolumeSource:3}).endsWith('|all'));
assert(route({...plant,bioTrails:.5}).endsWith('|all'));
assert(route({...plant,pCaustic:.9}).endsWith('|all'));
assert(route({...plant,_surfaceWebOnly:false,pOpacity:.4}).endsWith('|all'));
assert(route(plant,false).endsWith('|all'));
samples.dispose();

// Drive all wake-ups explicitly so this also runs with no browser or GPU.
const saved={document:globalThis.document,setTimeout,clearTimeout};
try{
 globalThis.document={hidden:false};
 const tasks=new Map(),wake=()=>{const [key,fn]=tasks.entries().next().value;tasks.delete(key);fn();};
 let token=0,calls=0,submitted=0;
 globalThis.setTimeout=(fn,delay)=>{assert(delay>=0);tasks.set(++token,fn);return token;};
 globalThis.clearTimeout=id=>tasks.delete(id);
 const pacing=new FlowPacing();
 const gpu={gpuMilliseconds:14,completionSync:true,gl:{isContextLost:()=>false},pollCompletion(){calls++;}};
 const d={renderer:gpu,submitted:true,drawBegan:performance.now(),lastImage:{}};
 const e=Object.assign(Object.create(PlaygroundEngine.prototype),{
  config:{flow:{enabled:true,singleDeck:'A'},autoQuality:false},flow:{single:true},decks:{A:d},pacing,
  tick(t,fromWake){assert(fromWake);assert(!gpu.completionSync);assert(pacing.admit(t));d.submitted=false;submitted++;}
 });
 e.watchSolo('A',d);
 while(tasks.size){assert(calls<4);wake();}
 assert.equal(calls,4);assert.equal(submitted,0,'never present a busy frame');
 e.watchSolo('A',d);
 wake();gpu.completionSync=false;wake();
 assert.equal(submitted,1);assert.equal(tasks.size,0);
 d.submitted=true;
 e.watchSolo('A',d);d.lastImage={};wake();
 assert.equal(submitted,1,'RAF already published this image');
 e.watchSolo('A',d);e.decks.A={};wake();
 assert.equal(submitted,1,'do not publish a retired bank');
 e.decks.A=d;
 e.watchSolo('A',d);e.watchSolo('A',d);
 assert.equal(tasks.size,1);pacing.cancelCompletion();assert.equal(tasks.size,0);
}finally{
 Object.assign(globalThis,saved);
}
{
 const pacing=new FlowPacing();
 assert(pacing.admit(100,false,true));
 assert(!pacing.admit(107.9,false,true));
 assert(!pacing.admit(108.3,true,true),'a full mixer takes precedence over the native deadline');
 assert(pacing.admit(108.4,false,true));
 const dyn={pose:'hold'},passes=[],progress=[];
 let ready=false;
 const renderer={
  dynamicsFrame:dyn,gl:{isContextLost:()=>false},waitForGpu:async()=>true,
  prepare(scene,phase,options){
   assert(options.reuseLivePlan&&options.liveDynamics&&options.primeOpticalMRT);
   assert.equal(options.dynamicsFrame,dyn);
   if(!ready){ready=true;return false;}
   return true;
  },
  draw(scene,phase,w,h,options){passes.push([scene.filLength,phase,w,h]);return true;}
 };
 const d={renderer,canvas:{width:1920,height:1080},phase:.2,state:source,flowSource:source};
 const engine=Object.assign(Object.create(PlaygroundEngine.prototype),{
  config:{flow:{enabled:true,singleDeck:'A'},autoQuality:false},flow:{single:true,
   futureStates:()=>[.5,.9].map(filLength=>({...source,filLength}))},
  pending:{},decks:{A:d},notify(){throw Error('failed to prepare');}
 });
 assert.equal(await engine.warmJourney('A',120,(i,n)=>progress.push([i,n])),2);
 assert.deepEqual(passes,[[.5,.2,1920,1080],[.9,.2,1920,1080]]);
 assert.deepEqual(progress.at(-1),[2,2]);assert(!d.warming&&d.dirty);
 assert.equal(await engine.warmJourney('A',120,()=>{d.cancelWarm=true;}),-1);
 assert(!d.warming&&!d.submitted);assert.equal(passes.length,2);
}
console.log('PASS 238: one-use pose, veil source handoff, bounded wake-ups and bank changes');
