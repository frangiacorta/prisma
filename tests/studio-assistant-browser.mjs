import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url);
const prompt='Vorrei una forma più piccola, come sospesa in lontananza.';
const browser=await chromium.launch({channel:'chrome',headless:true});

async function openStudio(url,{local=false,online=false}={}){
 const page=await browser.newPage({viewport:{width:local?1200:450,height:850}});
 // This exercises editor transactions and navigation, independently of GPU warmup.
 await page.addInitScript(()=>sessionStorage.setItem('prisma-render-tab-v2',JSON.stringify({failed:true,generation:'startup-89'})));
 const errors=[],posts=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(20000);
 const base=new URL(url);
 let connections=0;
 await page.route(base.origin+'/**',async route=>{
  const request=route.request(),address=new URL(request.url());
  if(address.pathname==='/api/assistant/status')
   return route.fulfill({json:{available:true,token:'pc-'+(++connections)}});
  if(address.pathname==='/api/assistant'){
   posts.push({token:request.headers()['x-prisma-assistant'],body:request.postDataJSON()});
   if(posts.length===1)return route.fulfill({status:403,json:{error:'Token scaduto'}});
   const text=request.postDataJSON().prompt;
   if(text==='Quale luce?')return route.fulfill({json:{message:'',clarification:'Scegli la luce da modificare.',play:null,plan:{operations:[]}}});
   if(text==='Modifica la prima luce')return route.fulfill({json:{message:'Ho regolato la luce.',clarification:null,play:null,
    plan:{operations:[{type:'light',action:'edit',id:1,values:{power:2.4,color:'#aabbcc'}},{type:'set',key:'scale',value:.62}]}}});
   return route.fulfill({json:{message:'Ho ridotto la dimensione della forma.',clarification:null,play:null,
    plan:{operations:[{type:'set',key:'scale',value:.62}]}}});
  }
  const name=address.pathname.slice(base.pathname.length)||'index.html';
  const asset=new URL(name,studio);
  if(name==='assistant-client.js')await new Promise(resolve=>setTimeout(resolve,150));
  if(name==='index.html'&&online)return route.fulfill({contentType:'text/html',
   body:(await readFile(asset,'utf8')).replace('<head>','<head><meta name="prisma-director-provider" content="online">')});
  try{return await route.fulfill({path:fileURLToPath(asset)});}catch{return route.fulfill({status:404});}
 });
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
 return {page,errors,posts};
}

function assertOneRequest(posts){
 assert.deepEqual(posts.map(p=>p.token),['pc-1','pc-2'],'retry is limited to the rejected stale token');
 for(const {body} of posts){
  assert.equal(body.prompt,prompt);
  assert.ok(body.state.palette.length);
  assert.ok(!Object.hasOwn(body.state,'audioClip')&&!Object.hasOwn(body.state,'playground'));
 }
}

try{
 const pc=await openStudio('http://127.0.0.1:8128/',{local:true});
 await pc.page.evaluate(text=>{
  document.getElementById('assistant-section').open=true;
  document.getElementById('creation-description').value=text;
  document.getElementById('description-form').requestSubmit();
 },prompt);
 await pc.page.waitForFunction(()=>document.getElementById('description-status').textContent.includes('Ho ridotto'));
 await pc.page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state.scale===.62);
 assertOneRequest(pc.posts);
 const pcForm=pc.page.locator('#description-form');
 async function send(text){
  await pc.page.locator('#assistant-section').evaluate(el=>el.open=true);
  await pc.page.locator('#creation-description').fill(text);
  const count=await pc.page.locator('#assistant-change-list > li').count();
  await pcForm.evaluate(form=>form.requestSubmit());
  await pc.page.waitForFunction(count=>document.querySelectorAll('#assistant-change-list > li').length===count+1,count);
 }
 await send('Quale luce?');await send('Modifica la prima luce');
 const entries=()=>pc.page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).assistantHistory);
 let log=await entries();
 assert.equal(log.length,3);assert.equal(log[0].request,prompt);assert(log[0].changes.some(s=>s.includes('→')&&s.includes('0,62')));
 assert.equal(log[1].outcome,'question');assert.equal(log[1].changes.length,0);
 assert(log[2].changes.some(s=>/Luce 1.*#aabbcc/.test(s)));assert.equal(log[2].changes.length,2,'unchanged scale excluded from the diff');
 assert.equal(pc.posts.at(-1).body.history.length,2);
 assert(pc.posts.at(-1).body.history[0].reply.includes('0,62'));
 await pc.page.locator('#assistant-changes > summary').click();
 assert((await pc.page.locator('#assistant-change-list').innerText()).includes('#aabbcc'));
 await pc.page.locator('#description-undo').click();
 assert((await pc.page.locator('#assistant-change-list > li').first().innerText()).includes('Annullata'));
 await pc.page.locator('#redo').click();
 assert((await pc.page.locator('#assistant-change-list > li').first().innerText()).includes('Applicata'));
 await pc.page.locator('#description-engine').selectOption('quick');
 for(const value of [25,35,45])await send('Trasparenza '+value+'%');
 log=await entries();assert.equal(log.length,6);assert(log[5].changes.some(s=>s.includes('35% → 45%')));
 const [download]=await Promise.all([pc.page.waitForEvent('download'),pc.page.locator('#project-download').evaluate(button=>button.click())]);
 const doc=JSON.parse(await readFile(await download.path(),'utf8'));
 assert.equal(doc.assistantHistory.length,6);
 await pc.page.reload({waitUntil:'domcontentloaded',timeout:60000});await pc.page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});await pc.page.locator('#assistant-section > summary').click();
 await pc.page.waitForFunction(()=>document.querySelectorAll('#assistant-change-list > li').length===6);
 await pc.page.locator('#reset').click();
 assert.equal(await pc.page.locator('#assistant-change-list > li').count(),0,'fresh project starts with a separate transcript');
 await pc.page.locator('#project-file').setInputFiles({name:'progetto.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
 await pc.page.waitForFunction(()=>document.querySelectorAll('#assistant-change-list > li').length===6);
 await send('Quale luce?');assert.equal(pc.posts.at(-1).body.history.length,6);
 // The display pages older edits. Saving and reopening must keep the entire
 // journal even when it is longer than either a UI page or the model context.
 const many={...doc,assistantHistory:Array.from({length:34},(_,i)=>({...doc.assistantHistory[0],request:'Richiesta '+(i+1)}))};
 await pc.page.locator('#project-file').setInputFiles({name:'cronologia-lunga.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(many))});
 await pc.page.waitForFunction(()=>document.querySelector('#assistant-history-count').textContent==='(34)');
 await pc.page.locator('#assistant-changes').evaluate(panel=>{panel.open=true;});
 assert.equal(await pc.page.locator('#assistant-change-list > li').count(),15);
 await pc.page.locator('#assistant-history-more').click();
 await pc.page.locator('#assistant-history-more').click();
 assert.equal(await pc.page.locator('#assistant-change-list > li').count(),34);
 assert.equal(await pc.page.locator('#assistant-change-list > li').last().locator('summary span').textContent(),'Richiesta 1');
 assert.equal((await entries()).length,34);
 assert.equal(await pc.page.locator('#assistant-history-more').isVisible(),false);
 assert.deepEqual(pc.errors,[]);
 await pc.page.close();

 for(const [url,online] of [['https://frangiacorta.github.io/prisma/',false],['https://prisma-regia.francesco-gioia.chatgpt.site/studio/',true]]){
  const remote=await openStudio(url,{online});
  await remote.page.locator('#assistant-section > summary').click();
  await remote.page.locator('#creation-description').fill(prompt);
  await remote.page.locator('#description-apply').click();
  await remote.page.locator('#assistant-handoff[open]').waitFor();
  assert.equal(await remote.page.locator('#creation-description').inputValue(),prompt);
  assert.ok((await remote.page.locator('#assistant-handoff-file').getAttribute('href')).startsWith('blob:'));
  assert.equal(remote.posts.length,0);
  await remote.page.locator('#assistant-handoff').evaluate(el=>el.close());
  await remote.page.locator('#project-file').setInputFiles({name:'progetto.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  await remote.page.waitForFunction(()=>document.querySelectorAll('#assistant-change-list > li').length===6);
  await remote.page.locator('#assistant-section').evaluate(el=>el.open=true);
  await remote.page.locator('#creation-description').fill(prompt);await remote.page.locator('#description-apply').click();
  const transferred=await remote.page.locator('#assistant-handoff-file').evaluate(async el=>(await (await fetch(el.href)).json()));
  assert.deepEqual(transferred.assistantHistory,doc.assistantHistory);assert.equal(transferred.assistantPrompt,prompt);
  assert.deepEqual(remote.errors,[]);
  await remote.page.close();
 }
 console.log('PASS: multi-message history, real before/after, clarification, undo and redo, offline, reload, JSON round-trip, project isolation and public/private PC handoff.');
}finally{await browser.close();}
