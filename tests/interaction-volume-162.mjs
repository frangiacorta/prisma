import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newCreation} from '../creative-model.js?v=71db4f107e1f';
import {readPreset} from '../preset-files.js?v=71db4f107e1f';
import {Renderer} from '../renderer.js?v=71db4f107e1f';
import {fieldAt,Renderer as SolidRenderer} from '../solid-renderer.js?v=71db4f107e1f';
import {activeSculptPoints,bindPointSculpt,ellipsoidPoints,pointsOnly} from '../solid-forces.js?v=71db4f107e1f';
import {ParticleMedium,mediumPointBasis} from '../particle-medium.js?v=71db4f107e1f';
import {ParticleRenderer} from '../particle-renderer.js?v=71db4f107e1f';

// Accept an optional local reproduction file. The default fixture is synthetic.
const input=process.argv[2]?readPreset(readFileSync(process.argv[2],'utf8')):{
 state:{...newCreation(),pVolumeContinuity:.9,pVolumeSmoke:1,pVolumePorosity:.8,
 pVolumeTurbulence:.6,pVolumeFilaments:.4,pVolumePleat:.6,transparency:.5,
 hollow:1,wallThickness:.2,dispersion:.9,scattering:.24,translucency:.6,subsurface:.15},
 phase:1.75
};
const {state,phase}=input,original=JSON.stringify(input);
const away={id:1,enabled:true,x:10,y:0,z:0,radius:.8,strength:1.2,swirl:0};
const point={...away,x:state.scale+.15},repel={...point,strength:-3};
const changed=[[],[away],[point],[point,repel],[repel],[{...point,enabled:false}],[]];
assert.deepEqual(ellipsoidPoints(state,[away,point]),[point]);
assert.equal(pointsOnly({...state,forcePoints:[point]}),true);
for(const patch of [{dynAmount:1},{deform1Kind:1,deform1Gain:1},{fieldShift:.25},
 {forcePaths:[{enabled:true,mode:'avoid',strength:1}]},{flowWarpAmount:.35}]){
 assert.equal(pointsOnly({...state,...patch}),false);
}
const edge=[state.scale,0,0];
assert(fieldAt({...state,forcePoints:[repel]},edge)>0);
assert(fieldAt({...state,forcePoints:[point]},edge)<fieldAt({...state,forcePoints:[]},edge));

// Exercise the real render planner and shader generator without a GPU.
const runner=Object.create(Renderer.prototype);
const particle=Object.create(ParticleRenderer.prototype);
const programs=new Map(),layers=new ParticleMedium({program:(vertex,fragment)=>({fragment}),float:true});
const solid=Object.assign(Object.create(SolidRenderer.prototype),{
 gl:{getExtension:()=>true},programs,finishVariant(){},
 variant(key,code){if(!programs.has(key))programs.set(key,code);return {ready:true};}
});
const opts={preview:true,quality:'fast',liveDynamics:true};
for(const forcePoints of changed){
 const current={...state,forcePoints};
 const plan=runner.layerPlan(current,phase);
 assert(plan.fieldOnly&&plan.surface&&plan.grains&&plan.grains.pCount===0);
 assert(solid.prepare(plan.surface,phase,runner.layerOptions(plan,opts)));
 particle.configureFields(plan.grains,opts);
 if(!particle.medium)particle.medium=layers;
 assert.equal(particle.medium,layers,'adding a point invalidated the fog programs');
 layers.prepare(plan.grains,opts);
 const values={},uniform=(key,value)=>{values[key]=value;};
 const active=activeSculptPoints(current);
 bindPointSculpt({uniform1i:uniform,uniform2fv:uniform,uniform4fv:uniform},x=>x,active);
 assert.equal(values.uSculptPointCount,active.length);
 if(active.length)assert.equal(values.uSculptPoints.length,active.length*4);
}
const optical=[...programs.values()].filter(Boolean);
assert.equal(optical.length,1,'drag or switch relinked the optical shader');
assert.match(optical[0],/uSculptPointCount/);
assert.doesNotMatch(optical[0],/uSculptPathCount|uDynField/);
assert.match(optical[0],/#define TRANSMISSION_ENABLED 1/);
assert.match(optical[0],/#define VOLUME_ENABLED 1/);
assert.match(optical[0],/float chord=max\(\.00001,ellipsoidRoots/);
assert.match(optical[0],/segmentScattering\(p,ray,path,sigmaA,sigmaS\)/);
// Crossing zero removes the compositing layer but must not trigger the
// expensive multi-interface compile during interactive editing.
for(const pVolumeContinuity of [.89,.25,0])for(const forcePoints of [[],[point]]){
 const current={...state,pVolumeContinuity,forcePoints};
 const plan=runner.layerPlan(current,phase);
 assert(solid.prepare(plan?.surface??current,phase,plan?runner.layerOptions(plan,opts):opts));
}
assert.equal([...programs.values()].filter(Boolean).length,1,'changing volume recompiled the glass');
// Export and full previews keep the original interface solver.
for(const preview of [true,false]){
 programs.clear();
 const plan=runner.layerPlan({...state,forcePoints:[point]},phase);
 assert(solid.prepare(plan.surface,phase,runner.layerOptions(plan,{preview,quality:'full'})));
 const shader=[...programs.values()].find(Boolean);
 assert.doesNotMatch(shader,/float chord=max\(\.00001,ellipsoidRoots/);
 assert.match(shader,/for\(int bounce=0;bounce<int\(min\(uBudget\.y,float\(INTERFACE/);
}
assert.equal(layers.variants.size,2);
assert.match(layers.bake.fragment,/sculptMap\(world,barrier\)/);
assert.doesNotMatch(layers.march.fragment,/sculptMap/);
for(let i=0;i<24;i++){
 const s={rotateX:i*13,rotateY:-i*19,rotateZ:i*27};
 const basis=mediumPointBasis(s);
 for(let axis=0;axis<3;axis++){
  const q=basis.slice(axis*3,axis*3+3);
  for(const [a,b,angle] of [[0,1,s.rotateZ],[0,2,s.rotateY],[1,2,s.rotateX]]){
   const c=Math.cos(angle*Math.PI/180),t=Math.sin(angle*Math.PI/180);
   [q[a],q[b]]=[q[a]*c+q[b]*t,q[b]*c-q[a]*t];
  }
  assert(q.every((v,k)=>Math.abs(v-Number(axis===k))<1e-10));
 }
}
assert.equal(JSON.stringify(input),original);
console.log('PASS 162: point add/edit/disable/remove, optical reuse, volume coordinates, unchanged preset');
