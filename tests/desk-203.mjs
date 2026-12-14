// Chrome desktop, including the equivalent of 80% browser zoom at 1920.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({viewport:{width:1366,height:768},permissions:[]});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.goto(process.env.PRISMA_URL||server.url);
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
 await page.click('#playground-open');
 await page.locator('[data-pg-mode=flow]').first().click();
 await page.locator('.pg-live-strip [data-flow-pause]').waitFor();
 for(const [width,height] of [[1024,768],[1050,650],[1280,720],[1366,768],[1536,864],[1920,945],[2400,1180]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(width===1366?2200:320);
  for(const handle of ['default','Home','End']){
  if(handle!=='default')await page.locator('#playground .pg-monitor-grip').press(handle);
  const problems=await page.evaluate(()=>{
   const root=document.querySelector('#playground'),issues=[];
   const box=n=>n.getBoundingClientRect();
   for(const selector of ['.pg-header','.pg-monitor-head','.pg-flow-transport','.pg-channel','.pg-flow-audio-line','.pg-flow-transport button','.pg-flow-panel .pg-grid','.pg-flow-panel .pg-control','.pg-rack-viewport']){
    for(const n of root.querySelectorAll(selector)){
     if(!n.offsetWidth)continue;
     if(n.scrollWidth>n.clientWidth+2)issues.push([selector,n.textContent.trim().slice(0,20),n.scrollWidth-n.clientWidth]);
    }
   }
   const buttons=[...root.querySelectorAll('.pg-live-strip .pg-flow-transport .pg-action>button:first-child')].filter(n=>n.offsetWidth);
   if(buttons.length!==3)issues.push(['actions',buttons.length]);
   for(const [i,n] of buttons.entries()){
    if(box(n).bottom>innerHeight||box(n).right>box(root.querySelector('.pg-monitor')).right)issues.push(['external',i]);
    if(i&&box(n).left<box(buttons[i-1]).right&&box(n).top<box(buttons[i-1]).bottom)issues.push(['overlap',i]);
   }
   return issues;
  });
  if(handle==='default'&&process.env.DESK_CAPTURE)await page.screenshot({path:process.env.DESK_CAPTURE+'/flow-'+width+'.png'});
  if(problems.length)errors.push([width,handle,problems]);
  }
  console.log(width,JSON.stringify(errors.filter(e=>e[0]===width)));
 }
 await page.evaluate(()=>document.querySelector('#playground').classList.add('pg-clean'));
 const visible=await page.evaluate(()=>[...document.querySelectorAll('#playground :is(.pg-monitor-head,.pg-channels,.pg-header,.pg-monitor-foot,.pg-console,.pg-live-strip,.pg-monitor-grip,.pg-panel-rail)')].filter(n=>n.offsetWidth).map(n=>n.className));
 if(visible.length)errors.push(['clean',visible]);
 assert.deepEqual(errors,[]);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
