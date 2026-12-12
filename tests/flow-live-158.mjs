import {chromium} from 'playwright';
// Measure requestAnimationFrame spacing, not the physical refresh of a display.
// Only numerical input is injected. No capture, playback or user browser profile.
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try {
 const p=await b.newPage({viewport:{width:1540,height:960}}),errors=[];
 const base=process.env.PRISMA_URL||server.url;
 const diag=data=>console.log(JSON.stringify(data));
 p.on('pageerror',e=>{errors.push(e.message);diag(['error',e.message,e.stack?.slice(0,200)])});
 await p.addInitScript(()=>{
  window.requests=0;
  window.plants=[];
  window.Worker=class extends window.Worker{
   constructor(url,opts){
    super(url,opts);
    if(String(url).includes('botanical-worker')){
     const start=performance.now();
     this.addEventListener('message',ev=>plants.push([ev.data?.stride,Math.round(performance.now()-start)]));
     this.addEventListener('error',ev=>plants.push(String(ev.message)));
    }
   }
  };
  for(const key of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[key]=async()=>{requests++;throw Error('capture blocked')};
  window.AudioContext=class{constructor(){requests++;throw Error('audio blocked')}};
  window.liveTest=false;
 });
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
  if(app)entry.search=new URL(app.href).search;
  const {PlaygroundEngine:E}=await import(entry),start=E.prototype.captureManual;
  E.prototype.captureManual=function(){window.liveMixer=this;this.config.flow.seed=417;this.config.flow.speed=2.2;return start.call(this)};
 });
 await p.click('#playground-open');await p.locator('[data-pg-mode=flow]').first().click();const begin=Date.now();
 await p.waitForFunction(()=>window.liveMixer?.flow.bank.status==='building'||window.liveMixer?.flow.phase==='loading'||window.liveMixer?.flow.bank.status==='ready',null,{timeout:60000});
 if(await p.evaluate(()=>liveMixer.flow.bank.status==='off'))await p.click('[data-flow-preflight]');
 await p.waitForFunction(()=>window.liveMixer?.flow.bank.status==='ready',null,{timeout:130000});
 diag(['warm',(Date.now()-begin)/1000]);
 await p.evaluate(()=>{
  window.liveTest=true;window.stats158={count:0,max:0,mixGap:0,mixFrames:0,gaps:0};
  let last=performance.now();
  function sample(t){
   const f=stats158,e=liveMixer,gap=t-last;last=t;f.count++;
   if(e.job&&!e.job.ready&&e.clock>=e.job.start){f.mixGap=Math.max(gap,f.mixGap);f.mixFrames++}
   if(gap>120)f.gaps++;
   f.max=Math.max(gap,f.max);
   requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample);
 });
 const start=Date.now();
 while(Date.now()-start<55000){
  await p.waitForTimeout(470);
  const s=await p.evaluate(()=>({cycles:liveMixer.flow.cycles,phase:liveMixer.flow.phase,mix:liveMixer.config.mix,error:liveMixer.flow.error}));
  assert(Number.isFinite(s.mix)&&!s.error,s.error);
  if(s.cycles>=8&&s.phase==='ready')break;
 }
 const status=await p.evaluate(()=>[liveMixer.flow.cycles,stats158,plants,liveMixer.flow.music.beat,document.querySelectorAll('.pg-flow-route').length]);
 diag(['report',Date.now()-start,...status]);
 await p.evaluate(()=>window.liveTest=false);await p.waitForTimeout(450);
 const silent=await p.evaluate(()=>[liveMixer.musicBpm,liveMixer.flow.music.last===null,document.querySelector('.pg-flow-music details').hidden,document.querySelector('.pg-flow-tempo').textContent,requests]);
 console.log('Stop',silent);diag(['stop',silent]);
 assert(silent[0]===0&&silent[1]&&silent[2]&&silent[4]===0);
 await p.locator('[data-pg-mode=manual]').first().click();await p.waitForTimeout(950);
 const pad=p.locator('.vj-mix-types button').first();await pad.click();
 const fog=p.locator('[data-transition-pad=ink]');await fog.click();
 await p.waitForTimeout(400);assert.equal(await fog.getAttribute('aria-pressed'),'true');
 assert(status[0]>=4,'Flow must keep changing scenes');
 assert(status[1].mixFrames>10&&status[4]>=3,'Live mix and assignments');
 assert(status[2].length>0&&status[2].every(item=>Array.isArray(item)&&item[0]>0),'Botanical worker');
 assert.deepEqual(errors,[]);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r));}

