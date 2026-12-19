import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=aade9976d11e';
import {sources,patches,cleanLinks,stepLinks,applyLinks,linkShape,linkTargets} from '../music-matrix.js?v=aade9976d11e';
import {PulseMeter} from '../music-meter.js?v=aade9976d11e';
import {normalizeMusic} from '../pc-music.js?v=aade9976d11e';
import {readPreset,presetDocument} from '../preset-files.js?v=aade9976d11e';
import {planAutoScene,visualSignature} from '../playground-flow.js?v=aade9976d11e';
import {normalizeFlow} from '../flow-model.js?v=aade9976d11e';
import {META} from '../model.js?v=aade9976d11e';
import {sliderTransfer} from '../parameter-scales.js?v=aade9976d11e';
import {parameterUnits} from '../parameter-units.js?v=aade9976d11e';
import {routeValue} from '../parameter-routing.js?v=aade9976d11e';
import {colonyDefaults} from '../ultra.js?v=aade9976d11e';

const s={...newCreation(),ultra:colonyDefaults({enabled:true})},source=JSON.stringify(s),catalog=linkTargets([s]);
assert.ok(Object.keys(sources).length>=30);
for(const source of ['bassLine','harmonic','drums','cymbals','barLift','barRest','anticipation','releaseCue']){
 const rows=cleanLinks([{source,target:'twist',amount:100}]);
 assert.equal(rows[0]?.source,source);
 assert.ok(stepLinks(rows,{[source]:1},50)[0].value>0,source);
}
assert.ok(catalog.length>620);
for(const t of catalog){
 const results=[-100,100].map(amount=>{
  const rows=cleanLinks([{target:t.path,source:'low',amount,deck:'B'}]);
  assert.equal(rows.length,1,t.path);
  const links=stepLinks(rows,{low:1},17);
  assert.equal(applyLinks(s,links,'A'),s);
  const out=applyLinks(s,links,'B');
  if(/^finish.*Mix$/.test(t.path)&&out[t.path.slice(0,-3)]===false)return 0;
  return routeValue(out,t);
 });
 assert.ok(results[0]<results[1],t.path+' '+results.join(' '));
}
assert.equal(JSON.stringify(s),source);
for(const rows of Object.values(patches)){
 assert.equal(cleanLinks(rows).length,rows.length);
 for(const row of cleanLinks(rows)){
  assert.equal(linkShape(row,0),0);assert.equal(linkShape(row,1),1);
  const pulse=stepLinks([row],{[row.source]:1},50);
  assert.ok(pulse[0].value>0);
  assert.ok(stepLinks([row],{},40,pulse)[0].value<pulse[0].value);
 }
}
const echo=cleanLinks(patches['Eco cromatica']);
assert.equal(applyLinks(s,stepLinks(echo,{rise:.7},40),'A').finishFeedback,false);
assert.equal(applyLinks(s,stepLinks(echo,{low:.7},40),'A').finishFeedback,true);
assert.deepEqual(cleanLinks([{target:'__proto__',source:'kick'},{target:'volume',source:'constructor'},null]),[]);
const pcMusic=normalizeMusic({strength:145,quick:false,followSections:true,links:Array(42).fill({target:'volume',source:'kick',amount:-30,threshold:20})});
assert.equal(pcMusic.links.length,32);
const doc=readPreset(JSON.stringify(presetDocument({name:'Audio',state:s,pcMusic,openIn:'playground'})));
assert.deepEqual(doc.pcMusic,pcMusic);assert.equal(doc.openIn,'playground');
const meter=new PulseMeter(48000);
function sound(blocks,ratio){
 let result;
 for(let b=0;b<blocks;b++){
  const left=Float32Array.from({length:128},(_,i)=>ratio===0?0:Math.sin(.032*(128*b+i))*.38);
  result=meter.block([left,left.map(x=>ratio*x)])||result;
 }
 return result;
}
assert.ok(sound(250,1).space===0);
sound(240,0);
const surge=sound(155,-1);
assert.ok(surge.space>.96&&surge.drop>1&&surge.rise>0);
const tops=new Set();
for(let step=0;step<40;step++){
 const f=normalizeFlow({step,seed:709});
 const x=planAutoScene(f,16/9,[],1,{accent:.6,density:.4});
 tops.add(x.score.recipe.topology);
 assert.equal(planAutoScene(f,16/9,[],1,{accent:.6,density:.4}).name,x.name);
}
assert.ok(tops.size>=6);
// History is part of the decision on stage. A time-saving fallback must
// not collapse a long automatic session to one family of scenes.
for(const seed of [417,12]){
 let history=[],consecutive=0;
 const families=new Set(),topologies=new Set();
 for(let step=0;step<40;step++){
  const scene=planAutoScene(normalizeFlow({seed,step}),16/9,history,0);
  const a=visualSignature(scene.score,scene.state);
  if(history[0]?.topology===a.topology)consecutive++;
  families.add(a.medium);topologies.add(a.topology);
  history=[a,...history.slice(0,3)];
 }
 console.log({seed,topologies:topologies.size,families:families.size,consecutive});
 assert.equal(families.size,3);assert.ok(topologies.size>=9);assert.ok(consecutive<=4);
}
let count=0;
for(const [k,m] of Object.entries(META)){
 const [,lo,hi,step]=m;
 if(!(hi>lo&&step>0))continue;
 const transfer=sliderTransfer(k,lo,hi,step,parameterUnits(k,m).kind);
 let previous=-Infinity;
 for(let i=0;i<=200;i++){
  const v=transfer.fromFraction(i/200);
  assert.ok(v>=previous&&Number.isFinite(v),k);previous=v;
 }
 if(transfer.bipolar)assert.ok(Math.abs(transfer.toFraction(0)-.5)<1e-6,k);
 count++;
}
console.log({catalog:catalog.length,signals:Object.keys(sources).length,scales:count,topologies:tops.size});
