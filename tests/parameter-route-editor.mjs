import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=new URL('../',import.meta.url),origin='http://localhost:8379/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(origin+'**',route=>{
  const asset=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(asset,root))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin);
 const ready=()=>page.waitForFunction(()=>window.prismaReady,null,{timeout:90000});
 await ready();
 const openTab=name=>page.locator('#tabs [data-tab="'+name+'"]').last().evaluate(button=>button.click());
 const panel=page.locator('#parameter-routes'),form=panel.locator('.route-form');
 const card=panel.locator('.route-card');
 const waitRows=expected=>page.waitForFunction(rows=>JSON.stringify(
  (JSON.parse(localStorage.getItem('prisma-current-v2'))?.state?.parameterRoutes||[]).map(r=>[r.source,r.target,r.depth,r.enabled])
 )===JSON.stringify(rows),expected);
 // Start from the regular parameter menu. The source survives navigation to Movimento.
 await openTab('material');
 const menu=page.locator('[data-parameter-menu="roughness"]').first();
 await menu.evaluate(button=>button.click());
 await page.getByText('Collega a un parametro…',{exact:true}).last().click();
 assert.ok(await form.getByLabel('Sorgente').inputValue());
 await form.getByLabel('Destinazione').fill('scale');
 await form.getByLabel('Risposta').selectOption('early');
 await form.locator('.route-window summary').click();
 const start=form.locator('[data-route-number=inputStart]'),end=form.locator('[data-route-number=inputEnd]');
 await start.fill('25');await end.fill('75');
 assert.equal(await form.locator('.route-window summary span').innerText(),'25% → 75%');
 await form.getByRole('button',{name:'Collega',exact:true}).click();
 await waitRows([['roughness','scale',.25,true]]);
 assert.equal(await card.getByLabel('Risposta').inputValue(),'early');
 await card.locator('.route-window summary').click();
 assert.equal(await card.locator('[data-route-number=inputStart]').inputValue(),'25');
 assert.equal(await card.locator('[data-route-number=inputEnd]').inputValue(),'75');
 const before=await card.locator('.route-response polyline').getAttribute('points');
 await card.getByLabel('Risposta').selectOption('late');
 assert.notEqual(await card.locator('.route-response polyline').getAttribute('points'),before);
 const late=await card.locator('.route-response polyline').getAttribute('points');
 await card.locator('[data-route-number=bend]').fill('-40');
 await card.locator('[data-route-number=delayMs]').fill('250');
 assert.notEqual(await card.locator('.route-response polyline').getAttribute('points'),late);
 await card.locator('.route-depth input[type=number]').fill('-62');
 await card.locator('.route-depth input[type=number]').press('Tab');
 await waitRows([['roughness','scale',-.62,true]]);
 await card.locator('input[type=checkbox]').uncheck();
 await waitRows([['roughness','scale',-.62,false]]);
 await page.reload();await ready();await openTab('motion');
 await panel.evaluate(node=>{node.open=true;});
 assert.equal(await card.locator('.route-depth input[type=number]').inputValue(),'-62');
 await card.locator('.route-window summary').click();
 assert.equal(await card.locator('[data-route-number=bend]').inputValue(),'-40');
 assert.equal(await card.locator('[data-route-number=delayMs]').inputValue(),'250');
 assert.equal(await card.locator('.route-window summary span').innerText(),'25% → 75% · 250 ms');
 assert.equal(await card.locator('input[type=checkbox]').isChecked(),false);
 assert.equal(await card.getByLabel('Risposta').inputValue(),'late');
 await panel.locator('[data-route-add]').click();
 await form.getByLabel('Sorgente').fill('scale');
 await form.getByLabel('Destinazione').fill('roughness');
 assert.ok(await form.getByRole('button',{name:'Collega',exact:true}).isDisabled());
 assert.ok((await form.locator('[aria-live]').textContent()).length>0);
 await form.getByRole('button',{name:'Annulla'}).click();
 await page.locator('#control-level').selectOption('simple');
 await panel.evaluate(node=>{node.open=true;});
 await card.locator('.route-remove').click();await waitRows([]);
 await page.locator('#undo').evaluate(b=>b.click());
 await waitRows([['roughness','scale',-.62,false]]);
 assert.deepEqual(errors,[]);
 console.log('Collegamenti: creazione, intervallo in unità della sorgente, curvatura, grafico, quantità negativa, bypass, riapertura, ciclo, Essenziali ed eliminazione/annullamento verificati.');
}finally{
 await browser.close();
}
