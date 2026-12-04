import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const studio=['../','../studio/','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const load=file=>import(new URL(file,studio));
const [{META},{newCreation,normalizeCreation},{controlHelp,controlCondition,conditionActivation},{writePath},{AUDIO_META},{BODY_META},{FORCE_META},{PATH_META}]=await Promise.all(['model.js','creative-model.js','control-help.js','panels.js','audio-model.js','body-tracking-model.js','particle-forces.js','particle-paths.js'].map(load));
const fresh=normalizeCreation(newCreation());
const keys=[...Object.keys(META),...[[AUDIO_META,'audio'],[BODY_META,'body'],[FORCE_META,'force'],[PATH_META,'guide']].flatMap(([table,prefix])=>Object.keys(table).map(key=>prefix+'.'+key))];
for(const key of keys)assert(controlHelp(key,'solid',fresh)?.trim().length>12,'Empty description '+key);
for(const origin of [fresh,{...fresh,grainSource:'cloud',sceneGrains:1},{...fresh,baseForm:2,sceneGrains:.5,cellMorph:.7}]){
 for(const key of keys){
  const state={...origin};let previous=new Set();
  for(;;){
   const condition=controlCondition(state,key);if(!condition)break;
   assert(!previous.has(condition),'Repeated action '+key+' '+condition);previous.add(condition);
   const patch=conditionActivation(state,key,condition);if(!patch)break;
   for(const [path,value] of Object.entries(patch)){assert.notEqual(path,key,'Action edits the parameter itself '+key);writePath(state,path,value);}
  }
 }
}
assert.equal(controlCondition(fresh,'cellPearl'),'');
assert.deepEqual(conditionActivation({...fresh,cellPearl:0},'cellFilm'),{cellPearl:.6});
assert.equal(controlCondition({...fresh,grainSource:'cloud',sceneGrains:0,pCount:400,pOpacity:.6},'pCount'),'');
assert.deepEqual(conditionActivation({...fresh,finishEnabled:true,finishPalette:false},'finishPaletteBlur'),{finishPalette:true});
assert.deepEqual(conditionActivation({...fresh,finishEnabled:true,finishGlitch:true,finishGlitchMix:0},'finishGlitchBand'),{finishGlitchMix:.65});
const light={...fresh,lights:[{id:19,enabled:false,power:1},{id:4,enabled:true,power:1}]};
assert.deepEqual(conditionActivation(light,'lights.19.size'),{'lights.19.enabled':true});
assert.equal(controlCondition(light,'lights.4.size'),'');
assert.match(controlCondition(fresh,'guide.radius',{enabled:false}),/percorso selezionato/);
assert(!controlCondition(fresh,'guide.radius',{enabled:true}));
console.log('PASS descriptions for '+keys.length+' numeric keys, three scenes and prerequisite chains');
if(process.argv.includes('--model-only'))process.exit(0);

const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1480,height:940}});
 page.setDefaultTimeout(12000);
 const origin='http://localhost:8418/',errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
 async function open(key){
  const button=page.locator('[data-help-key="'+key+'"]').first();
  await button.evaluate(el=>{for(let node=el.closest('details');node;node=node.parentElement.closest('details'))node.open=true;});
  await button.scrollIntoViewIfNeeded();await button.focus();await page.keyboard.press('Enter');
  await page.locator('#parameter-tooltip[role=dialog]').waitFor();return button;
 }
 const dialog=page.locator('#parameter-tooltip');
 await page.locator('#nav-material').click();
 await open('cellFilm');
 assert.match(await dialog.innerText(),/madreperla/i);
 const apply=dialog.locator('.help-apply');assert(await apply.evaluate(el=>el===document.activeElement));
 if(process.argv.includes('--screenshots')){
  await page.waitForFunction(()=>document.querySelector('#render-error').hidden&&document.querySelector('#art').width>1,null,{timeout:120000});
  await mkdir('local/prisma-ui-132',{recursive:true});
  await page.screenshot({path:'local/prisma-ui-132/aiuto.png'});
 }
 await apply.click();await page.waitForFunction(()=>!document.querySelector('#parameter-tooltip .parameter-help-condition'));
 assert.equal(await page.locator('[data-param=cellMorph]').count()?Number(await page.locator('[data-param=cellMorph]').first().inputValue()):0,0);
 await page.keyboard.press('Escape');
 assert(await page.locator('[data-help-key=cellFilm]').first().evaluate(el=>el===document.activeElement));
 await page.locator('#undo').click();
 await open('cellFilm');assert(await dialog.locator('.parameter-help-condition').isVisible());await page.keyboard.press('Escape');
 await open('cellPearl');assert.equal(await dialog.locator('.help-apply').count(),0);
 await page.keyboard.press('Escape');await page.locator('#nav-shape').click();
 await open('deform');assert(await dialog.locator('.parameter-help-values').isVisible());
 assert(!/NaN|undefined/.test(await dialog.innerText()));
 await page.keyboard.press('Escape');assert.equal(await dialog.isVisible(),false);
 const selected=normalizeCreation({...fresh,forcePoints:[
  {id:1,enabled:true,x:-1,y:0,z:0,strength:.8,swirl:0,radius:1},
  {id:2,enabled:false,x:1,y:0,z:0,strength:.8,swirl:0,radius:1}
 ]});
 selected.lights[0].enabled=false;
 selected.bodyTracking.sources['arm-a'].enabled=false;
 selected.audioReactive.mappings[0].enabled=false;
 selected.motions.rotateY={enabled:true,mode:'points',clock:'loop',points:[{at:.2,offset:12,shape:'ease'},{at:.65,offset:58,shape:'linear'}]};
 await page.addInitScript(state=>{
  localStorage.setItem('prisma-current-v2',JSON.stringify({name:'Campi e sorgenti',state,ratio:16/9,phase:0}));
  localStorage.setItem('prisma-desk-timeline','true');
 },selected);
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
 async function clickClosed(selector){const target=page.locator(selector).first();await target.evaluate(el=>{for(let node=el.closest('details');node;node=node.parentElement.closest('details'))node.open=true;});await target.click();}
 await page.locator('#nav-light').click();await open('lights.'+selected.lights[0].id+'.size');
 assert.match(await dialog.locator('.parameter-help-condition').innerText(),/Accendi la luce/);
 await dialog.locator('.help-apply').click();await page.keyboard.press('Escape');
 await page.locator('#nav-interaction').click();await clickClosed('[data-force-select="2"]');await open('force.radius');
 assert.match(await dialog.locator('.parameter-help-condition').innerText(),/campo selezionato/);
 await dialog.locator('.help-apply').click();assert.match(await dialog.locator('.help-context').innerText(),/Campo 2/);await page.keyboard.press('Escape');
 await page.locator('[data-tab=body]').click();await open('body.sources.arm-a.radius');
 assert.match(await dialog.locator('.parameter-help-condition').innerText(),/Braccio A/);await dialog.locator('.help-apply').click();
 assert.match(await dialog.locator('.help-context').innerText(),/Prova i gesti/);await page.keyboard.press('Escape');
 await page.locator('[data-tab=audio]').click();await open('audio.0.amount');
 assert.match(await dialog.locator('.parameter-help-condition').innerText(),/collegamento audio 1/i);await dialog.locator('.help-apply').click();
 assert.match(await dialog.locator('.help-context').innerText(),/collegamento 1/i);await page.keyboard.press('Escape');
 await page.locator('[data-lane="motions.rotateY"] .rack-name').click();
 await open('editor.value');
 assert.match(await dialog.innerText(),/punto selezionato/);
 assert(await dialog.evaluate(el=>el.matches(':popover-open')&&el.closest('#animation-editor')!==null));
 await page.keyboard.press('Escape');assert(await page.locator('#animation-editor').isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS Chrome material, undo, keyboard, focus, live units, selected field, individual light, arm and audio mapping');
}finally{await browser.close();}
