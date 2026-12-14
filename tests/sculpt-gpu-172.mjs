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
  const {geometryOperatorsGLSL}=await import('./geometry-operators.js');
  const {shellKeys,profilePoint,phraseGLSL}=await import('./phrase-shell.js');
  const {spatialDeformationDefines,SPATIAL_DEFORM_GLSL,bindSpatialDeformation,spatialDeformWorld}=await import('./spatial-deformation.js');
  const gl=document.createElement('canvas').getContext('webgl2');
  const results=[];
  for(const variant of [5,6]){
  const program=gl.createProgram();
  const vertex=`#version 300 es
precision highp float;precision highp int;
uniform vec4 uMusicShell,uFlowProfile,uShellEdge;
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
${phraseGLSL}
${geometryOperatorsGLSL.slice(geometryOperatorsGLSL.indexOf('uniform vec4 uFreePose'),geometryOperatorsGLSL.indexOf('uniform vec4 uGeometryBase'))}
${spatialDeformationDefines(variant)}
${SPATIAL_DEFORM_GLSL}
layout(location=0) in vec3 point;out vec3 mapped;out vec3 rest;out vec3 shell;out vec3 verify;
void main(){
 mapped=spatialFieldDeformWorld(point,false);rest=spatialFieldDeformWorld(mapped,true);
 shell=freeProfile(point);vec4 q=profileCoordinates(shell);verify=q.xyz/q.w;
 gl_Position=vec4(0.,0.,0.,1.);
}`;
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0.);}']]){
   const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));gl.attachShader(program,shader);
  }

  gl.transformFeedbackVaryings(program,['mapped','rest','shell','verify'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const pts=Array.from({length:2048},(_,i)=>[Math.sin(i*.736)*1.6,Math.cos(i*.311)*1.7,Math.sin(i*.953)*1.3].map(Math.fround));
  // Include samples on the axis itself, and inside the former polar blend.
  for(let i=0;i<256;i++){
   const r=[0,1e-8,1e-6,.0001,.001,.004,.01,.01799][i%8];
   pts.push([r*Math.cos(i),r*Math.sin(i),Math.cos(i*.127)].map(Math.fround));
  }
  const input=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,input);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts.flat()),gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
  const output=gl.createBuffer();gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
  const gpu=new Float32Array(pts.length*12);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,gpu.byteLength,gl.STREAM_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
  gl.enable(gl.RASTERIZER_DISCARD);
  const loc=n=>gl.getUniformLocation(program,n);
  gl.uniform1f(loc('uProfileIterations'),5);
  const row={variant,count:pts.length*32,xyz:0,inverse:0,profile:0,shader:0};
  for(let i=0;i<32;i++){
   const props=Object.fromEntries(shellKeys.map((k,j)=>[k,j===0||j===4||j===10?i/31:Math.sin(i*.32+j)]));
   const fieldStrokes=Array.from({length:1+i%8},(_,j)=>({fieldX:Math.sin(j)*.4,fieldY:Math.cos(j)*.6,fieldZ:.03*j,
    fieldAngle:j*43-154,fieldTilt:60*Math.cos(j),fieldRadius:.65+.5*Math.cos(.16*j),fieldTwist:j%2?40:-70,fieldSoftness:.65,fieldShift:j%2?-.4:.63}));
   const s={...props,fieldStrokes,fieldPattern:variant===5?0:i%3,rotateX:22,rotateY:.6*i,rotateZ:-30,scale:1.75,positionX:-.3,positionY:.18,
    fieldRadius:.86,fieldSoftness:.57,fieldAngle:20,fieldTilt:18,fieldTwist:66,fieldShift:.29};
   bindSpatialDeformation(gl,program,s);
   for(const k of ['uMusicShell','uFreePose'])gl.uniform4fv(loc(k),Object.values(props).slice(0,4));
   for(const k of ['uFlowProfile','uFreeShape'])gl.uniform4fv(loc(k),Object.values(props).slice(4,8));
   for(const k of ['uShellEdge','uFreeEdge'])gl.uniform4fv(loc(k),Object.values(props).slice(8));
   gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,pts.length);gl.endTransformFeedback();
   gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,gpu);
   if(gl.getError())throw Error('GPU readback');
   for(let j=0;j<pts.length;j++){
    const p=pts[j],q=spatialDeformWorld(p,s),o=12*j;
    const back=profilePoint(s,gpu.slice(o+6,o+9));
    for(let k=0;k<3;k++){
     row.xyz=Math.max(row.xyz,Math.abs(q[k]-gpu[o+k]));
     row.inverse=Math.max(row.inverse,Math.abs(p[k]-gpu[o+k+3]));
     row.profile=Math.max(row.profile,Math.abs(p[k]-back[k]));
     row.shader=Math.max(row.shader,Math.abs(back[k]-gpu[o+k+9]));
    }
   }
  }
  results.push(row);
  }
  return results;
 });
 console.log(results);
 for(const r of results){assert(r.xyz<.001&&r.inverse<.001);assert(r.profile<.0005&&r.shader<.0005);}
}finally{await browser.close();}
