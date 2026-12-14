// CPU-only integration. Both browser audio I/O and classifier replies are
// fixtures. Exercise PC packet handling, style, clock, score and single deck together.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readPreset} from '../preset-files.js?v=ddb5d2ec33e8';
import {REFERENCE_PRESETS} from '../reference-presets.js?v=ddb5d2ec33e8';
import {newCreation} from '../creative-model.js?v=ddb5d2ec33e8';
import {defaultPlayground} from '../playground-model.js?v=ddb5d2ec33e8';
import {FlowDirector} from '../playground-flow.js?v=ddb5d2ec33e8';
import {FLOW_DEPTHS} from '../flow-model.js?v=ddb5d2ec33e8';
import {listenForStyle} from '../music-listener.js?v=ddb5d2ec33e8';

let now=20,stream,node,voice;
const stub=(key,value)=>Object.defineProperty(globalThis,key,{value,configurable:true});
stub('performance',{now:()=>now});
stub('window',new EventTarget());
stub('MediaStreamTrackProcessor',undefined);
stub('navigator',{mediaDevices:{
 getUserMedia(){assert.fail('Unexpected microphone request');},
 async getDisplayMedia(o){assert.equal(o.systemAudio,'include');return stream=new Stream();}
}});
class Track extends EventTarget{
 constructor(){super();this.readyState='live';this.enabled=true;this.muted=false;}
 stop(){this.readyState='ended';}
 getSettings(){return {displaySurface:'monitor'};}
}
class Stream extends EventTarget{
 constructor(){super();this.video=new Track();this.audio=new Track();}
 getVideoTracks(){return [this.video];}
 getAudioTracks(){return [this.audio];}
 getTracks(){return [this.video,this.audio];}
}
stub('MediaStream',Stream);
stub('AudioContext',class extends EventTarget{
 constructor(){super();this.state='running';this.audioWorklet={addModule:async()=>{}};}
 get currentTime(){return now/1000;}
 async resume(){}
 async close(){this.state='closed';}
 createMediaStreamSource(){return {connect(){},disconnect(){}};}
});
stub('AudioWorkletNode',class{
 constructor(){node=this;this.generation=0;this.port={postMessage:e=>{this.generation=e.reset;},close(){}};}
 connect(){}
 disconnect(){}
 emit(meter={}){
  const t=now/1000,b=t*voice.clock/60,hit=Math.floor(b)*60/voice.clock;
  this.port.onmessage({data:{generation:this.generation,contextTime:t,t,levels:[.75,.84,.35,.2],
   last:hit,kick:hit,snare:hit-.4,hat:hit,hit:b%1<.1,density:.8,accent:.68,rise:b%1,
   bpm:voice.clock/2,confidence:.85,anchor:0,patch:new Float32Array(1),...meter}});
 }
});
// The worker is deliberately a stub, not a recognition accuracy test. The
// classifier's clock must override a half-time onset grid on both decks.
stub('Worker',class{
 postMessage({revision,t,scope}){this.onmessage({data:{revision,t,voice:{...voice,scope}}});}
 terminate(){}
});
const {startMusic,stopMusic,musicClock,musicStatus,musicFrame,musicScene,changeMusic}=await import('../pc-music.js?v=ddb5d2ec33e8');
const hard={id:'hardtek',family:'club',clock:180,energy:0,confidence:.95,anchor:0};
const psy={...hard,id:'psytrance',clock:148};
for(const id of ['A','B']){
 const scene=newCreation(),before=JSON.stringify(scene);
 const d={name:'PC',state:scene,phase:1.75,ratio:16/9};
 const config=defaultPlayground(d);
 Object.assign(config.flow,{mode:'single',singleDeck:id,style:'auto',musicAuto:true});
 config.singleScene=d;
 const e={clock:0,beats:0,config,decks:{[id]:{...d}},pending:{},job:null,mixer:{variantMix:[0,0]}};
 const director=new FlowDirector(e);
 director.start();
 const f=config.flow;
 function step(emit=true){
  const dt=.02;
  now+=dt*1000;e.clock+=dt;
  listenForStyle(director.autoMusic?f.style:false);
  if(emit)node.emit();
  const p=musicFrame();
  const clock=musicClock({bpm:120,beats:e.beats+2*dt},p,e.beats,dt,config.externalClock);
  assert(clock.beats>=e.beats);e.beats=clock.beats;e.liveBpm=clock.bpm;
  e.musicBpm=config.externalClock?0:(p?.bpm||0);
  e.phrasePulse=!config.externalClock&&director.autoMusic&&p?.active?p:null;
  director.tick(dt,p);
  const j=director.journey;
  assert(j.energy>=0&&j.energy<=1&&Number.isFinite(j.gain));
  assert(j.pose.length&&j.pose.every(Number.isFinite));
  assert(Number.isFinite(director.journeyMusic.pressure));
  const a=director.audioPulse(e.decks[id],id,config.freeze?null:p,dt);
  const scored=musicScene(scene,a?.active?a:null,false,id);
  const out=director.renderState(scored);
  assert.equal(config.mix,id==='A'?0:1);
  assert(!e.job&&!director.cycles&&director.single);
  return {p,a,scored,out};
 }
 function advance(n){let last;for(let i=0;i<n;i++)last=step();return last;}
 voice=hard;
 await startMusic();
 assert.equal(musicStatus().source,'Sistema');
 assert.equal(stream.video.readyState,'ended');
 const start=advance(125);
 assert.equal(director.style.result.source,'timbre');
 assert.equal(director.style.voice.id,hard.id);
 assert.equal(e.liveBpm,hard.clock);
 assert.notDeepEqual(start.scored,scene);
 assert(f.elapsed>0&&director.journeyMusic.pressure>0);
 const freezeAt=f.elapsed,frozenPose=[...director.journey.pose];
 config.freeze=true;advance(15);
 assert.equal(f.elapsed,freezeAt);
 assert.deepEqual([...director.journey.pose],frozenPose);
 config.freeze=false;config.externalClock=true;
 voice=psy;const changed=advance(300);
 assert.equal(e.liveBpm,120);
 assert.equal(changed.p.bpm,psy.clock);
 assert.equal(director.style.voice.id,psy.id);
 assert.notDeepEqual(start.out,changed.out);
 assert(f.elapsed>freezeAt);
 config.externalClock=false;
 f.musicAuto=false;step();
 assert(!director.style.result&&!director.style.voice);
 f.musicAuto=true;advance(20);
 assert.equal(e.liveBpm,psy.clock);
 const epoch=musicStatus().epoch;
 stream.audio.muted=true;stream.audio.dispatchEvent(new Event('mute'));
 const muted=step();
 assert(!muted.p.active&&!muted.a?.active&&!director.style.voice);
 assert.equal(muted.scored,scene);
 const mutedEvents=f.steering?.count;
 advance(220);
 assert.equal(f.steering?.count,mutedEvents);
 assert(director.journeyMusic.presence<.01,'muted track still steering the scene');
 stream.audio.muted=false;stream.audio.dispatchEvent(new Event('unmute'));
 assert(advance(10).p.active);
 assert.notEqual(musicStatus().epoch,epoch);
 stopMusic();
 const stopped=step(false);
 assert(!stopped.p&&!stopped.a&&!director.style.voice&&!director.style.result);
 assert.equal(stopped.scored,scene);
 voice=hard;
 await startMusic();
 advance(40);
 assert.equal(director.style.voice.id,hard.id);
 assert.equal(e.liveBpm,hard.clock);
 // Zero the automatic contribution, then route a manual link to the same layer.
 for(const [key] of FLOW_DEPTHS)f[key]=0;
 const zero=advance(10);
 assert.deepEqual(zero.scored,scene,'automatic sound modulation leaked');
 assert.deepEqual(zero.out,scene,'automatic journey leaked');
 changeMusic('links',[{source:'low',target:'rotateZ',amount:30,deck:id}]);
 const manual=advance(15);
 assert.notEqual(manual.out.rotateZ,scene.rotateZ);
 changeMusic('links',[]);
 stopMusic();step(false);
 listenForStyle(false);
 assert.equal(JSON.stringify(scene),before);
}

// Keep seed, BPM, style and external clock fixed. Changing the frequency
// balance and the timing of the return must change the route itself.
async function passage(resume,bass){
 const scene={name:'Bass or treble',state:newCreation(),phase:0,ratio:16/9};
 const config=defaultPlayground(scene);
 config.externalClock=true;
 Object.assign(config.flow,{mode:'single',singleDeck:'A',musicAuto:true,style:'auto',seed:912486});
 config.singleScene=scene;
 const e={clock:0,config,decks:{A:{...scene}},pending:{},job:null,mixer:{variantMix:[0,0]}};
 const director=new FlowDirector(e);
 director.start();
 voice=psy;
 await startMusic();listenForStyle('auto');
 const route=[],decisions=[];
 let count=0;
 for(let i=1;i<=500;i++){
  now+=50;const t=e.clock=i/20;
  const quiet=t>=resume-.8&&t<resume;
  const quietLevels=t<resume-.65?[.04,.02,.02,.02]:[0,0,0,0];
  const levels=quiet?quietLevels:t<resume?[.56,.36,.48,.29]:
   bass?[.89,.94,.18,.09]:[.89,.09,.18,.94];
  const hit=quiet?-2:Math.floor(t*voice.clock/60)*60/voice.clock;
  node.emit({t,levels,hit:hit>=t-.05,kick:hit,snare:hit-.4,hat:hit,last:hit,
   accent:quiet ? .02 : .82,density:quiet ? .04 : .84,drop:t>=resume?resume:-2,
   rise:quiet?0:t%1,tone:levels[3],bass:levels[1],treble:levels[3]});
  director.tick(.05,musicFrame());
  if(count!==(config.flow.steering?.count??0)){
   count=config.flow.steering.count;
   decisions.push({t,axis:config.flow.steering.last});
  }
  route.push({elapsed:config.flow.elapsed,pose:[...director.journey.voices]});
 }
 stopMusic();listenForStyle(false);
 return {route,decisions};
}
// Interpolate at the same internal times so simply moving faster along
// an identical path cannot satisfy the direction check.
function directionAt(route,t){
 const i=route.findIndex(p=>p.elapsed>=t);
 const a=route[i-1],b=route[i];
 const u=(t-a.elapsed)/(b.elapsed-a.elapsed);
 const v=a.pose.map((x,k)=>x+u*(b.pose[k]-x));
 const mag=Math.hypot(...v)||1;
 return v.map(x=>x/mag);
}
const low=await passage(10,true),high=await passage(10,false),late=await passage(16,true);
const end=Math.min(low.route.at(-1).elapsed,high.route.at(-1).elapsed);
let distance=0;
for(let t=1;t<end;t+=.25){
 const a=directionAt(low.route,t),b=directionAt(high.route,t);
 distance=Math.max(distance,Math.hypot(...a.map((v,i)=>v-b[i])));
}
assert(distance>.05,'same direction at matched internal time');
const onReturn=(passage,t)=>passage.decisions.find(x=>x.t>=t&&x.t<t+.15);
assert(onReturn(low,10)&&onReturn(high,10),'early return missed');
assert(onReturn(late,16)&&!onReturn(late,10),'late return missed');
assert.notEqual(onReturn(low,10).axis,onReturn(high,10).axis,'same gesture for treble and bass');

// Compare the full result, including tonal and procedural gesture paths.
// A target may occur in multiple rows but must have only one depth slider.
const owners=new Map();
voice=psy;
await startMusic();listenForStyle('auto');
for(const {file,slug} of [{slug:'sphere'},...REFERENCE_PRESETS]){
 const state=file?readPreset(readFileSync(new URL('../'+file,import.meta.url),'utf8')).state:newCreation();
 const deck={name:slug,state,phase:0,ratio:16/9},config=defaultPlayground(deck);
 Object.assign(config.flow,{mode:'single',singleDeck:'A',musicAuto:true,style:'auto'});
 config.singleScene=deck;
 const e={clock:0,config,decks:{A:{...deck}},pending:{},job:null,mixer:{variantMix:[0,0]}};
 const director=new FlowDirector(e);
 director.start();
 config.flow.elapsed=37;
 for(const depth of [null,...FLOW_DEPTHS.map(([key])=>key)]){
  for(const [key] of FLOW_DEPTHS)config.flow[key]=Number(depth===key);
  const changed=new Set();
  for(let i=0;i<4;i++){
   now+=40;node.emit();e.clock+=.04;
   const p=musicFrame();
   director.tick(.04,p);
   const sound=director.audioPulse(e.decks.A,'A',p,.04);
   const out=director.renderState(musicScene(state,sound,false,'A'));
   for(const [key,value] of Object.entries(out)){
    if(typeof value==='number')assert(Number.isFinite(value),slug+' · '+key);
    if(value===state[key]||JSON.stringify(value)===JSON.stringify(state[key]))continue;
    changed.add(key);
    if(!owners.has(key))owners.set(key,depth);
    assert.equal(owners.get(key),depth,slug+' · '+key);
   }
  }
  assert.equal(!!changed.size,!!depth,slug+' · '+(depth||'zero'));
 }
}
stopMusic();listenForStyle(false);
console.log('OK · Audio PC, Scena unica A/B, stile, clock, pausa, ripresa e livelli su '+(1+REFERENCE_PRESETS.length)+' scene');
