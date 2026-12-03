import assert from 'node:assert/strict';
import {BOTANICAL_META, BOTANICAL_DEFAULTS} from '../botanical-model.js';
import {newCreation, normalizeCreation, hasMotion} from '../creative-model.js';
import {controlCondition, conditionActivation, controlHelp} from '../control-help.js';
import {parameterCatalog} from '../playground-model.js';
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
 assert.equal(controlCondition(scene,'botGrowth'), '');
 assert.deepEqual(conditionActivation(scene,'botBranching'), {botGrowth:.75});
 Object.assign(scene,{botGrowth:.62, botShoots:4, botBranching:.86, botBloom:.7, filWind:.3});
 assert(hasMotion(scene),'wind plays from the current pose');
 for (const key of [...keys,'structWeaveReach','stemRadius','stemBend','filWind']) {
  assert.equal(controlCondition(scene,key), '', key+' works with only botanical growth');
 }
 const restored = readPreset(JSON.stringify(presetDocument({state:scene, name:'Studio', ratio:16/9, phase:.8}))).state;
 for (const key of keys) assert.equal(restored[key],scene[key],key+' restored');
 assert.equal(normalizeCreation({...restored,botShoots:2.6}).botShoots,3);
 // A zero base with an active growth curve also unlocks all shared controls.
 restored.botGrowth = 0;
 Object.assign(restored.motions.botGrowth, {enabled:true,mode:'points',clock:'loop',
  points:[{at:0,offset:0},{at:.5,offset:1},{at:1,offset:0}]});
 const animated = normalizeCreation(JSON.parse(JSON.stringify(restored)));
 assert.equal(controlCondition(animated,'structWeaveReach'),'');
 assert.equal(sampleFrame(animated,0).botGrowth,0);
 assert.equal(sampleFrame(animated,Math.PI).botGrowth,1);
 assert.equal(sampleFrame(animated,Math.PI*2).botGrowth,0);
 assert.equal(simplifyMotion(structuredClone(animated)).filWind,0);
 const simple = simplifyShape(structuredClone(animated));
 assert.equal(simple.botGrowth,0);
 assert.equal(simple.motions.botGrowth.enabled,false);
 const legacy = {...scene};
 for (const key of keys) delete legacy[key];
 assert.equal(normalizeCreation(legacy).botGrowth,0);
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
   Object.assign(scene,{engine:cloud?'particles':'solid',grainSource:cloud?'cloud':'body',sceneGrains:cloud?1:0,botGrowth:.6});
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
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state.motions.botGrowth.enabled);
   const saved = await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
   assert.equal(saved.botGrowth,scene.botGrowth);
   assert.deepEqual(saved.motions.rotateZ,readPreset(JSON.stringify(doc)).state.motions.rotateZ);
   assert.equal(saved.seed,584924);assert.equal(saved.engine,scene.engine);
   assert.equal(saved.grainSource,scene.grainSource);assert.deepEqual(saved.palette,scene.palette);
   assert.equal(await page.locator('#controls #animation-list [data-animate-path="motions.botGrowth"]').count(),1);
   console.log(name+': scene seed and Movimento → Movimenti pronti → Sviluppo dei germogli verified');
  }
  assert.deepEqual(errors,[]);
 } finally {await browser.close();}
}
