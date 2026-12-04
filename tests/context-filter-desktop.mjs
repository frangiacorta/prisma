import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {FINISH_ORDER} from '../finishing.js';

const service=await startCreativeServer(0,{studioRoot:path.resolve(process.env.PRISMA_STUDIO_ROOT||'.')});
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1512,height:982}});
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.goto(service.url);
 await page.waitForFunction(()=>window.prismaReady);
 await page.locator('#nav-photo').click();
 const controls=page.locator('#controls'),menu=page.getByRole('menu');
 const number=k=>controls.locator('[data-region-key="'+k+'"]');
 const slider=k=>controls.locator('[data-region-range="'+k+'"]');
 const row=id=>controls.locator('[data-finish-row="'+id+'"]');
 async function openSections(){
  const view=controls.locator('.control-display-menu');
  await view.locator('summary').click();await controls.locator('#sections-open').click();
  if(await view.evaluate(v=>v.open))await view.locator('summary').click();
 }
 async function show(item,keyboard=false){
  if(keyboard){await item.focus();await item.press('Shift+F10');}
  else await item.click({button:'right'});
  await menu.waitFor();
 }
 async function setNumber(k,value){await number(k).fill(value);await number(k).press('Tab');}
 const choose=name=>menu.getByRole('menuitem',{name,exact:true}).click();
 await openSections();
 const mosaic=row('mosaic').locator('[data-finish-open]');
 await show(mosaic,true);
 assert(await menu.getByRole('menuitem',{name:'Porta all’inizio'}).isDisabled());
 await choose('Attiva filtro');
 assert.equal(await row('mosaic').locator('[data-finish-toggle]').getAttribute('aria-pressed'),'true');
 await show(mosaic);await choose('Porta alla fine');
 assert.equal(await controls.locator('[data-finish-row]').last().getAttribute('data-finish-row'),'mosaic');
 await page.locator('#undo').click();
 assert.deepEqual(await controls.locator('[data-finish-row]').evaluateAll(rs=>rs.map(r=>r.dataset.finishRow)),FINISH_ORDER);
 await show(mosaic);await choose('Apri controlli');
 assert(await controls.locator('[data-check=finishMosaic]').evaluate(e=>e===document.activeElement));
 await controls.locator('#finish-area-add').click();
 const overlay=page.locator('#finish-areas'),box=overlay.locator('[data-region="1"]');
 await box.waitFor();
 for(const [k,max] of [['x',60],['y',60],['w',75],['h',75]]){
  assert.equal(await slider(k).getAttribute('max'),String(max));
  assert.equal(await slider(k).getAttribute('max'),await number(k).getAttribute('max'));
 }
 await setNumber('x','32.7');assert.equal(await slider('x').inputValue(),'32.7');
 assert.equal(await slider('w').getAttribute('max'),'67.3');
 await slider('w').press('End');assert.equal(await number('w').inputValue(),'67.3');
 await slider('w').press('ArrowLeft');assert.equal(await number('w').inputValue(),'67.2');
 await setNumber('w','120');assert.equal(await number('w').inputValue(),'67.3');
 await page.locator('#undo').click();assert.equal(await slider('w').inputValue(),'67.2');
 const old=await number('x').inputValue();
 await show(box);await page.keyboard.press('Escape');
 assert.equal(await number('x').inputValue(),old);
 await show(box,true);await choose('Centra nell’immagine');
 assert.equal(await number('x').inputValue(),'16.4');
 const chip=controls.locator('[data-region-select="1"]');
 await show(chip);await choose('Duplica riquadro');
 assert.equal(await overlay.locator('[data-region]').count(),2);
 await show(controls.locator('[data-region-select="2"]'),true);await choose('Estendi a tutta l’immagine');
 assert.equal(await number('w').inputValue(),'100');
 assert.equal(await slider('x').getAttribute('max'),'0');
 await show(chip,true);await choose('Modifica coordinate');
 assert(await number('x').evaluate(e=>e===document.activeElement));
 await show(controls.locator('[data-region-select="2"]'));await choose('Rimuovi riquadro');
 assert.equal(await overlay.locator('[data-region]').count(),1);
 await page.locator('#undo').click();
 assert.equal(await overlay.locator('[data-region]').count(),2);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state.finishRegions?.[1]?.w===100);
 await page.reload();await page.waitForFunction(()=>window.prismaReady);
 assert.equal(await controls.locator('[data-region-select]').count(),2);
 assert.deepEqual(errors,[]);
 console.log('PASS desktop: filter actions, ordering, focus, box and chip menus, coordinate limits, keyboard precision, undo and reload');
}finally{await browser?.close();await new Promise(r=>service.server.close(r));}
