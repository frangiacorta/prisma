import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const hosted=process.argv[2],base=hosted||'http://localhost:8417/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 if(!hosted)await page.route(base+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:path.join(source,file)}).catch(()=>route.fulfill({status:404}));
 });
 async function openPreset(file){
  await page.goto(new URL('index.html?preset=previews/'+file+'.prisma.json',base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.prismaReady&&!new URL(location.href).searchParams.has('preset'),null,{timeout:150000});
  await page.locator('[data-tab="background"]:visible').first().click();
  const section=page.locator('#scene-frame');
  if(!await section.evaluate(el=>el.open))await section.locator(':scope > summary').click();
  return section;
 }
 for(const name of ['filamenti-madreperlacei','reticolo-granelli','primary-fear']){
  const section=await openPreset(name),key='pVolumeDolly';
  const value=section.locator('[data-number="'+key+'"]'),range=section.locator('[data-param="'+key+'"]');
  assert.equal(+await value.inputValue(),0);assert.equal(await value.getAttribute('max'),'200');
  assert.equal(await section.locator('[data-animate-path="motions.pVolumeDolly"]').count(),1);
  const bounds=await page.locator('#art').boundingBox();assert(bounds);
  await page.mouse.move(bounds.x+bounds.width*.5,bounds.y+bounds.height*.5);
  await page.mouse.wheel(0,-120);
  await page.waitForFunction(()=>+document.querySelector('[data-number="pVolumeDolly"]').value>0);
  const afterWheel=await value.inputValue(),scale=section.locator('[data-number="scale"]'),oldScale=Number(await scale.inputValue());
  await page.keyboard.down('Alt');await page.mouse.wheel(0,-120);await page.keyboard.up('Alt');
  await page.waitForFunction(old=>Number(document.querySelector('#scene-frame [data-number="scale"]').value)>old,oldScale);
  assert.equal(await value.inputValue(),afterWheel);
  await value.fill('100');await value.press('Tab');assert.equal(await range.getAttribute('aria-valuenow'),'100');
  await page.locator('#fit').click();assert.equal(+await value.inputValue(),0);
 }
 const trip=await openPreset('primary-fear-traversata');
 assert((await page.locator('#art-name').innerText()).includes('Dentro il fumo'));
 assert.equal(await trip.locator('[data-animate-path="motions.pVolumeDolly"]').count(),1);
 await page.locator('[data-tab="motion"]:visible').first().click();
 assert(await page.locator('#controls [data-animate-path="motions.pVolumeDolly"]').count()>0);
 assert.deepEqual(errors,[]);
 console.log('Verified outside view, wheel travel, Alt + wheel, numeric entry, reset and editable flight track on',base);
}finally{await browser.close();}
