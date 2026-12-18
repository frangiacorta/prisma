import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {parameterCatalog,writeParameter,readParameter} from '../playground-model.js';
import {impactScene} from '../music-impact.js';
import {directorCatalog,validateDirectorPlan} from '../director-model.js';
import {evolveScene} from '../flow-evolution.js';
import {normalizeFlow} from '../flow-model.js';
import {RULES} from '../ultra-rules.js';
import {studioContext} from '../renderer.js';
const attempts=[],softwareOrNative={};
const mockCanvas={getContext(api,opts){assert.equal(api,'webgl2');attempts.push(opts);return attempts.length===1?null:softwareOrNative}};
assert.equal(studioContext(mockCanvas),softwareOrNative);
assert.equal(attempts[0].powerPreference,'high-performance');
assert.deepEqual(attempts[1],{...attempts[0],powerPreference:'default'});
assert.equal(studioContext({getContext(){return null}}),null);
const s=newCreation(),source=JSON.stringify(s);
const slots=Object.fromEntries(parameterCatalog(s).map(e=>[e.path,e]));
assert(!s.ultra);
for(const path of ['ultra.enabled','ultra.contain','ultra.config.physics.sensor_gain']){
 assert(slots[path]);assert.notEqual(readParameter(s,path),undefined);
 assert(directorCatalog(s).parameters.some(e=>e[0]===path));
}
assert.equal(JSON.stringify(s),source);
const decks={A:{state:s},B:{state:newCreation()}};
const cue={action:'evolve',source:'A',changes:[{path:'ultra.contain',value:.43},{path:'ultra.config.physics.sensor_gain',value:1.75}],palette:[],transition:'add',direction:0,curve:'smooth',seconds:4,blend:.7,holdSeconds:8};
const scene=validateDirectorPlan(cue,decks).state;
assert(scene.ultra.enabled);assert.equal(scene.ultra.contain,.43);
assert.deepEqual(scene.ultra.config.rule,RULES[scene.ultra.name].rule);
assert.equal(scene.ultra.config.physics.sensor_gain,1.75);
assert.equal(JSON.stringify(s),source);
const bank={...scene};
assert(writeParameter(bank,slots['ultra.config.physics.sensor_gain'],3));
assert.equal(scene.ultra.config.physics.sensor_gain,1.75);
const locked={...scene,controlLocks:['ultra.bind','ultra.config.physics.sensor_gain']};
assert.equal(validateDirectorPlan({...cue,changes:[{path:'ultra.bind',value:.9}]},{...decks,A:{state:locked}}).state.ultra.bind,scene.ultra.bind);
const preset=normalizeCreation(JSON.parse(JSON.stringify(locked)));
const before=JSON.stringify(preset);
const pose={open:.3,curl:.8,split:.32,reach:1,fold:.4,drift:.38,lift:.25,articulation:{bass:.8,body:.38,air:.5,bloom:.2,tail:.45}};
const hit=impactScene(preset,pose,1,'A');
assert.notEqual(hit.ultra.contain,preset.ultra.contain);assert.equal(hit.ultra.bind,preset.ultra.bind);
const hold=structuredClone(preset);hold.ultra.freeze=12;
assert.deepEqual(impactScene(hold,pose,1,'A').ultra,hold.ultra);
for(const mode of ['single','mix']){
 const flow=normalizeFlow({enabled:true,mode,seed:42});
 const states=new Set();
 for(const t of [3,9,15,62,132,763]){
  const live=evolveScene(preset,flow,t);
  assert.equal(live.ultra.bind,preset.ultra.bind);
  assert(Number.isFinite(live.ultra.contain));states.add(live.ultra.turn);
 }
 assert(states.size>=3);
}
assert.equal(JSON.stringify(preset),before);
console.log('Scena nuova, Regia locale, banchi, vincoli, audio e Flow singolo e mix verificati.');

