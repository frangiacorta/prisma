import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const origin='http://localhost:8418/';
const capture=process.argv.includes('--screenshots')?'local/prisma-ui-132':null;
if(capture)await mkdir(capture,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1512,height:940}});
 page.setDefaultTimeout(14000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin+'?preset=previews/cobalto-oro.prisma.json');
 await page.waitForFunction(()=>window.prismaReady&&!new URL(location.href).searchParams.has('preset'),null,{timeout:85000});
 const stage=page.locator('#viewport'),tools=page.locator('.canvas-tools');
 const dock=()=>tools.evaluate(el=>el.parentElement.classList.contains('stage-foot'));
 assert(await dock());assert((await tools.boundingBox()).y>=(await stage.boundingBox()).y+(await stage.boundingBox()).height-1);
 for(const button of await page.locator('#tabs .nav-group,#tabs .library-entry').all()){
  assert(await button.locator('svg[aria-hidden=true] path').count());assert((await button.innerText()).trim());
 }
 await page.locator('#move-tool').click();
 assert.equal(await page.locator('#move-tool').getAttribute('aria-pressed'),'true');
 const actions=tools.locator('.scene-interactions > summary');
 await actions.click();await page.locator('#repel-tool').click();assert.equal((await actions.innerText()).trim(),'Respingi');
 await page.locator('#rotate-tool').click();assert.equal((await actions.innerText()).trim(),'Interagisci');
 await page.locator('#tabs [data-tab=material]').click();
 const open=page.locator('#desk-section-index'),picker=page.locator('#desk-section-picker');
 await open.click();
 const groups=picker.locator('.desk-index-groups button'),results=picker.locator('.desk-index-list button');
 assert(await groups.count()>1);
 const family=groups.first();
 await family.focus();await page.keyboard.press('ArrowDown');assert(await groups.nth(1).evaluate(el=>el===document.activeElement));
 const search=picker.locator('input');await search.fill('madreperla');assert.equal(await picker.locator('.desk-index-groups').isVisible(),false);
 await picker.getByRole('button',{name:'Madreperla',exact:true}).click();
 assert(await page.evaluate(()=>document.activeElement.closest('details').open));
 await open.click();
 for(const group of await groups.all()){
  await group.click();
  if(!await picker.isVisible()){await open.click();continue;}
  if(await results.count()>1)break;
 }
 assert(await results.count()>1);assert(await picker.locator('.desk-index-groups [aria-pressed=true]').isVisible());
 if(capture){await page.locator('#render-error').waitFor({state:'hidden',timeout:85000});await page.screenshot({path:capture+'/sezioni.png'});}
 await page.keyboard.press('Escape');
 assert(await open.evaluate(el=>el===document.activeElement));
 await page.locator('#fullscreen').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='viewport');
 assert(await stage.locator('.canvas-tools').count());
 await page.evaluate(()=>document.exitFullscreen());await page.waitForFunction(()=>document.querySelector('.stage-foot .canvas-tools'));
 await page.setViewportSize({width:1060,height:790});await page.locator('.workspace>#tabs').waitFor();
 assert(await dock());assert(await actions.isVisible());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.setViewportSize({width:1512,height:940});await page.locator('.topbar #tabs').waitFor();
 if(capture)await page.screenshot({path:capture+'/studio.png'});
 assert.deepEqual(errors,[]);
 console.log('Desktop: strumenti esterni al fotogramma, attivazione, schermo intero, icone, indice per gruppi, ricerca, tastiera e due larghezze verificati.');
}finally{await browser.close();}
