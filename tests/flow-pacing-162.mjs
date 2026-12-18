import assert from 'node:assert/strict';
import {FlowPacing,paceTake} from '../flow-pacing.js?v=1761fc660e50';
import {PlaygroundMixer} from '../playground-mixer.js?v=1761fc660e50';
import {transitionValue} from '../playground-model.js?v=1761fc660e50';
import {Renderer} from '../renderer.js?v=1761fc660e50';
import {newCreation} from '../creative-model.js?v=1761fc660e50';

for(const hz of [60,120,144,165,240]){
 const frame=new FlowPacing();
 let actual=0;
 for(let i=0;i<hz*2;i++){
  const t=i*1000/hz;
  actual+=Number(frame.admit(t));
  assert.equal(frame.admit(t+.01),false,'duplicate music frame');
 }
 assert(actual>=119&&actual<=180,hz+' Hz: '+actual/2);
}
for(const to of [0,1]){
 const j={start:1,from:1-to,to,seconds:1.55,curve:'smooth'};
 let prev=j.from,t=0;
 for(const dt of [...Array(95).fill(1/60),.25,.25,...Array(125).fill(1/60)]){
  t+=dt;paceTake(j,t,dt);
  const x=transitionValue(j,t);
  assert((x-prev)*(2*to-1)>=-1e-6);
  assert(Math.abs(x-prev)<.05,'large step in visible fader');
  prev=x;
 }
 assert.equal(prev,to);
 assert(j.start<1.38);
}
const pace=new FlowPacing();
const steps=[.25,...Array(110).fill(1/60)].map(dt=>pace.travel(dt,false));
assert(Math.max(...steps)<=.05);
assert(Math.abs(steps.reduce((a,b)=>a+b,0)-(.25+110/60))<1e-8);
pace.travel(.25,false);
assert.equal(pace.travel(.25,true),.25,'music and timecode remain live');
assert.equal(pace.travel(1/60,false),1/60);
const isolated=new FlowPacing();
for(let i=0;i<32;i++)isolated.sample(i*17,.017,2,17,1,0);
isolated.sample(1200,.65,2,650,1,1);
assert(isolated.cost<22&&isolated.slow===1);
const p=new FlowPacing(),e={pressure:0,mixMoving:true,flow:{phase:'transition'},decks:{A:{},B:{}},scale:1,workload:1};
for(let i=1;i<=5;i++){p.sample(i*50,.05,2,51,1,0);p.adjust(e,i*50,1);}
const reduced=e.scale;
assert(reduced<1&&e.decks.A.dirty&&e.decks.B.dirty);
for(let i=20;i<140;i++){p.sample(i*17,.017,1,34,2,0);p.adjust(e,i*17,1);}
assert.equal(e.scale,reduced,'no upscaling during transition');
e.mixMoving=false;
p.adjust(e,2500,1);
assert.equal(e.scale,1,'restore on stable hold');
let current=0,finished=0;
const deleted=[];
const m=Object.assign(Object.create(PlaygroundMixer.prototype),{gl:{
 isContextLost:()=>false,TIMEOUT_EXPIRED:0,clientWaitSync(i,flags,timeout){
  assert.equal(flags,0);assert.equal(timeout,0);return +(i<=finished);
 },
 fenceSync:()=>++current,deleteSync:i=>deleted.push(i),flush(){}
}});
assert(!m.saturated());m.markOutput();assert(!m.saturated());m.markOutput();
assert(m.saturated());finished=1;assert(!m.saturated());assert.deepEqual(deleted,[1]);
finished=2;assert(!m.saturated());assert.deepEqual(deleted,[1,2]);

const renderer=Object.create(Renderer.prototype);
const s={...newCreation(),pVolumeContinuity:.96,pVolumeSmoke:1,transparency:.52,
 forcePoints:[{enabled:true,id:1,x:.65,y:0,z:0,radius:.8,strength:-1.6,swirl:0}]};
const fast={preview:true,volumePreview:true};
const first=renderer.layerPlan(s,0,fast);
assert(first.body&&first.fieldOnly&&!first.surface&&first.grains.pVolumeContinuity===.96);
for(const opts of [{preview:false,volumePreview:true},{preview:true},undefined]){
 const plan=renderer.layerPlan(s,0,opts);
 assert(plan.surface&&plan.grains&&Math.abs(plan.layerOpacity-.04)<1e-5);
}
assert(renderer.layerPlan({...s,pVolumeContinuity:.82},0,fast).surface);
assert.equal(s.pVolumeContinuity,.96);
console.log('PASS 162: rate, GPU queue, mix in both directions, recovery and preview-only volume staging');
