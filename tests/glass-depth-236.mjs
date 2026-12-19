// Guard variant caching when the same glass body gains a field, animated
// deformations or a collider. No private projects or graphics context needed.
import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=8ebd98b0900c';
import {Renderer} from '../solid-renderer.js?v=8ebd98b0900c';
const source={...newCreation(),transparency:.67,scattering:.31,subsurface:.13,
 pVolumeContinuity:.8,flowWarpAmount:-.3,dynAmount:.28,deform2Kind:1,deform2Axis:1,
 deform2Gain:.36,twist:.2,metal:.34,coat:.1,thinFilm:.61,iridescence:.4};
const opts={preview:true,quality:'fast',layers:true,liveDynamics:true};
const variants=(name)=>{
 const programs=new Map(),r=Object.assign(Object.create(Renderer.prototype),{
  gl:{getExtension:()=>true},programs,hardwareInfo:()=>({name}),finishVariant(){},
  variant(key,code){if(!programs.has(key))programs.set(key,{code,ready:true});return programs.get(key);}
 });
 return (diff={},options={})=>{
  const before=programs.size;r.prepare({...source,...diff},.5,{...opts,...options});
  return [...programs.values()].slice(before).find(v=>v.code?.includes('uStudioOpacity'));
 };
};
const windows=variants('ANGLE Direct3D11'),ordinary=variants('WebGL2 Metal');
const grid=windows();
assert.ok(grid?.hardwareDepth);
assert.match(grid.code,/gl_FragDepth=hit\?z:1\.;/);
assert.doesNotMatch(grid.code,/out vec4 studioDepth;/);
assert.match(grid.code,/int code=1,axis=code%3/);
assert.match(grid.code,/float dynamicsBarrier\(vec3 p\)\{return -1e6;/);
assert.equal(windows({deform2Gain:.66,dynAmount:.72}),undefined);
assert.equal(windows({flowWarpAmount:-.7}),undefined);
assert.match(windows({deform2Axis:2}).code,/int code=2,axis=code%3/);
assert.match(windows({deform1Kind:2}).code,/int code=int\(row.x/);
assert.match(windows({dynObstacle:1}).code,/float obstacle=uDynContact/);
assert.match(windows({forcePoints:[{enabled:true,x:0,y:0,z:0,radius:.4,strength:1}]}).code,/delta\+=v\*power/);
assert.match(windows({flowWarpAmount:0}).code,/if\(sculptActive\(\)\)/);
assert.match(ordinary().code,/out vec4 studioDepth;/);
assert.match(variants('ANGLE Direct3D11')({deform1Kind:.5,deform1Gain:.48}).code,/int code=int\(row.x/);
assert.match(variants('ANGLE Direct3D11')({motions:{deform1Kind:{enabled:true}}}).code,/int code=int\(row.x/);
const hybrid=variants('ANGLE Direct3D11');
const cell={transparency:0,cellMorph:0,_flowProfile:[.07,0,0,0],pVolumeContinuity:0};
const mono=hybrid(cell,{layers:false});
assert.ok(mono?.hardwareDepth);
assert.equal(hybrid(cell),undefined,'no relink on first layered cell');
const focus=windows({},{focusDepthOnly:true});
assert.ok(focus&&!focus.hardwareDepth);
console.log('Optics, stage reuse, contact, forces, depth and portable fallback verified.');
