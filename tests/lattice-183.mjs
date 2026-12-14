import assert from 'node:assert/strict';
import {DynamicsSolver,recordLattice,recoverLattice} from '../dynamics.js?v=b0291345b2a4';
import {PerformanceTake,openTake} from '../performance-take.js?v=b0291345b2a4';
import {newCreation} from '../creative-model.js?v=b0291345b2a4';

const s={...newCreation(),dynAmount:.76,dynWind:1.75,dynTurbulence:.45,dynFloor:1,dynGravity:1.22};
const tape=new PerformanceTake(),ratio=16/9;
let frames=0,coords=0;
for(const extent of [1.01,2.4,3.8,4.27]){
 const solver=new DynamicsSolver({...s,dynExtent:extent,positionX:-.3,positionY:.1});
 for(let i=0;i<15;i++){
  const t=(i+1)*.063;solver.advance(t);
  const x=solver.frame(t,.76),grid=recordLattice(x);
  assert.strictEqual(grid,recordLattice(x));
  const y=recoverLattice(JSON.parse(JSON.stringify(grid)));
  assert.deepEqual(y,x);frames++;coords+=x.data.length;
  assert.throws(()=>recoverLattice({...grid,xyz:'abc'}));
  assert.throws(()=>recoverLattice({...grid,extent:Infinity}));
  const deck={name:'A',ratio,phase:0,lastScene:s,presentedDynamics:x,presentedImage:{w:640,h:360,n:i,dt:.02,budget:.83}};
  tape.sample(frames*.08,{A:deck},{mix:0},{},[1,1],{w:640,h:360,dt:.02});
 }
}
const doc=tape.document(ratio);
assert(!openTake(doc).temporal(12));
for(const [k,v] of [['w',99999],['dt',-1],['n',2.1],['budget',200]]){
 const file=structuredClone(doc);
 file.frames[0].A.image[k]=v;
 assert.throws(()=>openTake(file));
}
console.log({frames,coords});
