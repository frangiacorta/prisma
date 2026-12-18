import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js?v=90919c9b7dae';
import {presetDocument,readPreset} from '../preset-files.js?v=90919c9b7dae';
import {changeStrokes,spatialDeformWorld,spatialDeformLocal,normalizeStrokes,strokeIssue} from '../spatial-deformation.js?v=90919c9b7dae';
import {pickLocal} from '../scene-pick.js?v=90919c9b7dae';
import {PerformanceTake,openTake} from '../performance-take.js?v=90919c9b7dae';
import {flowWarpBound,flowWarpSlope} from '../flow-warp.js?v=90919c9b7dae';
const s=Object.assign(newCreation(),{rotateX:22,rotateY:18,rotateZ:-30,scale:1.75,positionX:-.3,positionY:.18});
const deck={lastScene:s,name:'Test',phase:.25,ratio:1};
const tape=new PerformanceTake();
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const samples=Array.from({length:640},(_,i)=>[Math.cos(i*.37),Math.sin(i*.19),Math.cos(i*.39)]);
for(let i=0;i<8;i++){
 Object.assign(s,{fieldX:Math.sin(i)*.45,fieldY:Math.cos(i)*.65,fieldZ:.03*i,fieldAngle:i*43-154,
  fieldTilt:60*Math.cos(i),fieldRadius:.65+.5*Math.cos(.16*i),fieldTwist:i%2?40:-70,fieldShift:i%2?-.4:.63});
 assert(!strokeIssue(s));
 const prior=[flowWarpBound(s),flowWarpSlope(s)];
 const initial=samples.map(p=>spatialDeformWorld(p,s));
 assert(changeStrokes(s,'pin'));assert.equal(s.fieldShift,0);assert.equal(s.fieldTwist,0);
 assert.deepEqual([flowWarpBound(s),flowWarpSlope(s)],prior);
 const saved=readPreset(JSON.stringify(presetDocument({name:'Test',state:s,ratio:1,phase:.25}))).state;
 assert.deepEqual(saved.fieldStrokes,s.fieldStrokes);
 for(let j=0;j<samples.length;j++){
  const p=samples[j],q=spatialDeformWorld(p,saved);
  assert(dist(q,initial[j])<1e-8);
  assert(dist(spatialDeformWorld(q,saved,true),p)<1e-8);
  assert(dist(pickLocal(s,q),pickLocal(s,q,false))<1e-8);
 }
 tape.sample(i,{A:deck,B:deck},{mix:.5},{},[1,1]);
}
assert(!changeStrokes(s,'pin'));assert.equal(s.fieldStrokes.length,8);
const file=openTake(JSON.parse(JSON.stringify(tape.document(1))));
for(const [i,f] of file.frames.entries())assert.equal(file.state(f.A).state.fieldStrokes.length,i+1);
const copy=structuredClone(s);
assert(changeStrokes(s,'edit'));assert.equal(s.fieldStrokes.length,7);
for(const p of samples)assert(dist(spatialDeformLocal(p,copy),spatialDeformLocal(p,s))<1e-8);
assert(changeStrokes(s,'pin'));assert(changeStrokes(s,'toggle',1));
const fewer=structuredClone(s);assert(changeStrokes(fewer,'delete',1));
for(const p of samples)assert(dist(spatialDeformLocal(p,fewer),spatialDeformLocal(p,s))<1e-8);
assert.deepEqual(normalizeStrokes([false,null,{}, {fieldShift:Infinity}]),[]);
assert.equal(normalizeCreation({...s,fieldStrokes:Array(400).fill({fieldShift:100})}).fieldStrokes.length,8);
console.log('5120 stacked points, local picks, stored gestures, A/B recall, inverse transforms OK');
