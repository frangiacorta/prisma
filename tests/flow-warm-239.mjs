import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=3946676ab150';
import {Renderer} from '../renderer.js?v=3946676ab150';
import {Renderer as Solid} from '../solid-renderer.js?v=3946676ab150';
import {ParticleRenderer} from '../particle-renderer.js?v=3946676ab150';
import {PlaygroundEngine} from '../playground-engine.js?v=3946676ab150';
const opts={preview:true,quality:'fast',liveDynamics:true,reuseLivePlan:true,primeOpticalMRT:true,retainFields:true,steadyFields:true,liveBotany:true,dynamicsFrame:{}};
const base={...newCreation(),engine:'solid',grainSource:'body',renderVersion:2,sceneGrains:0,pCount:5000,pOpacity:.8,transparency:.72, flowWarpAmount:.35, dynAmount:.24};
const later={...base,sceneGrains:.5,pVolumeContinuity:.82,pVolumeDensity:1,pVolumeSource:0,thinFilm:.7,pFilm:.9};
const links=[],parallelExtension={COMPLETION_STATUS_KHR:1};
const gl={isContextLost:()=>false,getExtension:()=>({}),createShader:kind=>({kind}),createProgram:()=>({}),shaderSource(shader,src){shader.src=src;},compileShader(){},attachShader(p,shader){(p.shaders??=[]).push(shader);},deleteShader(){},transformFeedbackVaryings(){},linkProgram(p){links.push(p)},flush(){},getProgramParameter(p,t){if(t!==1)throw Error('Blocking poll');return false;}};
const o=Object.assign(Object.create(Solid.prototype),{gl,programClock:0,programs:new Map(),program:{},vertexShader:{},hardwareInfo(){return {name:'Direct3D11'}},parallelExtension});
const a=Object.assign(Object.create(ParticleRenderer.prototype),{gl,float:true,pendingPrograms:new Set(),parallelExtension,guides:{}});
const r=Object.assign(Object.create(Renderer.prototype),{context:gl,slot:'solid',kind:'solid',impl:o,implementations:{particles:a},ultraBody:{},preparedLive:{},select(){throw Error('Touching the active renderer');}});
a.configureFields(a.particlePose(base,0),{...opts,plannedAttachment:true}); a.readyFieldKey=a.fieldProgramKey;
// No geometry, GPU polling, context binding or drawing is available during linking.
const selected=o.program,attached=r.ultraBody,prepared=r.preparedLive,pose=a.featureVariant;
for(const override of [{liveDynamics:false},{preview:false},{cancelled:()=>true},{dynamicsFrame:undefined}])
 r.linkJourney(base,0,{...opts,...override});
assert.equal(links.length,0);
r.linkJourney(base,0,opts);
const solidCount=links.length;
assert.ok(solidCount>0);
r.linkJourney(base,0,opts);
assert.equal(o.prepare(base,0,opts),false); // pending, exact programs reused
assert.equal(links.length,solidCount);
r.linkJourney(later,0,opts);
const after=links.length;
assert.ok(after>solidCount);
r.linkJourney(later,0,opts);
assert.equal(links.length,after);
assert.equal(links.length,a.pendingPrograms.size+o.programs.size);
assert.equal(r.ultraBody,attached);assert.equal(r.preparedLive,prepared);
assert.equal(o.program,selected);assert.equal(a.featureVariant,pose);
assert.equal(a.fieldProgramKey,a.readyFieldKey);
assert.equal(a.points,undefined);assert.equal(a.medium,undefined);
assert.equal(a.fieldSets.size,1);
const [slot]=a.fieldSets.values();
assert.ok(slot.programs.points&&slot.programs.lines&&slot.passes.medium.variants.size);
assert.equal(slot.passes.medium.march,undefined);
for(const p of [...o.programs.values(),...a.pendingPrograms])assert.equal(p.ready,false);
// Normal sampling must mount exactly the cached programs, not a second set.
const plan=r.basePlan(later,0,opts),op={...opts,plannedAttachment:plan.attach&&!plan.fieldOnly};
const sample=a.frameState(plan.grains,0,op);
assert.equal(a.points,slot.programs.points);
assert.equal(a.medium,slot.passes.medium);
a.medium.prepare(sample,op);a.grainProgram();assert.equal(links.length,after);
const march=a.medium.march;
r.linkJourney({...later,pVolumeRoll:.8},0,opts);
assert.equal(a.medium.march,march);
r.linkJourney({...base,transparency:0,cellMorph:1},0,opts);
assert.equal(o.implicitHit,undefined);assert.equal(o.implicitStandby,undefined);
assert.ok([...o.programs.keys()].some(s=>String(s).startsWith('implicit-')));
const oldKey=a.fieldProgramKey;
for(const n of [1,2,3,4])r.linkJourney({...later,pSheetRoll:n%2,pFiberSheen:n>1?1:0,fractalAmount:n>2 ? .5 : 0},0,opts);
assert.ok(a.fieldSets.size<=2);
assert.equal(a.fieldProgramKey,oldKey);
const webScene={...later,structWeave:1,structWeaveNodes:.5};
const space=Object.assign(Object.create(ParticleRenderer.prototype),{gl,float:true,pendingPrograms:new Set(),parallelExtension,guides:{}});
space.configureFields(space.particlePose(base,0),{...opts,plannedAttachment:true});
space.linkJourneyFields(webScene,0,opts);
const web=space.surfaceWeb??[...space.fieldSets.values()][0].passes.surfaceWeb;
assert.ok(web.capture&&web.render);
assert.equal(web.meshes,undefined);
assert.equal(web.owner,space);
const webLinks=links.length;
space.frameState(webScene,0,opts);
assert.equal(space.surfaceWeb,web);
let binds=0;
web.prepareGeometry=()=>binds++;
web.programs(webScene,opts);
assert.equal(binds,1);
assert.equal(links.length,webLinks);
async function rehearse(mode){
 const states=Array.from({length:8},(_,i)=>({...base,tag:i})),draws=[],requests=[];
 let current=-1;
 const renderer={
  gl,waitForGpu:async()=>true,
  prepare(scene,phase){assert.equal(phase,1);if(current===scene.tag)return true;current=scene.tag;return false;},
  draw(s,p,w,h){assert.deepEqual([p,w,h],[1,1920,1080]);draws.push(s.tag);return true;},
  linkJourney(s,p,o){
   requests.push([current,s.tag]);assert.equal(o.preview,true);
   if(mode==='cancel')d.cancelWarm=true;
   if(mode==='error')throw Error('Optional link unavailable');
  }
 };
 const d={renderer,state:base,flowSource:base,canvas:{width:1920,height:1080},phase:1};
 const e=Object.assign(Object.create(PlaygroundEngine.prototype),{config:{flow:{enabled:true,singleDeck:'A'}},flow:{single:true,futureStates:()=>states},pending:{},decks:{A:d},notify(){throw Error('unexpected notice');}});
 const count=await e.warmJourney();
 assert.equal(d.warming,false);
 assert.equal(count,mode==='cancel'?-1:states.length);
 assert.deepEqual(draws,mode==='cancel'?[]:states.map(s=>s.tag));
 assert.deepEqual(requests,mode==='go'?[[0,1],[0,2],[0,3],[1,4],[2,5],[3,6],[4,7]]:[[0,1]]);
}
for(const m of ['go','error','cancel'])await rehearse(m);
console.log('Journey linking: bounded lookahead, unchanged fields and camera, ordered Full HD draws, fallback and cancellation OK.');
import {warmVeilVolume} from '../playground-flow.js?v=3946676ab150';
const veil=Object.freeze({veilAmount:.77,pVolumeContinuity:0,seed:9,filCount:18000});
const fog=Object.freeze({pVolumeContinuity:.02,pVolumeSmoke:.84,seed:4,_matrixMotion:true});
const separated=[veil,fog];
const warmed=warmVeilVolume(separated,3);
assert.equal(separated.length,2);
assert.deepEqual(warmed[2],{...veil,pVolumeContinuity:.02,pVolumeSmoke:.84,_matrixMotion:true});
assert.equal(warmVeilVolume(warmed,4),warmed);
assert.equal(warmVeilVolume(separated,2),separated);
assert.deepEqual(warmVeilVolume([veil],3),[veil]);
