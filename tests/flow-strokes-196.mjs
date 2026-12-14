import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=8fe2b23e1cdc';
import {FlowDirector} from '../playground-flow.js?v=8fe2b23e1cdc';
import {musicScene} from '../pc-music.js?v=8fe2b23e1cdc';
import {shellVectors} from '../phrase-shell.js?v=8fe2b23e1cdc';

const keys=['shellRays','shellPleat','shellRibbon','shellSweep'];
function take(pattern,config={},patch={}){
 const f=new FlowDirector({config:{flow:{mode:'single',enabled:true,musicAuto:true,matrix:0,turnDepth:0,
  finishDepth:0,colorDepth:0,lightDepth:0,seed:417,intensity:.7,...config}}});
 const d={state:{...newCreation(),...patch},name:'Test',phase:0,ratio:1};
 f.engine.decks={A:d};
 const frames=[];
 for(let i=0;i<384;i++){
  const beat=i%64,hit=pattern.includes(beat),kick=+hit;
  const p={active:true,signal:true,bpm:120,low:.1+.9*kick,bassLine:kick,drums:kick,high:.4,mid:.4,
   onset:kick,kick,snare:0,hat:0,harmonic:.45,cymbals:.14,all:.3+.3*kick,energy:.5,beat:hit};
  const dt=1/32;
  f.advanceJourney(dt,p);
  const pulse=f.audioPulse(d,'A',p,dt);
  const s=f.renderState(musicScene(d.state,pulse,false,'A'),d);
  if(config.mode!=='mix')for(const k of ['rotateX','rotateY','rotateZ'])assert.equal(s[k],d.state[k],k);
  for(const k of patch.controlLocks||[])assert.equal(s[k],d.state[k],k);
  const vectors=shellVectors(s).flat();
  assert(vectors.length===12&&vectors.every(Number.isFinite));
  frames.push(keys.map(k=>s[k]));
 }
 for(let i=0;i<100;i++)f.advanceJourney(.04,null);
 assert.equal(f.journeyMusic.hand,null);
 assert.deepEqual(d.state,{...newCreation(),...patch});
 return frames;
}
const regular=[0,16,32,48],broken=[0,6,26,52];
const a=take(regular),b=take(broken);
assert.deepEqual(a,take(regular));
const read=(a,b)=>keys.map((k,i)=>{
 const values=a.map(f=>f[i]);
 const span=Math.max(...values)-Math.min(...values);
 const drift=a.reduce((n,f,j)=>n+Math.abs(f[i]-b[j][i]),0)/a.length;
 assert(span>.15&&drift>.02,JSON.stringify({k,span,drift}));
 return [k,+span.toFixed(3),+drift.toFixed(3)];
});
console.log({single:read(a,b),mix:read(take(regular,{mode:'mix'}),take(broken,{mode:'mix'}))});
for(const f of [{shapeDepth:0},{intensity:0}])
 assert(take(regular,f).flat().every(x=>x===0),JSON.stringify(f));
// Muting the music must isolate the audio input without freezing Flow.
const autonomous=take(regular,{musicAuto:false});
assert.deepEqual(autonomous,take(broken,{musicAuto:false}));
assert.deepEqual(autonomous,take([],{musicAuto:false}));
assert(autonomous.some(row=>row.some((v,i)=>Math.abs(v-autonomous[0][i])>.15)));
assert.notDeepEqual(autonomous,a);
take(regular,{}, {controlLocks:keys,shellRays:.2,shellPleat:-.1,shellRibbon:.6,shellSweep:.34});

// The first generated take has to wait for a real full-size cue just as
// the later ones do. A manual cut and a stalled driver have escape paths.
function firstCue(){
 const state=newCreation(),e={clock:4,decks:{A:{state},B:{state,generated:true}},pending:{},
  config:{mix:0,autoQuality:true,flow:{mode:'mix',enabled:true}},take(){this.taken=true;return false}};
 const f=new FlowDirector(e);
 f.modulate=f.advanceJourney=()=>{};
 f.phase='ready';f.progress=2;f.destination='B';
 f.bank.status='ready';f.bankKey=[f.settings.cameraMode,f.settings.grainMix].join('/');
 const t=f.settings;
 f.plan=[t.seed,t.step,t.grainMix,t.mood,t.variety,t.cameraMode].join('/');
 return {f,e};
}
for(const method of ['manual','timeout','stable']){
 const {f,e}=firstCue();
 f.tick(.03,null);
 assert(!e.taken&&e.decks.B.waitSince===4);
 f.recordStall(.22);
 if(method==='timeout')e.clock+=1.61;
 if(method==='manual')f.nextRequested=true;
 if(method==='stable'){
  e.decks.B.cued=true;
  f.tick(.03,null);
  assert(!e.taken);
  e.clock+=.5;
 }
 f.tick(.03,null);
 assert(e.taken,method);
}
