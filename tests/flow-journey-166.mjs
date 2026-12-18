import assert from 'node:assert/strict';
import {journeyAt,journeyDepth} from '../flow-journey.js?v=1761fc660e50';
import {normalizeFlow,FLOW_DEPTHS} from '../flow-model.js?v=1761fc660e50';
import {evolveScene} from '../flow-evolution.js?v=1761fc660e50';
import {newCreation} from '../creative-model.js?v=1761fc660e50';
import {FlowDirector} from '../playground-flow.js?v=1761fc660e50';
import {defaultPlayground} from '../playground-model.js?v=1761fc660e50';
import {MusicStyle} from '../music-style.js?v=1761fc660e50';

const s=newCreation(),snapshot=JSON.stringify(s);
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const f=normalizeFlow({enabled:true,mode:'single'});
const poses=new Set(),span=Array.from({length:13},()=>[1,-1]);
for(let i=0;i<5400;i++){
 const j=journeyAt(f,i);
 assert(!('stage' in j||'label' in j||'duration' in j));
 assert(j.energy>=0&&j.energy<=1&&j.animationRate>0);
 assert.equal(j.voices.length,span.length);
 for(const [k,v] of j.voices.entries()){
  assert(Number.isFinite(v)&&Math.abs(v)<=1);
  span[k]=[Math.min(span[k][0],v),Math.max(span[k][1],v)];
 }
 assert(distance(j.voices,journeyAt(f,i+.00001).voices)<.001);
 if(i%96===1){
  poses.add(j.pose.map(n=>Math.round(n*100)).join('/'));
  const a=evolveScene(s,f,i),b=evolveScene(s,f,i+.00001);
  assert(distance(a._musicShell,b._musicShell)<.0002);
  assert(distance(a._flowProfile,b._flowProfile)<.0002);
  assert(Math.abs(a.roughness-b.roughness)<.0001);
  assert.deepEqual(a,evolveScene(s,normalizeFlow({...f,elapsed:i}),i));
 }
}
assert.equal(poses.size,57);
assert(span.every(([a,b])=>b-a>1.45));
assert.equal(JSON.stringify(s),snapshot);
const base={...f,...Object.fromEntries(FLOW_DEPTHS.map(([key])=>[key,0]))};
for(const [group] of FLOW_DEPTHS){
 const flow={...base,[group]:1};
 const row=evolveScene(s,flow,25);
 assert.notDeepEqual(row,s);
 for(const key of Object.keys(row)){
  if(JSON.stringify(row[key])===JSON.stringify(s[key]))continue;
  const path=key==='palette'?'gradientOffset':key==='lights'?'lights.1.x':key;
  assert.equal(journeyDepth(path,flow),1,group+' moved '+key);
 }
}
const config=defaultPlayground({state:s,phase:0,ratio:1}),deck={state:s,phase:0,renderer:{resetLiveDynamics(){}}};
config.flow={...f};
const engine={config,decks:{A:deck},clock:0,pending:{},job:null};
const dir=new FlowDirector(engine);dir.start();
function tick(n,p=null){for(let i=0;i<n;i++)dir.tick(.05,p);}
tick(1200);
assert(Math.abs(config.flow.elapsed-60)<1e-6);
const before=dir.journey;
const loud={active:true,signal:true,all:.95,low:.91,mid:.31,high:.7,density:.9,accent:.8,epoch:1,bpm:146};
config.freeze=true;tick(50,loud);
assert.deepEqual(before,dir.journey);
config.freeze=false;config.externalClock=true;tick(70,loud);
assert(dir.journeyMusic.pressure>.7&&dir.journeyMusic.tempo===0);
const raised=dir.journeyMusic.pressure;
tick(60,{...loud,all:.03,low:.02,high:.01,density:0,accent:0});
assert(raised-dir.journeyMusic.pressure>1);
config.externalClock=false;
tick(35,{...loud,drop:1});assert(dir.journeyMusic.tempo>0);
tick(300);assert(Math.abs(dir.journeyMusic.pressure)<.0001);
assert(!dir.journeyVoice);
const old=structuredClone(config.flow);
dir.steer();
assert.equal(config.flow.elapsed,old.elapsed);
assert.deepEqual(journeyAt(config.flow,old.elapsed),journeyAt(old,old.elapsed));
tick(24);
assert(distance(journeyAt(config.flow,config.flow.elapsed).voices,journeyAt(old,config.flow.elapsed).voices)>.07);
const restored=normalizeFlow(JSON.parse(JSON.stringify(config.flow)));
assert.deepEqual(journeyAt(restored,restored.elapsed),journeyAt(config.flow,config.flow.elapsed));
dir.next();assert.equal(config.flow.elapsed,0);assert.equal(config.flow.steering,null);
assert.equal(dir.journeyMusic.pressure,0);
assert(!engine.decks.B&&!engine.job&&!dir.cycles);
// A mix keeps drawing and editing its visible deck even when preparation
// of the other deck has not finished. A new gesture is not a cut.
config.flow.mode='mix';engine.pending.B=true;dir.phase='settle';
tick(120);const a=dir.renderState(s),start=config.flow.elapsed;
dir.steer();tick(120);
const b=dir.renderState(s);
assert(config.flow.elapsed>start&&dir.phase==='settle'&&deck.dirty);
assert(distance(a._musicShell,b._musicShell)>.04);
assert.notEqual(a.roughness,b.roughness);assert.notDeepEqual(a.palette,b.palette);
assert(!engine.job&&!engine.decks.B&&!dir.cycles);
const meter=dir.phrasing;
meter.listen(loud,.12);
assert(!meter.cue(.55,loud,config.flow,{event:0}).due);
assert(meter.cue(.55,loud,config.flow,{event:.87}).due);
assert(!meter.cue(.55,{...loud,signal:false},config.flow,{event:.87}).due);
assert(meter.cue(2,loud,config.flow,{event:0}).due);
// A fill with a weak timbre vote is not a new genre, a change of grid is.
const ear=new MusicStyle();
const listen=(id,family,clock,frames,transition=false)=>{
 for(let i=0;i<frames;i++)ear.update({...loud,timbre:{id,family,clock,transition,confidence:.9,energy:-.05}},.1);
 return ear.result.id;
};
assert.equal(listen('psytrance','club',148,260),'psytrance');
assert.equal(listen('metal','metal',0,65),'psytrance');
assert.equal(listen('hardtek','club',180,15,true),'hardtek');
console.log({minutes:90,poses:poses.size,voices:span.length,groups:FLOW_DEPTHS.length});
