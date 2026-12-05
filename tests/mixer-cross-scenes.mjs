// Step 1: record the deck canvases and production mixer from two real projects.
// Step 2: call compare_scenes() in mixer-cross-native.py in TouchDesigner.
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {chromium} from 'playwright';

if(!process.argv[2])throw Error('Supply an output path for the temporary compressed capture.');
const root=fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8418/';
 await p.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  if(file)return r.fulfill({path:path.join(root,file)});
  return r.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await p.goto(origin);
 const capture=await p.evaluate(async()=>{
  const [{PlaygroundEngine},{defaultPlayground}]=await Promise.all([import('./playground-engine.js'),import('./playground-model.js')]);
  const files=['cobalto-oro','rete-di-studio-granelli'];
  const docs=await Promise.all(files.map(async file=>(await fetch('./previews/'+file+'.prisma.json')).json()));
  const cfg=defaultPlayground(docs[0]);cfg.resolution=160;cfg.ratio=1;cfg.autoQuality=false;
  const engine=new PlaygroundEngine(document.querySelector('canvas'),cfg);
  engine.animationWindow.cancelAnimationFrame(engine.raf);
  const packed=[],cases=[];
  function pixels(gl,framebuffer,w,h){
   const before=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer);
   const type=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE),n=w*h*4;
   const data=type===gl.UNSIGNED_BYTE?new Uint8Array(n):type===gl.HALF_FLOAT?new Uint16Array(n):new Float32Array(n);
   gl.readPixels(0,0,w,h,gl.RGBA,type,data);
   const err=gl.getError();gl.bindFramebuffer(gl.READ_FRAMEBUFFER,before);
   if(err!==gl.NO_ERROR)throw Error('Unable to capture deck pixels in native format: '+err);
   const values=type===gl.UNSIGNED_BYTE?Float32Array.from(data,x=>x/255):
    type===gl.HALF_FLOAT?Float32Array.from(new Float16Array(data.buffer)):data;
   return values;
  }
  function pack(data){
   const bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
   let raw='';for(let i=0;i<bytes.length;i+=16000)raw+=String.fromCharCode(...bytes.subarray(i,i+16000));
   return packed.push(btoa(raw))-1;
  }
  try{
   const ids=['A','B'];
   for(const [index,id] of ids.entries())if(!await engine.load(id,{...docs[index],ratio:1,playing:false}))throw Error('Could not render '+id);
   const {width:w,height:h}=engine.decks.A.canvas;
   const inputs=ids.map(id=>{
    const d=engine.decks[id];
    if(d.canvas.width!==w||d.canvas.height!==h)throw Error('Unexpected deck dimensions');
    const values=pixels(d.renderer.gl,null,w,h);
    if(new Set(values.filter((v,i)=>i%4===0)).size<20)throw Error('Blank or incomplete frame '+id);
    return pack(values);
   });
   for(const t of [0,.125,.25,.375,.5,.625,.75,.875,1]){
    engine.mixer.draw({...cfg,mix:t,transition:'fade',master:1,bDesaturation:0},w,h);
    const out=engine.mixer.programOutput;
    cases.push({mix:t,index:pack(pixels(engine.mixer.gl,out.framebuffer,w,h))});
   }
   return {header:{width:w,height:h,inputs,scenes:docs.map(d=>d.name),files,cases,
    sourceFormats:ids.map(id=>engine.decks[id].renderer.gl.drawingBufferFormat===engine.decks[id].renderer.gl.RGBA16F?'rgba16f':'rgba8'),
    outputFormat:engine.mixer.programOutput.format},packed};
  }finally{engine.dispose();}
 });
 const header=Buffer.from(JSON.stringify(capture.header));
 const length=Buffer.alloc(4);length.writeUInt32LE(header.length);
 const raw=Buffer.concat([length,header,...capture.packed.map(s=>Buffer.from(s,'base64'))]);
 await writeFile(process.argv[2],gzipSync(raw));assert.equal(capture.header.cases.length,9);console.log(capture.header);
}finally{await browser.close();}
