import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const origin='http://localhost:8416/',studio=new URL('../',import.meta.url);
const captures=process.argv.includes('--screenshots')?'local/prisma-ui-130':null;
if(captures)await mkdir(captures,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
await page.route(origin+'**',route=>{
 const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
 return route.fulfill({path:fileURLToPath(new URL(name,studio))}).catch(()=>route.fulfill({status:404}));
});
const selector='#desk-section-picker',index=page.locator(selector),trigger=page.locator('#desk-section-index');
try{
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:85000});
 assert.equal(await page.locator('.topbar #tabs .nav-group').count(),8);
 for(const key of ['pGrainSpacing','pGroupSpacing','pCellAmount'])assert.equal(await page.locator('#controls [data-param='+key+']').count(),1,key);
 await page.locator('#tabs [data-tab=motion]').click();
 for(const key of ['pOrganic','pOuter','pTentacle'])assert.equal(await page.locator('#controls [data-param='+key+']').count(),1,key);
 await page.locator('#tabs [data-tab=shape]').click();
 await page.waitForFunction(()=>document.querySelector('#rack-body').hidden);
 const dimensions=await page.locator('#viewport').boundingBox();
 assert(dimensions.height>430);
 await page.locator('#tabs [data-tab=material]').click();
 await trigger.click();
 await page.locator('#desk-section-filter').fill('madreperla');
 const pearl=index.getByRole('button',{name:'Madreperla',exact:true});await pearl.click();
 await page.waitForFunction(()=>document.activeElement?.textContent?.includes('Madreperla')&&document.activeElement.parentElement.open);
 await page.locator('.desk-go-back').click();
 await page.waitForFunction(()=>document.getElementById('controls').scrollTop<8);
 await page.locator('.desk-go-back').click();
 assert.equal(await page.locator('#tabs [data-tab=shape]').getAttribute('aria-pressed'),'true');
 await trigger.click();await index.waitFor();if(captures){await page.locator('#render-error').waitFor({state:'hidden',timeout:85000});await page.screenshot({path:captures+'/indice-sezioni.png'});}
 await page.keyboard.press('Escape');assert(await trigger.evaluate(e=>document.activeElement===e));
 await page.locator('.desk-view-menu > summary').click();await page.locator('#aspect').selectOption('1');await page.keyboard.press('Escape');
 assert.equal(await page.locator('.desk-view-ratio').textContent(),'1:1');
 await page.locator('.desk-view-menu > summary').click();await page.locator('#aspect').selectOption('1.7777777778');await page.keyboard.press('Escape');
 await page.keyboard.press('Control+k');assert(await page.locator('#control-search').evaluate(e=>e===document.activeElement));
 await page.locator('#control-search').fill('Madreperla');
 await page.locator('.control-search-result').first().waitFor();
 await page.locator('.control-search-result').first().click();assert.equal(await page.locator('#tabs [data-tab=material]').getAttribute('aria-pressed'),'true');
 await page.locator('#gallery-open').click();await page.locator('#gallery-dialog[open]').waitFor();
 await page.mouse.click(2,2);await page.locator('#gallery-dialog').waitFor({state:'hidden'});
 await page.setViewportSize({width:1060,height:790});await page.locator('.workspace>#tabs').waitFor();
 const narrow=await page.locator('#tabs').boundingBox();assert(narrow.width<=1060);
 await page.locator('#tabs [data-tab=fields]').click();await page.locator('.desk-subtabs [data-tab=audio]').click();
 await page.waitForFunction(()=>document.getElementById('panel-location').textContent==='Audio');
 assert.equal(await page.locator('.scene-interaction-options #audio-tool,.scene-interaction-options #body-tracking-tool').count(),2);
 await page.setViewportSize({width:1440,height:900});await page.locator('.topbar #tabs').waitFor();
 await page.locator('#tabs [data-tab=shape]').click();
 if(captures){await page.locator('#render-error').waitFor({state:'hidden',timeout:85000});await page.screenshot({path:captures+'/studio-desktop.png'});}
 assert.deepEqual(errors,[]);
 console.log('Desktop navigation OK: both widths, direct nested section, return history, view options, global search, dialogs, and preview space.');
}finally{await browser.close();}
