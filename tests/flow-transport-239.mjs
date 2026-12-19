// Exercise the real fader, job clock, save path, automatic planner and
// scene evolution. Only GPU preparation and frame presentation are stubbed.
import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=3946676ab150';
import {PlaygroundEngine} from '../playground-engine.js?v=3946676ab150';
import {FlowDirector} from '../playground-flow.js?v=3946676ab150';
import {defaultPlayground,normalizePlayground,transitionValue} from '../playground-model.js?v=3946676ab150';
import {waitForFlow} from './helpers/flow-scenarios.mjs';

const source=id=>({state:{...newCreation(),seed:id==='A'?415:921},ratio:16/9,name:id,phase:id==='A'?.25:1.75,playing:true});
const deck=scene=>({...scene,revision:0,frames:1,cued:true,renderer:{resetLiveDynamics(){}}});
function mixer(saved){
 const config=saved||defaultPlayground(source('A'));
 if(!saved){
  Object.assign(config,{decks:{A:source('A'),B:source('B')},quantize:false,duration:1,unit:'seconds',transition:'ink'});
  Object.assign(config.flow,{mode:'single',enabled:true,seed:403,elapsed:12,vision:false});
 }
 const e=Object.assign(Object.create(PlaygroundEngine.prototype),{
  config,clock:0,ratio:16/9,job:null,generation:{A:0,B:0},pending:{A:false,B:false},
  decks:{A:deck(config.decks.A),B:deck(config.decks.B)},notify(){},
  async load(id,scene){this.decks[id]=deck(scene);return true;}
 });
 e.flow=new FlowDirector(e);e.flow.start();
 return e;
}
function advance(e,frames=1){
 for(let i=0;i<frames;i++){
  e.clock+=1/60;
  e.flow.tick(1/60,null);
  if(e.mixMoving){
   e.config.mix=transitionValue(e.job,e.clock);
   if(e.clock>=e.job.start+e.job.seconds){e.config.mix=e.job.to;e.job=null;}
  }
 }
}
const e=mixer(),f=e.flow,c=e.config;
const frame=id=>f.renderState(e.decks[id].state,e.decks[id]);
advance(e,90);
assert(f.single&&f.sceneHeld&&!f.manualBlending);
assert.equal(e.job,null);
const t=c.flow.elapsed;
e.pending.A=true;advance(e,12);e.pending.A=false;
assert(c.flow.elapsed>t,'a live replacement must not freeze the old deck');
const original=frame('A'),time=c.flow.elapsed,angle=e.decks.A.phase;
f.setEvolutionHold(true);
advance(e,60);
assert.deepEqual(frame('A'),original);
assert.equal(c.flow.elapsed,time);
assert(e.decks.A.playing&&!c.flow.paused&&!c.freeze);
assert(f.manualTake('B'));
assert(f.manualBlending&&!f.single&&f.sceneHeld);
assert.equal(c.flowMixStyle.id,'ink');
assert.equal(e.job.from,0);
assert.deepEqual(frame('A'),original);
advance(e,21);
const here=c.mix,style=c.flowMixStyle;
assert(here>0&&here<1);
assert(f.manualTake('A'));
assert.equal(c.mix,here);assert.equal(e.job.from,here);
assert.equal(c.flowMixStyle,style);
assert(f.manualMix(.4));
assert.equal(e.job,null);
advance(e,96);
assert.equal(c.mix,.4);assert.equal(c.flow.elapsed,time);
const copy=mixer(normalizePlayground(JSON.parse(JSON.stringify(e.snapshot()))));
assert(copy.flow.manualBlending&&copy.flow.evolutionHeld);
assert.equal(copy.config.mix,.4);
assert.equal(copy.decks.A.name,'A');assert.equal(copy.decks.B.name,'B');
advance(copy,60);assert.equal(copy.config.mix,.4);
const b=e.decks.B;
b.broken=true;assert(!f.manualTake('B'));b.broken=false;
e.pending.B=true;assert(!f.manualMix(.8));assert(!f.manualTake('B',true));assert.equal(c.mix,.4);
assert(f.manualTake('A',true));
assert(f.single&&f.evolutionHeld);assert.equal(c.mix,0);assert.equal(e.decks.A.phase,angle);
e.pending.B=false;
assert(!f.manualTake('C'));assert(!f.manualMix(NaN));
f.setEvolutionHold(false);
assert(f.manualTake('B'));advance(e,90);
assert.equal(c.mix,1);assert(f.single);assert.equal(c.flow.singleDeck,'B');
assert.equal(e.decks.B,b);assert.equal(b.phase,1.75);assert(c.flow.elapsed>time);
const beforeAuto=frame('B');
f.setSceneHold(false);
assert(!f.sceneHeld);assert.deepEqual(frame('B'),beforeAuto);
f.setEvolutionHold(true);
const still=c.flow.elapsed;
advance(e);await waitForFlow(()=>f.phase==='ready','first automatic cue');
f.next();advance(e);assert.equal(f.phase,'transition');
const incoming=e.decks.A;
advance(e,5);const during=c.mix,job=e.job;
assert(during>0&&during<1);
f.setSceneHold(true);assert.equal(c.mix,during);assert.equal(e.job,job);
advance(e,480);
assert(f.single&&f.sceneHeld&&f.evolutionHeld);
assert.equal(c.mix,0);assert.equal(e.decks.A,incoming);
assert.equal(c.flow.step,1,'an automatic draw taken over by hand must be consumed');
assert.equal(c.flow.elapsed,still);
f.setSceneHold(false);
advance(e);await waitForFlow(()=>f.phase==='ready','resumed automatic cue');
f.next();advance(e);assert.equal(f.phase,'transition');
for(let i=0;e.job&&i<900;i++)advance(e);
assert(!e.job);
const atEnd=frame('B');
advance(e);
assert.equal(f.cycles,1);
assert.deepEqual(frame('B'),atEnd);
assert.equal(c.flow.elapsed,still);
f.setSceneHold(true);
assert.equal(c.flow.deckSteps.B,c.flow.step-1);
const resumed=mixer(normalizePlayground(JSON.parse(JSON.stringify(e.snapshot()))));
assert.equal(resumed.flow.evolutionSettings(resumed.decks.B).step,c.flow.step-1);
f.steer();advance(e);
assert(!f.evolutionHeld&&c.flow.elapsed>still&&f.single);

// Cancel only the director's outstanding request: a stale completion
// cannot start a second take over the newly cued manual scene.
const queued=mixer();
let complete;
queued.decks.B=null;
queued.load=(id,scene)=>new Promise(resolve=>{
 assert.equal(id,'B');assert(scene.score,'skip the unused default bank');
 queued.pending.B=true;complete=resolve;
});
queued.flow.setSceneHold(false);advance(queued);
await waitForFlow(()=>complete,'deferred automatic preparation');
queued.flow.setSceneHold(true);
assert(!queued.pending.B);assert.equal(queued.generation.B,1);
queued.decks.B=deck({...source('B'),name:'B manuale'});
complete(true);await Promise.resolve();
assert(queued.flow.manualTake('B'));advance(queued,90);
assert(queued.flow.single&&queued.config.flow.singleDeck==='B');
assert.equal(queued.decks.B.name,'B manuale');
// Evolution hold must not clear the music mappings, including mid-fade.
const music=mixer(),signal={active:true,signal:true,all:.86,low:1,kick:.9,bassLine:.94,onset:.76,
 energy:.71,mid:.73,high:.35,bpm:121,phase:.6,accent:.8};
music.flow.setEvolutionHold(true);
assert(music.flow.manualMix(.56));
const locked=music.config.flow.elapsed;
for(const id of ['A','B']){
 const packet=music.flow.audioPulse(music.decks[id],id,signal,1/60);
 assert(packet.active&&packet.links.some(v=>Math.abs(v.depth)>1e-5),id);
}
music.flow.tick(.1,signal);
assert.equal(music.config.flow.elapsed,locked);
const waiting=mixer();
waiting.flow.setSceneHold(false);advance(waiting);
await waitForFlow(()=>waiting.flow.phase==='ready','queued transition');
waiting.flow.next();advance(waiting);
assert(waiting.job&&waiting.config.mix===0);
waiting.flow.setSceneHold(true);advance(waiting,120);
assert.equal(waiting.job,null);assert.equal(waiting.config.mix,0);
assert.equal(waiting.config.flow.step,0);
assert(waiting.flow.manualTake('B',true));
assert.equal(waiting.config.flow.step,1);
assert(waiting.flow.manualTake('A',true)&&waiting.flow.manualTake('B',true));
assert.equal(waiting.config.flow.step,1,'a second visit must not consume the next draw');

// Resume must retry a failed automatic cue, even without a mode change.
const retry=mixer();
retry.flow.setSceneHold(false);
retry.flow.setEvolutionHold(true);
retry.config.flow.backgroundLock=true;
retry.flow.phase='error';retry.flow.error='interrupted';retry.config.flow.paused=true;
assert(retry.flow.resumeAuto());
assert(!retry.flow.sceneHeld&&!retry.flow.evolutionHeld&&!retry.config.flow.paused);
assert(retry.config.flow.backgroundLock);
assert.equal(retry.flow.error,'');
advance(retry);
await waitForFlow(()=>retry.flow.phase==='ready','retry failed automatic cue');
advance(retry);
assert(retry.job&&retry.flow.phase==='transition');

// Replacing the hidden bank cannot move the visible restart point.
const reset=mixer();
await reset.load('A',{...source('A'),phase:4.7});
reset.flow.manualLoaded('A');
await reset.load('B',{...source('B'),phase:.38});
reset.flow.manualLoaded('B');
const hot=reset.decks.A;
hot.phase=5.1;hot.warming=true;hot.cancelWarm=false;
reset.flow.next();
assert(hot.cancelWarm,'restart must cancel a rehearsal using the old scene time');
assert.equal(hot.phase,4.7);
assert.equal(reset.config.flow.elapsed,0);
console.log('PASS · continuous evolution, independent scene/evolution locks, A/B cuts, reversal, partial fader recall, pending guards, automatic resume and cancelled preparation');
const split=mixer();
assert(split.flow.manualMix(.29));
const seedBefore=split.config.flow.seed;
split.flow.next();advance(split,80);
assert.equal(split.config.mix,1);assert.equal(split.config.flow.seed,seedBefore);
assert(split.flow.single&&split.config.flow.singleDeck==='B');
assert(split.flow.manualTake('A'));advance(split,6);
split.flow.next();advance(split,80);
assert(split.flow.single&&split.config.mix===0);
