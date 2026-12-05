import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {META} from '../model.js';
import {parameterUnits} from '../parameter-units.js';
import {FLOW_STUDIES,applyFlowStudy,flowStudyPalette} from '../flow-studies.js';

const studio=['../','../'].map(p=>new URL(p,import.meta.url)).find(p=>existsSync(new URL('renderer.js',p)));
const recipe=(f,seed)=>applyFlowStudy(newCreation(),f.id,{seed});
const custom=['#211944','#c34588','#baeab4'];
const integers=new Set(Object.entries(META).filter(([key,meta])=>['count','choice','identifier'].includes(parameterUnits(key,meta).kind)).map(([key])=>key));
const silhouettes=new Set(),palettes=new Set();
for(const f of FLOW_STUDIES){
 const initial=recipe(f,1167),normalized=normalizeCreation(initial);
 assert.deepEqual(initial,recipe(f,1167));
 assert.equal(normalized.engine,initial.engine);
 assert.deepEqual(normalized.palette,initial.palette);
 assert.deepEqual(applyFlowStudy(newCreation(),f.id,{palette:custom}).palette,custom);
 palettes.add(flowStudyPalette(f.id,1167).join());
 silhouettes.add([initial.cellMorph,initial.fractalAmount,initial.loopKnot,initial.filLength,initial.veilAmount,initial.structSlices,initial.structRadial,initial.growthAmount,initial.botGrowth,initial.structWeaveNodes,initial.pReentry,initial.pVolumeContinuity,initial.pTrailCount,initial.pLinks,initial.pTentacle].join());
 for(let i=0;i<30;i++){
  const s=recipe(f,i*113);
  for(const [key,value] of Object.entries(s)){
   const m=META[key];if(!m||typeof value!=='number')continue;
   assert(Number.isFinite(value)&&value>=m[1]&&value<=m[2],f.id+' invalid '+key+'='+value);
   if(integers.has(key))assert(Number.isInteger(value),f.id+' noninteger '+key);
  }
  assert(s.pCount<=40000&&s.pTrailCount<=2200&&(!s.filLength||s.filCount<=4200),f.id+' live budget');
 }
}
assert.equal(silhouettes.size,FLOW_STUDIES.length);assert.equal(palettes.size,FLOW_STUDIES.length);
console.log('PASS',FLOW_STUDIES.length,'constructions × 30 seeds, valid controls, bounded geometry, palette and preset round trips.');
if(!process.argv.includes('--gpu'))process.exit(0);

const {chromium}=await import('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true}),out='local/prisma-flow-133/studies';
const liveSteps=process.argv.find(arg=>arg.startsWith('--steps='))?.slice(8).split(',').map(Number);
const checkGrains=process.argv.includes('--grain-mix');
try{
 await mkdir(out,{recursive:true});
 const page=await browser.newPage({viewport:{width:384,height:216}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const base='http://localhost:8418/';
 await page.route(base+'**',async route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(!file)return route.fulfill({contentType:'text/html',body:'<style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(base);
 await page.evaluate(async()=>{const {Renderer}=await import('/renderer.js');window.renderer=new Renderer(document.querySelector('canvas'));});
 let scenes=FLOW_STUDIES.map((study,index)=>({id:study.id,state:recipe(study,417+113*index),phase:.52}));
 if(liveSteps){
  const {flowScene}=await import('../playground-flow.js'),{normalizeFlow,flowChoice}=await import('../flow-model.js');
  scenes=liveSteps.map(step=>{const f=normalizeFlow({step});return {id:flowChoice(f).id+'-'+step,...flowScene(f)};});
 }
 if(checkGrains){
  const {flowScene,FlowDirector}=await import('../playground-flow.js'),{normalizeFlow,flowChoice}=await import('../flow-model.js');
  scenes=[];
  for(const name of ['knot','plates']){
   const step=Array.from({length:FLOW_STUDIES.length},(_,i)=>i).find(i=>flowChoice(normalizeFlow({step:i})).id===name);
   assert(Number.isInteger(step));
   const auto=normalizeFlow({step}),source=flowScene(auto);
   const automaticDeck=structuredClone(source),automaticEngine={config:{mix:0,flow:auto},decks:{A:automaticDeck}};
   const lightness=hex=>.2126*parseInt(hex.slice(1,3),16)+.7152*parseInt(hex.slice(3,5),16)+.0722*parseInt(hex.slice(5,7),16);
   const control=new FlowDirector(automaticEngine);control.scores.set(automaticDeck,automaticDeck.score);
   control.modulate(.1);
   automaticEngine.config.flow.colors='custom';automaticEngine.config.flow.palette=['#151626','#415e6a'];
   for(let i=0;i<38;i++)control.modulate(.1);
   if(lightness(source.state.background)>=148)assert(lightness(automaticDeck.state.background)>133,'Pale ground was lost');
   for(const grainMix of [0,.45,1]){
    const scene=flowScene(normalizeFlow({step,grainMix}));
    assert.equal(scene.state.sceneGrains,grainMix);assert.equal(scene.state.grainSource,'body');
    assert.equal(scene.state.bgMode,'solid');assert.equal(scene.state.background,scene.state.background2);
    if(grainMix>0)assert(scene.state.pCount>0&&scene.state.pOpacity>0);
    scenes.push({id:name+'-'+grainMix,...scene,family:name});
    if(grainMix===1)scenes.push({id:name+'-background',...scene,state:{...scene.state,pCount:0},family:name});
    const paletteTest=structuredClone(scene);
    const engine={config:{mix:0,flow:normalizeFlow({step,grainMix})},decks:{A:paletteTest}};
    const director=new FlowDirector(engine);director.scores.set(paletteTest,paletteTest.score);
    const original=paletteTest.state.background;
    director.modulate(.1);
    engine.config.flow.colors='custom';engine.config.flow.palette=['#c5814e','#ffde99'];
    for(let i=0;i<38;i++)director.modulate(.1);
    assert.notEqual(paletteTest.state.background,original);
    assert.equal(paletteTest.state.background2,paletteTest.state.background);
    engine.config.flow.colors='auto';for(let i=0;i<38;i++)director.modulate(.1);
    assert.equal(paletteTest.state.background,original);
   }
  }
 }
 for(const {id,state,phase,family} of scenes){
  const s=normalizeCreation(state);
  const metrics=await page.evaluate(async({s,phase,id,family})=>{
   const start=performance.now(),r=window.renderer,o={preview:true,quality:'fast',liveDynamics:true,geometryBudget:.65,cooperative:false};
   assertReady(await r.prepareAsync(s,phase,o));assertReady(r.draw(s,phase,384,216,o));assertReady(await r.waitForGpu(o));
   function assertReady(v){if(!v)throw Error('Incomplete frame');}
   const g=r.gl,pixels=new Uint8Array(384*216*4);
   g.readPixels(0,0,384,216,g.RGBA,g.UNSIGNED_BYTE,pixels);
   if(family){window.grainSamples??={};window.grainSamples[id]=pixels;}
   let lit=0,bright=0,peak=0,total=0,total2=0;
   for(let i=0;i<pixels.length;i+=4){
    const level=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
    if(level>32)lit++;if(level>85)bright++;peak=Math.max(peak,level);total+=level;total2+=level*level;
   }
   const area=pixels.length/4,mean=total/area;
   return {lit:lit/area,bright:bright/area,peak:Math.round(peak),contrast:Math.sqrt(Math.max(0,total2/area-mean*mean)),gl:g.getError(),firstMs:Math.round(performance.now()-start)};
  },{s,phase,id,family});
  console.log(id,JSON.stringify(metrics));
  await page.screenshot({path:out+'/'+id+'.png'});
  assert.equal(metrics.gl,0);
  if(!id.endsWith('-background'))assert(metrics.peak>60&&metrics.contrast>4&&metrics.lit>.002,id+' invisible');
 }
 if(checkGrains)for(const family of ['knot','plates']){
  const result=await page.evaluate(name=>{
   const frame=level=>window.grainSamples[name+'-'+level],area=frame('background').length/4;
   function changed(first,second){
    const a=frame(first),b=frame(second);let edges=0;
    for(let i=0;i<a.length;i+=4)if(Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))>14)edges++;
    return edges/area;
   }
   return {silhouette:[0,.45,1].map(mix=>changed(mix,'background')),deltas:[changed(0,.45),changed(.45,1),changed(0,1)]};
  },family);
  console.log(family,JSON.stringify(result));
  assert(result.silhouette.every(v=>v>.015),family+' lost its subject');
  assert(result.deltas.every(v=>v>.003),family+' has indistinguishable mixes');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
