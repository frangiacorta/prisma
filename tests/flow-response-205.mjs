import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js';
import {normalizeFlow} from '../flow-model.js';
import {evolveScene} from '../flow-evolution.js';
import {FlowPacing} from '../flow-pacing.js';

for(const mode of ['mix','single']){
 const f=normalizeFlow({mode,enabled:true,speed:.3,mood:'calm',variety:.939,intensity:.254,matrix:.558,seed:417});
 const s=newCreation(),source=structuredClone(s);
 const a=Array.from({length:41},(_,i)=>evolveScene(s,f,1700+i*.25*f.speed));
 for(const [key,min] of Object.entries({stretchY:.035,roughness:.13,rotateY:15,gloss:.08,pVolumeSmoke:.02,gradientAngle:20})){
  const series=a.map(o=>o[key]);
  assert(Math.max(...series)-Math.min(...series)>min,mode+' '+key);
 }
 assert(new Set(a.map(o=>o.palette.join())).size>20);
 assert.deepEqual(s,source);
 assert.deepEqual(evolveScene(s,{...f,intensity:0},1700),s);
 for(const k of ['rotateY','palette','scale','roughness','stretchY']){
  assert.deepEqual(evolveScene({...s,controlLocks:[k]},f,1700)[k],s[k]);
 }
}
const p=new FlowPacing(),deck={};
for(let i=0;i<80;i++)p.delivery(i*1000/60,deck,true,i%3===0);
assert(p.slow>=3,'20 scene uploads/sec should lower live cost even at 60 mixer fps');
p.slow=0;
for(let i=80;i<216;i++)p.delivery(i*1000/60,deck,true,i%4!==0);
assert.equal(p.slow,0);
assert(p.healthy>=2);
const e={scale:.5,workload:.6,mixMoving:false,pressure:0,flow:{phase:'hold'},decks:{A:deck}};
p.adjust(e,3650,true);
assert(e.scale>.5,'recover after sustained 45 scene uploads/sec');
p.delivery(3700,deck,false,false);
assert.equal(p.tracked,null);
console.log('Flow · Calmo a 0.3x, Mix e scena unica, vincoli e cadenza verificati');
