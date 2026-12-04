import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const service=await startCreativeServer(0,{studioRoot:path.resolve(process.env.PRISMA_STUDIO_ROOT||'.')});
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1512,height:982}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const before=process.argv.includes('--before'),out=process.env.PRISMA_CONTEXT_SHOTS;
 if(before&&process.env.PRISMA_CONTEXT_BEFORE){
  await page.route(/\/(?:desktop-menu\.(?:js|css)|inspector-actions\.js)(?:\?.*)?$/,route=>{
   const filename=path.basename(new URL(route.request().url()).pathname);
   return route.fulfill({path:path.join(process.env.PRISMA_CONTEXT_BEFORE,filename),contentType:filename.endsWith('.js')?'application/javascript':'text/css'});
  });
 }
 await page.goto(service.url);
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:45000}).catch(err=>{throw Error([err.message,...errors].join('\n'));});
 await page.locator('#nav-material').click();
 const range=page.locator('#controls [data-param=roughness]');
 const sections=range.locator('xpath=ancestor::details');
 for(let i=0;i<await sections.count();i++){
  const section=sections.nth(i);if(!await section.evaluate(el=>el.open))await section.locator(':scope > summary').click();
 }
 await range.scrollIntoViewIfNeeded();await range.focus();await range.press('Shift+F10');
 const menu=page.getByRole('menu');await menu.waitFor();
 if(out){
  await page.waitForFunction(()=>document.querySelector('#render-error').hidden&&document.querySelector('#viewport canvas').width>1,null,{timeout:90000});
  await mkdir(out,{recursive:true});
  await page.screenshot({path:path.join(out,'menu-parametro-'+(before?'prima':'dopo')+'.png'),animations:'disabled'});
 }
 if(!before){
  assert(await menu.getByRole('separator').count()>=2);
  const rows=menu.getByRole('menuitem');
  assert.equal(await menu.locator('svg:not([aria-hidden=true])').count(),0);
  assert(await menu.locator('svg').count()>0 && await menu.locator('svg').count()<await rows.count());
  const first=await rows.first().innerText();
  assert(await rows.first().evaluate(el=>el===document.activeElement));
  assert(await menu.locator('button:disabled').count()>0);
  for(const name of (await menu.locator('button:enabled').allInnerTexts()).slice(1)){
   await page.keyboard.press('ArrowDown');assert.equal(await page.locator(':focus').innerText(),name);
  }
  await page.keyboard.press('End');
  const last=await menu.locator('button:enabled').last().innerText();
  assert.equal(await page.locator(':focus').innerText(),last);
  await page.keyboard.press('ArrowDown');assert.equal(await page.locator(':focus').innerText(),first);
  await page.keyboard.press('ArrowUp');assert.equal(await page.locator(':focus').innerText(),last);
  await page.keyboard.press('Home');assert.equal(await page.locator(':focus').innerText(),first);
  await page.keyboard.press('Escape');assert(await range.evaluate(el=>el===document.activeElement));
  await page.locator('#viewport canvas').first().click({button:'right'});
  const play=menu.getByRole('menuitem',{name:/Riproduci|Pausa/});
  assert.equal(await play.locator('kbd').textContent(),'Spazio');
  assert.equal(await play.getAttribute('aria-keyshortcuts'),'Space');
  const bounds=await menu.boundingBox();
  assert(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=1512&&bounds.y+bounds.height<=982);
  assert.deepEqual(errors,[]);
 }
 console.log(before?'Initial desktop menu captured':'PASS menu grouping, values, shortcut labels, accessible keyboard order, focus return and popover bounds');
}finally{await browser?.close();service.server.closeAllConnections();await new Promise(r=>service.server.close(r));}
