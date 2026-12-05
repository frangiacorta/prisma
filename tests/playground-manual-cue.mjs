import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {manualFlowScene} from '../playground-flow.js';
import {normalizeFlow} from '../flow-model.js';
import {normalizeCreation} from '../creative-model.js';

const passage=manualFlowScene(normalizeFlow({seed:411,step:14}),1);
const restoredPassage=normalizeCreation(JSON.parse(JSON.stringify(passage.state)));
assert(restoredPassage.pVolumeDolly>0&&restoredPassage.motions.pVolumeDolly.enabled);
assert.deepEqual(restoredPassage.motions.pVolumeDolly.points.map(p=>[p.at,p.offset]),
 passage.state.motions.pVolumeDolly.points.map(p=>[p.at,p.offset]));

const server=await startCreativeServer(0,{studioRoot:path.resolve(process.env.PRISMA_STUDIO_ROOT||'.')});
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(90000);
 await page.addInitScript(()=>localStorage.setItem('prisma-still-refinement','off'));
 await page.goto(server.url);
 await page.locator('#playground-open').click();
 await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B);
 await page.evaluate(()=>{
  const e=prismaPlayground.engine;
  for(const id of ['A','B'])if(e.decks[id].playing)e.toggle(id);
  e.config.resolution=360;e.config.autoQuality=false;e.config.cue.settings.seed=411;
  e.mix(.37);window.previous={A:e.decks.A,B:e.decks.B,steps:e.config.flow.step};
  window.framePixels=source=>{
   const copy=document.createElement('canvas');copy.width=64;copy.height=36;
   const context=copy.getContext('2d');context.drawImage(source,0,0,64,36);
   const pixels=context.getImageData(0,0,64,36).data,levels=new Set();let hash=2166136261;
   for(let i=0;i<pixels.length;i+=4){
    levels.add(Math.round(.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]));
    for(let k=0;k<3;k++)hash=Math.imul(hash^pixels[i+k],16777619);
   }
   return {hash,tones:levels.size};
  };
  prismaPlayground.openScenes();
 });
 const status=()=>page.evaluate(()=>prismaPlayground.getStatus());
 const ready=()=>page.waitForFunction(()=>prismaPlayground.getStatus().cue.status==='ready');
 const generate=page.locator('[data-action="cue.generate"]'),load=page.locator('[data-action="cue.load"]');
 await page.locator('.pg-cue-settings > summary').click();
 await page.locator('[data-control="cue.colors"]').selectOption('neon');
 await page.waitForFunction(()=>{const e=prismaPlayground.engine;return ['A','B'].every(id=>e.decks[id].canvas.height===360&&!e.decks[id].submitted&&!e.decks[id].dirty);});
 const originalImage=await page.evaluate(()=>framePixels(prismaPlayground.engine.mixer.canvas).hash);
 await generate.click();await ready();
 assert.equal((await status()).cue.availableDeck,null);assert(await load.isDisabled());
 assert(await page.locator('.pg-cue-preview canvas').isVisible());
 const evidence=await page.evaluate(()=>{
  const p=prismaPlayground,e=p.engine,d=e.cueDeckScene;
  return {renderer:d.renderer.hardwareInfo().name,seed:d.state.seed,name:d.name,palette:d.state.palette,
   immutable:e.decks.A===previous.A&&e.decks.B===previous.B&&e.config.flow.step===previous.steps&&!e.job&&
    !e.decks.A.playing&&!e.decks.B.playing&&!p.loadCue('B'),mix:e.outputMix,
   recipe:e.config.cue.prepared.recipe,readyPhase:d.phase,realFrame:[d.canvas.width,d.canvas.height],
   cuePixels:framePixels(d.canvas),airPixels:framePixels(e.mixer.canvas)};
 });
 assert(evidence.immutable);assert.equal(evidence.mix,.37);assert.equal(evidence.recipe.colors,'neon');
 assert.deepEqual(evidence.palette,['#8c47ff','#ff36a5','#32e5dd']);
 assert.equal(evidence.airPixels.hash,originalImage,'La nuova anteprima non cambia alcun pixel del mix fermo.');
 assert(evidence.cuePixels.tones>24,'L’anteprima contiene luminanze distinte.');
 assert.notEqual(evidence.cuePixels.hash,originalImage);
 const shot=process.env.PRISMA_CUE_SHOT||process.argv.find(v=>v.startsWith('--shot='))?.slice(7);
 const enlarged=page.getByRole('button',{name:'Ingrandisci anteprima fuori onda'});
 await enlarged.click();assert.equal(await page.locator('.pg-cue-preview').getAttribute('aria-expanded'),'true');
 if(shot)await page.screenshot({path:shot});
 await page.getByRole('button',{name:'Riduci anteprima fuori onda'}).click();
 // The previous prepared scene survives an individual compile failure.
 assert(await page.evaluate(async()=>{
  const e=prismaPlayground.engine,original=e.prepareScene,ready=e.cueDeckScene;
  try{
   e.prepareScene=async()=>{throw Error('Interruzione di prova');};
   return !(await e.generateCue())&&e.cueStatus().status==='error'&&e.cueDeckScene===ready&&e.outputMix===.37;
  }finally{e.prepareScene=original;}
 }));
 // A newer request wins even when an older compile is already pending.
 await page.evaluate(async()=>{
  const e=prismaPlayground.engine;
  window.requests=Promise.all([e.generateCue(),e.generateCue()]);
 });
 assert.deepEqual(await page.evaluate(()=>window.requests),[false,true]);
 const save=await page.evaluate(async()=>{
  const e=prismaPlayground.engine,normalized=(await import('./playground-model.js')).normalizePlayground;
  const back=normalized(JSON.parse(JSON.stringify(prismaPlayground.getSnapshot())));
  return {settings:back.cue.settings,recipe:back.cue.prepared.recipe,sameSeed:e.cueDeckScene.state.seed,first:e.config.cue.settings.seed};
 });
 assert.equal(save.settings.step,4);assert.equal(save.recipe.step,3);
 assert.notEqual(save.sameSeed,evidence.seed);
 // Restoring a saved performance reproduces the last prepared scene without
 // advancing its series or taking either channel to air.
 assert(await page.evaluate(async()=>{
  const e=prismaPlayground.engine,old=e.cueDeckScene;
  e.cueDeckScene=null;old.renderer.dispose();
  const ok=await e.generateCue(true);
  return ok&&e.cueDeckScene.state.seed===old.state.seed&&e.cueDeckScene.phase===old.phase&&
   e.config.cue.settings.step===4&&e.outputMix===.37;
 }));
 await page.evaluate(()=>prismaPlayground.engine.mix(0));
 await page.waitForFunction(()=>prismaPlayground.engine.cueDeck()==='B');
 assert.equal(await page.evaluate(()=>prismaPlayground.loadCue('A')),false);
 await load.click();assert.equal((await status()).cue.status,'empty');
 assert(await page.evaluate(()=>{const e=prismaPlayground.engine;return e.decks.A===previous.A&&e.decks.B!==previous.B&&e.config.mix===0&&!e.job;}));
 // A manually started transition blocks replacement until the opposite endpoint.
 await page.evaluate(()=>{const e=prismaPlayground.engine;e.config.duration=.35;e.config.curve='in';e.take(1);window.duringTransition=e.cueDeck();});
 assert.equal(await page.evaluate(()=>window.duringTransition),null);
 await page.waitForFunction(()=>prismaPlayground.engine.cueDeck()==='A');
 await page.keyboard.press('o');await ready();await page.keyboard.press(']');
 await page.waitForFunction(()=>prismaPlayground.getStatus().cue.status==='empty');
 assert(await page.evaluate(()=>{const e=prismaPlayground.engine;return e.decks.A!==previous.A&&e.config.mix===1&&e.config.curve==='in'&&e.config.duration===.35;}));
 assert(await page.evaluate(async()=>{
  const e=prismaPlayground.engine;
  const original=e.decks.A,phase=original.phase,speed=original.state.speed;
  const pending=e.generateCue();e.flow.start();e.config.flow.paused=true;
  const cancelled=!(await pending)&&!e.cueDeckScene&&!e.cueBusy;
  const {newCreation}=await import('./creative-model.js');
  original.state.speed=.42;
  const replaced=await e.load('A',{state:newCreation(),name:'Scena sostitutiva'});
  const warm=original!==e.decks.A&&!original.renderer.gl.isContextLost();
  e.flow.stop();return cancelled&&replaced&&warm&&!e.config.flow.enabled&&e.decks.A===original&&
   e.decks.A.phase===phase&&e.decks.A.state.speed===speed&&e.config.mix===1;
 }));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,manualMix:.37,endpoints:[0,1],gpu:evidence.renderer,preview:evidence.realFrame,tones:evidence.cuePixels.tones,onAirHash:originalImage,name:evidence.name,phase:evidence.readyPhase}));
}finally{await browser?.close();server.server.closeAllConnections();await new Promise(resolve=>server.server.close(resolve));}
