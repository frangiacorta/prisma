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
 const box=await p.locator('#art').boundingBox();
 const x=box.x+box.width*.5,y=box.y+box.height*.5;
 await p.mouse.move(x,y);await p.keyboard.down('Alt');await p.mouse.down();
 await p.mouse.move(x-43,y+13,{steps:6});await p.mouse.up();await p.keyboard.up('Alt');
 await p.waitForFunction(()=>document.querySelector('#prisma-spot')?.snapshot?.fieldShift>0);
 const hit=await p.evaluate(()=>{const s=document.querySelector('#prisma-spot').snapshot;return [s.fieldZ,s.fieldShift]});
 console.log({hit});assert(hit[0]>.7);
 
 await p.locator('[data-spot=shellRing]').fill('7500');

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
 const tape=await p.evaluate(()=>prismaPlayground.engine.performanceTake.document(prismaPlayground.engine.ratio));
 console.log([tape.frames.length,Object.keys(tape.bases).length,JSON.stringify(tape).length]);
 await p.getByText('Rivedi A/B',{exact:true}).filter({visible:true}).first().click();
 await p.waitForFunction(()=>document.querySelector('.prisma-review output')?.textContent.includes(' s ·'),null,{timeout:80000}).catch(async e=>{console.log(await p.locator('.prisma-review output').textContent(),errors);throw e});
 await p.click('.prisma-review [data-toggle]');
 await p.waitForFunction(()=>+document.querySelector('.prisma-review input').value>1);
 await p.locator('.prisma-review input').fill(String(tape.frames.length-1));
 await p.waitForFunction(()=>document.querySelector('.prisma-review output').textContent.includes(' s ·'));
 await p.click('.prisma-review header button');
 await p.waitForFunction(()=>!prismaPlayground.engine.review);
 assert.deepEqual(errors,[]);console.log(data);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}

