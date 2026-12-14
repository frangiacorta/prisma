import assert from 'node:assert/strict';
import {liveChoice,liveVariation} from '../flow-ready.js?v=5122460bb209';
import {planAutoScene,visualSignature} from '../playground-flow.js?v=5122460bb209';
import {normalizeFlow} from '../flow-model.js?v=5122460bb209';
import {ArtDirection} from '../flow-vision.js?v=5122460bb209';
const recipe={medium:'cloud'};
const recent=[{medium:'cloud',contour:'orbit',movement:'pull'}];
const memory={recent,variety:1,vision:new ArtDirection()};
assert.equal(liveChoice(['orbit','sheet'],0,'contour',recipe,memory),'sheet');
assert.equal(liveChoice(['orbit','sheet'],0,'contour',recipe,{...memory,variety:0}),'orbit');
assert.equal(liveChoice(['orbit','sheet'],0,'contour',recipe,null),'orbit');
assert.equal(liveChoice(['orbit','sheet'],.68,'contour',recipe,{recent:[recipe],variety:1,vision:{penalty:r=>r.contour==='sheet'?1:0}}),'orbit');
const seen=[];
for(const mood of ['organic','calm','electric','atmosphere']){
 const base=normalizeFlow({enabled:true,mood,seed:417+97*seen.length,variety:1});
 let scene;
 for(let step=0;step<40;step++){
  scene=planAutoScene({...base,step,mood:'organic'},16/9,[],1,null,new Set(),'botanical');
  if(scene.score.recipe.medium==='botanical')break;
 }
 assert.equal(scene.score.recipe.medium,'botanical');
 const original=JSON.stringify(scene);
 const history=[],plain=[];
 for(let step=1;step<=64;step++){
  const flow={...base,step};
  const old=liveVariation(scene,flow,null);
  const take=liveVariation(scene,flow,null,{...memory,recent:history.slice(0,10)});
  assert.equal(old.state.seed,take.state.seed);
  assert.deepEqual(old.state.palette,take.state.palette);
  plain.unshift(visualSignature(old.score,old.state));
  history.unshift(visualSignature(take.score,take.state));
 }
 const repeated=(list,key)=>list.slice(1).filter((r,i)=>r[key]===list[i][key]).length;
 const sequence=history.map(r=>r.contour);
 for(let n=2;n<=6;n++){
  const echoes=sequence.slice(n).filter((a,i)=>sequence[i]===a).length;
  assert(echoes<.8*(sequence.length-n),mood+' periodic '+n+' '+echoes);
 }
 for(const key of ['movement','contour']){
  const before=repeated(plain,key),after=repeated(history,key);
  assert(after<before,mood+' '+key);seen.push({mood,key,before,after});
 }
 const voice=liveVariation(scene,{...base,step:11,musicVoice:{phrase:'breath'}},null,{...memory,recent:history});
 assert.equal(voice.score.recipe.movement,'breath');
 assert.equal(JSON.stringify(scene),original);
}
console.table(seen);
