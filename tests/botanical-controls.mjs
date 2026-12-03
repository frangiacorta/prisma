import assert from 'node:assert/strict';
import {BOTANICAL_META,BOTANICAL_DEFAULTS,BOTANICAL_GROWTH_KEYS,botanicalAges} from '../botanical-model.js';
import {newCreation, normalizeCreation, hasMotion} from '../creative-model.js';
import {controlCondition, conditionActivation, controlHelp} from '../control-help.js';
import {parameterCatalog,writeParameter} from '../playground-model.js';
import {META} from '../model.js';
import {simplifyShape, simplifyMotion} from '../inspector-state.js';
import {sampleFrame} from '../solid-renderer.js';
import {presetDocument, readPreset} from '../preset-files.js';

const keys = Object.keys(BOTANICAL_META);
for (const cloud of [false, true]) {
 const scene = newCreation();
 Object.assign(scene, {engine:cloud?'particles':'solid', grainSource:cloud?'cloud':'body', sceneGrains:cloud?1:0});
 const paths = new Set(parameterCatalog(scene).map(entry => entry.path));
 for (const key of keys) {
  assert.equal(scene[key], BOTANICAL_DEFAULTS[key], key);
  assert(paths.has(key) && paths.has('motions.'+key+'.enabled'), key+' is mappable');
  assert(controlHelp(key,scene.engine)?.length > 20, key+' has help');
 }
 for(const key of BOTANICAL_GROWTH_KEYS)assert.equal(controlCondition(scene,key),'');
 const edits={botPetalCount:9,botPetalWidth:1.55,botPetalTip:-.82,botPetalFoldVariation:-1,
  botPetalSizeVariation:-.8,botPetalColorVariation:.68,botPetalTintColor:'#b35165',botPetalTintAmount:.54,botPetalOpacity:.37,
  filTintColor:'#366291',filTintAmount:.74,filOpacity:.63,filCurlTurns:3.25};
 const edited=structuredClone(scene);
 const catalog=parameterCatalog(edited);
 for(const [key,value] of Object.entries(edits)){
  const entry=catalog.find(row=>row.path===key);
  assert.equal(entry?.kind,typeof value==='number'?'number':'color',key);
  assert(writeParameter(edited,entry,value),key);
  if(typeof value==='number'){
   assert(paths.has('motions.'+key+'.enabled'),key+' has a motion track');
   Object.assign(edited.motions[key],{enabled:true,mode:'points',points:[{at:0,offset:0},{at:.5,offset:META[key][3]}]});
  }
 }
 const imported=readPreset(JSON.stringify(presetDocument({state:edited,name:'Petali e filamenti',ratio:1,phase:0}))).state;
 for(const [key,value] of Object.entries(edits)){
  assert.equal(imported[key],value,key+' persisted');
  if(typeof value==='number')assert.deepEqual(imported.motions[key].points,edited.motions[key].points,key+' curve persisted');
 }
 assert.equal(normalizeCreation({...edited,botPetalCount:8.6}).botPetalCount,9);
 assert.equal(normalizeCreation({...edited,filTintColor:'red',botPetalTintColor:'invalid'}).botPetalTintColor,'#ffffff');
 assert.deepEqual(conditionActivation(scene,'botBranching'),{botBranchGrowth:.75});
 Object.assign(scene,{botGrowth:.62,botBranchGrowth:.54,botLeafGrowth:.73,botFlowerGrowth:.19,botShoots:4,botBranching:.86,botBloom:.7,filWind:.3});
 assert(hasMotion(scene),'wind plays from the current pose');
 for (const key of [...keys,'structWeaveReach','stemRadius','stemBend','filWind']) {
  assert.equal(controlCondition(scene,key), '', key+' works with only botanical growth');
 }
 const restored = readPreset(JSON.stringify(presetDocument({state:scene, name:'Studio', ratio:16/9, phase:.8}))).state;
 for (const key of keys) assert.equal(restored[key],scene[key],key+' restored');
 assert.equal(normalizeCreation({...restored,botShoots:2.6}).botShoots,3);
 for(const key of BOTANICAL_GROWTH_KEYS)restored[key]=0;
 // A zero base with only a flower curve still unlocks the shared controls.
 Object.assign(restored.motions.botFlowerGrowth,{enabled:true,mode:'points',clock:'loop',
  points:[{at:0,offset:0},{at:.5,offset:1},{at:.9,offset:0}]});
 const animated = normalizeCreation(JSON.parse(JSON.stringify(restored)));
 assert.equal(controlCondition(animated,'structWeaveReach'),'');
 assert.deepEqual(botanicalAges(sampleFrame(animated,0)),[0,0,0,0]);
 assert.deepEqual(botanicalAges(sampleFrame(animated,Math.PI)),[0,0,0,1]);
 assert.deepEqual(botanicalAges(sampleFrame(animated,Math.PI*2)),[0,0,0,0]);
 assert.equal(simplifyMotion(structuredClone(animated)).filWind,0);
 const simple = simplifyShape(structuredClone(animated));
 assert.deepEqual(botanicalAges(simple),[0,0,0,0]);
 assert.equal(simple.motions.botFlowerGrowth.enabled,false);
 const legacy=structuredClone(scene);
 for (const key of keys) delete legacy[key];
 for(const key of BOTANICAL_GROWTH_KEYS)delete legacy.motions[key];
 assert.deepEqual(botanicalAges(normalizeCreation(legacy)),[0,0,0,0]);
}
console.log('Botanical shape and particle controls, project round-trip, automation, shared wind and dependencies passed');

if (process.argv.includes('--ui')) {
 const {chromium} = await import('playwright');
 const {fileURLToPath} = await import('node:url');
 const origin = 'http://localhost:8378/';
 const studio = new URL('../',import.meta.url);
 const browser = await chromium.launch({channel:'chrome',headless:true});
 try {
  const page = await browser.newPage({viewport:{width:1366,height:900}});
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  const pending = new Map();
  await page.route(origin+'**',route => {
   const file = new URL(route.request().url()).pathname.slice(1)||'index.html';
   if(pending.has(file))return route.fulfill({json:pending.get(file)});
   return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
  });
  for (const cloud of [false,true]) {
   const scene = newCreation();
   Object.assign(scene,{engine:cloud?'particles':'solid',grainSource:cloud?'cloud':'body',sceneGrains:cloud?1:0,
    botGrowth:.6,botBranchGrowth:.52,botLeafGrowth:.68,botFlowerGrowth:.83});
   Object.assign(scene.motions.rotateZ,{enabled:true,mode:'points',clock:'loop',
    points:[{at:0,offset:10},{at:.6,offset:70,shape:'smooth'}]});
   const name = 'Botanical-'+scene.engine;
   const file = 'previews/'+name.toLowerCase()+'.prisma.json';
   const doc = presetDocument({name,state:scene,ratio:1,phase:0});
   pending.set(file,doc);
   await page.goto(origin+'?preset='+file);
   await page.waitForFunction(title=>document.querySelector('#art-name')?.textContent===title,name);
   await page.locator('#tabs [data-tab="shape"]').click();
   await page.locator('#sections-open').click();
   const seed = page.locator('#controls [data-edit-scene-seed]').last();
   await seed.click();
   assert(await page.locator('#random-dialog #seed').isVisible());
   assert.equal(await page.locator('#random-dialog #random-apply').isVisible(),false);
   await page.locator('#seed').fill('584924');
   await page.locator('#apply-scene-seed').click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state.seed===584924);
   await page.locator('#tabs [data-tab="motion"]').click();
   const preset = page.locator('#controls #motion-recipes [data-motion-preset="sprout"]');
   assert.equal(await preset.count(),1);
   if(!await preset.isVisible())await page.locator('#motion-recipes > summary').click();
   await preset.click();
   await page.waitForFunction(keys=>keys.every(key=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state.motions[key].enabled),BOTANICAL_GROWTH_KEYS);
   const saved = await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
   assert.deepEqual(botanicalAges(saved),botanicalAges(scene));
   assert.deepEqual(saved.motions.rotateZ,readPreset(JSON.stringify(doc)).state.motions.rotateZ);
   assert.equal(saved.seed,584924);assert.equal(saved.engine,scene.engine);
   assert.equal(saved.grainSource,scene.grainSource);assert.deepEqual(saved.palette,scene.palette);
   for(const key of BOTANICAL_GROWTH_KEYS)assert.equal(await page.locator('#controls #animation-list [data-animate-path="motions.'+key+'"]').count(),1,key);
   for(const key of ['botPetalCount','botPetalOpacity','filOpacity','filCurlTurns']){
    assert.equal(await page.locator('#add-animation option[value="motions.'+key+'"]').count(),1,key);
   }
   await page.locator('#tabs [data-tab="shape"]').click();
   await page.locator('#sections-open').click();
   const count=page.locator('#controls [data-param="botPetalCount"]');
   assert.equal(await count.getAttribute('aria-valuetext'),'Automatico');
   await page.locator('#controls [data-number="botPetalCount"]').fill('7');
   assert.equal(await count.getAttribute('aria-valuetext'),'7 petali');
   await page.locator('#controls [data-jump-param="botPetalTintAmount"]').click();
   for(const [key,shade] of [['botPetal','#f56381'],['fil','#37919c']]){
    const swatch=page.locator('#controls [data-color="'+key+'TintColor"]');
    await swatch.evaluate(el=>{for(let node=el.closest('details');node;node=node.parentElement.closest('details'))node.open=true;});
    assert(await swatch.isVisible(),key+' tint is reachable');
    await swatch.fill(shade);
    assert.equal(await page.locator('#controls [data-number="'+key+'TintAmount"]').inputValue(),'1');
    await page.locator('#controls [data-number="'+key+'TintAmount"]').fill('.41');
    await swatch.fill('#c78592');
    assert.equal(Number(await page.locator('#controls [data-number="'+key+'TintAmount"]').inputValue()),.41);
    await page.locator('#controls [data-number="'+key+'Opacity"]').fill('.52');
   }
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.filOpacity===.52);
   const colors=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
   assert.equal(colors.botPetalOpacity,.52);assert.equal(colors.botPetalCount,7);
   assert.deepEqual(colors.palette,scene.palette);assert.equal(colors.transparency,scene.transparency);
   for(const [query,label] of [['capelli','Lunghezza dei filamenti'],['ricci','Giri del riccio'],
    ['trasparenza dei petali','Opacità dei petali'],['forma dei fiori','Numero di petali per fiore']]){
    await page.locator('#control-search').fill(query);
    assert(await page.locator('#control-search-results').getByText(label,{exact:true}).isVisible(),query);
   }
   console.log(name+': scene seed and Movimento → Movimenti pronti → Sviluppo dei germogli verified');
  }
  assert.deepEqual(errors,[]);
 } finally {await browser.close();}
}
