import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {BIO_META,sources} from '../growth-model.js';
import {normalizePlayground,defaultPlayground,parameterCatalog,modTarget} from '../playground-model.js';
import {flowModulationAllowed,flowControlAllowed} from '../playground-signals.js';
import {PlaygroundEngine} from '../playground-engine.js';
import {flowScene,openingSculpture} from '../playground-flow.js';
import {normalizeFlow} from '../flow-model.js';
import {directorCatalog,validateDirectorPlan} from '../director-model.js';
import {prepareDirector} from '../director-request.js';
const state=newCreation(),keys=Object.keys(BIO_META);
const original=defaultPlayground({state,name:'Cubo',ratio:16/9,phase:0});
original.flow.enabled=true;
original.flow.growth='bioSmoke';
original.lfos.sine.enabled=true;
const targets=['A','B'].flatMap(id=>keys.map(k=>'param:'+id+':'+k));
original.modulations=targets.map(target=>({target,source:'sine',depth:1,rate:.25}));
original.sequence={...original.sequence,enabled:true,target:'param:A:bioLayers',depth:1,steps:[true],tracks:[]};
const config=normalizePlayground(JSON.parse(JSON.stringify(original)));
assert.equal(config.flow.growth,'bioSmoke');
assert.deepEqual(config.modulations.map(m=>m.target),targets);
assert.equal(config.sequence.target,'param:A:bioLayers');
assert(!modTarget('param:A:bioMissing'));
const engine=Object.assign(Object.create(PlaygroundEngine.prototype),{config,clock:1,lfoTurns:{sine:.25,triangle:0},beats:0});
const values=engine.modulations();
assert(values['param:A:bioLayers']>1);
for(const id of ['A','B']){
 const base=normalizeCreation({...state,sceneGrains:id==='A'?0:1,baseForm:2});
 const deck={state:base,catalog:parameterCatalog(base)},before=JSON.stringify(base);
 for(const k of keys){
  const key='param:'+id+':'+k;
  assert(flowControlAllowed(key)&&flowModulationAllowed(key)&&values[key]>0,key);
  const [,lo,hi]=BIO_META[k],entry=deck.catalog.find(e=>e.path===k);
  assert.equal(entry.group,'growth');
  for(const delta of [-1,1]){
   const out=engine.modulatedDeck(id,deck,{[key]:delta},{});
   assert.equal(out[k],delta>0?hi:lo,k);
   assert.equal(engine.modulatedDeck(id==='A'?'B':'A',deck,{[key]:delta},{})[k],base[k]);
  }
 }
 assert.equal(before,JSON.stringify(base));
}
for(const k of sources){
 const f=normalizeFlow({seed:89,growth:k});
 for(const scene of [flowScene(f),openingSculpture(f)])assert(scene.state[k]>.6,k);
}
const decks={A:{state},B:{state:normalizeCreation({...state,sceneGrains:1})}};
const frame='data:image/jpeg;base64,'+Buffer.from([255,216,...Array(101).fill(0),255,217]).toString('base64');
const {prompt}=prepareDirector({decks,brief:'',memory:'',frames:[frame,frame]});
const cap=directorCatalog(state);
const changes=[];
for(const k of keys){
 assert(prompt.includes(k)&&cap.tracks[k],k);
 const [,lo,hi,step]=BIO_META[k];
 changes.push({path:k,value:step===1?Math.floor((lo+hi)/2):.5},{path:'motions.'+k+'.enabled',value:true},{path:'motions.'+k+'.amplitude',value:step===1?1:.1});
}
const plan={action:'evolve',changes,palette:[],transition:'fade',direction:1,curve:'smooth',seconds:4,blend:.7,holdSeconds:12};
for(const source of ['A','B','sphere','particles']){
 const result=validateDirectorPlan({...plan,source},decks);
 assert.equal(result.changes.length,78,source);
 for(const k of keys)assert(result.state.motions[k].enabled,k);
}
console.log('PASS',targets.length,'A/B destinations, LFO, sequencer, Flow, director (4 bases), prompt',prompt.length);
