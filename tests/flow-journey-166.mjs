import assert from 'node:assert/strict';
import {journeyAt,journeyDepth} from '../flow-journey.js?v=bc5108ad1e9b';
import {normalizeFlow,FLOW_DEPTHS} from '../flow-model.js?v=bc5108ad1e9b';
import {evolveScene} from '../flow-evolution.js?v=bc5108ad1e9b';
import {newCreation} from '../creative-model.js?v=bc5108ad1e9b';
import {FlowDirector} from '../playground-flow.js?v=bc5108ad1e9b';
import {defaultPlayground} from '../playground-model.js?v=bc5108ad1e9b';
import {MusicStyle} from '../music-style.js?v=bc5108ad1e9b';

const s=newCreation(),snapshot=JSON.stringify(s);
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const f=normalizeFlow({enabled:true,mode:'single'});
const seen=new Set(),lengths=new Set();
let boundaries=0,poses=new Set(),echo=0,crest=0;
for(let i=0;i<60;i++){
 const j=journeyAt(f,i*96+40);
 assert.equal(j.index,i);
 assert.equal(j.movement,Math.floor(i/4));
 assert(j.duration>=78&&j.duration<=114);
 lengths.add(Math.floor(j.duration));
 const at=u=>journeyAt(f,j.start+u*j.duration);
 let old=-1,original;
 for(let k=0;k<200;k++){
  const t=k/200,here=at(t);
  seen.add(here.label);
  assert(here.energy>=0&&here.energy<=1&&here.animationRate>0);
  if(k&&here.stage!==old){
   // Locate the exact phrase boundary independently of the score grid.
   let lo=t-.005,hi=t;
   for(let q=0;q<28;q++){
    const m=.5*(lo+hi);
    if(at(m).stage===old)lo=m;else hi=m;
   }
   assert(distance(at(lo).pose,at(hi).pose)<.00001);
   assert(Math.abs(at(lo).hue-at(hi).hue)<.00001);
   if(here.stage===1)original=at(hi).pose;
   if(here.stage===5)crest+=distance(original,at(hi).pose);
   if(here.stage===7)echo+=distance(original,at(hi).pose);
   boundaries++;
  }
  old=here.stage;
 }
 const a=evolveScene(s,f,j.start+j.duration-.00001);
 const b=evolveScene(s,f,j.start+j.duration+.00001);
 assert(distance(a._musicShell,b._musicShell)<.0002);
 assert(distance(a._flowProfile,b._flowProfile)<.0002);
 assert(Math.abs(a.roughness-b.roughness)<.0001);
 assert(at(.001).energy<.09&&at(.685).energy>.89);
 poses.add(at(.66).pose.map(n=>Math.round(n*100)).join('/'));
 const seek=j.start+.412*j.duration,scene=evolveScene(s,f,seek);
 assert.deepEqual(scene,evolveScene(s,normalizeFlow({...f,elapsed:seek}),seek));
}
assert(crest>4*echo&&crest>50);
assert.equal(boundaries,420);assert.equal(seen.size,8);assert.equal(poses.size,60);
assert(lengths.size>=12);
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
dir.next();assert.equal(dir.journey.index,0);assert.equal(dir.journey.progress,0);
assert.equal(dir.journeyMusic.pressure,0);
assert(!engine.decks.B&&!engine.job&&!dir.cycles);
// A fill with a weak timbre vote is not a new genre, a change of grid is.
const ear=new MusicStyle();
const listen=(id,family,clock,frames,transition=false)=>{
 for(let i=0;i<frames;i++)ear.update({...loud,timbre:{id,family,clock,transition,confidence:.9,energy:-.05}},.1);
 return ear.result.id;
};
assert.equal(listen('psytrance','club',148,260),'psytrance');
assert.equal(listen('metal','metal',0,65),'psytrance');
assert.equal(listen('hardtek','club',180,15,true),'hardtek');
console.log({cycles:poses.size,boundaries,labels:seen.size,durations:lengths.size,groups:FLOW_DEPTHS.length});
