import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=3946676ab150';
import {ParticleRenderer} from '../particle-renderer.js?v=3946676ab150';
import {Renderer} from '../renderer.js?v=3946676ab150';
import {readyGarden,releaseGarden} from '../growth-pass.js?v=3946676ab150';

// Keep the real layer plan, pose sampler, attachment and field selection.
// Only stub the graphics commands and the worker producing the mesh.
const gl=new Proxy({isContextLost:()=>false},{get:(target,key)=>target[key]??(()=>{})});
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
