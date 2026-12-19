import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {normalizeFlow} from '../../flow-model.js?v=8ebd98b0900c';
import {planAutoScene,visualSignature} from '../../playground-flow.js?v=8ebd98b0900c';

// livePlan yields between candidates once it spends 5 ms on a slice. Wait for
// the event rather than guessing how many event-loop turns the machine needs.
export async function waitForFlow(condition,label){
 const until=performance.now()+4000;
 while(!condition()){
  assert(performance.now()<until,'Flow did not reach '+label);
  await delay(2);
 }
}

// flowChoice describes one candidate. The actual set is picked by rankScenes
// with the ten preceding visual signatures, the same history held by FlowDirector.
export function plannedSequence(count){
 const recent=[],sequence=[];
 for(let step=0;step<count;step++){
  const scene=planAutoScene(normalizeFlow({step}),16/9,recent);
  const signature=visualSignature(scene.score,scene.state);
  sequence.push(signature);
  recent.unshift(signature);
  recent.splice(10);
 }
 return sequence;
}
