import assert from 'node:assert/strict';
import {planAutoScene,visualSignature} from '../playground-flow.js';
import {normalizeFlow} from '../flow-model.js';
import {liveVariation} from '../flow-ready.js';
import {META} from '../model.js';

const f=normalizeFlow({enabled:true,mood:'organic',seed:417,step:2,variety:1});
const source=planAutoScene(f,16/9,[],1,null,new Set(),'body');
assert.equal(source.score.recipe.topology,'lobed');
const original=JSON.stringify(source);
const history=[],profiles=new Set(),gestures=new Set();
let last,repeat=0,replay=0;
const sequence=[];
for(let step=1;step<=160;step++){
 const flow={...f,step:step*3};
 const memory={variety:1,recent:history.slice(0,12)};
 const take=liveVariation(source,flow,null,memory);
 const r=visualSignature(take.score,take.state);
 assert(r.contour);
 profiles.add(r.contour);
 gestures.add(r.movement);
 sequence.push(r.contour);
 if(last?.contour===r.contour)repeat++;
 if(last?.movement===r.movement)replay++;
 const k=['stretchX','stretchY','stretchZ','hole','bendY','twist','taper','lobeAmount','pinch','waves'];
 for(const key of k){
  const [,low,high]=META[key];
  assert(take.state[key]>=low&&take.state[key]<=high,key+' '+take.state[key]);
 }
 const locked=structuredClone(source);
 locked.state.controlLocks=k;
 const other=liveVariation(locked,flow,null,memory);
 for(const key of k)assert.equal(other.state[key],source.state[key],key);
 history.unshift({medium:'cloud',movement:'drift'},{medium:'botanical',movement:'sweep'},r);
 last=r;
}
assert.equal(JSON.stringify(source),original);
assert.equal(profiles.size,5);
assert(gestures.size>=4);
assert(repeat<10&&replay<18);
for(let n=2;n<=10;n++)assert(sequence.slice(n).filter((x,i)=>x===sequence[i]).length<95);
const cells=planAutoScene({...f,step:0},16/9,[],1,null,new Set(),'body');
assert(cells.state.cellMorph>0);
const crowns=new Set();
for(let step=0;step<40;step++){
 const take=liveVariation(cells,{...f,step},null);
 crowns.add(take.score.recipe.contour);
 assert(take.state.cellCount<=cells.state.cellCount);
}
assert.equal(crowns.size,4);
console.log({profiles:[...profiles],gestures:[...gestures],repeat,replay,visits:sequence.length});
