// One-scene transport, live recording, style routing and project recall in isolated Chrome.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({viewport:{width:1632,height:996},permissions:[]});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.addInitScript(()=>{
  window.uses=0;
  for(const key of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[key]=async()=>{uses++;throw Error('capture blocked')};
  window.AudioContext=class{constructor(){uses++;throw Error('audio blocked')}};
  window.losses=0;
  addEventListener('webglcontextlost',event=>{
   // Studio closes the old mixer explicitly via WEBGL_lose_context.
   if(event.target.id==='playground-output'&&window.liveMixer?.closed&&event.target===liveMixer.mixer.canvas){
    console.log('Mixer released on close');return;
   }
   if(event.target.isConnected)losses++;
  },true);
 });

 const p=page,base=process.env.PRISMA_URL||server.url;
 const shot=async label=>{if(process.env.QA_OUT)await page.screenshot({path:process.env.QA_OUT+'/'+label+'.png'})};
 p.on('pageerror',e=>console.log(e.message,e.stack?.slice(0,320)));
 p.on('console',m=>{if(m.type()==='error'||m.text()==='Mixer released on close')console.log(m.text().slice(0,240))});
 await p.route(/\/pc-music\.js(\?.*)?$/,async route=>{
  const raw=await (await route.fetch()).text();
  const body=raw.replace('export function musicStatus(){','export function musicStatus(){ if(window.liveTest) return {connected:true,active:true,signal:true,state:"listening",label:"Simulazione"};').replace('export function musicFrame(now=performance.now()){',`export function musicFrame(now=performance.now()){
    if(window.liveTest){
     const beat=now/500,phase=beat%1,kick=Math.exp(-phase*8),hat=Math.exp(-(beat*2%1)*9),snare=Math.exp(-((beat+1)%2)*6);
     return {active:true,signal:true,epoch:1,low:kick,mid:.5+.45*Math.sin(now/137),high:hat,kick,snare,hat,swing:.5+.5*Math.sin(beat*Math.PI),all:.5+.35*kick,brightness:hat,rate:1,bpm:120,phase,accent:snare,onset:kick,density:.42,rise:(beat%8)/8,drop:Math.exp(-(beat%16)*3),routes:{},links:[]}
    }`);
  await route.fulfill({body,contentType:'text/javascript'});
 });
 await p.goto(base);await p.waitForFunction(()=>window.prismaReady,null,{timeout:35000});
 await p.evaluate(async()=>{
  // Playground is lazy-loaded. Instrument the same versioned module as the app.
  const entry=new URL('./playground-engine.js',document.baseURI);
  const app=document.querySelector('link[rel=modulepreload][href*="app.js"]');
  if(app&&!app.href.includes("regia-online"))entry.search=new URL(app.href).search;
  const {PlaygroundEngine:E}=await import(entry),start=E.prototype.captureManual;
  E.prototype.captureManual=function(){window.liveMixer=this;if(!this.config.singleScene?.phase){this.config.flow.seed=417;this.config.flow.speed=2.2;}return start.call(this)};
 });

 await shot('editor');
 await page.click('#single-flow-open');
 const check=fn=>page.waitForFunction(fn,null,{timeout:65000});
 await check(()=>window.liveMixer?.decks.A?.frames>5||window.liveMixer?.lastRenderError);
 const inspect=()=>p.evaluate(()=>{
  const e=liveMixer,d=e.decks.A,s=d?.lastScene;
  return {phase:e.flow.phase,f:e.config.flow.elapsed,frames:d?.frames,b:!!e.decks.B,pending:e.pending.B,steps:e.flow.cycles,
    bank:e.flow.bank.status,mix:e.outputMix,error:e.lastRenderError,uses,losses,style:e.flow.style.result?.id,
    color:s?.palette?.[0],x:s?.rotateX,shell:s?._musicShell,links:e.flow.music.decks.get(d)?.rows.map(x=>x.source)};
 });
 const first=await inspect();console.log(first);
 assert(!first.b&&!first.pending&&!first.error&&first.bank==='off'&&first.mix===0);
 await check(()=>liveMixer.config.flow.elapsed>2);
 await check(()=>document.querySelector('.pg-flow-score strong')?.textContent==='Ultimi 30 secondi');
 await check(()=>document.querySelector('.pg-flow-score path')?.getTotalLength()>1);
 const curves=await p.evaluate(()=>{
  const box=document.querySelector('.pg-flow-score');
  return {paths:Array.from(box.querySelectorAll('path'),path=>path.getTotalLength()),
   history:!!box.querySelector('.pg-no-marker'),invalid:box.innerHTML.includes('NaN')};
 });
 assert.equal(await p.locator('[data-control="flow.style"]').inputValue(),'auto');
 assert(curves.history&&!curves.invalid&&curves.paths.length===2&&curves.paths.every(l=>l>0));
 await p.locator('[data-action="flow.steer"]:visible').first().click();
 await check(()=>liveMixer.config.flow.steering?.count>0);
 await p.keyboard.press('ArrowUp');
 await check(()=>liveMixer.config.flow.steering?.count===2);
 const nudged=await inspect();assert(!nudged.b&&nudged.steps===0&&nudged.f>first.f);
 await shot('single');
 const rec=p.locator('[data-flow-record]');
 await rec.click();await p.waitForTimeout(3000);
 const download=p.waitForEvent('download',{timeout:15000});
 await rec.click();
 const result=await download;
 if(process.env.QA_OUT)await result.saveAs(process.env.QA_OUT+'/'+result.suggestedFilename());
 console.log('saved',result.suggestedFilename());assert(!await result.failure());
 await shot('change');
 const next=await inspect();assert(next.frames>first.frames&&next.x!==first.x&&next.shell&&!next.b);
 await p.locator('[data-flow-pause]').first().click();await p.waitForTimeout(280);
 const held=await inspect();await p.waitForTimeout(420);assert.equal((await inspect()).f,held.f);
 await p.locator('[data-flow-pause]').first().click();
 await p.evaluate(()=>window.liveTest=true);
 const select=p.locator('[data-control="flow.style"]');
 for(const id of ['autoTechno','autoFast','auto']){
  await select.selectOption(id);
  await p.waitForFunction(id=>liveMixer.config.flow.style===id,id);
  assert.equal(await select.inputValue(),id);
 }
 for(const id of ['samba','metalcore','minimal','acid','hardtechno','hardtek','classical']){
  await select.selectOption(id);await p.waitForFunction(id=>liveMixer.flow.style.voice?.id===id,id);
  await p.waitForTimeout(1600);
  const x=await inspect();console.log(x.style,x.x,x.frames,x.links);
  assert(x.style===id&&x.links?.length>5&&!x.b&&!x.error);
  await shot(id);
 }
 await p.evaluate(()=>window.liveTest=false);await check(()=>liveMixer.flow.style.voice===null);
 await p.locator('[data-solo-edit]').click();
 await p.locator('.pg-parameter-search input').fill('scale');
 await p.keyboard.press('Escape');
 await p.locator('.pg-evolution-depths summary').click();
 await p.locator('input[data-control="flow.turnDepth"]').fill('0');
 await p.waitForTimeout(330);
 assert.equal((await inspect()).x,0);
 const saved=await p.evaluate(()=>window.prismaPlayground.getSnapshot());
 assert(saved.flow.steering.count>0);
 assert(saved.singleScene&&saved.flow.mode==='single'&&saved.flow.elapsed>2&&saved.flow.style==='classical');
 await p.locator('#playground summary').filter({hasText:'Progetto'}).first().click();
 const savedFile=p.waitForEvent('download');
 await p.locator('#playground button').filter({hasText:'Esporta progetto JSON'}).first().click();
 const path=await (await savedFile).path();
 await p.locator('.pg-studio-return').click();await p.click('#gallery-open');
 await p.locator('#project-file').setInputFiles(path);
 await check(()=>window.liveMixer&&!liveMixer.closed&&liveMixer.flow.single&&liveMixer.decks.A?.frames>4);
 assert.equal(await p.evaluate(()=>liveMixer.config.flow.steering.count),saved.flow.steering.count);
 const recalled=await inspect();assert(recalled.f>=saved.flow.elapsed&&!recalled.b&&!recalled.x);
 assert.equal(await select.inputValue(),'classical');console.log('restored',recalled.f);
 await p.locator('[data-flow-mode=mix]').click();await check(()=>liveMixer.decks.B);
 await p.locator('[data-flow-mode=single]').click();await check(()=>liveMixer.flow.phase==='single'&&!liveMixer.job);
 await p.locator('[data-pg-mode=manual]').first().click();
 await check(()=>!liveMixer.restoring&&liveMixer.decks.A&&!!liveMixer.decks.B);
 await p.waitForTimeout(600);console.log('manual',await inspect());
 assert.deepEqual(errors,[]);assert.equal((await inspect()).uses,0);assert.equal((await inspect()).losses,0);
 // The shared link must also work on a fresh page, without the editor button or instrumentation.
 const url=new URL(base);url.searchParams.set('playground','single');
 await p.goto(url.href);
 await check(()=>window.prismaReady&&window.prismaPlayground?.active&&window.prismaPlayground.getSnapshot().flow.elapsed>.5);
 const direct=await p.evaluate(()=>{
  const {flow,singleScene}=prismaPlayground.getSnapshot();
  return {mode:flow.mode,elapsed:flow.elapsed,style:flow.style,scene:!!singleScene,uses,losses};
 });
 await check(()=>document.querySelector('.pg-flow-score strong')?.textContent.startsWith('Ultimi 30 secondi'));
 // A direct link in an existing browser retains its saved style.
 assert.equal(await p.locator('[data-control="flow.style"]').inputValue(),direct.style);
 console.log('direct',direct);
 assert(direct.mode==='single'&&direct.scene&&!direct.uses&&!direct.losses);
 assert.deepEqual(errors,[]);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
