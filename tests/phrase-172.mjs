import assert from 'node:assert/strict';
import {PhraseMemory} from '../music-structure.js?v=8748ac58ef28';
import {ArtDirection,inspectImage} from '../flow-vision.js?v=8748ac58ef28';
import {newCreation} from '../creative-model.js?v=8748ac58ef28';
import {evolveScene} from '../flow-evolution.js?v=8748ac58ef28';
import {journeyAt} from '../flow-journey.js?v=8748ac58ef28';
import {normalizeFlow} from '../flow-model.js?v=8748ac58ef28';
const m=new PhraseMemory();
let good=0;
for(let i=0;i<128;i++){
 m.feed(i/2,120,i%8<4?.9:.2,{},0);
 if(i>48&&i%4===3){
  assert(i%8===3?m.rest>.7&&m.lift===0:m.lift>.7&&m.rest===0);
  good++;
 }
}
m.feed(64,0,0,{},0);assert.equal(m.rest+m.lift,0);
const p=new Uint8Array(48*27*4),eye=new ArtDirection();
for(let i=0;i<27*48;i++){
 const x=i%48;
 if(x<12||x>39)continue;
 p.fill(x<25?44:208,i*4,i*4+3);
}
const bias=inspectImage(p).bias;
assert(bias>.35);
for(let t=0;t<3;t++)eye.accept(p,t);
assert(eye.fillSide<-.35);
const s=newCreation(),flow=normalizeFlow({enabled:true,seed:27,intensity:.8});
const ride=journeyAt(flow,22);
assert.notDeepEqual(ride.pose,journeyAt(flow,22,null,{barLift:1}).pose);
const base=evolveScene(s,flow,22,null,ride);
const side=evolveScene(s,flow,22,null,{...ride,fillSide:eye.fillSide});
assert(side.lights[0].power>base.lights[0].power);
assert(side.lights[1].power<base.lights[1].power);
assert.deepEqual(evolveScene(s,{...flow,lightDepth:0},22,null,{...ride,fillSide:eye.fillSide}).lights,s.lights);
console.log({good,bias,adjustment:eye.fillSide});
