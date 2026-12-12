import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);

const external=process.env.PRISMA_URL;
const server=external?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const page=await b.newPage({viewport:{width:1540,height:960},permissions:[]});
page.setDefaultTimeout(7500);
const errors=[];
const $=sel=>page.locator(sel).first();
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
const snap=async label=>{
 if(process.argv.includes('--screenshots')){
  await fs.mkdir('local/review-legion-12',{recursive:true});
  await page.screenshot({path:'local/review-legion-12/editor158-'+label+'.png',animations:'disabled'});
 }
};
const mounted=async()=>{
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:35000});
 await page.waitForFunction(()=>document.querySelector('#render-error').hidden,null,{timeout:30000});
};
const bounds=async width=>{
 const layout=await page.evaluate(()=>{
  const rect=sel=>document.querySelector(sel).getBoundingClientRect();
  const nav=rect('#tabs'),monitor=rect('#viewport'),panel=rect('.inspector');
  const visible='.project-desk .workspace-action-group button,.project-desk .workspace-action-menu summary,.topbar #export-open,.stage-toolbar .canvas-tools > button,.stage-options #fullscreen,button[data-base-form],.rack-assistant,#play,.editor-clock,#timeline,#motion-tab,#tabs button';
  const blocked=[...document.querySelectorAll(visible)].filter(el=>{
   const r=el.getBoundingClientRect();if(!r.width)return false;
   return !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }).map(el=>el.id||el.textContent.trim());
  return {
   overflow:document.documentElement.scrollWidth-innerWidth,
   monitor:Math.round(monitor.width)+'×'+Math.round(monitor.height),
   ordered:nav.right<=monitor.left&&monitor.right<=panel.left,
   rail:nav.height>500&&nav.width<90,blocked
  };
 });
 console.log(width,layout);
 assert(layout.ordered&&layout.rail);assert(layout.overflow<=1);
 assert.deepEqual(layout.blocked,[]);
};
try{
 await page.goto(external||server.url,{waitUntil:'domcontentloaded'});
 await mounted();
 for(const [width,height] of [[1540,960],[1280,720],[1152,720],[1024,720],[901,680]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(300);
  await snap(width);await bounds(width);
 }
 await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(250);
 const panel=$('.inspector'),preview=$('#viewport');
 const resize=async(grip,widget,key)=>{
  const size=()=>widget.evaluate(el=>el.getBoundingClientRect().width);
  const old=await size();await grip.press(key);
  assert.notEqual(await size(),old);await grip.press('Home');
  assert(Math.abs((await size())-old)<2);
 };
 await resize($('.inspector-width'),panel,'ArrowLeft');
 await resize($('.desk-monitor-edge'),preview,'ArrowLeft');
 await $('.editor-clock').click();await $('.editor-seek').fill('3.125');await $('.editor-seek').press('Enter');
 assert.equal(await $('#loop-time').textContent(),'00:03.125');
 await $('.editor-clock').click();await $('.editor-seek').fill('1');await $('.editor-seek').press('Escape');
 assert.equal(await $('#loop-time').textContent(),'00:03.125');
 await $('#nav-shape').press('ArrowDown');assert.equal(await $('#nav-material').getAttribute('aria-pressed'),'true');
 await $('#nav-material').press('ArrowUp');assert.equal(await $('#nav-shape').getAttribute('aria-pressed'),'true');
 await $('button[data-base-form="2"]').hover();
 assert.equal(await $('[data-selected-form]').getAttribute('data-selected-form'),'Cubo');
 await $('.workspace-action-menu:has(#randomize) summary').click();assert(await $('#randomize').isVisible());await snap('variations');await page.keyboard.press('Escape');
 await $('.scene-tools-docked .scene-interactions > summary').click();await snap('tools');await $('.scene-tools-docked .scene-interactions > summary').click();
 await $('.desk-section-index').click();await snap('sections');await page.keyboard.press('Escape');
 await $('.rack-assistant').click();assert(await $('#creation-description').isVisible());await snap('assistant');await $('.rack-assistant').click();
 await $('.rack-toggle').click();assert(await $('#rack-body').isVisible());await snap('tracks');await $('.rack-toggle').click();
 await $('#nav-color').click();await snap('color');
 await $('#nav-motion').click();await snap('motion');
 await $('#gallery-open').click();assert(await $('#gallery-dialog').isVisible());await page.waitForTimeout(350);await snap('presets');await page.keyboard.press('Escape');
 assert.deepEqual(errors,[]);
 console.log('PASS editor 158');
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r));}
