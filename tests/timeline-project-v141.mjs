import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const {newCreation}=await import(new URL('creative-model.js',studio));
const origin='http://localhost:8414/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1460,height:940},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.addInitScript(()=>{
  // Old workspaces stored paused tracks in one browser-wide list.
  localStorage.setItem('prisma-desk-muted-tracks',JSON.stringify(['motions.botGrowth','motions.botStemWidth','lights.1.orbit']));
  localStorage.setItem('prisma-desk-timeline','true');
 });
 await page.goto(origin);
 const ready=()=>page.waitForFunction(()=>window.prismaReady,null,{timeout:85000});
 await ready();
 const lanes=async expected=>{
  const keys=[...expected].sort().join(),count=expected.length===1?'1 traccia':expected.length+' tracce';
  await page.waitForFunction(({keys,count})=>
   [...document.querySelectorAll('.rack-lane')].map(e=>e.dataset.lane).sort().join()===keys&&
   document.querySelector('.rack-count')?.textContent===count,{keys,count});
 };
 async function open(state,name){
  await page.locator('#project-file').setInputFiles({name:'timeline.json',mimeType:'application/json',
   buffer:Buffer.from(JSON.stringify({prismaProject:2,name,state,ratio:16/9,phase:0}))});
  await page.waitForFunction(text=>document.getElementById('art-name').textContent===text,name);
 }
 await lanes([]);
 const flower=newCreation();flower.botGrowth=.75;
 Object.assign(flower.motions.botGrowth,{enabled:true,mode:'wave',amplitude:.2});
 // Authored, disabled point data from earlier files remains available.
 Object.assign(flower.motions.rotateZ,{enabled:false,mode:'points',points:[{at:0,offset:0},{at:.5,offset:33}]});
 await open(flower,'Stelo e curva');
 await lanes(['motions.botGrowth','motions.rotateZ']);
 const stem=page.locator('[data-lane="motions.botGrowth"]');
 await stem.locator('.rack-mute').click();
 const saved=await page.waitForFunction(()=>{
  const p=JSON.parse(localStorage.getItem('prisma-current-v2')||'null'),t=p?.state?.motions?.botGrowth;
  return !t?.enabled&&t?.inTimeline?p:null;
 }).then(handle=>handle.jsonValue());
 await page.reload();await ready();await lanes(['motions.botGrowth','motions.rotateZ']);
 assert.equal(await stem.locator('.rack-mute').getAttribute('aria-checked'),'false');
 await stem.locator('.rack-name').click();
 await page.locator('#animation-editor').waitFor();
 await page.locator('#reset').evaluate(el=>el.click());
 await lanes([]);
 assert.equal(await page.locator('#animation-editor').count(),0);
 const reaction=newCreation();reaction.growthAmount=.8;
 Object.assign(reaction.motions.growthOpening,{enabled:true,mode:'wave'});
 reaction.lights[0].orbit.inTimeline=true;
 const reactionLanes=['motions.growthOpening','lights.'+reaction.lights[0].id+'.orbit'];
 await open(reaction,'Reazione A');await lanes(reactionLanes);
 // Identical values, distinct state objects: handlers must target the second scene.
 await open(reaction,'Reazione B');await lanes(reactionLanes);
 await page.locator('[data-lane="motions.growthOpening"] .rack-mute').click();
 await page.waitForFunction(()=>{
  const p=JSON.parse(localStorage.getItem('prisma-current-v2')||'null');
  return p?.name==='Reazione B'&&p.state.motions.growthOpening.enabled===false&&p.state.motions.growthOpening.inTimeline;
 });
 await open(saved.state,'Stelo ripreso');await lanes(['motions.botGrowth','motions.rotateZ']);
 assert.equal(await stem.locator('.rack-mute').getAttribute('aria-checked'),'false');
 assert.deepEqual(errors,[]);
 console.log('Verified clean new scene, legacy point curves, mute and reload, saved scene isolation, identical preset replacement and editor reset.');
}finally{await browser.close();}
