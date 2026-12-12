import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {hasMotion,newCreation,normalizeCreation} from '../creative-model.js';

const volume=normalizeCreation({...newCreation(),grainSource:'body',grainMotion:false,sceneGrains:0,
 pVolumeSource:1,pVolumeContinuity:1,pVolumeSmoke:.6,pTravel:0,pVortex:0});
assert.ok(hasMotion(volume),'Il fumo usa il tempo di scena anche quando i granelli sono fermi');
assert.equal(hasMotion({...volume,pVolumeSmoke:0}),false);
assert.ok(hasMotion({...volume,pVolumeSmoke:0,grainMotion:true,pTravel:.5}));
assert.ok(hasMotion({...volume,pVolumeSmoke:0,parameterRoutes:[{source:'fieldShift',target:'pVolumeSmoke',depth:1}]}));
assert.equal(hasMotion({...volume,pVolumeDensity:0}),false);

const root=process.argv[2]||fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
 const address='http://localhost:8419/',errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route(address+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  return file?r.fulfill({path:path.join(root,file)}).catch(()=>r.fulfill({status:404})):r.fulfill({contentType:'text/html',body:'<button></button><canvas></canvas>'});
 });
 await page.goto(address);
 await page.evaluate(async()=>{
  const [{PlaygroundEngine},{newCreation},{normalizePlayground},{bindStillButton}]=await Promise.all([
   import('./playground-engine.js'),import('./creative-model.js'),import('./playground-model.js'),import('./still-preview.js')
  ]);
  const a=newCreation(),b={...newCreation(),grainSource:'body',grainMotion:false,sceneGrains:1,pCount:12000,pSize:2,pSoftness:.2};
  const config=normalizePlayground({mix:.5,resolution:360,ratio:1,decks:{A:{name:'Ferma',state:a,playing:true,ratio:1},B:{name:'Granelli',state:b,playing:false,ratio:1}}});
  const completed=window.completed=[];
  window.live=new PlaygroundEngine(document.querySelector('canvas'),config,(event,id,plan)=>{if(event==='refined')completed.push([id,plan.width,plan.height,plan.samples]);});
  bindStillButton(document.querySelector('button'));
  await Promise.all(['A','B'].map(id=>live.load(id,config.decks[id])));
  // Hold a live adaptive tier low, as after a heavy previous scene. This
  // exercises every resolution step deterministically on a fast test GPU.
  live.scale=.42;live.lastAdapt=Infinity;
 });
 const wait=async(expression,timeout=60000)=>{
  try{await page.waitForFunction(expression,undefined,{timeout});}
  catch(error){
   console.error(await page.evaluate(()=>({completed,freeze:live.config.freeze,phase:live.flow.phase,
    decks:Object.fromEntries(Object.entries(live.decks).map(([id,d])=>[id,{frames:d.frames,timeVarying:d.timeVarying,stage:d.stillStage,eligible:!!d.stillTicket}]))})));
   throw error;
  }
 };
 await wait(()=>completed.some(x=>x[0]==='A'&&x[3]===4)&&completed.some(x=>x[0]==='B'&&x[3]===4));
 const initial=await page.evaluate(()=>({stages:[...completed],phase:live.decks.A.phase,frames:live.decks.A.frames,playing:live.decks.A.playing,renderer:live.still.renderer.hardwareInfo().name,output:[live.mixer.canvas.width,live.mixer.canvas.height],error:live.still.renderer.gl.getError()}));
 assert.ok(initial.phase>0&&initial.playing);assert.deepEqual(initial.output,[360,360]);assert.equal(initial.error,0);assert.ok(initial.frames<=5);
 for(const id of ['A','B']){
  const stages=initial.stages.filter(x=>x[0]===id);
  assert.ok(stages.length>=3);assert.ok(stages[0][1]>150&&stages[0][1]<360);
  assert.ok(stages.some(x=>x[1]===360&&x[2]===360),'prima il fotogramma alla risoluzione di uscita');
  assert.deepEqual(stages.at(-1),[id,540,540,4]);
 }
 // XY maintains its last position. Refine the effective pose and retain
 // temporary modulation when switching back to full-resolution rendering.
 await page.evaluate(()=>{
  live.config.xyX=0;live.config.macros[0].value=.75;
  live.config.macros[1]={value:.5,routes:[{deck:'A',path:'deform',min:0,max:.8}]};
  live.config.modulations=[{source:'x',target:'macro:1',depth:.8}];
 });
 await wait(()=>Math.abs(live.decks.A.lastScene.deform-.56)<1e-6&&live.decks.A.stillStage>0);
 await page.evaluate(()=>{live.config.macros[0].value=.25;});
 await wait(()=>Math.abs(live.decks.A.lastScene.deform-.24)<1e-6&&live.decks.A.stillStage>0);
 await page.evaluate(()=>{
  live.config.lfos.sine={enabled:true,rate:.6,depth:1};
  live.config.modulations=[{source:'sine',target:'macro:1',depth:.7,rate:.6}];
  window.lfoFrame=live.decks.A.frames;
 });
 await wait(()=>live.decks.A.frames>window.lfoFrame+5&&!live.decks.A.stillTicket);
 await page.evaluate(()=>{live.config.modulations=[];});
 await wait(()=>live.decks.A.lastScene.deform===live.decks.A.state.deform&&live.decks.A.stillStage>0);
 // Remove the still image synchronously on an edit. A cancelled job never
 // publishes a stale pass, even if a different preset replaces the deck.
 await page.evaluate(()=>{live.setParameter('A','deform',.48);if(live.decks.A.stillStage)throw Error('Livello precedente ancora attivo');live.setParameter('A','motions.rotateY.enabled',true);});
 await wait(()=>live.decks.A.frames>8&&!live.decks.A.stillTicket);
 await page.evaluate(()=>{live.config.freeze=true;});await wait(()=>live.decks.A.stillStage>0);
 await page.evaluate(()=>{live.config.freeze=false;});await wait(()=>!live.decks.A.stillTicket);
 await page.evaluate(()=>{live.setHeldFx('B','feedback',.7);});await wait(()=>!live.decks.B.stillTicket);
 await page.evaluate(()=>{
  live.setHeldFx('B','feedback',0);
  Object.assign(live.decks.B.state,{finishFeedback:true,finishFeedbackMix:0,
   parameterRoutes:[{source:'fieldShift',target:'finishFeedbackMix',depth:1}]});
  live.refresh('B');
 });
 await wait(()=>!!live.decks.B.renderer.feedbackFinishing?.previous&&!live.decks.B.stillTicket);
 await page.waitForTimeout(800);
 assert.equal(await page.evaluate(()=>!!live.decks.B.stillTicket),false);
 await page.evaluate(()=>{Object.assign(live.decks.B.state,{finishFeedback:false,parameterRoutes:[]});live.refresh('B');document.querySelector('button').click();});
 await page.waitForTimeout(900);assert.equal(await page.evaluate(()=>!!live.decks.B.stillTicket),false);
 await page.evaluate(()=>{document.querySelector('button').click();live.config.freeze=true;live.mix(1);});
 await wait(()=>live.decks.B.stillStage>0&&!live.decks.A.stillTicket);
 const externalPromise=page.waitForEvent('popup');await page.evaluate(()=>{const popup=window.open('about:blank');live.useOutputWindow(popup);});
 const external=await externalPromise;
 await page.evaluate(()=>{live.refresh('B');});await wait(()=>live.decks.B.stillStage>0,70000);
 await external.close();
 await page.evaluate(()=>{live.config.flow.enabled=true;live.config.flow.paused=true;live.config.flow.cameraMode='forward';live.mix(.45);live.refresh('A');live.refresh('B');
  live.job={from:.2,to:.7,start:live.clock-.5,seconds:1,curve:'linear',ready:null};
 });
 await wait(()=>live.flow.phase!=='idle'&&live.decks.A.stillStage>0&&live.decks.B.stillStage>0);
 assert.ok(await page.evaluate(()=>!!live.job&&Math.abs(live.config.mix-.45)<.01));
 // A slow stage finishing after a preset switch must never overwrite that deck.
 await page.evaluate(()=>{
  live.mix(0);const r=live.still.renderer,draw=r.drawAccumulated.bind(r);
  r.drawAccumulated=async(...args)=>{
   if(live.still.work?.id==='A'&&!window.delayed){window.delayed=true;
    await new Promise(resolve=>window.releaseStage=resolve);
    window.oldWasCancelled=args.at(-1).cancelled();
   }
   return draw(...args);
  };
  live.refresh('A');
 });
 await wait(()=>!!window.delayed);
 await page.evaluate(async()=>{
  const state={...live.decks.A.state,palette:['#ff2200']};
  const ok=await live.load('A',{state,name:'Nuova scena',ratio:1,phase:0,playing:false});
  if(!ok)throw Error('Nuovo banco non pronto');
  window.releaseStage();
 });
 await wait(()=>window.oldWasCancelled===true&&live.decks.A.stillStage>0);
 const aa=await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js'),r=new Renderer(document.createElement('canvas')),s=live.decks.B.state;
  const draw=async(w,samples,stillPreview)=>{if(!await r.drawAccumulated(s,0,w,w,{samples,stillPreview,quality:'final'}))throw Error('Passaggio non completato');return r.pixels();};
  try{
   const base=await draw(128,1,false),refined=await draw(128,4,true),large=await draw(256,1,false);
   let changed=0,error=0,baseError=0;
   for(let y=0;y<128;y++)for(let x=0;x<128;x++)for(let k=0;k<3;k++){
    const i=4*(y*128+x)+k,j=4*(y*2*256+x*2)+k;
    const exact=(large[j]+large[j+4]+large[j+1024]+large[j+1028])/4;
    if(refined[i]!==base[i])changed++;
    error+=Math.abs(refined[i]-exact);baseError+=Math.abs(base[i]-exact);
   }
   Object.assign(s,{finishEnabled:true,finishCompare:true,finishMosaic:true,finishMosaicMix:1,finishCellX:100,finishCellY:100,
    finishRegionsEnabled:true,finishRegionMosaic:true,finishRegions:[{id:1,x:0,y:0,w:50,h:100}]});
   const before=await draw(128,1,true),exported=await draw(128,1,false);
   s.finishCompare=false;const after=await draw(128,1,true);
   let beforeMismatch=0,afterMismatch=0,inside=0,outside=0;
   for(let i=0;i<base.length;i++){
    if(before[i]!==base[i])beforeMismatch++;
    if(after[i]!==exported[i])afterMismatch++;
    if(after[i]!==before[i]){if(Math.floor(i/4)%128<64)inside++;else outside++;}
   }
   return {changed,error,baseError,beforeMismatch,afterMismatch,inside,outside,gl:r.gl.getError(),length:refined.length};
  }finally{r.dispose();live.dispose();}
 });
 assert.equal(aa.gl,0);assert.equal(aa.length,128*128*4);
 assert.ok(aa.changed>150);assert.ok(aa.error<aa.baseError*.25,JSON.stringify(aa));
 assert.equal(aa.beforeMismatch,0);assert.equal(aa.afterMismatch,0);assert.ok(aa.inside>300);assert.equal(aa.outside,0);
 const smoke=await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js'),{normalizeCreation,hasMotion}=await import('./creative-model.js');
  const {state}=await fetch('./previews/fumo-in-sezione.prisma.json').then(r=>r.json());
  const s=normalizeCreation({...state,grainMotion:false,pTravel:0,pVortex:0,pCount:1000,fieldDensity:0,fieldTint:0});
  for(const t of Object.values(s.motions))t.enabled=false;
  const r=new Renderer(document.createElement('canvas'));
  try{
   const opts={quality:'fast',preview:true,geometryBudget:.55,cooperative:false};
   const frame=async(phase)=>{await r.prepareAsync(s,phase,opts);if(!r.draw(s,phase,96,96,opts)||!await r.waitForGpu())throw Error('Volume non pronto');return r.pixels();};
   const a=await frame(0),b=await frame(1.7);
   let pixels=0;for(let i=0;i<a.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])))>=2)pixels++;
   return {pixels,hasMotion:hasMotion(s)};
  }finally{r.dispose();}
 });
 assert.ok(smoke.hasMotion&&smoke.pixels>=50,JSON.stringify(smoke));
 assert.deepEqual(errors,[]);console.log(JSON.stringify({initial,aa,smoke}));
}finally{await browser.close();}
