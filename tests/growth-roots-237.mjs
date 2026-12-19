import assert from 'node:assert/strict';
import {BodySamples,rootSampleTexels} from '../body-samples.js?v=8ebd98b0900c';
import {rng} from '../particle-model.js?v=8ebd98b0900c';
import {Renderer} from '../renderer.js?v=8ebd98b0900c';

// Independently reproduce floatBitsToUint and wrapping shader arithmetic.
for(const seed of [0,1,357,3767784997,4294967295]){
 const next=rng(seed),points=rootSampleTexels(seed),v=new DataView(new ArrayBuffer(4));
 function bits(){v.setFloat32(0,next());return BigInt(v.getUint32(0));}
 let cursor=0;
 for(let root=0;root<24;root++){
  const x=bits(),y=bits();bits();const w=bits();
  let h=x^(y*1664525n)^w;
  for(let i=1n;i<=20n;i++){
   h=BigInt.asUintN(32,(h^i)*747796405n+2891336453n);
   const index=Number(h>>8n);
   assert.equal(points[cursor++],index%512);
   assert.equal(points[cursor++],Math.floor(index/512)%192);
  }
 }
 assert.equal(cursor,points.length);
}
const draws=[],uploads=[];
const gl=new Proxy({
 POINTS:0,TRIANGLES:4,FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>1,
 createVertexArray:()=>({}),createFramebuffer:()=>({}),
 drawArrays:(...args)=>draws.push(args),bufferData:(_,data)=>uploads.push(data)
},{get:(target,key)=>target[key]??(()=>{})});
const samples=new BodySamples(gl),field={key:'abc'},scene={seed:0,pFill:0,pCloudCore:0};
samples.update(field,scene,{},true);
samples.update(field,scene,{},true);
samples.update(field,{...scene,seed:1},{},true);
samples.update(field,scene,{});
samples.update(field,{...scene,seed:1},{},true);
assert.deepEqual(draws,[[0,0,480],[0,0,480],[4,0,3],[0,0,480]]);
assert.equal(uploads.length,2);
samples.dispose();
const renderer=Object.create(Renderer.prototype);
const solid={webReferenceKey:()=>null,bodyField:()=>({})};
function route(overrides,preview=true){
 const frame={grainSource:'body',bioTree:1,pVolumeContinuity:.0005,...overrides};
 let sparse=false;
 renderer.webSamples={update:(_a,_b,_c,value)=>{sparse=!!value;return {}}};
 renderer.bodySamples={update:()=>({})};
 renderer.bodyAttachments(solid,frame,{frame,grains:frame,mix:frame.sceneGrains||0},0,{preview});
 return sparse;
}
assert.equal(route({}),true);
assert.equal(route({},false),false);
for(const condition of [{sceneGrains:.1},{bioCubes:.2},{structWeaveNodes:.5},{pVolumeSource:2},
 {pShadow:.1},{pLiving:1},{ultra:{enabled:true}},{grainSource:'cloud'},{_cloudSurfaceActive:true}]){
 assert.equal(route(condition),false,JSON.stringify(condition));
}
console.log('120 roots, 2400 candidate addresses, seed and full-grid transitions OK');
