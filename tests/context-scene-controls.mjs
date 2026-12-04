import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);

const service=await startCreativeServer(0,{studioRoot:path.resolve(process.env.PRISMA_STUDIO_ROOT||'.')});
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1512,height:982}});
 page.setDefaultTimeout(12000);
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(service.url);
 await page.waitForFunction(()=>window.prismaReady);
 const controls=page.locator('#controls'),menu=page.getByRole('menu');
 const number=key=>controls.locator('[data-number="'+key+'"]');
 const slider=key=>controls.locator('[data-param="'+key+'"]');
 const menuItem=label=>menu.getByRole('menuitem',{name:new RegExp('^'+label)});
 const choose=label=>menuItem(label).click();

 async function reveal(el){
  // Open the same disclosure buttons as a person, from the panel down to the row.
  const parents=el.locator('xpath=ancestor::details');
  for(let i=0;i<await parents.count();i++){
   const section=parents.nth(i);
   if(!await section.evaluate(d=>d.open))await section.locator(':scope > summary').click();
  }
 }
 async function show(el,keyboard=false){
  await reveal(el);
  if(keyboard){await el.focus();await el.press('Shift+F10');}
  else await el.click({button:'right'});
  await menu.waitFor();
 }
 async function edit(el,value){
  await el.fill(String(value));await el.press('Tab');
 }
 const stateMatches=(key,value)=>page.waitForFunction(([k,v])=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state[k]===v,[key,value]);

 await page.locator('#nav-material').click();
 const metal=number('metal'),rough=number('roughness'),roughRange=slider('roughness');
 await show(metal);
 await choose('Modifica valore');
 assert(await metal.evaluate(el=>el===document.activeElement));
 await edit(metal,37);await stateMatches('metal',.37);
 assert.equal(await slider('metal').inputValue(),'0.37');
 await show(metal,true);
 assert.match(await menuItem('Copia valore').innerText(),/37\s*%/);
 await choose('Copia valore');
 const roughBefore=await rough.inputValue();
 await show(roughRange);
 assert(await menuItem('Incolla valore').isEnabled());
 await choose('Incolla valore');
 assert.equal(await rough.inputValue(),'37');await stateMatches('roughness',.37);
 assert.match(await roughRange.getAttribute('aria-valuetext'),/37\s*%/);
 await page.locator('#undo').click();
 assert.equal(await rough.inputValue(),roughBefore);
 await stateMatches('roughness',Number(roughBefore)/100);
 await show(roughRange,true);await choose('Modifica valore');
 assert(await rough.evaluate(el=>el===document.activeElement));
 await edit(rough,26);await stateMatches('roughness',.26);
 await page.locator('#undo').click();
 assert.equal(await rough.inputValue(),roughBefore);
 await show(number('refraction'),true);
 assert(await menuItem('Incolla valore').isDisabled());
 await page.keyboard.press('Escape');

 await page.locator('#nav-shape').click();
 const ratio=number('pNodeRatio'),ratioSlider=slider('pNodeRatio');
 await reveal(ratio);
 const parent=ratio.locator('xpath=ancestor::details[2]');
 const child=ratio.locator('xpath=ancestor::details[1]');
 const summary=parent.locator(':scope > summary');
 const base=controls.locator('#shape-base'),baseWasOpen=await base.evaluate(d=>d.open);
 await show(summary,true);await choose('Richiudi le sottosezioni');
 assert(await parent.evaluate(d=>d.open));assert(!await child.evaluate(d=>d.open));
 assert.equal(await base.evaluate(d=>d.open),baseWasOpen);
 await show(summary);await choose('Apri tutte le sottosezioni');
 assert(await child.evaluate(d=>d.open));
 assert.equal(await base.evaluate(d=>d.open),baseWasOpen);
 assert.equal(await ratioSlider.getAttribute('data-log'),'true');
 await edit(ratio,1);await stateMatches('pNodeRatio',1);
 assert.equal(Number(await ratioSlider.inputValue()),.5);
 await ratioSlider.press('End');
 assert.equal(await ratio.inputValue(),'3200');await stateMatches('pNodeRatio',3200);
 await ratioSlider.press('Home');
 assert.equal(await ratio.inputValue(),'0');
 assert.equal(await ratioSlider.getAttribute('aria-valuetext'),'Come i granelli');
 await stateMatches('pNodeRatio',0);
 await ratioSlider.press('ArrowRight');
 assert(Number(await ratio.inputValue())>0 && Number(await ratio.inputValue())<.01);
 const next=Number(await ratio.inputValue());
 await stateMatches('pNodeRatio',next);
 await show(ratioSlider,true);await choose('Copia valore');
 await show(ratio);await choose('Modifica valore');
 await edit(ratio,3);
 await show(ratio);await choose('Incolla valore');
 assert.equal(Number(await ratio.inputValue()),next);
 await page.locator('#undo').click();assert.equal(await ratio.inputValue(),'3');

 await page.locator('#nav-light').click();
 await page.locator('#light-tool').click();
 const chips=controls.locator('[data-light-select]'),handles=page.locator('#light-handles [data-light-id]');
 const initialLights=await chips.count(),initialVisible=await handles.count();
 assert(initialLights>0 && initialVisible>0);
 const originalId=await handles.first().getAttribute('data-light-id');
 const handle=id=>page.locator('#light-handles [data-light-id="'+id+'"]');
 const chip=id=>controls.locator('[data-light-select="'+id+'"]');
 const origin=await handle(originalId).getAttribute('title');
 await show(handle(originalId));await page.keyboard.press('Escape');
 assert.equal(await handle(originalId).getAttribute('title'),origin);
 await show(handle(originalId));await choose('Duplica luce');
 assert.equal(await chips.count(),initialLights+1);assert.equal(await handles.count(),initialVisible+1);
 const copyId=await chips.last().getAttribute('data-light-select');
 assert.notEqual(copyId,originalId);
 await show(chip(copyId),true);await choose('Spegni luce');
 assert.equal(await chips.count(),initialLights+1);assert.equal(await handle(copyId).count(),0);
 await show(chip(copyId));await choose('Accendi luce');
 assert.equal(await handle(copyId).count(),1);
 await chip(originalId).click();
 assert.equal(await controls.locator('.light-chip.selected').getAttribute('data-light-select'),originalId);
 await show(handle(copyId),true);await choose('Modifica luce');
 assert.equal(await controls.locator('.light-chip.selected').getAttribute('data-light-select'),copyId);
 assert.equal(await controls.locator('[data-number-path="lights.'+copyId+'.x"]').count(),1);
 await show(chip(copyId));await choose('Rimuovi luce');
 assert.equal(await chips.count(),initialLights);assert.equal(await handle(copyId).count(),0);
 await page.locator('#undo').click();
 assert.equal(await chips.count(),initialLights+1);assert.equal(await handle(copyId).count(),1);
 await show(chip(copyId),true);
 const supplied=process.argv.indexOf('--screenshot');
 if(supplied!==-1){
  const png=path.resolve(process.argv[supplied+1]);
  await mkdir(path.dirname(png),{recursive:true});await page.screenshot({path:png});
  console.log('Screenshot:',png);
 }
 await page.keyboard.press('Escape');
 assert.deepEqual(errors,[]);
 console.log('PASS desktop: parameter editor, compatible and incompatible paste, native precision and undo, nonlinear ratio, nested panel, light handles and chips');
}finally{await browser?.close();await new Promise(r=>service.server.close(r));}
