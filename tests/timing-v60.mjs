import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {chromium} from 'playwright';
import {setDuration,setKeepMotionSpeed,motionPeriod,animationPhase,clockStatus,trackSeconds,exportLoop} from '../animation-clock.js';import {newCreation,normalizeCreation} from '../creative-model.js';import {presetDocument,readPreset} from '../preset-files.js';
import {sampleFrame} from '../solid-renderer.js';
import {Dynamics} from '../dynamics.js';
import {applyDescriptionPlan} from '../description.js';
const dir='reports/particle-controls-v60';await mkdir(dir,{recursive:true});const built=process.argv.includes('--built'),report={passed:false};
const TAU=Math.PI*2, sample=(s,t)=>sampleFrame(s,animationPhase(s,t*TAU));
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
const s=newCreation();s.duration=10;setDuration(s,20);assert.equal(motionPeriod(s),10);assert.equal(animationPhase(s,Math.PI),TAU);const restored=readPreset(JSON.stringify(presetDocument({state:s,name:'Time',phase:0,ratio:16/9}))).state;assert.equal(restored.motionPeriod,10);setDuration(s,17);assert.match(clockStatus(s),/Ciclo completo/);s.environmentRotate=true;assert.match(clockStatus(s),/cicli frazionari/);s.keepMotionSpeed=false;assert.equal(motionPeriod(s),17);assert.equal(normalizeCreation({finishGlitchFlash:true,finishGlitchFlashMs:5}).finishGlitchFlash,true);

const authored={...newCreation(),perfectLoop:false,environmentRotate:true,environmentCycles:1.4,filmCycles:2.6};
Object.assign(authored.motions.rotateY,{enabled:true,mode:'cycle',cycles:1.5});
authored.motions.scale.cycles=2.3;
Object.assign(authored.lights[0].orbit,{enabled:true,mode:'cycle',cycles:2.6});
const applyLoop=(state,perfect)=>applyDescriptionPlan(state,{operations:[{type:'loop',perfect}]}).state;
const locked=readPreset(JSON.stringify(presetDocument({state:applyLoop(authored,true)}))).state;
assert.equal(locked.perfectLoop,true);
assert.equal(locked.motions.rotateY.cycles,1.5);
assert.equal(locked.motions.scale.cycles,2.3);
assert.equal(locked.lights[0].orbit.cycles,2.6);
assert.equal(locked.filmCycles,2.6);
assert.equal(locked.environmentCycles,1.4);
close(sample(locked,.25).rotateY,180);
close(sample(locked,.25).environmentAngle,90);
const unlocked=applyLoop(locked,false);
close(sample(unlocked,.25).rotateY,135);
close(sample(unlocked,.25).environmentAngle,126);

for(const engine of ['solid','particles']){
 const seed={...newCreation(),engine,duration:4,rotateY:18,stretchX:1.55,stretchY:.7,deform:.17,grainMotion:false};
 Object.assign(seed.motions.rotateY,{enabled:true,mode:'cycle',cycles:1});
 Object.assign(seed.motions.scale,{enabled:true,mode:'wave',amplitude:.12,cycles:2});
 Object.assign(seed.motions.transparency,{enabled:true,mode:'points',clock:'loop',points:[{at:0,offset:0},{at:.25,offset:.3},{at:.75,offset:.15}]});
 Object.assign(seed.lights[0].orbit,{enabled:true,mode:'cycle',cycles:1});
 for(const duration of [4,12,36]){
  const scene=structuredClone(seed);setDuration(scene,duration);
  const reopened=readPreset(JSON.stringify(presetDocument({state:scene}))).state;
  close(trackSeconds(reopened,reopened.motions.rotateY),duration);
  close(trackSeconds(reopened,reopened.motions.scale),duration/2);
  for(const fraction of [0,.001,4/duration,.25,.5,.75,.999,1]){
   const frame=sample(reopened,fraction),original=sample(seed,fraction);
   close(frame.rotateY,seed.rotateY+360*(fraction===1?0:fraction));
   close(frame.scale,original.scale);close(frame.transparency,original.transparency);
   for(const axis of ['x','y','z'])close(frame.lights[0][axis],original.lights[0][axis]);
  }
  const exportState=exportLoop(reopened,'fit');
  assert.equal(exportState.seconds,duration);
  assert.equal(exportState.repeat,true);
  close(sample(exportState.state,.25).rotateY,108);
 }
 const fixed=structuredClone(seed);fixed.motions.rotateY.clock='motion';setDuration(fixed,14);
 close(sample(fixed,.25).rotateY,18+360*3.5/4);
 setKeepMotionSpeed(fixed,false);
 close(sample(fixed,.25).rotateY,18+360*3.5/4);
 assert.equal(exportLoop(fixed,'seam').smooth,true);
 assert.equal(exportLoop(fixed,'natural').seconds,16);
 assert.equal(exportLoop(fixed,'fit').seconds,14);
 assert.equal(exportLoop(fixed,'fit').repeat,true);
 const old=structuredClone(seed);delete old.motions.rotateY.clock;delete old.motions.transparency.clock;
 assert.equal(normalizeCreation(old).motions.rotateY.clock,'loop');
 assert.equal(normalizeCreation(old).motions.transparency.clock,'motion');
 assert.equal(normalizeCreation({...old,keepMotionSpeed:false}).motions.transparency.clock,'loop');
 const cage=new Dynamics(sampleFrame),driven={...seed,dynAmount:.65};
 cage.state(driven,.1);const previous=cage.solver;
 const extended=structuredClone(driven);setDuration(extended,12);
 cage.state(extended,.1);assert.notEqual(cage.solver,previous);
}
const root=new URL(built?'../local/prisma-online/':'../',import.meta.url),origin='http://localhost:8378/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>route.fulfill({path:fileURLToPath(new URL(new URL(route.request().url()).pathname.slice(1),root))}).catch(()=>route.fulfill({status:404})));
 await page.route(origin+'__clock',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}));await page.goto(origin+'__clock');
 report.gpu=await page.evaluate(async()=>{
  const [{Renderer},{newCreation},{particleCreation},{setDuration},{DetailPass,FINISH_DEFAULTS}]=await Promise.all(['renderer.js','creative-model.js','particle-model.js','animation-clock.js','finishing.js'].map(n=>import('/'+n)));
  const c=document.querySelector('canvas'),r=new Renderer(c),checks=[];const diff=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length;
  for(const engine of ['solid','particles']){
   const base=engine==='solid'?newCreation():particleCreation(newCreation());Object.assign(base,{engine,duration:10,speed:1,pCount:2500,pTrailCount:0,pLinks:0,pShadow:0,pSelfShadow:0,pCaustic:0,glow:0,grain:0,finishGlitch:true,finishGlitchShape:3,finishGlitchCoverage:1,finishGlitchDuty:.9,finishGlitchAmount:80,finishGlitchDirectionRandom:.4,finishGlitchScatter:.3,finishGlitchRenew:.6,deform:.25,stretchY:1.3});Object.assign(base.motions.rotateY,{enabled:true,mode:'cycle',clock:'motion'});
   const long=structuredClone(base);setDuration(long,20);
   for(const seconds of [1.3,4.1,11.3]){await r.drawAccumulated(base,seconds/10*Math.PI*2,256,144,{samples:1});const a=r.pixels();await r.drawAccumulated(long,seconds/20*Math.PI*2,256,144,{samples:1});const difference=diff(a,r.pixels());if(difference>.01)throw Error(engine+' cadence changed '+difference);checks.push({engine,seconds,difference});}
   await r.drawAccumulated(long,0,256,144,{samples:1});const start=r.pixels();await r.drawAccumulated(long,Math.PI*2,256,144,{samples:1});if(diff(start,r.pixels())>.01)throw Error('extended seam');
   const slow={...long,motions:{...long.motions,rotateY:{...long.motions.rotateY,clock:'loop'}}};
   await r.drawAccumulated(slow,1.3/20*Math.PI*2,256,144,{samples:1});const adapted=r.pixels();await r.drawAccumulated(long,1.3/20*Math.PI*2,256,144,{samples:1});if(diff(adapted,r.pixels())<.02)throw Error('loop-relative rotation inert');
   const scheduled=structuredClone(slow);
   Object.assign(scheduled,{duration:4,motionPeriod:4,finishGlitch:false,grainMotion:false});
   const draw=async(state,t)=>{if(!await r.drawAccumulated(state,t*Math.PI*2,256,144,{samples:1}))throw Error('Frame incompleto');return r.pixels();};
   const first=await draw(scheduled,0),quarter=await draw(scheduled,.25);
   if(diff(first,quarter)<.02)throw Error(engine+' rotation did not change image');
   for(const duration of [4,12,36]){
    const extended=structuredClone(scheduled);setDuration(extended,duration);
    const match=diff(quarter,await draw(extended,.25)),seam=diff(first,await draw(extended,1));
    if(match>.01||seam>.01)throw Error(engine+' rotation '+duration+'s: '+match+' / '+seam);
    checks.push({engine,duration,rotationQuarterDifference:match,seamDifference:seam});
   }
  }
  r.dispose();const target=document.createElement('canvas');target.width=target.height=128;document.body.append(target);const gl=target.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true}),pass=new DetailPass(gl),flash={...FINISH_DEFAULTS,duration:10,speed:1,finishGlitch:true,finishGlitchCycles:1,finishGlitchFlash:true,finishGlitchFlashMs:30,finishGlitchCoverage:1,finishGlitchSplit:0,finishGlitchAmount:180,finishGlitchSoftness:0};
  const draw=(seconds,state=flash)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,128,128);gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.SCISSOR_TEST);gl.scissor(40,0,30,128);gl.clearColor(1,.3,.5,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);pass.draw(state,128,128,seconds/10*Math.PI*2,1);const p=new Uint8Array(128*128*4);gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;};
  const original=draw(0,{...flash,finishGlitchMix:0}),at0=draw(0),at10=draw(.010),at20=draw(.020);if(diff(original,at0)<.01||diff(original,at10)<.01||diff(original,at20)!==0)throw Error('30 ms flash duration');
  if(diff(original,draw(.004,{...flash,finishGlitchFlashMs:5}))!==0||diff(original,draw(0,{...flash,finishGlitchFlashMs:5}))<.01)throw Error('5 ms flash');
  if(diff(at10,draw(.010,{...flash,duration:20,motionPeriod:10}))!==0)throw Error('flash length changed');
  pass.dispose();gl.getExtension('WEBGL_lose_context')?.loseContext();return {checks,flash30ms:true,flash5ms:true,flashDurationPreserved:true};
 });report.passed=true;
}finally{await browser.close();await writeFile(dir+'/'+(built?'built-':'')+'timing.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
