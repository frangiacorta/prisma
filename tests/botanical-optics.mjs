import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);

// Evaluate the actual camera, blending and pixel footprint at two raster sizes.
// The same authored plant is used for preview, export and transparent output.
const built=process.env.PRISMA_TEST_ROOT;
const {url,server}=await startCreativeServer(0,built?{studioRoot:path.resolve(built)}:{});
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 const rgba8=process.argv.includes('--rgba8');
 if(rgba8)await page.addInitScript(()=>{
  const get=WebGL2RenderingContext.prototype.getExtension;
  WebGL2RenderingContext.prototype.getExtension=function(name){
   return name==='EXT_color_buffer_float'?null:get.call(this,name);
  };
 });
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/__flower_optics',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}));
 await page.goto(url+'__flower_optics');
 const result=await page.evaluate(async()=>{
  const {Renderer}=await import('/renderer.js');
  const {readPreset}=await import('/preset-files.js');
  const {state}=readPreset(await fetch('/previews/crescita-botanica.prisma.json').then(r=>r.text()));
  const s={...state,motions:{},botGrowth:1,botBranchGrowth:1,botLeafGrowth:1,botFlowerGrowth:1,botBloom:1,botShoots:1,botAttach:0,filWind:0,
   bgMode:'solid',background:'#000000',background2:'#000000',pOpacity:0,finishEnabled:false,transparency:0};
  const r=new Renderer(document.querySelector('canvas'));
  const w=256,h=384;
  const texel=(rgba,i)=>(.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2])/255;
  async function frame(state,width=w,height=h,live=false){
   const opts={quality:live?'fast':'final',preview:live,samples:1,trackTiming:false,cooperative:false};
   await r.prepareAsync(state,0,opts);
   const ok=live?r.draw(state,0,width,height,opts):await r.drawAccumulated(state,0,width,height,opts);
   if(!ok||r.gl.getError())throw Error('Fotogramma incompleto');
   return r.pixels().slice();
  }
  function energy(img){
   let sum=0;
   for(let i=0;i<img.length;i+=4)sum+=texel(img,i);
   return sum/(img.length/4);
  }
  function delta(a,b){
   let sum=0;
   for(let i=0;i<a.length;i+=4)sum+=Math.abs(texel(a,i)-texel(b,i));
   return sum/(a.length/4);
  }
  try{
   const mature=await frame(s),emitted=energy(mature);
   const doubled=await frame(s,2*w,2*h),hi=energy(doubled);
   const live=await frame(s,w,h,true);
   const bare=await frame({...s,botBloom:0});
   const bareLarge=await frame({...s,botBloom:0,botFlowerSize:2.5});
   const angled=await frame({...s,rotateY:s.rotateY+55});
   const light=await frame({...s,lights:s.lights.map(l=>({...l,x:-l.x,z:-l.z}))});
   const defocused=await frame({...s,focusDepth:1,focusBlur:.75});
   const exposure=[];
   for(const deg of [0,.16,.32,.48,.64])exposure.push(energy(await frame({...s,rotateY:s.rotateY+deg})));
   const alphaImg=await frame({...s,bgMode:'transparent',transparency:1});
   let visible=0;for(let i=3;i<alphaImg.length;i+=4)if(alphaImg[i]>2)visible++;
   return {energy:emitted,resolutionRatio:hi/emitted,liveRatio:energy(live)/emitted,
    camera:delta(mature,angled)/emitted,lights:delta(mature,light)/emitted,
    focus:delta(mature,defocused)/emitted,flowerEffect:delta(mature,bare)/emitted,
    absentFlowerSizeEffect:delta(bare,bareLarge),
    rotationFlicker:(Math.max(...exposure)-Math.min(...exposure))/emitted,transparent:visible};
  }finally{r.dispose();}
 });
 console.log(JSON.stringify({rgba8,...result}));
 assert(result.energy>.01,'Mature flowers must be visible');
 assert(result.liveRatio>.75&&result.liveRatio<1.3,'Live and export brightness must agree');
 assert(result.resolutionRatio>.65&&result.resolutionRatio<1.5,'Flower coverage must survive downsampling');
 assert(result.rotationFlicker<.09,'Small rotations must preserve the exposure of the crown');
 assert(result.camera>.12&&result.lights>.06,'Depth and lighting must respond in the rendered image');
 assert(result.focus>.02,'Focal plane and aperture must affect the flowers');
 assert(result.flowerEffect>.08,'Disabling bloom must remove the visible flowers');
 assert.equal(result.absentFlowerSizeEffect,0,'The bare stems must be independent of flower size');
 assert.equal(result.transparent,0);
 assert.deepEqual(errors,[]);
}finally{
 await browser?.close();
 server.closeAllConnections();
 await new Promise(resolve=>server.close(resolve));
}
