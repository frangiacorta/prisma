import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {newCreation} from '../creative-model.js';
import {defaultPlayground} from '../playground-model.js';
import {readPreset,presetDocument} from '../preset-files.js';

const publicUrl='https://frangiacorta.github.io/prisma/';
const cloudUrl='https://prisma-regia.francesco-gioia.chatgpt.site/studio/';
const pcUrl='http://127.0.0.1:8242/';
const workspace=path.resolve(process.env.PRISMA_STUDIO_ROOT||(existsSync('web/studio/index.html')?'web/studio':'.'));
const state={...newCreation(),seed:38217,engine:'particles',grainSource:'cloud',sceneGrains:1,scale:.76};
const snapshot={state,phase:2.41,ratio:1.55,name:'Nube · città'};
state.playground=defaultPlayground(snapshot);
const expected=readPreset(JSON.stringify(presetDocument(snapshot)));
const draft='Morbido ma irregolare. Tieni i blu e rinforza i veli.';
const errors=[];
const posts=[];
const browser=await chromium.launch({channel:'chrome',headless:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.wasm':'application/wasm'};

async function device(mobile=false){
 const context=await browser.newContext({viewport:mobile?{width:391,height:844}:{width:1400,height:840},
  hasTouch:mobile,acceptDownloads:true,serviceWorkers:'block'});
 context.on('page',page=>page.on('pageerror',error=>errors.push(String(error))));
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  const root=[publicUrl,pcUrl,cloudUrl].find(candidate=>url.href.startsWith(candidate));
  if(!root)return route.abort();
  const filename=url.pathname.slice(new URL(root).pathname.length)||'index.html';
  if(filename.startsWith('api/')){
   if(request.method()==='POST')posts.push(request.url());
   return route.fulfill({json:{available:false,message:'Non collegato (test)'}});
  }
  try{
   const type=mime[path.extname(filename)]||'application/octet-stream';
   let body=await readFile(path.join(workspace,filename));
   if(filename==='index.html'&&root===cloudUrl)
    body=body.toString().replace('<head>','<head><meta name="prisma-director-provider" content="online">');
   return route.fulfill({contentType:type,body});
  }catch{return route.fulfill({status:404});}
 });
 return context;
}

async function checked(page,prompt=draft){
 await page.waitForFunction(()=>window.prismaReady&&location.hash===''&&document.getElementById('art-name').textContent==='Nube · città');
 const current=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')));
 assert.equal(current.name,snapshot.name);
 assert.equal(current.phase,snapshot.phase);
 assert.equal(current.ratio,snapshot.ratio);
 assert.equal(current.assistantPrompt,prompt);
 assert.equal(await page.locator('#creation-description').inputValue(),prompt);
 for(const field of ['seed','engine','grainSource','sceneGrains','scale','playground'])
  assert.deepEqual(current.state[field],expected.state[field],field);
}

try{
 const desktop=await device();
 const main=await desktop.newPage();
 await main.addInitScript(saved=>{
  if(!localStorage.getItem('prisma-current-v2'))localStorage.setItem('prisma-current-v2',JSON.stringify(saved));
 },snapshot);
 await main.goto(publicUrl);
 await main.locator('#assistant-section > summary').click();
 await main.locator('#creation-description').fill(draft);
 await main.locator('#assistant-open-pc').click();
 const link=main.locator('#assistant-handoff-open');
 await link.waitFor({state:'visible'});
 const href=await link.getAttribute('href');
 assert(href.startsWith(pcUrl+'?engine=particles#prisma-assistant=gz.'),'compact local transfer');
 await main.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('Clipboard disabilitata');};});
 await main.locator('#assistant-handoff-copy').click();
 const manual=main.locator('#assistant-handoff-text');
 assert.equal(await manual.inputValue(),href);
 assert(await manual.isVisible());
 const launched=desktop.waitForEvent('page');
 await link.click();
 const receiver=await launched;
 await checked(receiver);
 await receiver.reload();await checked(receiver);

 // The previous links and private-site route still load a valid old snapshot.
 const cloud=await desktop.newPage();
 const legacy=cloudUrl+'#prisma-assistant='+encodeURIComponent(JSON.stringify({...snapshot,prompt:draft}));
 await cloud.goto(legacy);await checked(cloud);
 await receiver.goto(pcUrl+'#prisma-assistant=%ZZ');
 await receiver.waitForFunction(()=>window.prismaReady&&!location.hash);
 assert.equal(await receiver.locator('#art-name').textContent(),snapshot.name);

 // The source is independent of the computer. Its downloaded project goes
 // through the normal preset importer with a separate browser profile.
 const mobile=await device(true);
 const phone=await mobile.newPage();
 await phone.addInitScript(saved=>localStorage.setItem('prisma-current-v2',JSON.stringify(saved)),snapshot);
 await phone.goto(publicUrl);
 await phone.locator('#assistant-section > summary').click();
 await phone.locator('#creation-description').fill(draft);
 await phone.locator('#assistant-open-pc').click();
 const pendingFile=phone.waitForEvent('download');
 await phone.locator('#assistant-handoff-file').click();
 const exported=await pendingFile;
 const transfer=await readFile(await exported.path());
 assert.equal(readPreset(transfer.toString()).assistantPrompt,draft);
 const fresh=await mobile.newPage();
 await fresh.goto(pcUrl);
 await fresh.locator('#gallery-open').click();
 await fresh.locator('#project-file').setInputFiles({name:'progetto-prisma.json',mimeType:'application/json',buffer:transfer});
 await checked(fresh);

 // The other PC button transfers the whole performance through its normal
 // entry point, then opens Playground on the receiver.
 await main.locator('#assistant-handoff button[aria-label="Chiudi"]').click();
 await main.locator('#playground-open').click();
 await main.locator('#director-toggle').click();
 await main.getByRole('button',{name:'Apri questa sessione sul PC'}).click();
 await link.waitFor({state:'visible'});
 const performanceUrl=new URL(await link.getAttribute('href'));
 assert.equal(performanceUrl.searchParams.get('playground'),'1');
 assert.equal(performanceUrl.searchParams.get('engine'),'particles');
 const preview=desktop.waitForEvent('page');
 await link.click();
 const performanceReceiver=await preview;
 await performanceReceiver.waitForFunction(()=>window.prismaPlayground?.active&&location.hash==='');
 const received=await performanceReceiver.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')));
 assert.equal(received.phase,snapshot.phase);
 assert.equal(received.ratio,snapshot.ratio);
 assert.equal(received.state.engine,'particles');
 assert.deepEqual(Object.keys(received.state.playground.decks),['A','B']);
 assert.deepEqual(posts,[],'handoff never sends an assistant request');
 assert.deepEqual(errors,[]);
 console.log('Continua sul PC: browser desktop e mobile, copia locale, Site, link precedenti, progetto JSON, Playground, persistenza e recupero verificati.');
}finally{await browser.close();}
