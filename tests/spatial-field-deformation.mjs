import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const studio=['../','../'].map(p=>new URL(p,import.meta.url)).find(u=>existsSync(new URL('renderer.js',u)));
const [{applyParameterRoutes},{spatialDeformationBound,spatialDeformationVariant,spatialDeformWorld},{solidSpatialSource}]=await Promise.all([
 import(new URL('parameter-routing.js',studio)),import(new URL('spatial-deformation.js',studio)),import(new URL('solid-renderer.js',studio))
]);

const authored={fieldShift:.5,fieldPattern:2,roughness:.5,parameterRoutes:[
 {source:'roughness',target:'fieldShift',enabled:true,depth:-.5,delayMs:180}
]};
const zero=applyParameterRoutes(authored,()=>authored);
assert.equal(zero.fieldShift,0);assert.equal(spatialDeformationVariant(zero),3);
assert.equal(zero._spatialMotionRoute,true);assert.equal(authored._spatialMotionRoute,undefined);
assert.equal(spatialDeformationVariant({...authored,fieldShift:0}),3);
assert.equal(spatialDeformationVariant({...authored,fieldShift:0,parameterRoutes:[]}),0);
const distant={renderVersion:2,fieldRadius:1.5,fieldX:6,fieldShift:.6,fieldTwist:95,fieldTint:.5,stretchX:1.28};
const {BASE_FORMS}=await import(new URL('base-forms.js',studio));
for(let baseForm=0;baseForm<BASE_FORMS.length;baseForm++){
 const source={...distant,baseForm};
 assert.deepEqual(solidSpatialSource(source),{...source,fieldShift:0,fieldTwist:0});
}
const intensityOnly={...distant,fieldShift:0,fieldTwist:0,motions:{fieldTwist:{enabled:true,amplitude:170}}};
assert.deepEqual(solidSpatialSource(intensityOnly).motions,{});
assert.equal(intensityOnly.motions.fieldTwist.enabled,true);
for(const patch of [{fieldX:0},{fieldX:3.5,stretchX:2},{fieldRadius:6},{stretchX:7},{fieldPattern:2},{structWeaveBranching:1},
 {deform1Kind:1,deform1Gain:1},{forcePoints:[{enabled:true,strength:1}]},{waves:1e-7},
 {motions:{fieldX:{enabled:true,amplitude:8}}},{parameterRoutes:[{source:'roughness',target:'fieldX',enabled:true}]}]){
 const source={...distant,...patch};assert.equal(solidSpatialSource(source),source);
}
for(const fieldPattern of [0,1,2]){
 const state={fieldPattern,fieldShift:1,fieldRadius:1.75,fieldTwist:180,fieldTilt:8};
 for(let i=0;i<256;i++){
  const p=[i%23-8,Math.sin(i*1.1)*12,Math.cos(i*.9)*17],q=spatialDeformWorld(p,state);
  assert.ok(Math.hypot(...p.map((v,k)=>q[k]-v))<=spatialDeformationBound(state)+1e-8);
 }
}

const origin='http://localhost:8413/',browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}):route.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {spatialDeformWorld,bindSpatialDeformation}=await import('./spatial-deformation.js');
  const {FLOW_WARP_GLSL}=await import('./flow-warp.js');
  const gl=document.createElement('canvas').getContext('webgl2'),program=gl.createProgram();
  const vertex=`#version 300 es
#define PRISMA_FIELD_DEFORMATION
precision highp float;precision highp int;
${FLOW_WARP_GLSL}
layout(location=0) in vec3 point;out vec3 mapped;out vec3 restored;out vec3 mappedNormal;
void main(){
 mapped=flowWarpForward(point);restored=flowWarpInverse(mapped);
 vec3 n=vec3(0.,0.,1.),t=vec3(1.,0.,0.);flowWarpFrame(point,n,t);mappedNormal=n;
 gl_Position=vec4(0.,0.,0.,1.);
}`;
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0.);}']]){
   const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));gl.attachShader(program,shader);
  }
  gl.transformFeedbackVaryings(program,['mapped','restored','mappedNormal'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const pts=Array.from({length:1100},(_,i)=>[Math.sin(i*.736)*1.6,Math.cos(i*.311)*1.7,Math.sin(i*.953)*1.3].map(Math.fround));
  const input=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,input);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts.flat()),gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
  const output=gl.createBuffer();gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
  const gpu=new Float32Array(pts.length*9);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,gpu.byteLength,gl.STREAM_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
  gl.enable(gl.RASTERIZER_DISCARD);
  const rows=[];
  for(const fieldPattern of [0,1,2])for(const fieldSoftness of [0,.5,1])for(const inverted of [false,true]){
   const s={fieldRadius:1.75,fieldShift:inverted?1:-1,fieldTwist:inverted?-180:180,fieldAngle:45,fieldTilt:-30,fieldPattern,fieldSoftness,
    fieldSeed:837,fieldX:.22,fieldY:-.14,fieldZ:.02,rotateX:28,rotateY:15,rotateZ:6,scale:1.2,positionX:.16,positionY:-.17,grainSource:inverted?'cloud':'body'};
   bindSpatialDeformation(gl,program,s);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,pts.length);gl.endTransformFeedback();
   gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,gpu);
   let cpu=0,inverse=0,neutral=0;const normalErrors=[];
   pts.forEach((p,i)=>{
    const expected=spatialDeformWorld(p,s);const at=i*9;
    cpu=Math.max(cpu,...p.map((_,k)=>Math.abs(gpu[at+k]-expected[k])));
    inverse=Math.max(inverse,...p.map((v,k)=>Math.abs(gpu[at+3+k]-v)));
    if(expected.every((v,k)=>Math.abs(p[k]-v)<1e-8))neutral=Math.max(neutral,...p.map((v,k)=>Math.abs(gpu[at+k]-v)));
    if(i%8===0){
     const epsilon=.001*s.fieldRadius*s.scale;
     const tangent=axis=>{
      const offset=sign=>spatialDeformWorld(p.map((v,k)=>v+(k===axis?epsilon*sign:0)),s);
      const lo=offset(-1),hi=offset(1);return hi.map((v,k)=>v-lo[k]);
     };
     const a=tangent(0),b=tangent(1),n=a.map((_,k)=>a[(k+1)%3]*b[(k+2)%3]-a[(k+2)%3]*b[(k+1)%3]);
     const length=Math.hypot(...n),cos=n.reduce((sum,v,k)=>sum+v/length*gpu[at+6+k],0);
     normalErrors.push(Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI);
    }
   });
   normalErrors.sort((a,b)=>a-b);
   rows.push({fieldPattern,fieldSoftness,inverted,cpu,inverse,neutral,normalP95:normalErrors[Math.floor(normalErrors.length*.95)],normalMax:normalErrors.at(-1)});
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();return rows;
 });
 console.log(JSON.stringify(results));
 for(const row of results){
  assert.ok(row.cpu<.00028,'CPU vs GPU '+JSON.stringify(row));assert.ok(row.inverse<.00045,'Inverse '+JSON.stringify(row));
  assert.ok(row.normalP95<.35&&row.normalMax<2,'Normal '+JSON.stringify(row));
 }
}finally{await browser.close();}
