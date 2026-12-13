// CPU-only. No host audio devices, playback or browser are involved.
import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=d37efd845e7f';
import {FlowMusic} from '../flow-music.js?v=d37efd845e7f';
import {normalizeFlow} from '../flow-model.js?v=d37efd845e7f';
import {stepLinks,cleanLinks,sources} from '../music-matrix.js?v=d37efd845e7f';

let now=100,picker,contexts=[],nodes=[],picks=0,stops=0,starts=0;
const advance=(ms=16)=>{now+=ms;};
const define=(key,value)=>Object.defineProperty(globalThis,key,{value,configurable:true});
define('performance',{now:()=>now});
define('window',new EventTarget());
window.addEventListener('prisma-music-start',()=>starts++);
window.addEventListener('prisma-music-stop',()=>stops++);
define('navigator',{mediaDevices:{
 getUserMedia(){assert.fail('unexpected microphone request');},
 getDisplayMedia(options){
  assert.equal(options.systemAudio,'include');assert.equal(options.audio.suppressLocalAudioPlayback,false);
  picks++;return picker();
 }
}});
class Track extends EventTarget{
 constructor(kind){super();this.kind=kind;this.readyState='live';this.enabled=true;this.muted=false;}
 stop(){this.readyState='ended';}
 getSettings(){return {displaySurface:this.kind};}
 mute(muted){this.muted=muted;this.dispatchEvent(new Event(muted?'mute':'unmute'));}
 end(){this.stop();this.dispatchEvent(new Event('ended'));}
}
class Stream extends EventTarget{
 constructor(audio=true,kind='monitor'){
  super();this.video=new Track(kind);this.audio=audio?new Track('audio'):null;
 }
 getVideoTracks(){return [this.video];}
 getAudioTracks(){return this.audio?[this.audio]:[];}
 getTracks(){return [this.video,...this.getAudioTracks()];}
}
class Context extends EventTarget{
 constructor(){
  super();contexts.push(this);this.state='running';this.sampleRate=48000;
  this.audioWorklet={addModule:async()=>{}};
 }
 get currentTime(){return now/1000;}
 async resume(){}
 async close(){this.state='closed';}
 createMediaStreamSource(){return {connect(){},disconnect(){}};}
}
class Worklet{
 constructor(){
  nodes.push(this);this.generation=0;
  this.port={close:()=>{this.closed=true;},postMessage:e=>{this.generation=e.reset;}};
 }
 connect(){}
 disconnect(){}
 emit(data={}){
  const t=now/1000;
  this.port.onmessage({data:{generation:this.generation,contextTime:t,t,levels:[.81,.94,.33,.2],
   last:t,kick:t,drop:t,bpm:120,confidence:.85,anchor:t+.003,hit:true,density:.9,accent:.68,rise:.4,...data}});
 }
}
define('AudioContext',Context);define('AudioWorkletNode',Worklet);define('MediaStream',Stream);
const {startMusic,changeMusicSource,stopMusic,musicFrame,musicStatus,musicSettings,changeMusic,
 musicScene,musicActive,musicStyle,restoreMusic}=await import('../pc-music.js?v=d37efd845e7f');
const connect=async(stream=new Stream())=>{picker=async()=>stream;await startMusic();return stream;};
const status=state=>assert.equal(musicStatus().state,state);
const silent=p=>{
 assert.ok(p&&!p.active&&!p.signal&&!p.bpm&&!p.phase);
 assert.equal(p.rate,1);
 for(const key of Object.keys(sources))assert.equal(p[key],0,key+' leaked');
 for(const v of p.links)assert.equal(v.depth,0);
};
status('idle');assert.equal(picks,0);assert.equal(musicFrame(),null);
const original=await connect();
assert.equal(original.video.readyState,'ended');assert.equal(musicActive(),true);
status('silent');silent(musicFrame());const first=nodes.at(-1);
changeMusic('links',[{source:'kick',target:'rotateZ',amount:30,release:3000}]);
advance();first.emit();const p=musicFrame();
status('listening');assert.equal(p.bpm,120);assert.ok(p.phase<1&&p.phase>=0);
assert.ok(p.links[0].depth>.2&&p.active&&p.signal);
assert.equal(musicFrame(),p);
const scene=newCreation(),before=JSON.stringify(scene);
const canvas={style:{}};
musicStyle(canvas,p);assert.notEqual(canvas.style.scale,'');
assert.notDeepEqual(musicScene(scene,p),scene);assert.equal(JSON.stringify(scene),before);
const flow=new FlowMusic(),config=normalizeFlow({enabled:true,mood:'electric'});
const deck={state:scene};
assert.ok(flow.sample(deck,'A',p,1/60,config,musicSettings).active);
const epoch=p.epoch,old=first.generation;
original.audio.mute(true);status('muted');const muted=musicFrame();silent(muted);
assert.ok(muted.epoch!==epoch);
assert.equal(flow.sample(deck,'A',muted,1/60,config,musicSettings).active,false);
first.emit();advance();silent(musicFrame());original.audio.mute(false);status('silent');
first.emit({generation:old});advance();silent(musicFrame());
advance();first.emit();assert.ok(musicFrame().active);
advance(490);status('stale');silent(musicFrame());assert.ok(musicStatus().connected);
advance();first.emit({contextTime:0});silent(musicFrame());status('stale');
advance();first.emit();status('listening');assert.ok(musicFrame().active);
original.audio.enabled=false;silent(musicFrame());status('muted');
original.audio.enabled=true;silent(musicFrame());
advance();first.emit();assert.ok(musicFrame().active);
const ctx=contexts.at(-1);ctx.state='suspended';ctx.dispatchEvent(new Event('statechange'));
status('stale');silent(musicFrame());ctx.state='running';advance();first.emit();assert.ok(musicFrame().active);
changeMusic('delay',150);advance();first.emit();silent(musicFrame());
original.audio.mute(true);original.audio.mute(false);advance(200);silent(musicFrame());
advance();first.emit();advance(151);assert.ok(musicFrame().active);
changeMusic('delay',0);
const beforeSwitch=musicStatus().epoch;
picker=async()=>{throw Object.assign(Error(),{name:'NotAllowedError'});};
await changeMusicSource();assert.equal(musicStatus().epoch,beforeSwitch);assert.ok(musicStatus().active);
assert.match(musicStatus().message,/precedente/);assert.equal(original.audio.readyState,'live');
const missing=new Stream(false);picker=async()=>missing;await changeMusicSource();
assert.equal(missing.video.readyState,'ended');assert.equal(original.audio.readyState,'live');
const second=new Stream(true,'browser'),obsolete=first.port.onmessage;
picker=async()=>second;await changeMusicSource();status('silent');assert.equal(musicStatus().source,'Scheda');
assert.equal(original.audio.readyState,'ended');assert.ok(first.closed);
assert.ok(musicStatus().epoch!==beforeSwitch);assert.equal(musicStatus().message,'');
obsolete({data:{levels:[1,1,1,1],t:234}});original.audio.end();silent(musicFrame());
const current=nodes.at(-1);advance();current.emit();assert.ok(musicFrame().active);
second.audio.end();status('ended');assert.equal(musicFrame(),null);
assert.equal(musicStatus().source,'');assert.equal(musicActive(),false);
musicStyle(canvas,musicFrame());assert.equal(canvas.style.filter,'');assert.equal(canvas.style.scale,'');
assert.equal(flow.sample(deck,'A',null,1/60,config,musicSettings),null);assert.equal(flow.last,null);
let done;picker=()=>new Promise(resolve=>{done=resolve;});
const opening=startMusic();status('pending');assert.ok(musicStatus().pending);
stopMusic();status('idle');const late=new Stream();
const resumed=await connect();done(late);await opening;
assert.equal(late.audio.readyState,'ended');assert.equal(late.video.readyState,'ended');
assert.equal(resumed.audio.readyState,'live');status('silent');
const speaker=nodes.at(-1);advance();speaker.emit();assert.ok(musicFrame().active);
changeMusic('links',[{source:'low',target:'rotateZ',amount:30,release:120}]);
advance();speaker.emit();assert.ok(musicFrame().active);
for(let i=0;i<120;i++){
 advance(20);speaker.emit({levels:[0,0,0,0],kick:-2,last:-2,hit:false,drop:-10});
 const v=musicFrame();if(!i)assert.ok(v.active&&!v.signal);
}
status('silent');silent(musicFrame());
resumed.dispatchEvent(new Event('inactive'));status('ended');assert.equal(musicFrame(),null);
const denied=await connect(new Stream(false));status('error');
assert.equal(denied.video.readyState,'ended');assert.equal(musicStatus().active,false);
const direct=[];define('AudioData',class{});
define('MediaStreamTrackProcessor',class{
 constructor(){
  this.readable={getReader:()=>({read:()=>new Promise(resolve=>direct.push(resolve)),async cancel(){}})};
 }
});
const third=await connect(),fourth=new Stream();picker=async()=>fourth;await changeMusicSource();
assert.equal(third.audio.readyState,'ended');direct.shift()({done:true});await Promise.resolve();
assert.ok(musicActive());direct.shift()({done:true});await Promise.resolve();
status('ended');assert.equal(fourth.audio.readyState,'ended');
const fifth=await connect();window.dispatchEvent(new Event('pagehide'));
status('idle');assert.equal(fifth.audio.readyState,'ended');assert.ok(contexts.every(c=>c.state==='closed'));
assert.ok(nodes.every(n=>n.closed));
// Exercise the analyser fallback with a numeric buffer and no output node.
define('MediaStreamTrackProcessor',undefined);
class FallbackContext extends Context{
 constructor(){super();this.audioWorklet=null;}
 createAnalyser(){return {getFloatTimeDomainData(target){target.fill(.04);},disconnect(){}};}
}
define('AudioContext',FallbackContext);
const fallback=await connect();advance();assert.ok(musicFrame().active);
fallback.audio.mute(true);silent(musicFrame());fallback.audio.mute(false);
advance();assert.ok(musicFrame().active);
let lateResolve;picker=()=>new Promise(resolve=>{lateResolve=resolve;});
const switching=changeMusicSource();assert.ok(musicStatus().pending);
await startMusic();assert.ok(!musicStatus().pending&&musicActive());
const cancelled=new Stream();lateResolve(cancelled);await switching;
assert.equal(cancelled.audio.readyState,'ended');assert.equal(fallback.audio.readyState,'live');
stopMusic();const stopCount=stops;stopMusic();assert.equal(stops,stopCount);
assert.ok(contexts.every(c=>c.state==='closed'));
// Verify the worker resets transients before acknowledging its new generation.
let processor,reported;
define('sampleRate',48000);define('currentTime',42);
define('AudioWorkletProcessor',class{constructor(){this.port={postMessage:p=>{reported=p;}};}});
define('registerProcessor',(_,ctor)=>{processor=ctor;});
await import('../music-meter.js?cpu-test');
const worker=new processor();
worker.process([[new Float32Array(512).fill(.07)]]);assert.ok(reported.hit);
worker.port.onmessage({data:{reset:4}});
worker.process([[new Float32Array(512)]]);assert.ok(!reported.hit);
assert.equal(reported.generation,4);assert.equal(reported.contextTime,42);
assert.deepEqual(reported.levels,[0,0,0,0]);
restoreMusic({});assert.equal(musicFrame(),null);
const a=cleanLinks([{source:'kick',target:'scale',deck:'A'}]),b=cleanLinks([{source:'kick',target:'scale',deck:'B'}]);
const peak=stepLinks(a,{kick:1},16);
assert.equal(stepLinks(b,{},16,peak)[0].depth,0);
const model=new FlowMusic(),pulse={active:true,signal:true,links:[],bpm:120,epoch:18};
for(const key of Object.keys(sources))pulse[key]=.8;
const manual=stepLinks(a,pulse,18);
const automation={...musicSettings,links:a};
const twin={state:structuredClone(scene)};
let gains=[];
for(let i=0;i<17*10;i++){
 const frame={...pulse,phase:(i%10)/10,links:manual};
 const updated=model.sample(deck,'A',frame,.05,config,automation);
 model.sample(twin,'B',frame,.05,config,automation);
 assert.equal(updated.links.at(-1),manual[0]);
 assert.equal(model.beat,Math.floor(i/10)%16);
 if(i%10===8)gains.push(updated.links.find(x=>x.row.role==='motion').depth);
 assert.ok(updated.rate>1);
}
assert.ok(Math.abs(gains[4]-gains[8])>.001);
const reset=model.sample(deck,'A',{...pulse,signal:false,active:false,epoch:19},1/60,config,automation);
assert.ok(!reset.active&&reset.rate===1);assert.equal(model.beat,0);assert.equal(model.elapsed,0);
const adaptive=new FlowMusic();
const quietDeck=adaptive.state(deck,'A',config,musicSettings);
for(let i=0;i<20;i++)adaptive.sample(deck,'A',{active:true,signal:true,all:.8,low:.8},.1,config,musicSettings);
const tuned=adaptive.state(deck,'A',config,musicSettings);
assert.deepEqual(tuned.rows.map(r=>r.target),quietDeck.rows.map(r=>r.target));
assert.ok(tuned.rows.every(r=>r.role==='return'||['all','low'].includes(r.source)));
console.log('PASS PC music · lifecycle, delay, silence, stale, switch, source end, 16 beat phrasing, 2 decks, manual overrides',{picks,starts,stops});
