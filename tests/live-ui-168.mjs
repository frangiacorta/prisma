// Browser round trip. A quiet device-free test on the shipping UI.
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {readPreset} from '../preset-files.js';
import {readFile} from 'node:fs/promises';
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
 await p.locator('#art').click({modifiers:['Alt'],position:{x:270,y:170},force:true});
 await p.locator('[data-spot=shellRing]').fill('7500');
 await p.locator('#prisma-spot footer button').first().click();
 await p.waitForSelector('[data-spot=fieldRadius]');
 await p.locator('#prisma-spot header button').click();
 await p.click('#single-flow-open');
 await p.waitForFunction(()=>window.prismaPlayground?.engine?.decks.A?.frames>5);
 const pad=p.locator('.pg-pad-xy:visible').first();
 await p.locator('#playground .pg-live-take:visible summary').first().click();
 await pad.locator('..').locator('.pg-axes select').last().selectOption('flow.matrix');
 await pad.click({position:{x:320,y:25}});
 await p.waitForFunction(()=>{
  const e=prismaPlayground.engine;
  return e.flow.vision.reads>=2&&e.decks.A.lastScene.pVolumeContinuity>.01&&e.liveTake.seconds>=3;
 });
 const data=await p.evaluate(()=>{
  const e=prismaPlayground.engine;
  return {take:typeof e.take,reads:e.flow.vision.reads,matrix:e.config.flow.matrix,seconds:e.liveTake.seconds,error:e.mixer.gl.getError()};
 });
 assert.equal(data.take,'function');assert.equal(data.error,0);assert(data.matrix>.5);
 const vision=p.locator('[data-vision]:visible');
 await vision.uncheck();
 assert.equal(await p.evaluate(()=>prismaPlayground.engine.config.flow.vision),false);
 for(const label of ['Salva scena','Salva curve']){
  const down=p.waitForEvent('download');
  await p.getByText(label,{exact:true}).filter({visible:true}).first().click();
  const file=await down,s=readPreset(await readFile(await file.path(),'utf8')).state;
  assert.equal(s.playground,null);
  if(label==='Salva curve'){
   data.curves=Object.values(s.motions).filter(t=>t.enabled&&t.mode==='points').length;
   assert(data.curves>5);
  }
 }
 assert.deepEqual(errors,[]);console.log(data);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}

