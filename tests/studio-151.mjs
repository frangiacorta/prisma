import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=56856eb9f2f4';
import {defaultPlayground,normalizePlayground} from '../playground-model.js?v=56856eb9f2f4';
import {readPerformance,recallMemory,advanceMemory,updateSignals,resetSignals,liveSignal,liveClock} from '../performance-state.js?v=56856eb9f2f4';
import {planAutoScene} from '../playground-flow.js?v=56856eb9f2f4';
import {gpuDeadline} from '../render-guard.js?v=56856eb9f2f4';
import {controlCondition,conditionActivation} from '../control-help.js?v=56856eb9f2f4';
import {mutationBetween} from '../playground-performance.js?v=56856eb9f2f4';
const state=newCreation(),snapshot={name:'Test',state,ratio:16/9,phase:0},initial=defaultPlayground(snapshot);
initial.macros[0].value=.9;initial.liveFx.output.glitch=.8;initial.memories[1]=readPerformance(initial);initial.macros[0].value=.1;initial.liveFx.output.glitch=0;
initial.modulations.push({source:'td16',target:'mix',depth:-.4,low:.8,high:.2,smooth:true});
initial.alphaOutput=true;initial.variationAmount=.8;
const c=normalizePlayground(JSON.parse(JSON.stringify(initial)));assert.equal(c.alphaOutput,true);assert.equal(c.variationAmount,.8);assert.equal(c.modulations.at(-1).depth,-.4);
const e={config:c,beats:0,macro:(i,v)=>c.macros[i].value=v,refresh(){},notify(){}};
assert(recallMemory(e,1));e.beats=1;advanceMemory(e);assert.equal(c.macros[0].value,.5);assert.equal(c.liveFx.output.glitch,.4);
e.beats=2;advanceMemory(e);assert.equal(c.liveFx.output.glitch,.8);assert.equal(c.macros[0].value,.9);assert.equal(e.memory,null);
c.memoryLocks[0]=true;c.macros[0].value=.2;assert(recallMemory(e,1));e.beats=5;advanceMemory(e);assert.equal(c.macros[0].value,.2);
updateSignals({td16:1,tdTempo:165});assert(Math.abs(liveSignal(c.modulations.at(-1))-.2)<1e-6);assert.equal(liveSignal({source:'tdTempo'}),.5);assert.equal(liveClock({...c,externalClock:true},0,1).beats,2.75);
assert.equal(liveClock({...c,externalClock:true},0,1,performance.now()+800).bpm,c.bpm);
resetSignals();assert.equal(liveSignal(c.modulations.at(-1)),null);
let now=0;const deadline=gpuDeadline(200,()=>now);now=85;assert(!deadline());now+=400000;assert(!deadline());now+=120;assert(deadline());
for(const key of ['pSizeVar','pGroupSpacing','pTrailWidth','fieldRadius','structSpiral']){
 const message=controlCondition(state,key);assert(message,key);const patch=conditionActivation(state,key);assert(patch,key);assert(!controlCondition({...state,...patch},key),key);
}
for(const type of ['shape','material','color','motion','all']){
 const v=mutationBetween(state,401,type,.8);console.log(type,v.numbers.length);assert(v.numbers.length||v.palette);
}
const recent=[],all=new Set();
for(let step=0;step<24;step++){
 const f={...c.flow,seed:417,step},a=planAutoScene(f,16/9,recent);assert.equal(a.state.seed,planAutoScene(f,16/9,recent).state.seed);
 recent.unshift(a.score.recipe);recent.splice(4);all.add(a.score.recipe.id);
}
assert(all.size>=18);console.log('PASS',all.size,'recipes, memories, signal limits, conditions, mutations, suspension');
