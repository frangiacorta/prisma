import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {sceneEffects} from '../inspector-shelf.js';
import {newCreation} from '../creative-model.js';
import {essentialKeys} from '../control-vocabulary.js';
import {simplifyShape} from '../inspector-state.js';
import {conditionActivation} from '../control-help.js';

const state=newCreation();
assert(essentialKeys('shape').has('volume')&&essentialKeys('shape').has('pSize'));
assert.deepEqual(essentialKeys('particles','shape'),essentialKeys('solid','shape'));
assert(essentialKeys('motion').has('pOuter'));
for(const engine of ['solid','particles']){
 const mixed={...state,engine,pCloudCore:.6,pGrainSpacing:2,pLinks:.4,pFill:.55,structFibres:.7};
 simplifyShape(mixed);assert.equal(mixed.pCloudCore,0);assert.equal(mixed.pGrainSpacing,1);assert.equal(mixed.pLinks,0);assert.equal(mixed.structFibres,0);
}
assert.equal(conditionActivation({...state,grainSource:'body',grainDispersal:0},'pOuter').grainDispersal,.4);
assert(!sceneEffects({...state,sceneGrains:1,pTrailCount:500,pTrailOpacity:0}).some(e=>e.key==='pTrailCount'));
assert(!sceneEffects({...state,textureDepth:1,textureWrinkles:0}).some(e=>e.key==='textureDepth'));
assert(sceneEffects({...state,finishEnabled:true,finishGlitch:true,finishGlitchMix:1}).some(e=>e.key==='finishGlitch'));
assert(!sceneEffects({...state,finishEnabled:false,finishGlitch:true}).some(e=>e.key==='finishGlitch'));
assert(sceneEffects({...state,cellMorph:0,cellPearl:.8}).some(e=>e.key==='cellPearl'));
if(!process.argv.includes('--ui')){console.log('PASS scene effects and prerequisites');process.exit(0);}

const server=await startCreativeServer(0);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1512,height:960}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 page.setDefaultTimeout(13000);
 await page.goto(server.url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
 const nav=async tab=>{const b=page.locator('[data-tab="'+tab+'"]:visible').first();await b.click();};
 await nav('shape');
 async function openAncestors(locator){await locator.evaluate(el=>{for(let node=el.closest('details');node;node=node.parentElement.closest('details'))node.open=true;});}
 const range=page.locator('#controls [data-param="deform"]').first();await openAncestors(range);
 await range.fill('0.2');
 await range.click({button:'right'});
 const menu=page.getByRole('menu',{name:/.+/}).filter({has:page.getByRole('menuitem',{name:'Fissa parametro'})});
 if(process.argv.includes('--screenshots'))await page.screenshot({path:'local/prisma-ui-130/azioni-parametro.png'});
 await menu.getByRole('menuitem',{name:'Fissa parametro'}).click();
 const shelf=mode=>page.locator('[data-control-shelf="'+mode+'"]');
 await shelf('pinned').click();
 const pinned=page.locator('[data-shelf-key=deform][data-shelf-action=open]');
 assert(await pinned.isVisible());const direct=page.locator('[data-shelf-edit=deform]');assert.equal(+await direct.inputValue(),.2);
 await direct.fill('0.34');await direct.press('Enter');assert.equal(+await range.inputValue(),.34);
 if(process.argv.includes('--screenshots'))await page.locator('.inspector').screenshot({path:'local/prisma-ui-130/fissati-desktop.png'});
 await shelf('recent').click();assert(await pinned.isVisible());
 await nav('material');await shelf('active').click();
 await page.locator('[data-shelf-key=deform][data-shelf-action=open]').click();
 assert(await range.isVisible());
 const more=page.locator('[data-parameter-menu=deform]').first();
 await more.focus();await page.keyboard.press('Shift+F10');
 assert(await page.getByRole('menuitem',{name:'Informazioni'}).isVisible());
 await page.keyboard.press('Escape');
 await more.click();await page.getByRole('menuitem',{name:/Ripristina valore iniziale/}).click();
 assert.equal(+await range.inputValue(),0);
 await shelf('active').click();assert.equal(await page.locator('[data-shelf-key=deform]').count(),0);
 await shelf('pinned').click();await page.locator('[data-shelf-key=deform][data-shelf-action=remove]').click();
 assert.equal(await page.locator('[data-shelf-key=deform]').count(),0);
 await shelf('pinned').click();
 const help=page.locator('[data-help-key=deform]').first();await openAncestors(help);await help.click();
 assert(await page.locator('#parameter-tooltip .parameter-help-values').isVisible());
 assert(!/Ora:/.test(await page.locator('#parameter-tooltip').textContent()));
 for(const [engine,grainSource] of [['solid','body'],['particles','cloud']]){
  const project=await browser.newPage({viewport:{width:1512,height:960}});
  project.on('pageerror',e=>errors.push(String(e)));
  await project.addInitScript(({state,engine,grainSource})=>localStorage.setItem('prisma-current-v2',JSON.stringify({name:'Compatibilità',state:{...state,engine,grainSource,roughness:.91,sceneGrains:1}})),{state,engine,grainSource});
  await project.goto(server.url,{waitUntil:'domcontentloaded'});await project.waitForFunction(()=>window.prismaReady);
  await project.locator('[data-tab="material"]:visible').first().click();
  const roughness=project.locator('#controls [data-param=roughness]').first();await openAncestors(roughness);
  assert.equal(+await roughness.inputValue(),.91);
  await project.locator('[data-parameter-menu=roughness]').first().click();await project.getByRole('menuitem',{name:/Ripristina valore iniziale/}).click();
  assert.equal(+await roughness.inputValue(),state.roughness);
  await project.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PASS desktop parameter menu, keyboard, reset, global activity, pins, recents and live help');
}finally{await browser.close();await new Promise(r=>server.server.close(r));}
