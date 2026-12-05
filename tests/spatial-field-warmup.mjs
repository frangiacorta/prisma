import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=fileURLToPath(['../','../'].map(path=>new URL(path,import.meta.url)).find(url=>existsSync(new URL('renderer.js',url))));
const origin='http://localhost:8421/',browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const pg=await browser.newPage({serviceWorkers:'block'});
 await pg.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  return file?r.fulfill({path:path.join(studio,file)}):r.fulfill({contentType:'text/html',body:'<main></main>'});
 });
 await pg.goto(origin);
 const results=await pg.evaluate(async()=>{
  const [{Renderer},{normalizeCreation},{ParticleRenderer},{Renderer:SolidRenderer}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./particle-renderer.js','./solid-renderer.js'].map(u=>import(u)));
  const project=await(await fetch('./previews/campo-spaziale.prisma.json')).json(),s=normalizeCreation(project.state);
  const sheet={...s,pSheetRoll:.68,pSprite:1,rotateZ:64,positionX:.16},
   moving={...sheet,grainDispersal:.35},coated={...s,textureFolds:.72,cellPearl:.6,iridescence:.8};
  const options={preview:true,quality:'balanced',geometryBudget:1,cooperative:false,trackTiming:false};
  const dims=[160,144],cases=[s,sheet,moving,coated,s];
  async function render(full){
   const r=new Renderer(document.createElement('canvas')),gl=r.gl,frames=[],selected=[];
   const configureFields=ParticleRenderer.prototype.configureFields,surfaceVariant=SolidRenderer.prototype.surfaceVariant;
   if(full){
    // Force the general geometry, optical and warp programs, keeping identical uniforms and input textures.
    ParticleRenderer.prototype.configureFields=function(s,o){return configureFields.call(this,s,{...o,studioLayer:null,plannedAttachment:false});};
    SolidRenderer.prototype.surfaceVariant=function(key){return this.variant(key);};
   }
   try{
    for(let i=0;i<cases.length;i++){
     const o=options,v=cases[i],t=i===cases.length-1?0:i*.21;
     if(!await r.prepareAsync(v,t,o))throw Error('Preparazione interrotta');
     const particles=r.implementations?.particles??r.impl;
     if(full&&particles.medium)particles.medium.warpRequested=true;
     if(!r.draw(v,t,...dims,o)){
      if(!await r.prepareAsync(v,t,o)||!r.draw(v,t,...dims,o))throw Error('Frame incompleto');
     }
     if(!await r.waitForGpu(o)||gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL');
     const image=new Uint8Array(dims[0]*dims[1]*4);gl.readPixels(0,0,...dims,gl.RGBA,gl.UNSIGNED_BYTE,image);
     frames.push(image);selected.push(!!particles.featureVariant.fixedBody);
    }
   }finally{
    ParticleRenderer.prototype.configureFields=configureFields;SolidRenderer.prototype.surfaceVariant=surfaceVariant;r.dispose();
   }
   return {frames,selected};
  }
  const compact=await render(false),general=await render(true),diff=(a,b)=>{
   let pixels=0,peak=0;for(let i=0;i<a.length;i+=4){const d=Math.max(...[0,1,2,3].map(k=>Math.abs(a[i+k]-b[i+k])));if(d) pixels++;peak=Math.max(peak,d);}return {pixels,peak};
  };
  return {framePixels:dims[0]*dims[1],identical:compact.frames.map((p,i)=>diff(p,general.frames[i])),selected:compact.selected,
   switchedBack:diff(compact.frames[0],compact.frames.at(-1)),effects:compact.frames.slice(1,4).map(p=>diff(p,compact.frames[0]))};
 });
 console.log(JSON.stringify(results));
 assert.deepEqual(results.selected,[true,true,false,true,true]);
 // The general lighting program and the specialized one can round an FMA
 // differently. Reject even two channel levels, or a spatially broad error.
 for(const x of results.identical)assert(x.peak<=1&&x.pixels/results.framePixels<=.0005,'Scostamento oltre l’arrotondamento del framebuffer a 8 bit');
 assert.equal(results.switchedBack.peak,0);assert(results.effects.every(x=>x.pixels>20));
}finally{await browser.close();}
