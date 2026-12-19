import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {flowChoice,flowTiming,flowPalette,normalizeFlow} from '../flow-model.js';
import {FlowDirector,flowScene} from '../playground-flow.js';
import {waitForFlow} from './helpers/flow-scenarios.mjs';

const moods=['calm','organic','electric'],n=15,fx=new Set(),hybrids=new Set();
let decisions=0;
for(const seed of [0,417,4294967295]){
 const openings=new Set();
 for(const mood of moods){
  const palettes=new Set(),orders=new Set(),structures=new Set();
  for(let chapter=0;chapter<8;chapter++){
   const ids=[];
   for(let j=0;j<n;j++){
    const f=normalizeFlow({seed,mood,step:chapter*n+j});
    const study=flowChoice(f),timing=flowTiming(f);
    ids.push(study.id);structures.add([study.topology,study.structure,study.detail].join('/'));assert(timing.hold>0&&timing.transition>0);
    assert.equal(flowChoice(structuredClone(f)).id,study.id);
    palettes.add(flowPalette(f).join());decisions++;
    if(chapter===0){
     const d=flowScene(f),s=normalizeCreation(d.state);
     assert.deepEqual(s.palette,flowPalette(f));
     assert(Object.values(s.motions).some(m=>m.enabled&&m.mode==='points'));
     if(d.score.effect)fx.add(d.score.effect.key);
     if(d.state.motions.sceneGrains?.enabled)hybrids.add(study.id);
     const fixed={...f,grainMix:.36,colors:'custom',palette:['#163d61','#e45783']};
     const saved=normalizeCreation(flowScene(fixed).state);assert.equal(saved.sceneGrains,.36);assert.deepEqual(saved.palette,fixed.palette);
     if(study.engine==='solid')assert(saved.pCount>0,study.id+' supplies actual grains when locked');
    }
   }
   if(chapter===0)openings.add(ids.slice(0,5).join());
   assert(new Set(ids).size>=n-2);orders.add(ids.join());
  }
  assert.equal(orders.size,8);assert(palettes.size>60);assert(structures.size>70);
 }
 assert.equal(openings.size,moods.length);
}
assert(fx.size>=7);
assert(hybrids.size>=3);
const definition=()=>({name:'Manuale',state:newCreation(),revision:0,ratio:16/9,phase:0});
const e={config:{mix:0,flow:normalizeFlow({seed:417})},ratio:16/9,decks:{A:definition(),B:definition()},pending:{A:false,B:false},generation:{A:0,B:0},job:null,
 async load(id,d){this.decks[id]={...d,state:normalizeCreation(d.state),revision:0};return true;},take(to){this.job={to,start:0};return true;},notify(){}};
const director=new FlowDirector(e);director.start();
director.tick(.03);await waitForFlow(()=>director.phase!=='loading','opening ready');assert.equal(director.phase,'ready');
director.tick(.03);assert.equal(director.phase,'transition');assert(e.config.flowMixStyle.id);
e.config.mix=1;e.job=null;director.tick(.03);assert.equal(e.config.flow.step,1);
const d=e.decks.B,original=[...d.state.palette];
const originalLights=d.state.lights.map(lamp=>lamp.color);
assert.equal(originalLights.length,3);
e.config.flow.paused=true;e.config.flow.colors='custom';e.config.flow.palette=['#010203','#abcdef'];
for(let i=0;i<200;i++){d.phase+=.01;director.tick(.025);}
assert.deepEqual(d.state.palette,e.config.flow.palette);
assert.notEqual(d.state.lights[2].color,originalLights[2]);
e.config.flow.colors='auto';for(let i=0;i<200;i++)director.tick(.025);
assert.deepEqual(d.state.lights.map(lamp=>lamp.color),originalLights);
assert.deepEqual(d.state.palette,original);assert.equal(e.config.flow.step,1);
assert.deepEqual(normalizeFlow(JSON.parse(JSON.stringify(e.config.flow))).mixHistory,e.config.flow.mixHistory);
director.next();director.tick(.03);await waitForFlow(()=>director.phase!=='loading','next deck ready');director.tick(.03);
assert.equal(director.phase,'transition');
e.config.flow.seed=93;e.config.flow.step=0;e.config.mix=0;e.job=null;director.tick(.03);
assert.equal(e.config.flow.step,0,'a new sequence requested during a transition starts with its opening');
director.stop();assert(!e.config.flowMixStyle);
director.start();let finishLoad;
e.load=()=>new Promise(resolve=>{finishLoad=resolve;});director.tick(.03);assert.equal(director.phase,'loading');
await waitForFlow(()=>finishLoad,'load callback');
const generation=e.generation.B;director.stop();finishLoad(false);await new Promise(r=>setTimeout(r,0));
assert.equal(director.phase,'idle');assert.equal(e.generation.B,generation+1);
console.log({decisions,moods:moods.length,activeEffects:fx.size,livePaletteAndHold:'passed'});
