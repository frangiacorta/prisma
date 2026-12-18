import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {BIO_META,BIO_TRACKS,BIO_HELP,sources,meshConfig} from '../growth-model.js';
import {makeGrowth} from '../growth-mesh.js';
import {audioPreviewState,audioPreset,audioTargets} from '../audio-model.js';
import {sampleFrame} from '../renderer.js';
import {controlCondition} from '../control-help.js';
const state=newCreation();
const all=normalizeCreation({...state,...Object.fromEntries(sources.map(k=>[k,.7])),bioSites:3});
for(const k of Object.keys(BIO_META)){
 assert.ok(BIO_HELP[k]&&Number.isFinite(state[k]),k);
 assert.ok(!controlCondition(all,k),k);
}
for(const key of Object.keys(BIO_TRACKS)){
 assert(audioTargets().includes(key),key);
 const [,lo,hi]=BIO_META[key],s=structuredClone(all);
 s[key]=BIO_META[key][3]===1?Math.floor((lo+hi)/2):(lo+hi)/2;
 Object.assign(s.motions[key],{enabled:true,amplitude:hi-lo,cycles:1});
 const track=Array.from({length:8},(_,i)=>sampleFrame(s,Math.PI*i/4)[key]);
 assert(Math.min(...track)>=lo&&Math.max(...track)<=hi&&Math.min(...track)!==Math.max(...track),key+' '+track);
 s.audioReactive={mappings:[{target:key,amount:.75,band:'low'}]};
 assert.notEqual(audioPreviewState(s,{all:1,low:.8})[key],s[key],key);
}
assert(audioPreset('crescita',all).mappings.length>=8);
const scene=makeGrowth(meshConfig(all)),{field,vertices,indices}=scene;
assert(vertices.every(Number.isFinite)&&scene.normals.every(Number.isFinite)&&indices.every(i=>i<vertices.length/8));
assert(field.swarm.every(Number.isFinite));
const kinds=new Set();
for(let i=3;i<vertices.length;i+=8)kinds.add(vertices[i]);
assert.equal(kinds.size,8);
for(let c=0;c<2;c++){
 const mass=t=>{let total=0;for(let i=0;i<field.n**2;i++)total+=field.frames[4*(t*field.n**2+i)+c];return total};
 const initial=mass(0);
 for(let i=1;i<field.steps;i++)assert(Math.abs(mass(i)/initial-1)<1e-5);
}
console.log('PASS',Object.keys(BIO_META).length,'controls',Object.keys(BIO_TRACKS).length,'tracks and audio maps',indices.length/3,'triangles, two conserved species');