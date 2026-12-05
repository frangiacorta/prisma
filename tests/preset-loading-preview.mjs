import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {newCreation} from '../creative-model.js';

const root=process.argv[2]||fileURLToPath(new URL('../',import.meta.url));
const project={prismaProject:2,name:'Scena importata',ratio:1,phase:0,state:newCreation()};
const thumbnail='data:image/webp;base64,'+(await readFile(path.join(root,'presets/0.webp'))).toString('base64');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8418/',errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000);
 const name='Preferito con miniatura';
 await page.addInitScript(({thumbnail,state,name})=>{
  localStorage.setItem('prisma-favorites-v2',JSON.stringify([{id:'prova',name,date:new Date().toISOString(),phase:0,ratio:1,state,thumbnail}]));
  // Hold a real GPU fence until explicitly released. Never turn an
  // unsignalled fence into a completed one.
  window.gpuSubmissions=[];window.released=new Set();const owner=new WeakMap(),P=WebGL2RenderingContext.prototype;
  const fence=P.fenceSync,parameter=P.getSyncParameter;
  P.fenceSync=function(...args){
   const sync=fence.apply(this,args);
   if(this.canvas.id==='art'&&sync){
    const title=document.getElementById('art-name').textContent;owner.set(sync,title);window.gpuSubmissions.push(title);
   }return sync;
  };
  P.getSyncParameter=function(sync,p){
   if(p===this.SYNC_STATUS&&owner.has(sync)&&!window.released.has(owner.get(sync)))return this.UNSIGNALED;
   return parameter.call(this,sync,p);
  };
 },{thumbnail,state:project.state,name});
 let releaseJSON,releaseSlow,slowRequested;
 const pending=new Promise(resolve=>{releaseJSON=resolve;});
 const late=new Promise(resolve=>{releaseSlow=resolve;}),slowStarted=new Promise(resolve=>{slowRequested=resolve;});
 await page.route(origin+'**',async r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1))||'index.html';
  if(file==='previews/campo-spaziale.prisma.json')await pending;
  if(file==='previews/reticolo-luce-macro.prisma.json'){slowRequested();await late;}
  return r.fulfill({path:path.join(root,file)}).catch(()=>r.fulfill({status:404}));
 });
 await page.goto(origin+'?preset=previews/campo-spaziale.prisma.json',{waitUntil:'domcontentloaded'});
 const box=page.locator('#render-error'),image=box.locator('.preset-loading-image');
 await image.waitFor({state:'visible'});
 assert.ok((await box.innerText()).includes('Anteprima del preset'));
 assert.ok((await image.getAttribute('src')).endsWith('campo-spaziale.jpg'));
 await page.waitForFunction(()=>document.querySelector('.preset-loading-image')?.naturalWidth>0);
 releaseJSON();
 const title='Campo spaziale · Fibre in sospensione';
 await page.waitForFunction(title=>window.gpuSubmissions.includes(title),title,{timeout:100000});
 assert.equal(await image.isVisible(),true,'still present with a real submitted frame waiting on its fence');
 await page.locator('#gallery-open').click();await page.locator('#gallery-tab-saved').click();
 await page.locator('[data-favorite-id="prova"]').click();
 assert.equal(await page.locator('#art-name').textContent(),name);assert.equal(await image.getAttribute('src'),thumbnail);
 await page.evaluate(title=>window.released.add(title),title);
 await page.waitForFunction(name=>window.gpuSubmissions.includes(name),name,{timeout:65000});
 assert.equal(await image.getAttribute('src'),thumbnail,'previous GPU completion must not expose stale pixels');
 await page.evaluate(name=>window.released.add(name),name);await box.waitFor({state:'hidden'});

 await page.locator('#gallery-open').click();await page.locator('#gallery-tab-reference').click();
 const slowCard=page.locator('#gallery-reference-grid [data-recipe-file="previews/reticolo-luce-macro.prisma.json"]').first();
 await slowCard.evaluate(el=>el.click());await slowStarted;
 assert.ok((await image.getAttribute('src')).endsWith('reticolo-luce-macro.jpg'));
 const card=page.locator('#gallery-reference-grid [data-recipe-file="previews/linee-modulate.prisma.json"]').first();
 await card.evaluate(el=>el.click());await image.waitFor({state:'visible'});
 assert.ok((await image.getAttribute('src')).endsWith('linee-modulate.png'));
 await page.waitForFunction(()=>document.getElementById('art-name').textContent.includes('Linee'));
 const response=page.waitForResponse(r=>r.url().endsWith('reticolo-luce-macro.prisma.json'));
 releaseSlow();await (await response).finished();
 assert.ok((await image.getAttribute('src')).endsWith('linee-modulate.png'),'late response must keep the new image');
 await page.locator('#project-file').setInputFiles({name:'import.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...project,thumbnail}))});
 await page.waitForFunction(()=>document.getElementById('art-name').textContent==='Scena importata');
 assert.equal(await image.count(),0,'a generic import must never borrow a preset thumbnail');
 await page.evaluate(()=>window.gpuSubmissions.forEach(n=>window.released.add(n)));
 await page.waitForFunction(()=>window.gpuSubmissions.includes('Scena importata'),null,{timeout:65000});
 await page.evaluate(()=>window.released.add('Scena importata'));await box.waitFor({state:'hidden'});
 await page.evaluate(()=>document.getElementById('art').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
 await box.getByRole('button',{name:'Riprova anteprima'}).waitFor({state:'visible'});assert.equal(await image.count(),0);
 assert.deepEqual(errors,[]);console.log('Link, catalogo, preferiti, risposta in ritardo, conferma GPU, import e recupero verificati su Chrome.');
}finally{await browser.close();}
