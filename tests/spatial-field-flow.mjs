import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(path=>new URL(path,import.meta.url)).find(url=>existsSync(new URL('renderer.js',url)));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8419/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}):route.fulfill({contentType:'text/html',body:'<main></main>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const [{PlaygroundEngine},{normalizePlayground},{normalizeFlow},{flowScene}]=await Promise.all(
   ['playground-engine','playground-model','flow-model','playground-flow'].map(name=>import('./'+name+'.js')));
  const config=normalizePlayground({autoQuality:false,mix:0});
  const size=160,turn=2*Math.PI;
  config.resolution=size;
  const engine=new PlaygroundEngine(document.createElement('canvas'),config);
  cancelAnimationFrame(engine.raf);
  const options={preview:true,quality:'fast',liveDynamics:true,geometryBudget:1,cooperative:false};
  function diff(a,b){
   let pixels=0,peak=0,total=0;
   for(let i=0;i<a.length;i+=4){
    const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    if(d>2)pixels++;
    peak=Math.max(peak,d);total+=d;
   }
   return {pixels,peak,mean:total/(a.length/4)};
  }
  const results=[];
  try{
   // Render untouched, newly generated scores through the same deck loader as live Flow.
   // These scores have no temporal feedback or simulation history, so seeking is deterministic.
   for(const [seed,step] of [[410,11],[417,3]]){
    const scene=flowScene(normalizeFlow({seed,step,variety:1,intensity:.73}),1);
    if(!await engine.load('A',scene))throw Error('Caricamento '+scene.name);
    const deck=engine.decks.A,s=deck.state,renderer=deck.renderer,gl=renderer.gl;
    if(!renderer.flowPlayback||s.dynAmount||s.finishFeedback||!s.fieldTint)throw Error('Scena di verifica cambiata');
    const off={...s,fieldGrainSize:0,fieldFiberLength:0,fieldDensity:0,fieldTint:0};
    async function frame(state,time){
     if(!await renderer.prepareAsync(state,time,options)||!renderer.draw(state,time,size,size,options)||
      !await renderer.waitForGpu(options)||gl.getError()!==gl.NO_ERROR)throw Error('Frame incompleto '+scene.name);
     // Live decks use RGBA16F when available. Read the actual format before comparing bytes.
     const pixels=renderer.pixels();
     if(gl.getError()!==gl.NO_ERROR)throw Error('Lettura del programma '+scene.name);
     return pixels;
    }
    const base=scene.phase,quarter=base+turn/4,active=await frame(s,base),neutral=await frame(off,base);
    const second=await frame(s,quarter),neutral2=await frame(off,quarter);
    const seam=diff(active,await frame(s,base+turn)),neutralSeam=diff(neutral,await frame(off,base+turn));
    const dt=turn/(s.duration*60),before=await frame(s,base+turn-dt),after=await frame(s,base+dt);
    results.push({name:scene.name,seed,step,first:diff(active,neutral),quarter:diff(second,neutral2),
     motion:diff(active,second),seam,neutralSeam,lastStep:diff(before,active),firstStep:diff(active,after)});
   }
  }finally{engine.dispose();}
  return results;
 });
 console.log(JSON.stringify(results));
 for(const result of results){
  assert(result.first.pixels>100&&result.quarter.pixels>100&&result.motion.pixels>100,result.name);
  assert(result.seam.mean<.1&&result.neutralSeam.mean<.1,result.name+' · chiusura del ciclo');
  assert(result.lastStep.mean<=Math.max(.5,result.firstStep.mean*2.5),result.name+' · salto al passaggio');
 }
}finally{await browser.close();}
