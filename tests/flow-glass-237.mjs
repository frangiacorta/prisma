import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=8ebd98b0900c';
import {Renderer} from '../solid-renderer.js?v=8ebd98b0900c';
import {Renderer as Studio} from '../renderer.js?v=8ebd98b0900c';
import {FlowDirector} from '../playground-flow.js?v=8ebd98b0900c';
import {normalizeFlow} from '../flow-model.js?v=8ebd98b0900c';

// No GL or private presets. A zero crossing in the medium and a new
// surface web can both occur before the glass has finished linking.
const source={...newCreation(),transparency:.7,iridescence:.47,surfaceTexture:.34,thinFilm:.62,coat:.2,scattering:.24,dynAmount:.3,flowWarpAmount:-.3,
 deform2Kind:1,deform2Axis:1,deform2Gain:.48,finishFeedback:true,finishFeedbackMix:1,
 bioTree:1,bioCoral:.6,pCount:82000,sceneGrains:0,_musicShell:[.25,.42,.1,.03],
 _flowProfile:[.2,0,.2,0],_matrixMotion:true};
const programs=new Map(),r=Object.assign(Object.create(Renderer.prototype),{
 gl:{getExtension:()=>true},programs,hardwareInfo:()=>({name:'ANGLE Direct3D11'}),finishVariant(){},
 variant(key,code){if(!programs.has(key))programs.set(key,{code,ready:true});return programs.get(key);}
});
const studio=Object.create(Studio.prototype);
const opts={preview:true,quality:'fast',layers:true,liveDynamics:true,bodyField:true};
function prepare(diff){
 const plan=studio.layerPlan({...source,...diff},.5,opts);
 assert(plan.surface);
 r.prepare(plan.surface,.5,opts);
 return plan.surface;
}
prepare({pVolumeContinuity:.0005});
const base=programs.size;
assert(base>=2);
const bands={structWeaveNodes:.5,structWeaveCradle:.3,structWeaveMembrane:.3,structWeaveGrowth:.1};
assert.equal(prepare({})._grainIntersections,false);
prepare(bands);
assert.equal(programs.size,base,'no new link for empty grains, fog exit or bands');
assert.equal(prepare({sceneGrains:.3})._grainIntersections,true);
assert.equal(programs.size,base,'the same live kernel handles zero and nonzero grain coverage');
assert([...programs.values()].some(p=>p.code?.includes('hostRelief(at,uSurfaceSeeds.z')));
assert.equal(prepare({motions:{sceneGrains:{enabled:true,amplitude:.2,cycles:1,phase:0,curve:'sine',direction:1}}})._grainIntersections,true);
const grain=programs.size;
prepare({...bands,structShell:1,structFibres:1,structWeft:1,structWeaveBranching:1});
assert(programs.size>grain,'true branching still requires network geometry');
let resets=0;
const A={state:source,watchAt:performance.now()-15000,renderer:{gl:{isContextLost:()=>false}}};
const engine={config:{mix:0,flow:normalizeFlow({enabled:true,mode:'single',singleDeck:'A',seed:179})},
 decks:{A},recoverBank(){resets++}};
const flow=new FlowDirector(engine);
flow.steer();
assert.equal(resets,0);
assert(A.dirty&&flow.pushTime>0);
A.broken=true;flow.steer();
assert.equal(resets,1);
console.log('Glass transitions, real fibres, grain animation, steering and bank recovery passed.');
