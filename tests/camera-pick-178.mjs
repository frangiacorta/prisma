import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const studio=['../','../'].map(p=>new URL(p,import.meta.url)).find(u=>existsSync(new URL('renderer.js',u)));
const origin='http://localhost:8413/',browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}):route.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {volumeCameraGLSL}=await import('./volume-camera.js');
  const {screenToForce,forceToScreen}=await import('./particle-forces.js');
  const {spatialDeformLocal,shiftForDistance}=await import('./spatial-deformation.js');
  const points=[];
  for(const a of [.5625,1,16/9,21/9])for(const gate of [1,0,-1])
  for(const t of [0,.015,.1,.21,.418,.42,.55,.72,.95,1,1.35,1.75,2])
  for(const z of [-8,-4.5,-2,-1,-.05,0,.2,1.5,2.1])for(const [x,y] of [[.25,.25],[.64,.72],[.87,.17]]){
   const u=Math.min(1,t/.42),blend=u*u*(3-2*u);
   const f=gate===1?4.42:gate===0?7.5:7.5-3.08*blend;
   if(z>f*(1-t)-.015)continue;
   points.push([x,y,a,z,gate,t]);
  }
  const gl=document.createElement('canvas').getContext('webgl2');
  const program=gl.createProgram();
  const vertex=`#version 300 es
precision highp float;
${volumeCameraGLSL}
layout(location=0) in vec4 sampleData;
layout(location=1) in vec2 camera;
out vec2 projected;
void main(){
 vec3 o,d;
 vec2 screen=(sampleData.xy*2.-1.)*vec2(1.,-1.);
 volumeCameraRay(screen,vec2(sampleData.z,1.),camera.x,camera.y,o,d);
 projected=o.xy+d.xy*((sampleData.w-o.z)/d.z);
 gl_Position=vec4(0.,0.,0.,1.);
}`;
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0.);}']]){
   const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
  }
  gl.transformFeedbackVaryings(program,['projected'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points.flat()),gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(1,2,gl.FLOAT,false,24,16);gl.enableVertexAttribArray(1);
  const output=gl.createBuffer(),gpu=new Float32Array(points.length*2);
  gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,gpu.byteLength,gl.STREAM_READ);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
  gl.enable(gl.RASTERIZER_DISCARD);gl.beginTransformFeedback(gl.POINTS);
  gl.drawArrays(gl.POINTS,0,points.length);gl.endTransformFeedback();
  gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,gpu);
  if(gl.getError())throw Error('GPU readback');
  let world=0,pixel=0,chord=0,previous=0;
  points.forEach(([x,y,a,z,gate,t],i)=>{
   const state={sceneGrains:gate===1?0:1,grainSource:gate===1?'body':'cloud',pVolumeSource:gate===-1?1:0,pVolumeDolly:t};
   const p=screenToForce(x,y,a,z,state);
   const q=forceToScreen({x:gpu[2*i],y:gpu[2*i+1],z,radius:.1},a,state);
   world=Math.max(world,Math.hypot(p.x-gpu[2*i],p.y-gpu[2*i+1]));
   pixel=Math.max(pixel,1080*Math.hypot(a*(x-q.x),y-q.y));
  });
  for(const softness of [0,.18,.4,.65,1])for(let i=1;i<=60;i++){
   const distance=i/100,radius=1;
   const shift=shiftForDistance(distance,radius,softness);
   const at=f=>spatialDeformLocal([0,0,0],{fieldAngle:0,fieldRadius:1,fieldSoftness:softness,fieldShift:f})[0];
   chord=Math.max(chord,Math.abs(at(shift)-distance));
   previous=Math.max(previous,Math.abs(at(distance)-distance));
  }
  return {rays:points.length,pixel,world,chord,previous};
 });
 console.log(results);
 assert(results.world<.00001&&results.pixel<.1&&results.chord<1e-6);
}finally{await browser.close();}
