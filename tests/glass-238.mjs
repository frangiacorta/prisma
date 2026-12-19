import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=8ebd98b0900c';
import {Renderer} from '../solid-renderer.js?v=8ebd98b0900c';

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

const hot=prepare();
assert.match(hot,/float slope=\(prev-dist\)/);
assert.match(hot,/max\(go,escape\)/);
assert.match(hot,/boundaryNormal\(point\)/);
assert.match(hot,/d=traceField\(point,outerOnly\)/);
assert.match(hot,/for\(int bounce=0;/);
assert.equal(prepare({cellMorph:.4}),undefined,'no new optical program for entering cells');
programs.clear();
const hollow=prepare({hollow:1,wallThickness:.003});
assert.match(hollow,/float escape=min\(\.011\*sz,\.125\*wall\)/);
assert.match(hollow,/if\(wall<\.15\*sz\)limit=min\(limit,max\(\.20\*wall,dist\)\)/);
for(const [change,o] of [[{cut:.35}],[{hole:.5}],[{structShell:.4}],[{dynFloor:1}],[{}, {quality:'full',preview:false}]]){
 programs.clear();
 const code=prepare(change,o);
 assert.ok(code);
 assert.doesNotMatch(code,/float slope=\(prev-dist\)/);
}

// Independent projection and near-grazing check of the smooth interface solver.
const eps=0.0001,sz=1;
function solve(f,primary,start,end,wall=sz,eps=.0001){
 const escape=Math.min(.011*sz,.125*wall);
 let t=start,lastT=t,lastD=0,hi=t,hd=0,bracket=false;
 for(let k=0;k<384;k++){
  if(t>end)break;
  let d=f(t);
  if(d===0&&t>3*eps)return t;
  if(bracket || d*lastD<0){
   if(d*lastD<0){hi=t;hd=d}else{lastT=t;lastD=d}
   bracket=true;
   if(Math.abs(d)<eps*.05||hi-lastT<eps*.12)return t;
   let desired=primary?eps*.53*Math.sign(lastD):0;
   if(primary&&Math.abs(lastD)<eps)return lastT;
   let ft=(lastD-desired)/(lastD-hd);
   t=lastT+(hi-lastT)*(ft<.0005||ft>.9995?.5:ft);
   continue;
  }
  let dist=Math.abs(d);
  if(dist<eps&&t>3*eps&&primary)return t;
  let dt=t-lastT,prev=Math.abs(lastD);
  let limit=Math.min(Math.max(.025*sz,dist*3.8),Math.max(.17*sz,1.08*dist));
  let slope=(prev-dist)/Math.max(dt,.000001);
  let go=dist*1.62;
  if(k>0)go=slope>.001?dist*1.15/Math.min(.87,Math.max(slope,.27)):Math.max(go,dt*1.86);
  if(!primary&&k===0)go=Math.max(go,escape);
  if(wall<.15*sz)limit=Math.min(limit,Math.max(.20*wall,dist));
  lastD=d;lastT=t;t+=Math.max(Math.min(go,limit),eps*3);
 }
 if(bracket)return (lastT+hi)*.5;
 return null;
}
const stats={primary:0,secondary:0,misses:0,maxPrimaryDistance:0,maxSecondaryDistance:0,missed:0};
for(let i=0;i<4096;i++){
 const y=(i+.5)/4096;
 const surface=Math.sqrt(1-y*y);
 const f=t=>(Math.hypot(y,t-4.8)-1)*.5;
 const t=solve(f,true,0,9.6);
 if(t===null){stats.missed++;continue}
 assert(t<4.8&&Math.abs(f(t))<=eps);
 stats.primary++;stats.maxPrimaryDistance=Math.max(stats.maxPrimaryDistance,Math.abs((4.8-surface)-t));
 const g=u=>f(4.8-surface+8*eps+u);
 const u=solve(g,false,0,9.6);
 if(u===null){stats.missed++;continue}
 assert(Math.abs(g(u))<eps);
 stats.secondary++;stats.maxSecondaryDistance=Math.max(stats.maxSecondaryDistance,Math.abs(u-(2*surface-8*eps)));
 const z=1.001+y*.7;
 assert.equal(solve(t=>(Math.hypot(z,t-4.8)-1)*.5,true,0,9.6),null);stats.misses++;
}
console.log(stats);assert.equal(stats.missed,0);

// Each ray starts eight epsilon past an interface, as in offsetBoundary.
// Check the first crossing of each segment separately. A ray that jumps
// across both faces of the far wall can otherwise end up on a valid zero.
const walls=[.003,.005,.01,.03,.05,.1,.15,.25,.3,.5];
let crossings=0,maxTravelError=0;
for(const width of walls){
 const wall=width*.5,inner=1-width;
 const eps=Math.max(Math.min(.00003,Math.max(.000002,wall*.02)),Math.min(wall*.04,(3.4/127)*.002));
 for(let i=0;i<4096;i++){
  const y=(i+.5)*inner/4096;
  const outside=Math.sqrt(1-y*y),inside=Math.sqrt(inner*inner-y*y);
  for(const [from,to] of [[-outside,-inside],[-inside,inside],[inside,outside]]){
   const origin=from+8*eps;
   const field=t=>{
    const d=(Math.hypot(origin+t,y)-1)*.5;
    return Math.max(d,-d-wall);
   };
   const hit=solve(field,false,0,5,wall,eps);
   assert.notEqual(hit,null,`no hit at width ${width}, offset ${y}, from ${from}`);
   const error=Math.abs(hit-(to-origin));
   assert.ok(error<width*.1&&Math.abs(field(hit))<eps,`wrong interface at width ${width}, offset ${y}, from ${from}: ${error}`);
   maxTravelError=Math.max(error,maxTravelError);
   crossings++;
  }
 }
}
assert.equal(crossings,walls.length*4096*3);
console.log({crossings,maxTravelError});
