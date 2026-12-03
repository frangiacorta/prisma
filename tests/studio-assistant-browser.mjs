import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url);
const prompt='Vorrei una forma più piccola, come sospesa in lontananza.';
const browser=await chromium.launch({channel:'chrome',headless:true});

async function openStudio(url,{local=false,online=false}={}){
 const page=await browser.newPage({viewport:{width:local?1200:450,height:850}});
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
 await page.goto(url);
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
  assert.deepEqual(remote.errors,[]);
  await remote.page.close();
 }
 console.log('PASS: first-submit lazy loading, stale token reconnection, real parameter change and public/private PC handoff.');
}finally{await browser.close();}
