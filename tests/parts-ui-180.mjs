// Browser round trip. A quiet device-free test on the shipping UI.
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const p=await b.newPage({viewport:{width:1632,height:996},permissions:[]});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.setDefaultTimeout(45000);
 await p.addInitScript(()=>{
  for(const name of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[name]=async()=>{throw Error('capture blocked')};
 });
 await p.goto(process.env.PRISMA_URL||server.url);
 await p.waitForFunction(()=>window.prismaReady);
 const sample=async root=>{
  await p.locator(root+' .pc-options').click();
  const panel=p.locator(root+' .pc-music-panel'),meter=panel.locator('.pc-parts [data-part]');
  const rhythm=panel.locator('.pc-try button').nth(1);
  assert.equal(await meter.count(),4);
  await rhythm.click();
  const levels=()=>meter.evaluateAll(a=>a.map(e=>Number(e.dataset.value)));
  const high=[0,0,0,0];
  for(let i=0;i<10;i++){
   await p.waitForTimeout(140);
   (await levels()).forEach((value,k)=>high[k]=Math.max(high[k],value));
  }
  assert(high.every(x=>x>0&&x<=100),JSON.stringify(high));
  assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  if(process.env.PRISMA_AUDIO_SHOT&&root==='.stage-options')await panel.screenshot({path:process.env.PRISMA_AUDIO_SHOT});
  await rhythm.click();
  assert.deepEqual(await levels(),[0,0,0,0]);
  assert.equal(await p.locator(root+' .pc-listen').getAttribute('data-state'),'idle');
  await p.keyboard.press('Escape');
  console.log({root,high});
 };
 await sample('.stage-options');
 await p.click('#playground-open');await p.locator('[data-pg-mode=flow]').first().click();
 await sample('#playground');
 assert.deepEqual(errors,[]);
}finally{await b.close();server?.server.close()}
