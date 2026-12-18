import assert from 'node:assert/strict';
import {FlowCamera,passageLens} from '../flow-camera.js';
import {normalizeFlow} from '../flow-model.js';
import {FlowDirector} from '../playground-flow.js';
import {newCreation} from '../creative-model.js';
import {activeVolumeTravel} from '../volume-camera.js';

const source={state:newCreation()},shot={passage:'smoke',seed:71421};
const manualDeck={state:{...newCreation(),pVolumeDolly:.35}},takeover=new FlowCamera();
takeover.enter(manualDeck,null);
takeover.advance(1,{hold:7,transition:3});
const view={...manualDeck.state,flowCameraDepth:takeover.depth(manualDeck),flowCameraOrigin:takeover.routes.get(manualDeck).manualOrigin};
assert.equal(activeVolumeTravel(view),view.flowCameraDepth);
assert(Math.abs(activeVolumeTravel({...view,pVolumeDolly:.6})-view.flowCameraDepth-.25)<1e-8);
assert.equal(activeVolumeTravel({...view,pVolumeDolly:2,flowCameraDepth:1}),2);
function path(fps){
 const camera=new FlowCamera();camera.enter(source,shot);
 for(let i=0;i<fps*10;i++)camera.advance(1/fps,{hold:7,transition:3});
 for(let i=0;i<fps*5;i++)camera.advance(1/fps,{hold:3,transition:2});
 return [camera.distance,camera.depth(source)];
}
assert(path(30).every((v,i)=>Math.abs(v-path(120)[i])<1e-10));
assert(path(30)[1]>1,'the camera enters the illuminated smoke');
const waiting=new FlowCamera(),timing={hold:7,transition:3};
waiting.enter(source,shot);waiting.advance(10,timing);
const expectedTurn=waiting.depth(source);
waiting.advance(12,timing);
assert(waiting.depth(source)>expectedTurn&&waiting.depth(source)<passageLens(shot).limit,
 'the outgoing view keeps moving while the next shader prepares');
const deck=()=>({state:newCreation(),name:'Manuale',revision:0,ratio:1,phase:0});
const e={
 config:{mix:0,flow:normalizeFlow({cameraMode:'forward',seed:417,speed:3})},
 decks:{A:deck(),B:deck()},pending:{A:false,B:false},generation:{A:0,B:0},job:null,
 async load(id,definition){this.decks[id]={...definition,revision:0};return true;},notify(){},
 take(to){this.job={to,from:this.config.mix,start:clock,seconds:this.config.duration};return true;}
};
const director=new FlowDirector(e),dt=1/30,oldPos=new WeakMap(),firstStates=new Map();
let clock=0,previousDistance=0,forwardTakes=0,dualFrames=0,interiors=0,held=false;
director.start();
async function frame(){
 clock+=dt;director.tick(dt);
 if(e.job){
  const t=Math.max(0,Math.min(1,(clock-e.job.start)/e.job.seconds));
  e.config.mix=e.job.from+(e.job.to-e.job.from)*t;
  if(t===1)e.job=null;
 }
 // Candidate planning yields to the browser between expensive choices.
 // A microtask-only fake clock otherwise starves its timer indefinitely.
 if(director.phase==='loading')await new Promise(r=>setTimeout(r,10));
 else await Promise.resolve();
}
while(director.cycles<14){
 await frame();
 assert(director.status().distance>previousDistance);previousDistance=director.status().distance;
 for(const d of Object.values(e.decks)){
  const z=director.cameraDepth(d);
  if(z==null)continue;
  if(oldPos.has(d)){assert(z>=oldPos.get(d),'each visible lens keeps advancing');}
  oldPos.set(d,z);if(z>1)interiors++;
  if(d.score&&!firstStates.has(d)){
   const lens=passageLens(d.score.recipe);
   assert(Math.abs(z-lens.entry)<1e-8,'off-air preparation consumed camera travel');
   firstStates.set(d,z);forwardTakes++;
  }
 }
 if(e.job&&e.config.mix>.05&&e.config.mix<.95){
  assert.equal(e.config.flowMixStyle.id,'passage');
  for(const d of Object.values(e.decks))assert(director.cameraDepth(d)!=null);
  dualFrames++;
  if(!held){
   e.config.flow.paused=true;const before=[e.config.mix,director.status().distance,...Object.values(e.decks).map(d=>director.cameraDepth(d))];
   for(let i=0;i<60;i++)await frame();
   const after=[e.config.mix,director.status().distance,...Object.values(e.decks).map(d=>director.cameraDepth(d))];
   assert(after.every((x,i)=>Math.abs(x-before[i])<1e-10),'holding a take must hold both cameras and the mix');
   e.config.flow.paused=false;held=true;
  }
 }
 assert(clock<300);
}
assert.equal(forwardTakes,14);assert(dualFrames>80&&interiors>20);
assert(Object.values(e.decks).every(d=>!('flowCameraDepth' in d.state)),'render-only overrides leaked into scenes');
director.stop();assert(Object.values(e.decks).every(d=>director.cameraDepth(d)===null));

// Standard Flow takes manual control of a lens only when the recipe includes
// a macro passage. Other camera phrases retain their original framing.
e.config.flow=normalizeFlow({cameraMode:'auto',seed:417,speed:3});director.start();
let macro=0,studio=0;
const endCycle=director.cycles+26;
while(director.cycles<endCycle){
 const before=director.cycles;await frame();
 if(director.cycles===before)continue;
 const d=e.decks[e.config.mix<.5?'A':'B'];
 if(d.score.recipe.passage){assert(director.cameraDepth(d)>0);macro++;}
 else{assert.equal(director.cameraDepth(d),null);studio++;}
}
assert(macro>0&&studio>0);
console.log({forwardTakes,dualFrames,interiors,normalTakes:{macro,studio},held});
