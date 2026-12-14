import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {flowFilters} from '../playground-engine.js';
import {newCreation} from '../creative-model.js';
import {FINISH_FILTERS} from '../finishing.js';
import {normalizePlayground} from '../playground-model.js';
import {scoreFlowEffect,effectLevel} from '../flow-effects.js';
import {sampleFrame} from '../renderer.js';
import {animationPhase} from '../animation-clock.js';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const raw=newCreation(),scene={...raw,finishEnabled:true,finishCompare:false,exposure:.7};
const filters=Object.values(FINISH_FILTERS);
for(const {mix,enabled} of filters)Object.assign(scene,{[mix]:.8,[enabled]:true});
const before=structuredClone(scene);
assert.equal(flowFilters(scene,1),scene);
for(const gain of [0,.25,.5,.75]){
 const out=flowFilters(scene,gain);
 for(const {mix,enabled} of filters){
  assert.equal(out[enabled],gain>0);
  assert.equal(out[mix],.8*gain);
 }
 assert.equal(out.exposure,.7);
}
assert.deepEqual(scene,before);
const animated={...scene,motions:{finishWarpMix:{enabled:true,amplitude:.17,cycles:1,phase:0,direction:1,curve:'sine',mode:'wave'}}};
for(const t of [.6,1.5,4.2]){
 const scaled=flowFilters(animated,.5,t),phase=animationPhase(animated,t);
 assert.ok(Math.abs(sampleFrame(scaled,phase).finishWarpMix-.5*sampleFrame(animated,phase).finishWarpMix)<.00001);
 assert.equal(animated.motions.finishWarpMix.enabled,true);
}
for(const choice of [.43,.85]){
 const s={...raw},cue=scoreFlowEffect(s,{id:'lattice'},{intensity:.95,mood:'organic',colors:'auto',variety:.85},()=>choice);
 assert.equal(cue.key,choice<.5?'finishGlitchMix':'finishMosaicMix');
 for(let i=0;i<60;i++){
  s[cue.key]=effectLevel(cue,i*.17,.95);
  assert.equal(flowFilters(s,.4)[cue.key],.4*s[cue.key]);
  assert.equal(flowFilters(s,0)[cue.key],0);
 }
}
assert.equal(normalizePlayground({}).flow.fxAmount,1);
assert.equal(normalizePlayground({}).flow.fxEnabled,true);
assert.equal(normalizePlayground({flow:{fxAmount:0}}).flow.fxAmount,0);
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const p=await b.newPage({viewport:{width:1632,height:996},permissions:[]});
 const errors=[];
 p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 p.setDefaultTimeout(45000);
 await p.addInitScript(()=>{
  for(const name of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[name]=async()=>{throw Error('capture blocked')};
 });
 await p.goto(process.env.PRISMA_URL||server.url);
 await p.waitForFunction(()=>window.prismaReady);
 await p.click('#playground-open');
 await p.waitForFunction(()=>window.prismaPlayground?.engine?.decks.A&&window.prismaPlayground.engine.decks.B);
 await p.locator('[data-pg-mode=flow]:visible').first().click();
 await p.locator('[data-flow-mode=single]:visible').first().click();
 const toggle=p.getByRole('switch',{name:'Effetti',exact:true}),slider=p.locator('[data-control="flow.fxAmount"]:visible');
 await toggle.waitFor();
 const captures=process.env.PRISMA_CAPTURES;
 if(captures)mkdirSync(captures,{recursive:true});
 async function shot(key){
  if(captures)await p.screenshot({path:captures+'/'+key+'.png'});
 }
 await shot('desk');
 await p.evaluate(()=>{
  const e=prismaPlayground.engine,id=e.config.flow.singleDeck,d=e.decks[id];
  Object.assign(e.config.flow,{paused:true,intensity:0,vision:false});
  Object.assign(e.config,{autoQuality:false,resolution:360});
  Object.assign(d.state,{finishEnabled:true,finishCompare:false,finishMosaic:true,finishCellX:36,finishCellY:36,finishMosaicMix:.8});
  e.config.liveFx[id].mosaic=.8;
  const draw=e.mixer.draw.bind(e.mixer);
  e.mixer.draw=(...args)=>{window.lastOutput=args[3];return draw(...args)};
  d.dirty=true;
 });
 async function waitLevel(gain){
  await p.waitForFunction(g=>{
   const e=prismaPlayground.engine,d=e.decks[e.config.flow.singleDeck];
   return !d.submitted&&!d.dirty&&d.fxGain===g&&Math.abs(d.presented.finishMosaicMix-.8*g)<.001;
  },gain);
 }
 async function pixels(){
  return p.evaluate(()=>{
   const c=prismaPlayground.engine.mixer.canvas,t=document.createElement('canvas');
   t.width=160;t.height=90;
   const ctx=t.getContext('2d');ctx.drawImage(c,0,0,160,90);
   return [...ctx.getImageData(0,0,160,90).data].filter((_,i)=>!(i%4));
  });
 }
 await waitLevel(1);
 const max=await pixels();
 await slider.fill('50');await waitLevel(.5);
 const half=await pixels();
 await shot('half');
 await toggle.click();await waitLevel(0);
 const off=await pixels();
 assert.equal(await slider.isDisabled(),true);
 const saved=normalizePlayground(await p.evaluate(()=>prismaPlayground.getSnapshot()));
 assert.equal(saved.flow.fxAmount,.5);assert.equal(saved.flow.fxEnabled,false);
 await toggle.click();await waitLevel(.5);
 assert.equal(await slider.inputValue(),'50');
 await slider.fill('0');await waitLevel(0);
 const zero=await pixels();
 const delta=(a,b)=>a.reduce((n,x,i)=>n+Math.abs(x-b[i]),0)/a.length;
 const diff={max:delta(max,off),half:delta(half,off),zero:delta(zero,off)};
 console.log('mosaic image differences',diff);
 assert.ok(diff.max>.3&&diff.half>.1&&diff.half<diff.max&&diff.zero<.05);
 await p.evaluate(()=>{prismaPlayground.engine.config.liveFx.output.glitch=.7});
 await slider.fill('40');
 await p.waitForFunction(()=>Math.abs(window.lastOutput?.finishGlitchMix-.28)<.001);
 await p.locator('[data-flow-mode=mix]:visible').first().click();
 await p.evaluate(()=>{
  const e=prismaPlayground.engine;
  Object.assign(e.config.flow,{paused:true,vision:false});
  e.config.mix=.5;
  e.config.liveFx.A.mosaic=.8;e.config.liveFx.B.mosaic=.8;
  e.decks.A.dirty=e.decks.B.dirty=true;
 });
 await p.waitForFunction(()=>Object.values(prismaPlayground.engine.decks).every(d=>Math.abs(d.presented?.finishMosaicMix-.32)<.001));
 await toggle.click();
 await p.waitForFunction(()=>Object.values(prismaPlayground.engine.decks).every(d=>d.presented?.finishMosaic===false)&&!Object.keys(window.lastOutput).length);
 await toggle.click();
 await p.waitForFunction(()=>Object.values(prismaPlayground.engine.decks).every(d=>Math.abs(d.presented?.finishMosaicMix-.32)<.001)&&Math.abs(window.lastOutput?.finishGlitchMix-.28)<.001);
 // Keep the bypass engaged while Flow prepares and takes its own next scene.
 await toggle.click();
 await p.evaluate(()=>{
  const e=prismaPlayground.engine;
  e.config.mix=0;e.config.autoQuality=true;
  Object.assign(e.config.flow,{speed:3,mixLength:.25,intensity:.65});
  e.flow.next();
 });
 await p.waitForFunction(()=>{
  const e=prismaPlayground.engine;
  return e.decks.B?.generated&&e.config.mix>.98&&e.decks.B.presented?.finishMosaic===false&&
   e.decks.B.fxGain===0&&!Object.keys(window.lastOutput).length;
 },null,{timeout:90000});
 await toggle.click();
 await p.waitForFunction(()=>{
  const e=prismaPlayground.engine;
  return e.decks.B?.generated&&Math.abs(e.decks.B.presented?.finishMosaicMix-.32)<.001&&
   Math.abs(window.lastOutput?.finishGlitchMix-.28)<.001;
 });
 await shot('automatic');
 console.log('automatic scene',await p.evaluate(()=>prismaPlayground.engine.decks.B.name));
 assert.deepEqual(errors,[]);
 console.log('OK',filters.length,'filters · automation · automatic cues · saved bypass · solo · two decks · output');
}finally{await b.close();server?.server.close()}
