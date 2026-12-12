import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const p=await b.newPage({viewport:{width:1540,height:960},permissions:[]});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack?.slice(0,200))});
 p.setDefaultTimeout(45000);
 await p.addInitScript(()=>{
  window.requests=0;
  window.AudioContext=class{constructor(){requests++;throw Error('audio blocked')}};
  for(const key of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[key]=async()=>{requests++;throw Error('capture blocked')};
  localStorage.setItem('prisma-favorites-v2',JSON.stringify([{id:'qa',name:'Sfera',state:{engine:'solid',seed:36901,baseForm:0},phase:.3,ratio:16/9,
   thumbnail:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='}]));
 });
 await p.goto(process.env.PRISMA_URL||server.url);
 await p.waitForFunction(()=>window.prismaReady);
 const shot=async label=>{if(process.env.QA_OUT)await p.screenshot({path:process.env.QA_OUT+'/'+label+'.png'})};
 await p.locator('.stage-options .pc-options').click();
 const piano=p.locator('.stage-options .pc-try button');
 assert.equal(await piano.count(),3);
 await piano.first().click();await p.waitForTimeout(720);await shot('test-editor159');
 assert.equal(await piano.first().getAttribute('aria-pressed'),'true');
 assert.equal(await p.locator('.stage-options .pc-listen').getAttribute('data-state'),'test');
 await piano.nth(1).click();await p.waitForTimeout(210);
 assert.equal(await piano.nth(1).getAttribute('aria-pressed'),'true');
 await piano.nth(1).click();
 assert.equal(await p.locator('.stage-options .pc-listen').getAttribute('data-state'),'idle');
 await p.keyboard.press('Escape');
 await p.click('#gallery-open');await p.click('#gallery-tab-saved');
 await p.click('#preset-proof');await p.waitForSelector('#music-proof article img',{timeout:140000});
 await shot('test-prova159');
 assert.equal(await p.locator('#music-proof article').first().getAttribute('data-state'),'ok');
 await p.locator('#music-proof button').click();await p.keyboard.press('Escape');
 await p.click('#playground-open');await p.locator('[data-pg-mode=flow]').first().click();
 await p.locator('#playground .pc-options').click();
 await p.locator('#playground .pc-try button').last().click();await p.keyboard.press('Escape');
 await p.waitForSelector('.pg-flow-route',{timeout:90000});await p.waitForTimeout(1000);
 await shot('test-flow159');
 assert(await p.locator('.pg-flow-route').count()>=8);
 await p.locator('.pg-flow-audio-line button').filter({hasText:'Ferma prova'}).click();
 await p.waitForFunction(()=>document.querySelector('.pg-flow-tempo')?.textContent==='Scollegato');
 assert.equal(await p.evaluate(()=>requests),0);assert.deepEqual(errors,[]);
 console.log('PASS 159 · silent preview, editor, saved presets, Flow, disconnect, 0 audio requests');
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r));}
