import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
// node tests/flow-native-238.mjs preset.json track1.mp3 track2.ogg track3.mp3 track4.ogg track5.mp3 [--prepare]
// Run from the repository root with a local 16:9 project and five recordings.
// A real-time MediaStream feeds the production analyser without opening a microphone.
// The browser uses a disposable profile. Only the local test results store frames.
import os from 'node:os';
import assert from 'node:assert/strict';
const [preset,...tracks]=process.argv.slice(2).filter(v=>v!=='--prepare');
assert(preset&&tracks.length===5,'Provide a preset and five music files');
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'prisma-flow-'));
console.log('Test files:',temp);
const root=path.resolve('.');
const server=http.createServer(async(req,res)=>{try{
 if(req.url==='/empty'){res.end('<html></html>');return;}
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))throw Error();
 const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript'});res.end(data)
 }catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launchPersistentContext('',{channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu']});
try{
 const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,440)));p.on('console',e=>{if(e.type()==='log')console.log(e.text().slice(0,620))});
 await p.goto('http://127.0.0.1:'+server.address().port+'/empty');

const tag=path.join(temp,'native');
const load=async()=>{await p.setViewportSize({width:1920,height:1080});await p.goto('http://127.0.0.1:'+server.address().port+'/index.html?quality=native');await p.waitForTimeout(650)};


p.setDefaultTimeout(45000);
try{
const project=JSON.parse((await fs.readFile(preset,'utf8')).replace(/^\uFEFF/,''));await p.addInitScript(proj=>localStorage.setItem('prisma-current-v2',JSON.stringify(proj)),project);
const seconds=915;
const names=tracks.map((_,i)=>'music-'+i);
for(const [i,name] of names.entries())await p.route('**/qa/'+name,r=>r.fulfill({path:path.resolve(tracks[i])}));
await p.addInitScript(()=>{
 navigator.mediaDevices.getUserMedia=async()=>{throw Error('capture blocked')};
 navigator.mediaDevices.getDisplayMedia=async opts=>{
  if(opts.systemAudio!=='include')throw Error('no system');
  const c=window.ac=new AudioContext(),sink=c.createMediaStreamDestination();await c.resume();
  window.originSec=c.currentTime+.1;
  for(let i=0;i<buffers.length;i++){
   const off=i*184+originSec,s=c.createBufferSource(),g=c.createGain();s.buffer=buffers[i];s.loop=true;
   s.connect(g).connect(sink);g.gain.setValueAtTime(0,off);g.gain.linearRampToValueAtTime(1,off+.48);
   g.gain.setValueAtTime(1,off+184);g.gain.linearRampToValueAtTime(0,off+184.48);
   s.start(off,Math.min(16,s.buffer.duration*.09));s.stop(off+184.5);
  }
  window.track=sink.stream.getAudioTracks()[0];return sink.stream;
 };
});
const wait=ms=>p.waitForTimeout(ms),click=sel=>p.locator(sel).first().click(),shot=name=>p.screenshot({path:tag+'-'+name+'.jpg',quality:90});
p.on('console',e=>{if(e.type()==='error')console.log('error',e.text().slice(0,160))});
await load();await p.waitForFunction(()=>window.prismaReady&&document.querySelector('#art').width>=400,null,{timeout:130000});
await click('#single-flow-open');
await p.waitForFunction(()=>window.prismaPlayground?.engine?.decks?.A?.frames>8,null,{timeout:130000});
await p.waitForFunction(()=>{const e=prismaPlayground.engine;return !e.config.autoQuality&&e.decks.A.presentedImage?.w===1920&&e.decks.A.presentedImage?.h===1080},null,{timeout:20000});
await p.evaluate(()=>{
 const e=window.prismaPlayground.engine;let d=e.decks.A,r=d.renderer;
 console.log('seed',e.flow.settings.seed,d.state.seed);
 let tally;
 function attach(){tally={};
 for(const fn of ['physicalState','prepare','draw','prepareLayers','prepareFilaments','prepareFocus','prepareImageGraph']){
  const old=r[fn];r[fn]=function(...args){
   const b=performance.now(),z=old.apply(this,args),t=performance.now()-b;
   if(window.qa&&fn==='draw'&&z&&args.at(-1)?.standIn)qa.standIn++;
   let key=fn+(args.at(-1)?.standIn?'Hot':'')+(z?'Yes':'No');tally[key]=(tally[key]||0)+1;
   if(t>300)console.log('cost',Math.round(b),key,Math.round(t));
   if(fn==='prepare'&&!z){
    const s=args[0];
    const k=args.at(-1)?.standIn?'last':'wait';
    tally[k]=['pVolumeContinuity','cellMorph','botGrowth','bioTree','bioCubes','bioFan','bioLenia','bioCoral','bioSmoke','bioWater','bioSwarm','filLength','sceneGrains','pLiving','structWeaveNodes','_musicShell','_flowProfile','_matrixMotion'].filter(n=>s[n]).join('/');
   }
   return z;
  }
 }
 }
 attach();
 let last=d.frames,at=performance.now(),next=at+300;
 function loop(){
  const t=performance.now();
  if(d!==e.decks.A&&e.decks.A){d=e.decks.A;r=d.renderer;attach();if(window.qa)qa.resets++;console.log('bank changed',t)}
  if(d.frames!==last){last=d.frames;at=t;next=t+225}
  if(t>next+210){next=t+1000;console.log('freeze',Math.round(t),Math.round(t-at),r.completionSync?'GPU':'free',d.dirty,d.submitted,JSON.stringify(tally))}
  if(!window.qa?.done)requestAnimationFrame(loop);
 }
 loop()
});
console.log('buffer',await p.evaluate(async names=>{
 window.buffers=[];
 const decoder=new OfflineAudioContext(1,48000,44100);
 for(const name of names){const bytes=await(await fetch('qa/'+name)).arrayBuffer();buffers.push(await decoder.decodeAudioData(bytes))}
 return buffers.map(b=>[b.duration,b.numberOfChannels]);
},names));
// Optional on-stage rehearsal. Click exactly the same preflight as the user.
// Record the waiting time separately from the musical performance.
let preflight;
if(process.argv.includes('--prepare')){
 const stamp=Date.now();
 await p.waitForFunction(()=>{const e=prismaPlayground.engine;return !e.pending.A&&!!e.decks.A?.flowSource});
 const button=p.locator('[data-flow-prepare]').first();
 await button.evaluate(b=>b.click());
 await p.waitForFunction(()=>document.querySelector('[data-flow-prepare]')?.disabled,null,{timeout:240000});
 const label=await button.innerText();
 preflight={label,seconds:(Date.now()-stamp)*.001};console.log('preflight',JSON.stringify(preflight));
 if(!label.includes('Varianti pronte'))throw Error(label);
 await p.waitForFunction(()=>{const e=prismaPlayground.engine;return !e.decks.A.warming&&e.decks.A.presentedImage.w===1920});
}
await p.locator('.pg-header .pc-go').first().evaluate(b=>b.click());await p.waitForFunction(()=>window.track?.readyState==='live'&&window.prismaPlayground.engine.audioLevels?.active,null,{timeout:12000});
console.log('start',new Date(),await p.evaluate(()=>{
 const e=window.prismaPlayground.engine,gl=e.mixer.gl;
 return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),e.mixer.canvas.width,e.mixer.canvas.height,e.config.flow.mode,Object.keys(e.audioLevels),e.config.flow.steering?.count]
}));
await p.evaluate(()=>{
 const e=window.prismaPlayground.engine;
 window.qa={seen:0,late:0,empty:0,wrongMix:0,total:0,gaps:[],resets:0,native:0,wrong:0,standIn:0,start:performance.now(),rows:[],errs:[],steers:[],shots:[],loud:0,maxMix:0,maxDeck:0,loss:0,black:0,still:0,maxStill:0,frame:e.stats.frames,deck:e.decks.A.frames};
 const q=window.qa;let lm=q.start,ld=q.start,lp=0,next=0,prev,lastMask;
 document.addEventListener('webglcontextlost',()=>q.loss++,true);
 // Asynchronous post-mix readback. Never block a draw waiting for it.
 const batch=12;let count=0,previousImage;
 q.duplicates=0;
 const gl=e.mixer.gl,fb=gl.createFramebuffer(),color=gl.createRenderbuffer();
 gl.bindRenderbuffer(gl.RENDERBUFFER,color);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,96,54*batch);
 gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,color);
 gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
 const pending=[],free=Array.from({length:6},()=>{
  const b=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.bufferData(gl.PIXEL_PACK_BUFFER,96*54*4*batch,gl.STREAM_READ);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);return b;
 });
 // Copy photographic samples without forcing a compositor read or a
 // synchronous canvas capture on the thread delivering the scene.
 const imageFb=gl.createFramebuffer(),imageColor=gl.createRenderbuffer(),imageBuffer=gl.createBuffer();
 gl.bindRenderbuffer(gl.RENDERBUFFER,imageColor);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,640,360);
 gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,imageFb);
 gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,imageColor);
 gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
 gl.bindBuffer(gl.PIXEL_PACK_BUFFER,imageBuffer);
 gl.bufferData(gl.PIXEL_PACK_BUFFER,640*360*4,gl.STREAM_READ);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
 let imageFence; q.shotTimes=[];
 function snapshot(){
  if(imageFence){
   const status=gl.clientWaitSync(imageFence,0,0);
   if(status===gl.TIMEOUT_EXPIRED)return;
   gl.deleteSync(imageFence);imageFence=null;
   if(status===gl.WAIT_FAILED){q.errs.push('Frame capture failed');return;}
   const rgba=new Uint8ClampedArray(640*360*4);
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,imageBuffer);
   gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,rgba);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
   const img=document.createElement('canvas');img.width=640;img.height=360;
   img.getContext('2d',{willReadFrequently:true}).putImageData(new ImageData(rgba,640,360),0,0);
   q.shots.push(img.toDataURL('image/jpeg',.93));
  }
  if(!q.capture||q.done)return;
  q.capture=false;q.shotTimes.push((performance.now()-q.start)*.001);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,imageFb);
  gl.blitFramebuffer(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,0,360,640,0,gl.COLOR_BUFFER_BIT,gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER,imageFb);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,imageBuffer);
  gl.readPixels(0,0,640,360,gl.RGBA,gl.UNSIGNED_BYTE,0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  imageFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
 }
 function collect(){
  snapshot();
  let img;
  while(pending.length){
   const {b,sync,n}=pending[0],ready=gl.clientWaitSync(sync,0,0);
   if(ready===gl.TIMEOUT_EXPIRED)break;
   gl.deleteSync(sync);pending.shift();free.push(b);
   if(ready===gl.WAIT_FAILED){q.late++;continue}
   const strip=new Uint8Array(96*54*4*n);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,strip);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
   for(let i=0;i<n;i++){
   img=strip.subarray(i*96*54*4,(i+1)*96*54*4);
   q.seen++;let lit=false;
   if(previousImage){
    let j=0;
    while(j<img.length&&img[j]===previousImage[j])j++;
    if(j===img.length)q.duplicates++;
   }
   previousImage=img;
   for(let j=0;j<img.length;j+=4)if(img[j]>6||img[j+1]>6||img[j+2]>6){lit=true;break;}
   if(!lit)q.empty++;}
  }
  return img;
 }
 function transfer(){
   const b=free.pop();
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.readPixels(0,0,96,54*count,gl.RGBA,gl.UNSIGNED_BYTE,0);
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   pending.push({b,sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),n:count});count=0;
 }
 window.flushQa=async()=>{if(count>0&&free.length)transfer();const t=performance.now();while((pending.length||imageFence)&&performance.now()-t<3600){collect();await new Promise(r=>setTimeout(r,16));}};
 function loop(){
  if(q.done)return;
  q.total++;
  const img=collect(),b=free.length;
  if(gl.drawingBufferWidth!==1920||gl.drawingBufferHeight!==1080)q.wrongMix++;
  if(b){
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
   gl.blitFramebuffer(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,0,(count+1)*54,96,count*54,gl.COLOR_BUFFER_BIT,gl.LINEAR);
   gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);if(++count===batch)transfer();
  }else q.late++;
  const now=performance.now(),t=(now-q.start)*.001,d=e.decks.A,s=d.presented||d.lastScene,a=e.audioLevels||{};
  if(e.lastRenderError&&q.errs.at(-1)!==e.lastRenderError)q.errs.push(String(e.lastRenderError));
  if(e.stats.frames+1!==q.frame){q.maxMix=Math.max(q.maxMix,now-lm);q.frame=e.stats.frames+1;lm=now}
  if(d.frames!==q.deck){const img=d.presentedImage;if(img?.w===1920&&img.h===1080&&img.budget===1&&e.config.autoQuality===false)q.native++;else q.wrong++;q.gaps.push(+(now-ld).toFixed(2));q.maxDeck=Math.max(q.maxDeck,now-ld);q.deck=d.frames;ld=now}
  if(img&&now-lp>=150){
   lp=now;
   let high=0,luma=0,diff=0,ink=0,cx=0,cy=0;
   for(let j=0;j<img.length;j+=4){
    let z=Math.max(img[j],img[j+1],img[j+2]);high=Math.max(high,z);luma+=z;
    if(z>19){ink++;cx+=(j/4)%96;cy+=Math.floor(j/384)}
    if(prev)diff+=Math.abs(img[j]-prev[j])+Math.abs(img[j+1]-prev[j+1])+Math.abs(img[j+2]-prev[j+2]);
   }
   if(high<=6)q.black++;
   if(prev&&!diff)q.still++;else q.still=0;
   q.maxStill=Math.max(q.maxStill,q.still);
   prev=img;

   // Estimate the occupied shape relative to the median border colour.
   // Compare recentered silhouettes at equal area to suppress camera pulses.
   let rim=[];
   for(let ii=0;ii<img.length;ii+=4)if((ii/4)%96<2||(ii/4)%96>93)rim.push(ii);
   const bg=[0,1,2].map(channel=>rim.map(ii=>img[ii+channel]).sort((a,b)=>a-b)[rim.length>>1]);
   let mx=0,my=0,nn=0;
   const mask=new Uint8Array(5184);
   for(let ii=0;ii<img.length;ii+=4){
    const dist=Math.max(...bg.map((val,ch)=>Math.abs(val-img[ii+ch])));
    if(dist>=29){mask[ii>>2]=1;mx+=(ii>>2)%96;my+=Math.floor(ii/384);nn++}
   }
   const norm=new Uint8Array(64*64),factor=Math.sqrt(nn/640);
   for(let i=0;i<norm.length;i++){
    const x=Math.round(mx/(nn||1)+(i%64-31.5)*factor),y=Math.round(my/(nn||1)+((i>>6)-31.5)*factor);
    if(x>=0&&x<96&&y>=0&&y<54)norm[i]=mask[x+96*y];
   }
   let changes=0,union=0;
   if(lastMask){for(let i=0;i<norm.length;i++){union+=norm[i]|lastMask[i];changes+=norm[i]^lastMask[i]}}
   lastMask=norm;
const row=[t,q.frame,q.deck,high,luma/5184,diff/15552,ink/5184,cx/(ink||1),cy/(ink||1),s.stretchX,s.stretchY,s.stretchZ,s.deform,s.twist,s.waves,s.lobeAmount,...(s._musicShell||[0,0,0,0]),+!!a.active,a.kick,a.bass,a.all,a.low,a.bpm,e.config.flow.steering?.count||0,ac.currentTime-originSec,d.presentedImage?.w,d.presentedImage?.h,nn,changes/(union||1),s.cellMorph,s.cellPull,s.cellSpineLength,s.cellMagnet,s.filLength,s.sceneGrains,s.veilAmount,s.botGrowth,s.bioCubes,s.structWeaveNodes,s.pVolumeContinuity];
   q.rows.push(row.map(v=>Number.isFinite(v)?Math.round(v*10000)/10000:null));
   if(t>=next){
    console.log('tick',Math.floor(t),q.rows.length,Math.round(q.maxMix),Math.round(q.maxDeck),q.black,q.maxStill,q.loss,q.native,q.wrong,q.standIn,q.duplicates,JSON.stringify(q.rows.at(-1)),(document.querySelector('[data-style-report]')?.innerText||'').slice(0,60));
    next+=15;
   }
  }
 }
 const draw=e.mixer.draw;
 e.mixer.draw=function(...args){const result=draw.apply(this,args);loop();return result}
});
const qTime=()=>seconds>300?45:3;let count=0,lastShot=-100;
for(;;){
 await wait(1000);
 const t=await p.evaluate(()=>(performance.now()-qa.start)/1000);
 if(t>=seconds)break;
 if(t>12+count*72){
  const read=()=>p.evaluate(()=>{let e=prismaPlayground.engine,s=e.decks.A.presented;return [e.config.flow.steering?.count||0,e.decks.A.frames,s?.stretchX,s?.waves,s?.twist]});
  const old=await read();const event=await p.locator('[data-action="flow.steer"]').first().evaluate(btn=>{const e=prismaPlayground.engine,f=e.config.flow,old=f.steering?.count||0;btn.click();return [old,f.steering?.count||0,e.flow.pushTime,btn.disabled]});await wait(700);const after=await read();
  console.log('Evolvi',Math.round(t),JSON.stringify({old,after,event}));await p.evaluate(rec=>qa.steers.push(rec),{t,old,after,event});count++;
 }
 if(t-lastShot>qTime()){lastShot=t;await p.evaluate(()=>{qa.capture=true;});}
}
const result=await p.evaluate(async()=>{qa.done=true;qa.end=performance.now();qa.audioTime=ac.currentTime-originSec;qa.track=track.readyState;await flushQa();return qa});
result.preflight=preflight;
const shots=result.shots;delete result.shots;
await fs.writeFile(tag+'.json',JSON.stringify(result));
for(const [n,img] of shots.entries())await fs.writeFile(tag+'-'+n+'.jpg',Buffer.from(img.split(',')[1],'base64'));
const rows=result.rows;delete result.rows;delete result.gaps;console.log('final',JSON.stringify(result));await shot('finish');
await p.locator('.pg-header .pc-go').first().evaluate(b=>b.click());await wait(500);console.log('audioStop',await p.evaluate(()=>[track.readyState,!!prismaPlayground.engine.audioLevels?.active]));
const fps=result.native*1000/(result.end-result.start);
console.log('Native fps',fps);
assert(!result.errs.length&&!result.loss&&!result.resets);
assert(!result.wrong&&!result.wrongMix&&!result.empty&&result.seen===result.total&&result.total>0);
assert(result.audioTime>=900&&rows.filter(r=>r[20]).length>rows.length*.95);
assert(result.steers.length>=12&&result.steers.every(v=>v.after[1]>v.old[1]&&v.event[0]!==v.event[1]&&!v.event[3]));
assert(result.maxDeck<500&&result.maxMix<500,'Frame stall over 500 ms');
assert(fps>=59.5,'Native Full HD target not reached');
}catch(e){console.log('FAIL',e.stack.slice(0,620));process.exitCode=1;await p.screenshot({path:tag+'-fail.jpg',quality:75})}
}finally{await b.close();server.close()}