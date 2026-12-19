import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js';
import {defaultPlayground,normalizePlayground,parameterCatalog,MOD_SOURCES} from '../playground-model.js';
import {musicInputs} from '../pc-music.js';
import {PlaygroundEngine} from '../playground-engine.js';
import {LIVE_LFOS,mappedSequenceControl,seedLivePatches,setSequenceUnit,setLfoControl,lfoWave} from '../playground-signals.js';
import {filterOverlay} from '../playground-performance.js';

const config=defaultPlayground({state:newCreation(),name:'Performance',ratio:16/9,phase:0});
const engine=Object.assign(Object.create(PlaygroundEngine.prototype),{clock:0,beats:0,config,lfoTurns:{sine:0,triangle:0}});
assert.equal(new Set(MOD_SOURCES.map(([id])=>id)).size,MOD_SOURCES.length);
for(const source of Object.keys(musicInputs)){
 const address='param:A:twist';
 const linked=normalizePlayground({modulations:[{source,target:address,depth:-.8}]});
 const restored=normalizePlayground(JSON.parse(JSON.stringify(linked)));
 assert.equal(restored.modulations[0]?.source,source);
 const live=Object.assign(Object.create(PlaygroundEngine.prototype),{clock:0,beats:0,config:restored,lfoTurns:{sine:0,triangle:0},audioLevels:{[source]:.75}});
 assert.ok(Math.abs(live.modulations()[address]+.6)<1e-8,source);
 live.audioLevels=null;
 assert.deepEqual(live.modulations(),{},source+' must release to neutral');
}
{
 const old=['param:A:pFilm','param:A:pVeilMorph','param:B:pLargeSize','param:B:pLinkNodeSize','param:B:light2Power','param:A:motions.pVeilMorph.phase'];
 const next=['param:A:thinFilm','param:A:veilAmount','param:B:pSizeRatio','param:B:pNodeRatio','param:B:lights.1.power','param:A:motions.veilAmount.phase'];
 const raw={modulations:old.map(target=>({source:'kick',target,depth:-.4})),sequence:{target:old[0],tracks:[{target:old[1]},{target:old[4]}]}};
 const upgraded=normalizePlayground(raw);
 assert.deepEqual(upgraded.modulations.map(m=>m.target),next);
 assert.ok(upgraded.modulations.every(m=>m.depth===-.4));
 assert.equal(upgraded.sequence.target,next[0]);
 assert.deepEqual(upgraded.sequence.tracks.map(t=>t.target),[next[1],next[4]]);
 assert.deepEqual(normalizePlayground(upgraded).modulations,upgraded.modulations);
 assert.deepEqual(raw.modulations.map(m=>m.target),old);
}
{
 const state=newCreation();
 state.parameterRoutes=[{source:'waves',target:'ultra.config.physics.mutation_scale',depth:.1}];
 const destination='param:A:signal:waves:ultra.config.physics.mutation_scale:depth';
 const template={sequence:{enabled:true,target:destination,depth:.3,steps:[true]}};
 const config=normalizePlayground(template);
 assert.equal(config.sequence.target,destination);
 const live=Object.assign(Object.create(PlaygroundEngine.prototype),{clock:0,beats:0,config,lfoTurns:{sine:0,triangle:0}});
 const changed=live.modulatedDeck('A',{state,catalog:parameterCatalog(state)},live.modulations());
 assert.ok(changed.parameterRoutes[0].depth>.1);
 assert.equal(state.parameterRoutes[0].depth,.1);
}
assert.deepEqual(engine.modulations(),{});
assert(config.sequence.steps.some(Boolean));
const sine=LIVE_LFOS[0],target=sine.target;
setLfoControl(config,sine,'enabled',1);
assert.equal(engine.modulations(1)[target],.5);
const phase=engine.lfoTurns.sine;
setLfoControl(config,sine,'rate',1);
assert.equal(engine.modulations(0)[target],.5);
assert.equal(engine.lfoTurns.sine,phase);
assert(Math.abs(engine.modulations(.03125)[target]-.5*lfoWave('sine',phase+.125))<1e-8);
setLfoControl(config,sine,'depth',.4);
assert(Math.abs(engine.modulations()[target]-.2*lfoWave('sine',engine.lfoTurns.sine))<1e-8);
config.modulations.push({source:'sine',target:'mix',rate:4,depth:.5});
assert(engine.modulations().mix>0);
config.flow.enabled=true;
assert.equal(engine.modulations().mix,undefined);
assert(engine.modulations()[target]>0);
setLfoControl(config,sine,'enabled',0);
assert.equal(engine.modulations()[target],undefined);
config.sequence.enabled=true;
assert.equal(engine.modulations()['fx.output.glitch'],config.sequence.depth);
config.sequence.target='mix';
assert.equal(engine.modulations().mix,undefined);
assert.deepEqual(normalizePlayground(config).lfos,config.lfos);
assert.deepEqual(normalizePlayground(config).sequence,config.sequence);
const legacy=normalizePlayground({modulations:[{source:'sine',rate:2,target:'mix',depth:.45}]});
assert.equal(legacy.lfos.sine.enabled,true);
assert.equal(legacy.lfos.sine.rate,2);
assert.equal(legacy.lfos.triangle.enabled,false);
assert(legacy.sequence.tracks.every(track=>track.steps.every(hit=>!hit)));
seedLivePatches(config,true);
engine.beats=1;
assert.equal(engine.modulations()['fx.output.mosaic'],.35);
const mappedMute=mappedSequenceControl(config.sequence,'sequence.2.muted');
setSequenceUnit(mappedMute.track,mappedMute.field,1);
assert.equal(engine.modulations()['fx.output.mosaic'],undefined);
engine.beats=.75;
assert.equal(engine.modulations()['fx.output.edge'],.28);
assert.deepEqual(filterOverlay({palette:.35}),{finishPalette:true,finishPaletteMap:.35,finishEnabled:true,finishCompare:false});
const deck={state:newCreation()};deck.catalog=parameterCatalog(deck.state);
const original=structuredClone(deck.state);
config.macros[0]={value:0,routes:[{deck:'A',path:'scale',min:.5,max:2},{deck:'A',path:'palette.0',from:'#010101',to:'#fefefe'},{deck:'A',path:'lights.0.orbit.amplitude',min:0,max:1}]};
const modulated=engine.modulatedDeck('A',deck,{'macro:0':.6});
assert.notEqual(modulated.scale,original.scale);
assert.notDeepEqual(modulated.palette,original.palette);
assert.notEqual(modulated.lights[0].orbit.amplitude,original.lights[0].orbit.amplitude);
assert.deepEqual(deck.state,original);
console.log('PASS · neutral factory patches, continuous LFO rate, depth, scope phase, Flow, bypass, sequence, legacy restore and temporary deck modulation');

if(process.argv.includes('--gpu')||process.argv.includes('--ui')){
 const {startRegiaServer}=await import('../pc/server.mjs'); const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
 const {chromium}=await import('playwright');
 const server=await startCreativeServer(0);
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage();
  await page.goto(server.url+'health');
  const pixels=await page.evaluate(async()=>{
   const {PlaygroundMixer}=await import('/playground-mixer.js');
   const {filterOverlay}=await import('/playground-performance.js');
   const {LIVE_FILTERS}=await import('/playground-model.js');
   const canvas=document.createElement('canvas'),source=document.createElement('canvas');
   const w=480,h=270;source.width=w;source.height=h;
   const ctx=source.getContext('2d');
   const origin=ctx.createLinearGradient(0,0,w,h);
   origin.addColorStop(0,'#e92572');origin.addColorStop(.4,'#2556b7');origin.addColorStop(.6,'#efaa64');origin.addColorStop(1,'#0f2030');
   ctx.fillStyle=origin;ctx.fillRect(0,0,w,h);
   for(let i=0;i<24;i++){ctx.fillStyle=i%2?'#e1ddc2':'#18002f';ctx.fillRect(i*19,i*37%150,3+i%11,72);}
   const mixer=new PlaygroundMixer(canvas);mixer.upload(0,source);
   const options={mix:0,master:1,transition:'fade',direction:0,bpm:120};
   const frame=effects=>{
    mixer.draw(options,w,h,effects,.75,1/30);
    const gl=mixer.gl,pixels=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return pixels;
   };
   const difference=(a,b)=>a.reduce((total,x,i)=>total+(i%4!==3?Math.abs(x-b[i]):0),0)/(a.length*.75);
   const first=frame({}),effects={};
   for(const [key] of LIVE_FILTERS){
    if(key==='feedback'){
     // Persistence needs two different input frames.
     frame(filterOverlay({feedback:1}));ctx.fillStyle='#ffae36';ctx.fillRect(40,40,120,90);mixer.upload(0,source);
     const wet=frame(filterOverlay({feedback:1}));effects[key]=difference(wet,frame({}));
    }else{
     const dry=frame({});effects[key]=difference(frame(filterOverlay({[key]:1})),dry);
     if(difference(frame({}),dry)!==0)throw Error('Bypass '+key);
    }
   }
   const glError=mixer.gl.getError();mixer.dispose();
   return {effects,glError,visible:first.some((v,i)=>i%4!==3&&v>50)};
  });
  assert(pixels.visible);assert.equal(pixels.glError,0);
  for(const [key,delta] of Object.entries(pixels.effects))assert(delta>.005,key+' output pixels '+delta);
  console.log('PASS · 10 live GPU effects and dry frame restoration',JSON.stringify(pixels.effects));
  if(process.argv.includes('--ui')){
   const errors=[];let requests=0;
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/api/director**',route=>{requests++;return route.abort();});
   await page.goto(server.url+'?playground=1');
   await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B,{},{timeout:120000});
   const travel=await page.evaluate(()=>{
    const e=prismaPlayground.engine,c=e.config,d=e.decks.A;
    const oldRoutes=c.modulations.slice(),m=c.macros[2],base=m.value,phase=d.phase;
    c.lfos.sine.enabled=true;e.lfoTurns.sine=.25;m.value=.5;
    c.modulations=[{source:'sine',target:'macro:2',depth:1,rate:c.lfos.sine.rate}];
    e.animationWindow.cancelAnimationFrame(e.raf);e.last=performance.now();d.lastTime=e.clock;
    e.tick(e.last+100);
    const effective=(d.phase-phase)*d.state.duration/(Math.PI*2*.1);
    c.modulations=oldRoutes;c.lfos.sine.enabled=false;m.value=base;
    return {effective,base:d.state.speed};
   });
   assert(travel.effective>travel.base+.4,'LFO must change elapsed deck phase, not just the speed slider');
   // Simulate only director status. Paid calls and captures never start.
   await page.evaluate(()=>{const d=prismaPlayground.director;d.running=true;d.status('Prova locale');});
   await page.locator('[data-pg-view="mod"].pg-panel-tab').click();
   const patch=page.locator('.pg-lfo-strip[data-oscillator=sine]');
   await patch.locator('[data-performance="lfo.1.enabled"]').click();
   assert(await patch.locator('svg path').getAttribute('d'));
   await patch.locator('input[type=number]').last().fill('64');
   await patch.locator('input[type=number]').last().press('Enter');
   assert.deepEqual(await page.evaluate(()=>[prismaPlayground.director.running,prismaPlayground.engine.config.lfos.sine.depth]),[true,.64]);
   await page.locator('[data-pg-view="fx"].pg-panel-tab').click();
   await page.locator('[data-effect="fx.output.glitch"]').click();
   assert.deepEqual(await page.evaluate(()=>[prismaPlayground.director.running,prismaPlayground.engine.config.liveFx.output.glitch]),[true,.7]);
   await page.evaluate(()=>prismaPlayground.setControl('mix',.5));
   assert.equal(await page.evaluate(()=>prismaPlayground.director.running),false);
   await page.evaluate(()=>{prismaPlayground.setControl('flow.enabled',1);prismaPlayground.engine.config.flow.paused=true;});
   await page.locator('[data-pg-view="mod"].pg-panel-tab').click();
   await page.locator('[data-performance="sequence"]').click();
   assert.deepEqual(await page.evaluate(()=>[prismaPlayground.engine.flow.settings.enabled,prismaPlayground.engine.config.sequence.enabled]),[true,true]);
   await page.evaluate(()=>prismaPlayground.close());
   assert.equal(requests,0);assert.deepEqual(errors,[]);
   console.log('PASS · live LFO panel, depth and FX input during local director simulation, manual takeover, Flow + sequencer; no AI requests');
  }
 }finally{
  await browser?.close();server.server.closeAllConnections();await new Promise(resolve=>server.server.close(resolve));
 }
}
