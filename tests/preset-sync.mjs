// Test the real two-origin message, authenticated API, DB migrations and independent browser storage.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {PAGES,SITE,presetDatabase,example,checkPresetApi} from '../online/tests/preset-api.test.mjs';
import {reconcileWrite} from '../preset-sync.js';
const project=fileURLToPath(new URL('../',import.meta.url)),studio=project;
await checkPresetApi();
const edit={id:example.id,revision:1,item:{...example,name:'Edit A'},change:'a'};
assert.equal(reconcileWrite(edit,{...edit,change:'b'},{revision:2})[0].change,'b');
const fork=reconcileWrite(edit,edit,{conflict:true,record:{id:example.id,revision:2,item:example}});
assert.equal(fork.length,2);assert.notEqual(fork[0].id,fork[1].id);
if(!process.argv.includes('--browser')){console.log('Private preset API and conflict reconciliation passed.');process.exit(0);}
const {call,sqlite}=await presetDatabase();
const browser=await chromium.launch({channel:'chrome',headless:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.wasm':'application/wasm'};
const errors=[];
async function device(mobile=false) {
 const context=await browser.newContext({viewport:mobile?{width:391,height:844}:{width:1400,height:840},hasTouch:mobile,serviceWorkers:'block'});
 context.on('page',page=>page.on('pageerror',error=>errors.push(String(error))));
 await context.route('**/*',async route=>{
  const request=route.request(), url=new URL(request.url());
  if(![SITE,PAGES].includes(url.origin))return route.abort();
  if(url.origin===SITE&&url.pathname==='/api/presets'){
    const heads=await request.allHeaders();
    const reply=await call(request.postDataJSON(),'first',heads.origin,{'X-Prisma-Library':heads['x-prisma-library']||''});
    return route.fulfill({status:reply.status,contentType:'application/json',body:await reply.text()});
  }
  const file=url.pathname==='/preset-bridge.html'?path.join(project,'online','public','preset-bridge.html')
    :path.join(studio,url.pathname.replace(/^\/(prisma|studio)\//,'')||'index.html');
  try{await route.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:await readFile(file)});}catch{await route.fulfill({status:404,body:''});}
 });
 return context;
}
async function gallery(page){
 await page.waitForFunction(()=>!!document.querySelector('#gallery-open')?.onclick&&!document.querySelector('#gallery-open').disabled);
 await page.locator('#gallery-open').evaluate(button=>button.click());
 await page.locator('#gallery-dialog').waitFor();
 await page.locator('#gallery-tab-saved').evaluate(button=>button.click());
}
try {
 const deviceA=await device(), deviceB=await device(true);
 const a=await deviceA.newPage(), b=await deviceB.newPage();
 const pagesUrl=PAGES+'/prisma/index.html',siteUrl=SITE+'/studio/index.html';
 await a.addInitScript(record=>{if(location.origin==='https://frangiacorta.github.io'&&!localStorage.getItem('prisma-favorites-v2'))localStorage.setItem('prisma-favorites-v2',JSON.stringify([record]));},example);
 await a.goto(pagesUrl);await gallery(a);
 await a.locator('[data-favorite-id="'+example.id+'"]').waitFor();
 const opened=a.waitForEvent('popup');await a.locator('#preset-sync-connect').click();const popup=await opened;
 await popup.locator('#connect').click();
 await a.waitForFunction(()=>document.querySelector('#preset-sync-status').textContent.startsWith('Sincronizzata alle'));
 // A fresh device with no local presets discovers the scene from the account.
 await b.goto(siteUrl);await gallery(b);
 const nameB=b.locator('[data-favorite-name="'+example.id+'"]');
 await nameB.waitFor();assert.equal(await nameB.inputValue(),example.name);
 await nameB.fill('Rinominata dal telefono');await nameB.press('Enter');
 await b.waitForFunction(()=>document.querySelector('#preset-sync-status').textContent.startsWith('Sincronizzata alle'));
 await a.locator('#preset-sync-connect').click();
 await a.waitForFunction(id=>document.querySelector('[data-favorite-name="'+id+'"]')?.value==='Rinominata dal telefono',example.id);
 await popup.close();
 const nameA=a.locator('[data-favorite-name="'+example.id+'"]');
 await nameA.fill('Edit offline del PC');await nameA.press('Enter');
 await b.locator('[data-remove-favorite="'+example.id+'"]').click();
 await b.waitForFunction(()=>!document.querySelector('[data-favorite-name]'));
 await b.waitForFunction(()=>document.querySelector('#preset-sync-status').textContent.startsWith('Sincronizzata alle'));
 await a.reload();await gallery(a);
 // The previous explicit grant is reused by an invisible Site frame when permitted.
 await a.waitForFunction(()=>document.querySelector('.favorite-name')?.value.includes('copia locale') || document.querySelector('#preset-sync-status').textContent.includes('Ricollega'));
 if((await a.locator('#preset-sync-status').textContent()).includes('Ricollega'))await a.locator('#preset-sync-connect').click();
 await a.waitForFunction(()=>document.querySelector('.favorite-name')?.value.includes('copia locale'));
 await a.waitForFunction(()=>document.querySelector('#preset-sync-status').textContent.startsWith('Sincronizzata alle'));
 await b.locator('#preset-sync-connect').click();
 await b.waitForFunction(()=>document.querySelector('.favorite-name')?.value==='Edit offline del PC · copia locale');
 const imported={prismaProject:2,name:'Verifica importazione',pcMusic:{strength:92,links:[{source:'kick',target:'twist',amount:18}]},ratio:1,phase:1.75,state:{volume:.73,seed:1234,sceneGrains:.37,palette:['#912fff']}};
 await b.locator('#project-file').setInputFiles({name:'prova.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(imported))});
 await b.waitForFunction(()=>!document.querySelector('#gallery-dialog').open);
 await b.locator('#favorite').evaluate(button=>button.click());
 await b.locator('#save-scene input').fill(imported.name);
 await b.locator('#save-scene [value=save]').click();
 await b.waitForFunction(()=>document.querySelector('#favorite').textContent.includes('Salvato'),{},{timeout:10000});
 await gallery(b);
 await b.waitForFunction(()=>[...document.querySelectorAll('.favorite-name')].some(input=>input.value.startsWith('Verifica importazione')));
 await b.waitForFunction(()=>document.querySelector('#preset-sync-status').textContent.startsWith('Sincronizzata alle'));
 await a.locator('#preset-sync-connect').click();
 await a.waitForFunction(()=>[...document.querySelectorAll('.favorite-name')].some(input=>input.value.startsWith('Verifica importazione')));
 const exported=a.waitForEvent('download');
 await a.locator('[aria-label^="Esporta preset Verifica importazione"]').click();
 const chunks=[];for await(const chunk of await (await exported).createReadStream())chunks.push(chunk);
 const projectCopy=JSON.parse(Buffer.concat(chunks).toString());
 assert.equal(projectCopy.pcMusic.strength,92);assert.equal(projectCopy.pcMusic.links[0].target,'twist');assert.equal(projectCopy.state.seed,1234);assert.equal(projectCopy.state.sceneGrains,.37);assert.equal(projectCopy.ratio,1);
 const id=await a.locator('[aria-label^="Esporta preset Verifica importazione"]').getAttribute('data-export-favorite');
 await a.locator('[data-favorite-id="'+id+'"]').click();
 await gallery(a);
 await a.locator('#project-name').fill('Revisione del PC');
 await a.locator('#project-update').click();
 await a.waitForFunction(id=>document.querySelector('[data-favorite-name="'+id+'"]')?.value==='Revisione del PC',id,{timeout:90000});
 await a.waitForFunction(()=>document.querySelector('#preset-sync-status').textContent.startsWith('Sincronizzata alle'));
 await b.locator('#preset-sync-connect').click();
 await b.waitForFunction(id=>document.querySelector('[data-favorite-name="'+id+'"]')?.value==='Revisione del PC',id);
 assert.deepEqual(errors,[]);
 console.log('Verified on real Chrome, two browser contexts (desktop/mobile), two distinct origins: explicit grant, legacy migration, sync, rename, delete, offline conflict, reload, reconnect, imported scene saved on mobile and exported from Pages.');
} finally {await browser.close();sqlite.close();}
