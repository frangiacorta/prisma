import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {normalizeCreation,newCreation} from '../creative-model.js';
import {presetDocument,readPreset} from '../preset-files.js';
import {TONE_NEUTRAL} from '../finishing.js';

const original=normalizeCreation({gamma:1.75});
assert.equal(original.gammaLuma,false);
assert.equal(TONE_NEUTRAL.gammaLuma,false);
const scene={...newCreation(),gammaLuma:true,gamma:1.75};
assert.equal(readPreset(JSON.stringify(presetDocument({name:'Luminanza',state:scene}))).state.gammaLuma,true);

const root=new URL('../',import.meta.url),origin='http://localhost:8418/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const path=new URL(route.request().url()).pathname.slice(1);
  return path?route.fulfill({path:fileURLToPath(new URL(path,root))}):route.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {PHOTO_GAMMA_GLSL}=await import('/material-color.js');
  const {Renderer}=await import('/renderer.js');
  const {normalizeCreation,newCreation}=await import('/creative-model.js');
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{premultipliedAlpha:false});
  canvas.width=1;canvas.height=1;
  const program=gl.createProgram();
  for(const [type,body] of [[gl.VERTEX_SHADER,'void main(){gl_Position=vec4(0,0,0,1);gl_PointSize=1.;}'],[gl.FRAGMENT_SHADER,PHOTO_GAMMA_GLSL+'\nuniform vec4 src;uniform vec2 settings;out vec4 result;void main(){result=vec4(photoGamma(src.rgb,settings.x,settings.y),src.a);}']]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+body);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
  }
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.viewport(0,0,1,1);
  function sample(input,gamma,luma){
   gl.uniform4fv(gl.getUniformLocation(program,'src'),input);gl.uniform2f(gl.getUniformLocation(program,'settings'),gamma,Number(luma));
   gl.drawArrays(gl.POINTS,0,1);const rgba=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);return Array.from(rgba);
  }
  const color=[.1,.2,.4,.75];
  const known={luma:sample(color,2,true),rgb:sample(color,2,false),neutral:sample(color,1,true),black:sample([0,0,0,.25],2,true),transparent:sample([0,0,0,0],.5,true)};
  const renderer=new Renderer(document.createElement('canvas'));
  const base={...newCreation(),bgMode:'transparent',palette:['#1462ac'],grain:0,glow:0,seed:246};
  const shapes={
   surface:base,
   legacy:{...base,renderVersion:1,transparency:.7},
   grains:{...base,engine:'particles',grainSource:'cloud',sceneGrains:1,pCount:4000,pOpacity:.85,pSize:2,pLinks:0,pTrailCount:0},
   mixed:{...base,sceneGrains:.5,pCount:1600,pOpacity:.8,filLength:.26,filCount:240},
   smoke:{...base,engine:'particles',grainSource:'cloud',sceneGrains:1,pCount:2000,pSize:1.2,pVolumeSource:2,pVolumeContinuity:.85,pVolumeShadow:.2},
   filaments:{...base,filCore:0,filLength:.75,filCount:800,filWidth:.014}
  };
  async function render(state,mode){
   const options={preview:mode==='preview',samples:mode==='image'?2:1,quality:'full'};
   let ok;
   if(mode==='preview'){
    await renderer.prepareAsync(state,0,options);
    for(let i=0;i<60&&!ok;i++){ok=renderer.draw(state,0,80,80,options);if(!ok)await new Promise(resolve=>setTimeout(resolve,16));}
   }else if(mode==='image')ok=await renderer.drawAccumulated(state,0,80,80,options);
   else ok=await renderer.drawTiled(state,0,80,80,options);
   if(!ok||renderer.gl.getError())throw Error('Render incompleto '+mode);
   return renderer.pixels().slice();
  }
  const frames=[];
  for(const [shape,settings] of Object.entries(shapes)){
   const s=normalizeCreation(settings);
   for(const mode of ['preview','image','video']){
    const rgb=await render({...s,gamma:2,gammaLuma:false},mode),luma=await render({...s,gamma:2,gammaLuma:true},mode);
    const neutral=await render({...s,gamma:1,gammaLuma:true},mode),identity=await render({...s,gamma:1,gammaLuma:false},mode);
    let changed=0,alphaError=0,neutralError=0;
    for(let i=0;i<rgb.length;i+=4){
     if(luma[i+3]>16&&Math.max(...[0,1,2].map(c=>Math.abs(rgb[i+c]-luma[i+c])))>2)changed++;
     alphaError=Math.max(alphaError,Math.abs(rgb[i+3]-luma[i+3]));
     for(let c=0;c<4;c++)neutralError=Math.max(neutralError,Math.abs(neutral[i+c]-identity[i+c]));
    }
    frames.push({shape,mode,changed,alphaError,neutralError});
   }
  }
  renderer.dispose();
  return {known,frames};
 });
 console.log(JSON.stringify(results,null,2));
 const close=(actual,expected)=>expected.forEach((value,i)=>assert.ok(Math.abs(value-actual[i])<=1));
 close(results.known.luma,[58,116,232,191]);close(results.known.rgb,[81,114,161,191]);
 close(results.known.neutral,[26,51,102,191]);close(results.known.black,[0,0,0,64]);close(results.known.transparent,[0,0,0,0]);
 for(const result of results.frames){
  assert.ok(result.changed>4,JSON.stringify(result));assert.equal(result.alphaError,0,JSON.stringify(result));assert.equal(result.neutralError,0,JSON.stringify(result));
 }
}finally{await browser.close();}
