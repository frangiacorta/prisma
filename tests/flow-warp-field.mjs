import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {FLOW_WARP_GLSL,flowWarpUniforms,flowWarpBound} from '../flow-warp.js';

// Sample the shader itself. A projection image alone cannot detect a change
// of enclosed volume or a normal that still belongs to the undeformed surface.
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();
 const results=await page.evaluate(({source,settings})=>{
  const gl=document.createElement('canvas').getContext('webgl2');
  if(!gl)throw Error('WebGL 2 unavailable');
  const program=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,`#version 300 es
precision highp float; ${source}
layout(location=0) in vec3 point;out vec4 metrics;
void main(){
 vec3 p=flowWarpForward(point),baseNormal=normalize(vec3(.3,-.6,.7));
 vec3 refTangent=normalize(cross(baseNormal,vec3(1.,0.,0.)));
 vec3 n=baseNormal,t=refTangent;
 flowWarpFrame(point,n,t);
 vec3 delta=vec3(.001,0.,0.);
 mat3 j=mat3(flowWarpForward(point+delta.xyy)-flowWarpForward(point-delta.xyy),
             flowWarpForward(point+delta.yxy)-flowWarpForward(point-delta.yxy),
             flowWarpForward(point+delta.yyx)-flowWarpForward(point-delta.yyx))/.002;
 metrics=vec4(distance(flowWarpInverse(p),point),abs(determinant(j)-1.),
             max(distance(n,normalize(transpose(inverse(j))*baseNormal)),distance(t,normalize(j*refTangent))),
             max(max(abs(p.x-point.x),abs(p.y-point.y)),abs(p.z-point.z)));
 gl_Position=vec4(0.,0.,0.,1.);
}`],[gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}']]){
   const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
  }
  gl.transformFeedbackVaryings(program,['metrics'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const points=Float32Array.from({length:3*500},(_,i)=>1.54*Math.sin(i*12.98+.9)*Math.cos(i*.0261));
  const input=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,input);gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  const output=gl.createBuffer();gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
  const data=new Float32Array(500*4);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,data.byteLength,gl.DYNAMIC_READ);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);gl.enable(gl.RASTERIZER_DISCARD);
  gl.uniform3f(gl.getUniformLocation(program,'uFlowWarpCenter'),.24,-.31,0);
  return settings.map(uniform=>{
   gl.uniform4fv(gl.getUniformLocation(program,'uFlowWarp'),uniform);
   gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,500);gl.endTransformFeedback();
   gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,data);
   if(gl.getError()!==gl.NO_ERROR)throw Error('GPU readback failed');
   return [0,1,2,3].map(channel=>data.reduce((max,v,i)=>i%4===channel?Math.max(max,v):max,0));
  });
 },{source:FLOW_WARP_GLSL,settings:[0,-1,.86].map((amount,i)=>flowWarpUniforms({flowWarpAmount:amount,flowWarpScale:[1,.25,1.3][i],flowWarpDetail:1,_flowWarpPhase:1.9}))});
 for(const [i,[inverse,volume,frame,motion]] of results.entries()){
  assert(inverse<.000005&&volume<.007&&frame<.005,JSON.stringify({i,inverse,volume,frame}));
  const amount=[0,-1,.86][i];
  assert(motion<=flowWarpBound({flowWarpAmount:amount,flowWarpScale:[1,.25,1.3][i],flowWarpDetail:1}));
  if(i)assert(motion>.055);else assert.equal(motion,0);
 }
 console.log('GPU inverse / unit determinant / material frame / max displacement:',results);
}finally{await browser.close();}
