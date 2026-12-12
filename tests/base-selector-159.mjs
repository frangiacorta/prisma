import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {BASE_FORMS} from '../base-forms.js';
import {formIcon} from '../base-form-selector.js';

assert.equal(BASE_FORMS.length,14);
const icons=BASE_FORMS.map((_,i)=>formIcon(i));
assert.equal(new Set(icons).size,14);
for(const icon of icons)assert(!/NaN|Infinity|points=""/.test(icon));

const server=await startCreativeServer(8892);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const page=await b.newPage({viewport:{width:1280,height:720},permissions:[]});
page.setDefaultTimeout(7500);
page.setDefaultNavigationTimeout(45000);
const errors=[];
const $=sel=>page.locator(sel).first();
page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
const snap=async label=>{
 if(process.argv.includes('--screenshots')){
  await fs.mkdir('local/review-legion-12',{recursive:true});
  await page.screenshot({path:'local/review-legion-12/selector159-'+label+'.png',animations:'disabled'});
 }
};
const mounted=async()=>{
 await page.waitForFunction(()=>window.prismaReady&&document.querySelector('#render-error').hidden,null,{timeout:35000});
 await $('#controls [data-base-form]').waitFor({state:'visible'});
};
const form=i=>$('#controls button[data-base-form="'+i+'"]');
const selected=async i=>{
 await page.waitForFunction(i=>document.querySelector('#controls [data-base-form][aria-pressed=true]')?.dataset.baseForm===String(i),i);
 assert.equal(await $('#art-name').textContent(),i?BASE_FORMS[i]:'Sfera semplice');
 assert.equal(await page.locator('#controls [data-base-form][aria-pressed=true]').count(),1);
 assert.equal(await page.locator('#controls [data-base-form][tabindex="0"]').count(),1);
};
const saved=async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
const persisted=async i=>page.waitForFunction(i=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.state?.baseForm===i,i);
try{
 await page.goto(server.url,{waitUntil:'domcontentloaded'});
 await mounted();await selected(0);
 await page.waitForTimeout(900);await snap('default');
 for(const [width,height] of [[1280,720],[1540,960],[1024,720],[901,680]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(250);
  const buttons=await page.locator('#controls [data-base-form]').evaluateAll(list=>list.map(b=>{
   const r=b.getBoundingClientRect();
   return {id:+b.dataset.baseForm,name:b.getAttribute('aria-label'),visible:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),fit:b.scrollWidth<=b.clientWidth&&b.scrollHeight<=b.clientHeight};
  }));
  assert.equal(buttons.length,14);
  for(const item of buttons)assert.equal(item.name,BASE_FORMS[item.id]);
  assert.deepEqual(buttons.filter(x=>!x.visible||!x.fit),[],String(width));
  console.log(width,'14 forme visibili, intere e accessibili');
 }
 await page.setViewportSize({width:1280,height:720});
 await form(0).press('ArrowRight');await page.keyboard.press('Enter');await selected(2);
 assert(await form(2).evaluate(b=>b===document.activeElement));
 await $('#undo').click();await selected(0);await $('#redo').click();await selected(2);
 const slider=$('#controls input[data-param=deform]');
 await slider.evaluate(el=>{el.value='.16';for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}));});
 await page.waitForTimeout(700);const base=await saved();assert.equal(base.deform,.16);
 for(const i of [0,1,2,3,4,5,6,7,8,9,10,11,12,13]){
  await form(i).click();await selected(i);await persisted(i);
  const now=await saved();
  assert.deepEqual(Object.keys(now).filter(k=>k!=='baseForm'&&JSON.stringify(now[k])!==JSON.stringify(base[k])),[]);
 }
 console.log('Chiusura e riapertura del progetto');
 await page.reload({waitUntil:'domcontentloaded'});await mounted();await selected(13);
 await page.waitForTimeout(900);await snap('changed');
 const view=$('#base-inspect');
 await view.hover();await page.mouse.down();await page.waitForTimeout(900);await snap('oblique');
 assert.equal(await view.getAttribute('aria-pressed'),'true');
 assert.equal((await saved()).rotateY,base.rotateY);
 await page.mouse.move(10,10);await page.mouse.up();assert.equal(await view.getAttribute('aria-pressed'),'false');
 await view.focus();await page.keyboard.down('Space');assert.equal(await view.getAttribute('aria-pressed'),'true');
 await page.keyboard.up('Space');assert.equal(await view.getAttribute('aria-pressed'),'false');
 await $('#controls details:has([data-base-form]) .section-defaults').click();await selected(0);
 await $('#undo').click();await selected(13);await form(11).click();
 await $('#reset').click();await selected(0);await persisted(0);assert.equal((await saved()).deform,0);
 assert.deepEqual(errors,[]);
 console.log('Forme 0–13, icone, tastiera, annulla/ripeti, scena invariata, riapertura, vista temporanea, reset sezione e progetto OK');
}finally{
 await b.close();await new Promise(r=>server.server.close(r));
}
