import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=8ebd98b0900c';
import {ParticleRenderer} from '../particle-renderer.js?v=8ebd98b0900c';
import {Renderer} from '../renderer.js?v=8ebd98b0900c';
import {LayeredVeils} from '../layered-veils.js?v=8ebd98b0900c';
import {LivingStructures} from '../living-structures.js?v=8ebd98b0900c';
import {SurfaceWeb} from '../surface-web.js?v=8ebd98b0900c';
import {BotanicalWebAnchors} from '../botanical-web-anchors.js?v=8ebd98b0900c';
import {readyGarden,releaseGarden} from '../growth-pass.js?v=8ebd98b0900c';

// Keep the real layer plan, pose sampler, attachment and field selection.
// Only stub the graphics commands and the worker producing the mesh.
const gl=new Proxy({isContextLost:()=>false},{get:(target,key)=>target[key]??(()=>{})});
// Seed 417 goes from Treccia to a veil on a guided living membrane.
{
 const programs=[],owner={gl,program(){const p={program:{}};programs.push(p);return p;},
  settings(p){assert(p.program);},tex(){},u(){},loc(){},guides:{paths:[]}};
 const veil=Object.assign(Object.create(LayeredVeils.prototype),{owner,common:''});
 const scene={...newCreation(),pLiving:4,pVeilFromForm:1,pVeilSourceKind:4,pVeilMorph:.4,
  pThreadOpacity:.5,pSkin:.3,dynAmount:.6};
 for(const [mode,strength,need] of [['follow',2.99,false],['follow',3,true],['avoid',1.2,false],['avoid',1.21,true]]){
  scene.forcePaths=[{mode,strength,enabled:true}];
  const required=veil.sourcePrograms(scene);
  assert.equal(required.length,need?2:1,mode+' '+strength);
  assert(required.every(p=>p?.program));
 }
 assert.equal(programs.length,2);
 assert.equal(veil.sourceLiving.skin,undefined);
 assert.equal(veil.sourcePrograms({...scene,_veilSource:scene,pVeilMorph:1,pVeilMemory:0}).length,0);
 const living=veil.sourceLiving;
 let reads=0;
 living.capturePositions=()=>{reads++;return new Float32Array(living.topology.columns*living.topology.rows*3);};
 const free={...scene,pElastic:0,pBend:0,pSelfContact:0,pVolumeHold:0};
 living.prepare(free);assert.equal(reads,0);
 living.prepare({...free,pElastic:.35});assert.equal(reads,1);
 living.prepare({...free,seed:77});assert.equal(reads,1);
 living.prepare({...free,seed:77,pSelfContact:.2});assert.equal(reads,2);
 const direct=new LivingStructures(owner,'');
 direct.topology={rows:2,columns:3};
 direct.capturePositions(scene,0,true);direct.capturePositions(scene,1,true);
 assert.equal(programs.length,4,'a direct source also allocates the guide pass once');
}
// The off-air buffer belongs to a single candidate. A fence retry on
// that same candidate cannot submit the pass again or re-read the GPU.
{
 const web=Object.create(SurfaceWeb.prototype),plant=Object.create(BotanicalWebAnchors.prototype);
 const coords=new Float32Array(16),other=new Float32Array(8);
 web.positions={};plant.output={};plant.owner={};
 const beforeRead=()=>assert.fail('duplicate read');
 beforeRead.captured=new Map([[web.positions,coords],[plant.output,other]]);
 assert.equal(web.sample({},0,true,false,true,beforeRead),coords);
 assert.equal(plant.sample({},0,[],{rest:true,beforeRead}),other);
}
const source={...newCreation(),sceneGrains:.6,finishEnabled:false,focusBlur:0,pTrailOpacity:0};
const opts={preview:true,quality:'fast',liveDynamics:true,retainFields:true,reuseLivePlan:true};
let samples=0,checks=0,ready=true;
const program={ready:true};
const particles=Object.assign(Object.create(ParticleRenderer.prototype),{
 gl,blur:program,compose:program,program:()=>program,grainProgram:()=>program,targets:[{},{},{}],
 guides:{update(){}},geometry(){},resize(){},pollGpuTime(){},drawGeometry(){},bind(){},tex(){},u(){},
 frameState(...args){samples++;return superFrame.apply(this,args);},
 prepareFrame(...args){checks++;return ready&&superPrepare.apply(this,args);}
});
const {frameState:superFrame,prepareFrame:superPrepare}=ParticleRenderer.prototype;
const solid={prepare:()=>true,draw:()=>true};
let attach=true;
const renderer=Object.assign(Object.create(Renderer.prototype),{
 context:gl,freePair(){},needsCooperative:()=>false,pollGpuTime(){},fence(){},
 physicalState:s=>s,prepareFilaments:()=>true,bodySamples:{ready:()=>true},
 select:s=>s.engine==='particles'?particles:solid,
 compositeFrame:plan=>({solid,surface:plan.surface,studioLayer:{attachment:attach?{}:null}}),
 applyFocus(){},finishPreview(){}
});
const draw=(s=source,p=.1,o=opts)=>renderer.draw(s,p,1920,1080,o);
assert(renderer.prepare(source,.1,opts));
assert(draw());
assert.deepEqual([samples,checks],[1,1]);
assert.equal(particles.linkRestState.pOpacity,source.pOpacity*.6);
assert(draw());
assert.deepEqual([samples,checks],[3,3],'a draw without a prepared plan must start fresh');
for(const mismatch of ['attachment','fields','tone','phase']){
 const state=mismatch==='tone'?{...source,finishTone:false}:source;
 const before=samples;
 assert(renderer.prepare(state,.1,opts));
 if(mismatch==='attachment')attach=false;
 if(mismatch==='fields')particles.fieldProgramKey='different';
 assert(draw(state,mismatch==='phase'?.2:.1));
 assert.equal(samples-before,mismatch==='phase'?3:2,mismatch);
 assert.equal(checks,samples);
 attach=true;
}
ready=false;
assert.equal(renderer.prepare(source,.1,opts),false);
assert.equal(draw(),false);
assert.equal(renderer.preparedLive,null);
ready=true;
const cloud={...source,engine:'particles',grainSource:'cloud'};
const before=samples;
assert(particles.draw(cloud,.1,1920,1080,{...opts,deferCompletion:true}));
assert.deepEqual([samples,checks],[before+1,before+1],'direct preview samples once');
assert(particles.draw(cloud,.1,1920,1080,{deferCompletion:true}));
assert.deepEqual([samples,checks],[before+2,before+1],'export keeps its independent sample');

const previous=globalThis.Worker;
let jobs=0,stops=0,worker;
globalThis.Worker=class {
 constructor(){worker=this;}
 postMessage(){jobs++;}
 terminate(){stops++;}
};
try{
 const tree={...source,bioTree:.9};
 assert.equal(readyGarden(gl,tree),false);
 worker.onmessage({data:{vertices:new Float32Array(24)}});
 for(let i=0;i<5;i++){
  assert(renderer.prepare(source,i,opts));
  assert(draw(source,i));
  assert(readyGarden(gl,tree),'a neutral live frame must retain the previous growth');
 }
 assert.deepEqual([jobs,stops],[1,0]);
 assert(draw(source,0,{...opts,retainFields:false}));
 assert.equal(stops,1,'outside the live handoff, release the dormant garden');
}finally{
 releaseGarden(gl);
 if(previous===undefined)delete globalThis.Worker;else globalThis.Worker=previous;
}
console.log('PASS one-use grain poses, variant changes, export and growth worker retention');
