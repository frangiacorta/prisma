import assert from 'node:assert/strict';
import {BOTANICAL_GROWTH_KEYS,BOTANICAL_META} from '../botanical-model.js';
import {newCreation} from '../creative-model.js';
import {conditionActivation,controlCondition} from '../control-help.js';
import {audioTargets} from '../audio-model.js';
import {assistantCatalog} from '../assistant-model.js';
import {BOTANICAL_SEARCH_ALIASES,CONTROL_NAMES,essentialKeys} from '../control-vocabulary.js';
import {simplifyShape} from '../inspector-state.js';
import {parameterUnits} from '../parameter-units.js';
import {presetFamily} from '../preset-families.js';
import {META} from '../model.js';

const engines=['solid','particles'];
const objectives={botGrowth:'botShoots',botBranchGrowth:'botBranching',botLeafGrowth:'botLeaves',botFlowerGrowth:'botBloom'};
const conditionalControls=[
 ['loopTurns',{loopAmount:.4,loopKnot:0},{loopKnot:.67}],
 ['structSliceWidth',{structSlices:0},{structSlices:.74}],
 ['structFoldCount',{structFold:0},{structFold:.22}],
 ['cellExposure',{cellMorph:.4,cellBubbles:0},{cellBubbles:.8}],
 ['cellSpineWidth',{cellMorph:0,cellSpines:0},{cellMorph:.8,cellSpines:.8}],
 ['petalWeaveTurns',{petalAmount:.4,petalWeave:0},{petalWeave:.48}],
 ['petalContactGap',{petalAmount:.7,petalCollision:0,petalSphereCollision:0},{petalCollision:.65}],
 ['filBaseCurve',{filLength:.5,filWidth:.04,filBaseWidth:0},{filBaseWidth:.65}],
 // A plant with hidden particles must expose the grain layer for cloud warp.
 ['pWarp',{pOrganic:0,grainMotion:false,grainDispersal:0},{pOrganic:.38,grainDispersal:.4,sceneGrains:.66,pOpacity:.7,pCount:32000}]
];
for(const engine of engines){
 const initial={...newCreation(),engine};
 const catalog=assistantCatalog(initial);
 for(const key of BOTANICAL_GROWTH_KEYS){
  const companion=objectives[key];
  assert.equal(controlCondition(initial,key),'',key);
  assert.deepEqual(conditionActivation(initial,companion),{[key]:.75},companion);
  assert(audioTargets(engine).includes(key),key);
  assert(essentialKeys('shape').has(key),key);
  assert(BOTANICAL_SEARCH_ALIASES[key].length,key);
  assert(catalog.parameters[key]&&catalog.motionTracks[key],key);
  assert.equal(parameterUnits(key,BOTANICAL_META[key]).format(.75),'75%',key);
  const scene={...structuredClone(initial),[key]:.75};
  assert.equal(controlCondition(scene,companion),'',companion);
  assert.equal(controlCondition(scene,'structWeaveReach'),'');
  assert.equal(controlCondition(scene,'stemBend'),'');
  assert.equal(controlCondition(scene,'filWind'),'');
  assert.equal(presetFamily(scene),'branches');
  scene[key]=0;
  Object.assign(scene.motions[key],{enabled:true,mode:'points',points:[{at:0,offset:0},{at:.5,offset:.6},{at:1,offset:0}]});
  assert.equal(controlCondition(scene,companion),'',companion+' animated');
  assert.equal(presetFamily(scene),'branches');
  scene[key]=.75;
  simplifyShape(scene);
  assert.equal(scene[key],0,key);
  assert.equal(scene.motions[key].enabled,false,key);
 }
 const onlyLeaves={...initial,botLeafGrowth:.45};
 assert.deepEqual(conditionActivation(onlyLeaves,'botBloom'),{botFlowerGrowth:.75});
 assert.equal(onlyLeaves.botLeafGrowth,.45);
 const flowersWithoutQuantity={...initial,botFlowerGrowth:.45,botBloom:0};
 assert.deepEqual(conditionActivation(flowersWithoutQuantity,'botFlowerSize'),{botBloom:.8});
 const botanical={...initial,botGrowth:.5,pCount:0,pOpacity:0,pLinks:0,pTrailCount:0};
 for(const [key,base,patch] of conditionalControls){
  const scene={...botanical,...base};
  const untouched=structuredClone(scene);
  const expected={...patch};
  if(engine==='particles'&&key==='pWarp')delete expected.sceneGrains;
  assert.deepEqual(conditionActivation(scene,key),expected,key);
  assert.deepEqual(scene,untouched,key+' changed the scene before applying');
  assert.equal(controlCondition({...scene,...patch},key),'',key);
 }
 assert.equal(controlCondition(botanical,'structWeaveCradle'),'');
 if(engine==='particles'){
  const visibleCloud={...botanical,pCount:1000,pOpacity:.6};
  assert.equal(controlCondition(visibleCloud,'filLength'),'');
  assert.equal(conditionActivation(visibleCloud,'filLength'),null);
  assert.match(controlCondition({...visibleCloud,botGrowth:0,pOpacity:0},'filLength'),/Opacità dei granelli/);
 }
}
console.log('Botanical components, dependencies, targets, percentage units and reset passed in both representations');

if(process.argv.includes('--ui')){
 const {chromium}=await import('playwright');
 const {fileURLToPath}=await import('node:url');
 const origin='http://localhost:8378/';
 const studio=new URL('../',import.meta.url);
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const engine of engines){
   const page=await browser.newPage({viewport:{width:1366,height:900}});
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route(origin+'**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
    return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
   });
   await page.goto(origin+'?engine='+engine);
   await page.locator('#tabs [data-tab="shape"]').click();
   assert.match(await page.locator('#shape-base > summary').textContent(),/^Forma di base/);
   assert.equal(await page.locator('#shape-botanical').count(),0);
   const values=[.22,.37,.48,.61];
   for(const [index,key] of BOTANICAL_GROWTH_KEYS.entries()){
    const slider=page.locator('#controls input[data-param="'+key+'"]');
    const numeric=page.locator('#controls input[data-number="'+key+'"]');
    await slider.evaluate(el=>{for(let node=el.closest('details');node;node=node.parentElement.closest('details'))node.open=true;});
    assert(await slider.isVisible(),key);
    assert(await numeric.isVisible(),key);
    assert.equal(await slider.evaluate(el=>el.closest('.param').querySelector('label').textContent.trim()),BOTANICAL_META[key][0]);
    await numeric.fill(String(values[index]));
    await numeric.press('Tab');
    await page.waitForFunction(([param,value])=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state[param]===value,[key,values[index]]);
   }
   const stored=await page.evaluate(keys=>keys.map(key=>JSON.parse(localStorage.getItem('prisma-current-v2')).state[key]),BOTANICAL_GROWTH_KEYS);
   assert.deepEqual(stored,values,engine);
   const effects=page.locator('#controls .overview-active');
   await effects.locator('summary').click();
   for(const key of BOTANICAL_GROWTH_KEYS)assert(await effects.getByRole('button',{name:'Disattiva '+BOTANICAL_META[key][0],exact:true}).isVisible(),key);
   await effects.getByRole('button',{name:'Disattiva '+BOTANICAL_META.botFlowerGrowth[0],exact:true}).click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state.botFlowerGrowth===0);
   const after=await page.evaluate(keys=>keys.map(key=>JSON.parse(localStorage.getItem('prisma-current-v2')).state[key]),BOTANICAL_GROWTH_KEYS);
   assert.deepEqual(after,[...values.slice(0,3),0],engine);
   const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
   const beforePrimitive=await state();
   assert.match(await page.locator('#shape-botanical > summary').textContent(),/^Crescita botanica/);
   assert.match(await page.locator('#shape-botanical + #shape-base > summary').textContent(),/^Forma di supporto/);
   assert.equal(await page.locator('#shape-base [data-base-form]').count(),7);
   await page.locator('#shape-base > summary').evaluate(summary=>summary.parentElement.open=true);
   await page.locator('#shape-base [data-base-form="2"]').click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state.baseForm===2);
   assert.deepEqual(await state(),{...beforePrimitive,baseForm:2},engine);
   await page.locator('#tabs [data-tab="motion"]').click();
   for(const key of BOTANICAL_GROWTH_KEYS)assert(await page.locator('#add-animation option[value="motions.'+key+'"]').count(),key);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Chrome showed four editable growth controls, separate saved values, individual effect toggles and four tracks in both representations');

  const presetPath=process.env.PRISMA_BOTANICAL_CASE;
  if(presetPath){
   const {readFile}=await import('node:fs/promises');
   const preset=JSON.parse(await readFile(presetPath,'utf8'));
   const page=await browser.newPage({viewport:{width:1366,height:900}});
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route(origin+'**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
    if(file==='previews/local-botanical.prisma.json')return route.fulfill({json:preset});
    return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
   });
   const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')));
   await page.goto(origin+'?preset=previews/local-botanical.prisma.json');
   await page.waitForFunction(()=>window.prismaReady&&!new URLSearchParams(location.search).has('preset'),undefined,{timeout:90000});
   await page.locator('#tabs [data-tab="shape"]').click();
   const before=await saved();
   assert.equal(before.state.grainSource,'cloud');
   assert.equal(before.state.pOpacity,0);
   assert.equal(before.state.botShoots,preset.state.botShoots);
   assert.match(await page.locator('#shape-botanical + #shape-base > summary').textContent(),/^Forma di supporto/);
   assert.match(await page.locator('#shape-base [role="note"]').textContent(),/ancoraggio dei germogli/i);
   for(const key of BOTANICAL_GROWTH_KEYS)assert(await page.locator('#shape-botanical [data-param="'+key+'"]').isVisible(),key+' deve essere visibile all’apertura');
   const squaring=page.locator('#controls .param').filter({has:page.locator('[data-param="roundness"]')});
   assert.equal(await squaring.locator('label').textContent(),'Squadratura');
   assert.match(await squaring.locator('[data-help-text]').getAttribute('data-help-text'),/sezione trasversale/);
   assert.equal(await page.locator('#shape-base [data-base-form]').count(),7);
   for(const key of ['deform','twist','bendX','hole','cut','fractalAmount','structShell','structRadial','pOpening','pOrganic','pOpacity','filLength',...BOTANICAL_GROWTH_KEYS]){
    assert.equal(await page.locator('#controls [data-param="'+key+'"]').count(),1,key);
   }
   const search=page.locator('#control-search');
   for(const [query,key] of [['giri del nodo','loopTurns'],['sporgenza delle bolle','cellExposure'],['base svasata','filBaseWidth'],['distorsione del rumore della nuvola','pWarp']]){
    await search.click();await search.fill(query);
    const name=CONTROL_NAMES[key]||META[key][0];
    const result=page.locator('#control-search-results .control-search-result').filter({has:page.getByText(name,{exact:true})});
    await result.first().click();
    assert(await page.locator('#controls [data-param="'+key+'"]').isVisible(),key);
   }
   assert.deepEqual((await saved()).state,before.state,'Search must not enable an effect');
   const kind=before.state.baseForm===2?3:2;
   await page.locator('#shape-base > summary').evaluate(summary=>summary.parentElement.open=true);
   await page.locator('#shape-base [data-base-form="'+kind+'"]').click();
   await page.waitForFunction(value=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state.baseForm===value,kind);
   const after=await saved();
   assert.deepEqual(after.state,{...before.state,baseForm:kind});
   assert.equal(after.ratio,before.ratio);
   assert.equal(await page.locator('#shape-base [data-base-form="'+kind+'"]').getAttribute('aria-pressed'),'true');
   const notice=page.locator('#shape-botanical > p[role="status"]');
   const input=async(key,value)=>{
    const number=page.locator('#controls [data-number="'+key+'"]');
    await number.evaluate(el=>{for(let node=el.closest('details');node;node=node.parentElement.closest('details'))node.open=true;});
    await number.fill(String(value));await number.press('Tab');
    await page.waitForFunction(([key,value])=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state[key]===value,[key,value]);
   };
   assert(await notice.isHidden());
   await input('pCount',0);
   assert(await notice.isHidden());
   await input('botAttach',1);
   assert(await notice.isVisible());
   assert.match(await notice.textContent(),/zero granelli/i);
   await input('pCount',100);
   assert(await notice.isHidden());
   await input('pCount',0);
   await input('botAttach',.5);
   assert(await notice.isHidden());
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('Il preset importato apre i quattro controlli della pianta e identifica le sette primitive come forme di supporto. La selezione conserva il resto della scena.');
  }
 }finally{await browser.close();}
}
