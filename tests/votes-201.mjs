import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {normalizePlayground} from '../playground-model.js';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const p=await b.newPage({viewport:{width:1632,height:996},permissions:[]});
 const errors=[];
 p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 p.setDefaultTimeout(45000);
 await p.addInitScript(()=>{
  for(const name of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[name]=async()=>{throw Error('capture blocked')};
 });
 await p.goto(process.env.PRISMA_URL||server.url);
 await p.waitForFunction(()=>window.prismaReady);
 await p.click('#playground-open');
 await p.waitForFunction(()=>window.prismaPlayground?.engine?.decks.A&&window.prismaPlayground.engine.decks.B);
 await p.locator('[data-pg-mode=flow]:visible').first().click();
 await p.locator('[data-flow-mode=single]:visible').first().click();
 const toggle=p.getByRole('switch',{name:'Effetti',exact:true});
 await toggle.waitFor();
 const captures=process.env.PRISMA_CAPTURES;
 if(captures)mkdirSync(captures,{recursive:true});
 async function shot(key){
  if(captures)await p.screenshot({path:captures+'/'+key+'.png'});
 }

 const rate=s=>p.locator('[data-flow-vote="'+s+'"]:visible').first();
 await p.waitForFunction(()=>prismaPlayground.engine.flow.vision.reads>=2,null,{timeout:85000});
 await rate(1).click();
 const saved=async()=>await p.evaluate(()=>structuredClone(prismaPlayground.engine.config.flow));
 const a=await saved();
 assert.equal(a.votes.length,1);
 assert.deepEqual(normalizePlayground({flow:JSON.parse(JSON.stringify(a))}).flow.votes,a.votes);
 await rate(-1).click();
 assert.equal((await saved()).votes.length,2);
 await rate(0).click();
 assert.deepEqual((await saved()).votes,a.votes);
 await shot('direzione');
 if(process.env.PRISMA_SHOTS&&captures){
  await p.exposeFunction('acceptScene',(k,src)=>writeFileSync(captures+'/flow-'+k+'.png',Buffer.from(src.split(',')[1],'base64')));
  const stats=await p.evaluate(async()=>{
   const engine=prismaPlayground.engine,flow=engine.flow,f=engine.config.flow;
   const desk=engine.mixer;
   // Read after compositing without depending on preserveDrawingBuffer.
   const before=desk.draw,origin=f.elapsed;
   const pending=[],info=[];
   const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
   c.width=640;c.height=360;
   try{
    await new Promise((ok,fail)=>{
     const timer=setTimeout(()=>fail(Error('Performance stalled')),130000);
     desk.draw=function(...args){
      before.apply(this,args);
      if(info.length>=10||f.elapsed-origin<info.length*3.4)return;
      g.drawImage(this.canvas,0,0,c.width,c.height);
      const pixels=g.getImageData(0,0,c.width,c.height).data;
      let lit=0,light=0;
      for(let i=0;i<pixels.length;i+=4){
       const v=Math.max(pixels[i],pixels[i+1],pixels[i+2]);
       light+=v;if(v>14)lit++;
      }
      pending.push(acceptScene(info.length,c.toDataURL()));
      info.push({at:+f.elapsed.toFixed(2),lit,light,read:flow.vision.reads});
      if(info.length===10){clearTimeout(timer);ok();}
     };
    });
    await Promise.all(pending);return info;
   }finally{desk.draw=before;}
  });
  assert.equal(new Set(stats.map(q=>q.light)).size,10);
  assert(stats.every(q=>q.lit>100)&&stats.at(-1).read>stats[0].read);
  console.log(JSON.stringify(stats));
 }
 await p.locator('[data-vision]:visible').first().click();
 await rate(1).waitFor({state:'hidden'});
 await p.locator('[data-vision]:visible').first().click();
 await p.locator('[data-flow-mode=mix]:visible').first().click();
 await p.waitForFunction(()=>prismaPlayground.engine.config.flow.mode==='mix'&&prismaPlayground.engine.flow.journey);
 await rate(-1).click();
 assert.equal((await saved()).votes.length,2);
 await shot('dir-mix');
 await p.locator('.pg-evolution-depths:visible summary').first().click();
 await p.locator('[data-control="flow.turnDepth"]:visible').first().waitFor();
 assert.deepEqual(errors,[]);
 console.log('Flow · singola e mix, preferenze, annulla, salvataggio, analisi video');
}finally{await b.close();server?.server.close()}