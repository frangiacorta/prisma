import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=8ebd98b0900c';
import {ParticleRenderer} from '../particle-renderer.js?v=8ebd98b0900c';

// Model asynchronous program links without a GPU. Only the programs that
// existed at the beginning of a transition can be used by the stand-in.
const links=[],deleted=[];
const gl=new Proxy({
 LINK_STATUS:1,
 getExtension:key=>key==='KHR_parallel_shader_compile'?{COMPLETION_STATUS_KHR:2}:null,
 getParameter:()=>[1,512],
 createProgram:()=>({linked:false}),
 linkProgram:p=>links.push(p),
 getProgramParameter:(p,key)=>key===1||p.linked,
 deleteProgram:p=>deleted.push(p)
},{get:(target,key)=>target[key]??(()=>{})});
const renderer=new ParticleRenderer({getContext:()=>gl});
const base={...newCreation(),engine:'particles',grainSource:'body',_surfaceWebOnly:true};
const growth={...base,bioTree:1,bioFan:.62,bioCoral:1,bioSmoke:.63};
const web={...base,structWeaveNodes:.5};
const opts={preview:true,quality:'fast',liveDynamics:true,liveBotany:true,
 plannedAttachment:true,retainFields:true,steadyFields:true};
const pending={...opts,standIn:true};
const complete=()=>links.forEach(p=>{p.linked=true});
assert.equal(renderer.prepare(growth,0,opts),false);
complete();
assert.equal(renderer.prepare(growth,0,opts),true);
const original=renderer.surfaceWeb.garden;
const before=links.length;
for(let i=0;i<120;i++){
 assert.equal(renderer.prepare(web,i/120,opts),false);
 assert.equal(renderer.prepare(growth,i/120,pending),true,'live growth must remain drawable while web links');
 assert.equal(renderer.surfaceWeb.garden,original);
}
assert.equal(links.length,before+1,'only the new web should be linked');
assert.equal(deleted.length,0);
complete();
assert.equal(renderer.prepare(web,0,opts),true);
assert.equal(renderer.prepare(growth,0,opts),true);
assert.equal(links.length,before+1);
// Outside the live deck, unused growth resources can still retire.
assert.equal(renderer.prepare(web,0,{...opts,retainFields:false}),true);
assert.equal(deleted.filter(p=>p===original.program.program).length,1);

// Reverse handoff. A completed web must not delete an incoming garden
// while the stand-in is being drawn. It should finish linking only once.
const webLinks=links.length;
for(let i=0;i<120;i++){
 assert.equal(renderer.prepare(growth,i/120,opts),false);
 assert.equal(renderer.prepare(web,i/120,pending),true);
}
assert.equal(links.length,webLinks+1);
complete();
assert.equal(renderer.prepare(growth,0,opts),true);
const finalGarden=renderer.surfaceWeb.garden;
renderer.surfaceWeb.dispose();
assert.equal(deleted.filter(p=>p===finalGarden.program.program).length,1);
console.log('240 live stand-ins, one link in each direction and correct disposal.');
