import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(p=>new URL(p,import.meta.url)).find(u=>existsSync(new URL('renderer.js',u)));
const origin='http://localhost:8413/',browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}):route.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {spatialFieldGLSL,spatialFieldValue,setSpatialFieldUniforms}=await import('./spatial-field.js');
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
precision highp float;precision highp int;
${spatialFieldGLSL}
layout(location=0) in vec3 point;out float response;
void main(){response=spatialFieldValue(point)*uSpatialAmounts.x;gl_Position=vec4(0,0,0,1);}`],
   [gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0);}']]){
   const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
  }
  gl.transformFeedbackVaryings(program,['response'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const points=Array.from({length:350},(_,i)=>[Math.sin(i*.736)*1.6,Math.cos(i*.311)*1.7,Math.sin(i*.953)*1.3]);
  const input=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,input);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points.flat()),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  const output=gl.createBuffer();gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,points.length*4,gl.STREAM_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
  gl.enable(gl.RASTERIZER_DISCARD);
  const errors=[];
  for(const fieldPattern of [0,1,2]){
   const s={fieldGrainSize:1,fieldRadius:1.04,fieldSoftness:.7,fieldAngle:47,fieldTilt:-32,fieldSeed:273,
    fieldX:-.17,fieldY:.12,fieldZ:.03,fieldPattern};
   setSpatialFieldUniforms(gl,program,s);gl.beginTransformFeedback(gl.POINTS);
   gl.drawArrays(gl.POINTS,0,points.length);gl.endTransformFeedback();
   const gpu=new Float32Array(points.length);gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,gpu);
   errors.push(Math.max(...gpu.map((v,i)=>Math.abs(v-spatialFieldValue(points[i],s)))));
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const [{Renderer},{newCreation,normalizeCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
  const w=176,h=128,r=new Renderer(document.createElement('canvas'));
  const base={...newCreation(),rotateX:0,rotateY:0,rotateZ:0,stretchX:1,stretchY:1,stretchZ:1,scale:.97,
   palette:['#ff7848','#3174ff'],background:'#000000',grain:0,pLinks:0,pTrailCount:0,animateRotation:false,
   pSize:3.4,pSizeVar:.2,pSizeSpread:0,pCount:4000,pOpacity:.78,pTravel:0,pReentry:0,grainMotion:false};
  async function render(s,final=false,phase=0){
   const o={preview:!final,quality:final?'final':'fit',cooperative:false,geometryBudget:1,samples:1};
   if(!await r.prepareAsync(s,phase,o))throw Error('Preparazione interrotta');
   const ok=final?await r.drawTiled(s,phase,w,h,o):r.draw(s,phase,w,h,o);
   if(!ok||!await r.waitForGpu(o)||r.gl.getError())throw Error('Rendering incompleto');
   return r.pixels().slice();
  }
  function diff(a,b){
   let pixels=0,centerX=0;
   for(let i=0;i<a.length;i+=4){
    if(Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))<=4)continue;
    pixels++;centerX+=(i/4%w+.5)/w;
   }
   return {pixels,centerX:centerX/Math.max(1,pixels)};
  }
  const cloud={grainSource:'cloud',sceneGrains:1,engine:'particles'};
  const strands={filLength:.29,filCount:700,filWidth:.014,filCore:0,filVariation:.35,filBend:.13,filFrizz:.04};
  const scenes={grains:{...cloud},surfaceHair:strands,cloudHair:{...cloud,...strands,pCount:1800,pSize:2}};
  const images={},connected={};
  try{
   for(const [name,settings] of Object.entries(scenes)){
    const s={...normalizeCreation({...base,...settings}),fieldPattern:0,fieldRadius:1.14,fieldSoftness:.73};
    const key=name==='grains'?'fieldGrainSize':'fieldFiberLength';
    const neutral=await render(s);
    const left=await render({...s,[key]:1,fieldX:-.88}),right=await render({...s,[key]:1,fieldX:.88});
    const tint=await render({...s,fieldTint:1,fieldX:-.88});
    const off=await render({...s,fieldPattern:2,fieldRadius:.3,fieldSeed:873,[key]:0});
    const exported=await render({...s,[key]:1,fieldX:.88},true),plain=await render(s,true);
    images[name]={left:diff(neutral,left),right:diff(neutral,right),tint:diff(neutral,tint),neutral:diff(neutral,off),export:diff(exported,plain)};
   }
   const {controlCondition,conditionActivation}=await import('./control-help.js');
   for(const [name,settings] of Object.entries({
    bundles:{pLiving:1,pBundleAmount:.9},fabric:{pLiving:2,pWeft:.85},links:{pLinks:1,pLinkNodes:120,pLinkReach:1,pLinkWidth:.04}
   })){
    const s=normalizeCreation({...base,...cloud,pLivingBlend:1,pSkin:0,pThreadOpacity:.82,pThreadWidth:3,pStrands:160,
     pCount:640,pTravel:.87,pInflate:.44,grainMotion:true,...settings});
    const first=await render(s,false,0),later=await render(s,false,1.81);
    const scale=await render({...s,fieldRadius:4,fieldFiberLength:1},false,1.81);
    const key='fieldFiberLength',condition=controlCondition(s,key);
    connected[name]={moving:diff(first,later).pixels,changed:later.reduce((n,value,i)=>n+(value!==scale[i]),0),
     condition,activation:conditionActivation(s,key)};
   }
  }finally{r.dispose();}
  return {errors,images,connected};
 });
 console.log(JSON.stringify(results));
 assert.ok(results.errors.every(e=>e<.00002));
 for(const [name,row] of Object.entries(results.connected)){
  assert.ok(row.moving>30,name+' should animate');
  assert.equal(row.changed,0,name+' should retain all anchors and pixels');
  if(name==='links')assert.deepEqual(row.activation,{filLength:.28});
  else{assert.match(row.condition,/punti di aggancio/);assert.equal(row.activation,null);}
 }
 for(const [key,row] of Object.entries(results.images)){
  for(const step of ['left','right','tint','export'])assert.ok(row[step].pixels>15,key+' '+step);
  assert.equal(row.neutral.pixels,0,key);
  // The cloud camera can frame the subject tighter or wider than the body
  // camera. Each treatment must concentrate on its own side of the image.
  assert.ok(row.left.centerX<.47&&row.right.centerX>.53,key+' spatial response must move with the field');
 }
}finally{await browser.close();}
