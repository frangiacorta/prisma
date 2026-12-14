// Measure completed mixer submissions on Chrome. No audio device or user profile.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({viewport:{width:1632,height:996},permissions:[]});
 page.on('console',m=>{if(m.text().startsWith('STEP'))console.log(m.text())});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.addInitScript(()=>{
  window.uses=0;
  for(const key of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[key]=async()=>{uses++;throw Error('capture blocked')};
  window.AudioContext=class{constructor(){uses++;throw Error('audio blocked')}};
  window.losses=0;
  addEventListener('webglcontextlost',event=>{if(event.target.isConnected)losses++},true);
 });
 await page.goto(process.env.PRISMA_URL||server.url);
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
 await page.evaluate(async ({seed,matrix})=>{
  const entry=new URL('./playground-engine.js',document.baseURI);
  const app=document.querySelector('link[rel=modulepreload][href*="app.js"]');
  if(app&&!app.href.includes('regia-online'))entry.search=new URL(app.href).search;
  const {PlaygroundEngine:E}=await import(entry),original=E.prototype.captureManual;
  const engine=new URL('./renderer.js'+entry.search,document.baseURI);
  const {Renderer}=await import(engine);
  window.timings=[];
  const measure=(proto,names)=>{
   for(const name of names){
    const fn=proto[name];
    if(!fn)continue;
    proto[name]=function(...args){
     const t=performance.now();
     const result=fn.apply(this,args);
     const elapsed=performance.now()-t;
     if(elapsed>35&&window.first)timings.push([name,Math.round(t-first),Math.round(elapsed),this.slot||'']);
     return result;
    };
   }
  };
  measure(E.prototype,['tick','modulations','deckComplete','overlays']);
  measure(Renderer.prototype,['draw','prepare','finish','pollCompletion']);
  const prepare=E.prototype.prepareCandidate;
  E.prototype.prepareCandidate=async function(d,cancelled){
   if(this.bootB&&!d.score){
    window.bootName=d.name;
    const candidate=await prepare.call(this,d,cancelled);
    if(this.manual)window.cancelledB=cancelled();
    return candidate;
   }
   return prepare.call(this,d,cancelled);
  };
  E.prototype.captureManual=function(){
   window.desk=this;measure(this.mixer,["upload","draw"]);
   window.originalB=this.config.decks.B.name;
   Object.assign(this.config.flow,matrix?
    {seed,step:26,speed:2.1,mood:'calm',mixLength:1.25,mixForce:.087,intensity:.254,matrix:.558,variety:.939}:
    {seed,speed:1.6,mood:'organic'});
   window.liveLinks=0;
   const gl=WebGL2RenderingContext.prototype,link=gl.linkProgram;
   gl.linkProgram=function(...args){
    if(desk.flow.cycles)window.liveLinks++;
    return link.apply(this,args);
   };
   const draw=this.mixer.draw.bind(this.mixer);
   window.perScene=[];window.drift=[];window.preparedAt=null;
   // Compare compositor intervals with the event loop, including periods
   // in which both the mixer and the browser stop servicing callbacks.
   let expected=performance.now()+47;
   window.arm=setInterval(()=>{
    const now=performance.now(),late=now-expected;expected=now+47;
    if(late>60)drift.push({at:now-first,late});
   },47);window.slow=[];window.transitions=[];window.holds=[];window.first=performance.now();
   let prev=null,priorMix;
   this.mixer.draw=(...args)=>{
    draw(...args);
    const t=performance.now(),mix=args[0].mix;
    if(this.flow.bank.status==='ready'&&preparedAt==null)window.preparedAt=t-first;
    if(prev!=null&&this.flow.phase==='transition'&&mix>0&&mix<1){
     transitions.push({gap:t-prev,delta:Math.abs(mix-priorMix),step:this.flow.cycles,position:mix,time:t-first});
    }else if(prev!=null&&this.flow.cycles)holds.push(t-prev);
    if(prev&&t-prev>=100)slow.push({at:t-first,step:this.flow.cycles,phase:this.flow.phase,cost:this.pacing.cost,scale:this.scale,pressure:this.pressure,gap:t-prev,mix,from:this.decks.A?.name,to:this.decks.B?.name});
    if(perScene.length<=this.flow.cycles){
     const n=this.flow.cycles;
     const deck=this.decks[mix<.5?'A':'B'],r=this.flow.scores.get(deck)?.recipe||{};
     const row={n,style:this.config.flowMixStyle?.id,gesture:this.config.flowMixStyle?.gesture,medium:r.medium,contour:r.contour||r.topology,structure:r.structure,movement:r.movement,seed:r.seed,colors:deck?.state?.palette,scale:this.scale,ms:Math.round(t-first),mem:Math.round(performance.memory.usedJSHeapSize/1e6),a:this.decks.A?.name,b:this.decks.B?.name,vision:this.flow.vision?.reads};
     perScene[n]=row;console.log('STEP '+JSON.stringify(row));
    }
    prev=t;priorMix=mix;
   };
   return original.call(this);
  };
 },{seed:Number(process.env.SEED)||417,matrix:!!process.env.PRISMA_MATRIX});
 await page.click('#playground-open');
 if(process.env.PRISMA_WAIT_B)await page.waitForFunction(()=>window.bootName);
 await page.locator('[data-pg-mode=flow]').first().click();
 if(process.env.PRISMA_PREFLIGHT){
  const button=page.locator('[data-flow-preflight]').first();
  await page.waitForFunction(()=>window.desk&&desk.decks.A&&desk.decks.B&&!desk.flow.requested&&!desk.flow.bank.active,null,{timeout:60000});
  await button.click();
  await page.waitForFunction(()=>desk.flow.bank.status==='ready'||!!desk.flow.error,null,{timeout:160000});
  const result=await page.evaluate(()=>({status:desk.flow.bank.status,count:desk.flow.bank.slots.length,done:desk.flow.bank.done,cycles:desk.flow.cycles,error:desk.flow.error}));
  console.log(result);
  assert.equal(result.status,'ready');assert(result.count>=3);assert.equal(result.done,4);
  assert.equal(await button.textContent(),'Generazione libera');
 }
 await page.waitForFunction(n=>window.desk&&(desk.flow.cycles>=n||desk.flow.error||desk.lastRenderError),Number(process.env.TAKES)||32,{timeout:1200000});
 const data=await page.evaluate(()=>{
  const summary=values=>{
   const a=values.slice().sort((x,y)=>x-y);
   return {frames:a.length,p95:a[Math.floor(.95*a.length)],max:a.at(-1),over120:a.filter(x=>x>120).length};
  };
  const eye=desk.flow.vision;
  const vision={reads:eye.reads,valid:eye.motifs?.length,cycles:new Set(eye.motifs?.map(s=>s.cycle)).size,corrections:[...eye.learned.keys()]};
  clearInterval(window.arm);
  return {liveLinks,bank:desk.flow.bank.status,timings,slow,perScene,vision,drift,preparedAt,startupOver120:slow.filter(x=>!x.step&&x.gap>120).length,mix:summary(transitions.map(x=>x.gap)),hold:summary(holds),jump:Math.max(...transitions.map(x=>x.delta)),
    secondsToFirst:transitions[0]?.time/1000,directions:new Set(transitions.map(x=>x.step%2)).size,
    error:desk.lastRenderError||desk.flow.error,cycles:desk.flow.cycles,uses,losses,output:[desk.mixer.canvas.width,desk.mixer.canvas.height]};
 });
 console.log(JSON.stringify(data));
 assert.deepEqual(errors,[]);assert(!data.error);assert.equal(data.uses,0);assert.equal(data.losses,0);
 assert.equal(data.directions,2);assert(data.mix.frames>=30&&data.jump<.15,'skipped too much of a transition');
 assert.deepEqual(data.output,[1920,1080]);
 if(process.env.PRISMA_MATRIX&&data.bank==='ready')assert.equal(data.liveLinks,0,'unexpected link after preflight');
 await page.locator('[data-pg-mode=manual]').first().click();
 await page.waitForFunction(()=>!desk.config.flow.enabled&&desk.decks.A&&desk.decks.B&&!desk.restoring);
 assert(await page.evaluate(()=>desk.decks.B.name===originalB),'Manual B was replaced');
 if(process.env.PRISMA_WAIT_B){
  const flags=await page.evaluate(()=>[!!window.cancelledB,desk.decks.B.name===window.bootName]);
  assert.deepEqual(flags,[true,true],'Pending B should stop and be restored on returning to Manual');
 }
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
