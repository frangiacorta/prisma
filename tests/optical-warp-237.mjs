// CPU regression for the thick glass ray marcher. Verify representative
// generated programs as well as float32 equivalence of the hoisted shear.
import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=3946676ab150';
import {Renderer} from '../solid-renderer.js?v=3946676ab150';

const programs=new Map(),gpu=Object.assign(Object.create(Renderer.prototype),{
 gl:{getExtension:()=>true},programs,hardwareInfo:()=>({name:'ANGLE Direct3D11'}),finishVariant(){},
 variant(key,code){if(!programs.has(key))programs.set(key,{code,ready:true});return programs.get(key);}
});
const base={...newCreation(),flowWarpAmount:-.22874,flowWarpScale:1.63,flowWarpDetail:.685,
  deform2Kind:1,deform2Axis:1,deform2Gain:.48,dynAmount:.26,transparency:.75,scattering:.16,
  hollow:.27,wallThickness:.68,_musicShell:[.3,.15,.4,.6],_flowProfile:[.3,.16,.07,.45],
  pVolumeContinuity:.67,thinShell:0,focusBlur:.45,fiberPile:.41,fiberLength:.66};
const options={preview:true,quality:'fast',layers:true,liveDynamics:true};
const prepare=(diff={},o={})=>{
 const before=programs.size;gpu.prepare({...base,...diff},.43,{...options,...o});
 return [...programs.values()].slice(before).find(v=>v.code?.includes('uStudioOpacity'))?.code;
};
const warp=prepare();
assert.equal(warp.match(/=opticalShear\(/g).length,3);
assert.match(warp,/void main\(\)\{\s+shearBandsZ=shearBands\(4\.1887902\+uFlowWarp\.w\);/);
assert.match(warp,/hasCavity\(\)\?7\.:6\./);
assert.match(warp,/if\(bracket\|\|d\*lastD<0\.\)/);
assert.match(prepare({cut:.1}),/stage==3&&\(middle==a\|\|middle==b\)/);
assert.match(warp,/float reach=\.6\*pixel/);
assert.equal(prepare({flowWarpAmount:.87,fiberLength:.01,hollow:0}),undefined);
assert.doesNotMatch(prepare({flowWarpAmount:0}),/opticalShear/);
assert.doesNotMatch(prepare({forcePoints:[{enabled:true,x:0,y:0,z:0,radius:.4,strength:1}]}),/opticalShear/);
assert.match(prepare({},{focusDepthOnly:true}),/opticalShear/);

const f=Math.fround,sin=x=>f(Math.sin(f(x)));
const phase=(k,u)=>k===2?f(f(4.1887902)+u):k===1?f(f(2.0943951)-u):u;
const bands=t=>[t,sin(t),sin(f(.71)-t),sin(t+f(1.23))];
const dot=(x,y,a,b)=>f(f(x*f(a))+f(y*f(b)));
const evaluate=(x,y,t,pre)=>{
 const wave=f(sin(dot(x,y,.91,.414)+t)-(pre?pre[1]:sin(t)));
 const band=f(sin(f(dot(x,y,-.84,1.93)-t)+f(.71))-(pre?pre[2]:sin(f(.71)-t)));
 const grain=f(sin(f(dot(x,y,4.2,-1.7)+t)+f(1.23))-(pre?pre[3]:sin(t+f(1.23))));
 return f(wave+f(.685)*(.26*band+.09*f(.685)*grain));
};
for(let i=0;i<4096;i++){
 const u=f(Math.sin(i*.0121)*Math.PI*6),pre=[0,1,2].map(k=>bands(phase(k,u)));
 for(let k=2;k>=0;k--){
  const x=f(Math.cos(i+k)*12.8),y=f(Math.sin(i-k)*13.4);
  assert.equal(evaluate(x,y,phase(k,u)),evaluate(x,y,pre[k][0],pre[k]));
 }
}
console.log('Optics, warp offsets in 12,288 probes, cavity normals, focus and field fallbacks passed');
