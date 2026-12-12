import {chromium} from 'playwright';
import {BASE_FORMS} from '../base-forms.js';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import fs from 'node:fs/promises';

const external=process.env.PRISMA_URL;
const server=external?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const p=await b.newPage({viewport:{width:1512,height:960},permissions:[]});
p.setDefaultTimeout(7500);
const errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,250));});
const snap=async label=>{
 if(process.argv.includes('--screenshots')){
  await fs.mkdir('local/review-legion-12',{recursive:true});
  await p.locator('.inspector').screenshot({path:'local/review-legion-12/inspector157-'+label+'.png',animations:'disabled'});
 }
};
const $=sel=>p.locator(sel).first();
try{
 await p.goto(external||server.url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.prismaReady,null,{timeout:45000});
 await $('[data-tab="shape"]:visible').click();
 await snap('studio');
 const links=await p.locator('[data-section-target]').allTextContents();
 console.log('Collegamenti',links.join(' · '));
 assert(links.includes('Reticolo')&&links.includes('Filamenti')&&links.includes('Granelli'));
 assert.equal(await p.locator('button[data-base-form] svg').count(),BASE_FORMS.length);
 const shortcut=$('[data-section-target=structWeaveCradle]');
 await shortcut.evaluate(el=>el.closest('details').open=false);
 await shortcut.click();
 const weave=$('#controls [data-param=structWeaveCradle]');
 await weave.waitFor({state:'visible'});
 await p.waitForTimeout(500);await snap('weave');
 for(const key of ['fiberPile','pFiberSheen','structWeaveCupLight','pSelfShadow']){
  await $('.weave-related [data-jump-param='+key+']').click();
  await $('#controls [data-param='+key+']').waitFor({state:'visible'});
  await $('[data-tab="shape"]:visible').click();
  if(!await weave.isVisible())await shortcut.click();
 }
 await $('#control-search').click();
 await $('.search-examples button').first().waitFor();
 await $('.search-examples button:nth-child(2)').click();
 await $('#control-search-results .control-search-result').waitFor();
 await snap('search');
 for(const [query,match] of [['tutto a fuoco',/fuoco|sfocatur/i],['zoom macro',/camera|scena/i],['diametro dei granelli',/granelli/i],['audio pc',/audio pc/i]]){
  await $('#control-search').fill(query);
  const first=$('#control-search-results .control-search-result');
  await first.waitFor();
  assert.match(await first.textContent(),match);
 }
 await $('#control-search').fill('deformazione');
 await $('#control-search-results .control-search-result').waitFor();
 await $('#control-search').press('Escape');
 const range=$('#controls [data-param=deform]');
 await range.evaluate(el=>{for(let node=el.closest('details');node;node=node.parentElement.closest('details'))node.open=true;el.scrollIntoView({block:'center',behavior:'instant'});});
 await range.fill('0.2');
 await p.waitForTimeout(150);
 const box=await range.boundingBox();
 const drag=async abort=>{
  await p.keyboard.down('Shift');
  await p.mouse.move(box.x+20,box.y+box.height/2);
  const old=+await range.inputValue();
  await p.mouse.down();
  assert.equal(+await range.inputValue(),old);
  await p.mouse.move(box.x+135,box.y+box.height/2,{steps:4});
  await $('.precision-strip').waitFor();
  await snap('fine');
  if(abort)await p.keyboard.press('Escape');
  await p.mouse.up();
  await p.keyboard.up('Shift');
  await $('.precision-strip').waitFor({state:'detached'});
  const value=+await range.inputValue();
  if(abort)assert.equal(value,old);
  else assert(value>old&&value<old+.09,JSON.stringify({old,value}));
 };
 await drag(true);await drag(false);
 await range.click({button:'right'});
 await p.getByRole('menuitem',{name:'Fissa parametro'}).click();
 await $('[data-control-shelf=pinned]').click();
 const scrub=$('[data-pinned-scrub=deform]');await scrub.waitFor();
 await snap('pins');
 const previous=+await range.inputValue();
 await scrub.press('ArrowRight');
 assert(+await range.inputValue()>previous);
 await scrub.click({position:{x:52,y:8}});
 assert(+await range.inputValue()<previous);
 await $('[data-control-shelf=recent]').click();
 assert(await $('[data-shelf-key=deform]').isVisible());
 await $('[data-control-shelf=active]').click();
 assert(await $('[data-shelf-key=deform]').isVisible());
 await snap('active');
 for(const tab of ['material','color','light','motion','background','photo']){
  const button=$('[data-tab="'+tab+'"]:visible');if(!await button.count())continue;
  await button.click();await snap(tab);
  const overflow=await $('#controls').evaluate(el=>el.scrollWidth-el.clientWidth);
  assert(overflow<=2,tab+' overflows '+overflow);
 }
 await $('.inspector').evaluate(el=>{el.style.cssText+=';width:322px!important;max-width:322px!important;min-width:0!important';});
 for(const tab of ['shape','material','color','light','motion','background','photo']){
  const button=$('[data-tab="'+tab+'"]:visible');if(!await button.count())continue;
  await button.click();
  const overflow=await $('#controls').evaluate(el=>{
   for(const d of el.querySelectorAll('details.control-details'))d.open=true;
   return Math.max(...[el,...el.querySelectorAll('.param-line,.param-line > label,.control-shelf-bar')].map(e=>e.scrollWidth-e.clientWidth));
  });
  assert(overflow<=2,tab+' narrow overflows '+overflow);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS collegamenti diretti, ricerca, precisione, annulla, fissati, attivi e recenti');
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r));}

