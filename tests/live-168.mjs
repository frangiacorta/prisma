import {PlaygroundEngine} from '../playground-engine.js?v=83d1e9538365';
import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js?v=83d1e9538365';
import {readPreset} from '../preset-files.js?v=83d1e9538365';
import {sampleFrame} from '../solid-renderer.js?v=83d1e9538365';
import {normalizeFlow} from '../flow-model.js?v=83d1e9538365';
import {evolveScene} from '../flow-evolution.js?v=83d1e9538365';
import {LiveTake} from '../live-take.js?v=83d1e9538365';
import {inspectImage,ArtDirection} from '../flow-vision.js?v=83d1e9538365';
import {journeyAt} from '../flow-journey.js?v=83d1e9538365';
import {sources} from '../music-matrix.js?v=83d1e9538365';
import {shellKeys} from '../phrase-shell.js?v=83d1e9538365';
import {META} from '../model.js?v=83d1e9538365';

assert.equal(typeof PlaygroundEngine.prototype.take,'function');
const base=newCreation(),snap=JSON.stringify(base);
const flow=normalizeFlow({mode:'single',enabled:true,matrix:1,intensity:.92,seed:851,flowPad:['flow.matrix','flow.speed']});
assert.equal(normalizeFlow({}).matrix,0);
assert.equal(normalizeFlow({...flow,vision:false}).vision,false);
assert.deepEqual(normalizeFlow(flow).flowPad,flow.flowPad);
const take=new LiveTake(),deck={name:'Test',lastPhase:1},spans=new Map();
const keys=['pVolumeSkin','pVolumeLattice','pVolumeDroplets','pVolumeBounce','pVolumeRoll','pVolumeViscosity','pVolumeContinuity'];
for(let i=0;i<=2400;i++){
 const t=i*.25,s=evolveScene(base,flow,t);
 for(const k of keys){
  const [,low,high]=META[k];assert(s[k]>=low&&s[k]<=high,k+' '+s[k]);
  const [a,b]=spans.get(k)||[Infinity,-Infinity];spans.set(k,[Math.min(a,s[k]),Math.max(b,s[k])]);
 }
 deck.lastScene=s;take.sample(t,deck);
}
assert.equal(JSON.stringify(base),snap);
for(const [k,[a,b]] of spans)assert.ok(b-a>.4,k);
assert(take.seconds>29&&take.seconds<=30);
assert.equal(take.frames.length,120);
const shot=readPreset(take.project(deck,16/9).doc);
assert.equal(shot.phase,1);
assert.deepEqual(shellKeys.map(k=>shot.state[k]),[...deck.lastScene._musicShell,...deck.lastScene._flowProfile,...shellKeys.slice(8).map(k=>deck.lastScene[k])]);
const {doc,lines}=take.project(deck,16/9,true),replay=readPreset(doc).state;
assert(lines>16);assert.equal(replay.duration,30);
for(const k of [...shellKeys,...keys]){
 const row=replay.motions[k];if(!row.enabled)continue;
 for(const i of [0,6,40,87,119]){
  const frame=sampleFrame(replay,row.points[i].at*2*Math.PI);
  assert.ok(Math.abs(frame[k]-take.frames[i].data[k])<1e-4,k+' wrong sample '+i);
 }
}
take.sample(601,{...deck});assert.equal(take.seconds,0);
const locked=evolveScene({...base,controlLocks:['pVolumeSkin','pVolumeLattice']},flow,23);
assert.equal(locked.pVolumeSkin,0);assert.equal(locked.pVolumeLattice,0);
const image=new Uint8Array(48*27*4),eye=new ArtDirection();
for(let i=0;i<5;i++)eye.accept(image,i*1.25);
assert.equal(eye.lastTurn,3.75);assert(eye.level>0);
// A uniform white background must stay white. Clipped subjects on
// it and a clipped foreground on black have different exposure needs.
image.fill(255);eye.accept(image,6);assert.equal(eye.level,0);
for(let i=0;i<48*27;i++)if(i%48<8||i%48>=40)image.fill(0,i*4,i*4+3);
eye.accept(image,7.25);assert(eye.level<0);
image.fill(255);
for(let i=0;i<image.length;i+=8){image[i]=image[i+1]=image[i+2]=0;}
assert(inspectImage(image).contrast>.4);
for(const k of ['percussion','melody','harmony','voiced','ambience']){
 assert(k in sources);
 const a=journeyAt(flow,40),b=journeyAt(flow,40,null,{[k]:1});
 assert.notDeepEqual([a.pose,a.hue],[b.pose,b.hue],k);
}
for(const k of [...shellKeys,...keys]){
 assert(Object.hasOwn(normalizeCreation(base).motions,k),k);
}
console.log('600 s · 2401 samples ·',lines,'tracks · image, locks, audio and recall OK');

