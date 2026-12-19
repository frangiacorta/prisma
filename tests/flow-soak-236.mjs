// Run from the project root using five recordings you have locally.
// node tests/flow-soak-236.mjs first.mp3 second.wav third.ogg fourth.flac fifth.mp3
// The production analyser receives a MediaStream without a microphone,
// desktop capture, speaker output or network access. No audio is exported.
import assert from 'node:assert/strict';
const tracks=process.argv.slice(2);
assert.equal(tracks.length,5,'Specify five recordings');
const tag='soak-'+Date.now();
import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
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
 const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,440)));p.on('console',e=>{if(e.type()==='log')console.log(e.text().slice(0,620))});
 await p.goto('http://127.0.0.1:'+server.address().port+'/empty');

await fs.mkdir('local',{recursive:true});
const load=async()=>{await p.setViewportSize({width:1920,height:1080});await p.goto('http://127.0.0.1:'+server.address().port+'/index.html');await p.waitForTimeout(650)};


p.setDefaultTimeout(45000);
await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
try{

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
const wait=ms=>p.waitForTimeout(ms),click=sel=>p.locator(sel).first().click(),shot=name=>p.screenshot({path:'local/'+tag+'-'+name+'.jpg',quality:90});
p.on('console',e=>{if(e.type()==='error')console.log('error',e.text().slice(0,160))});
await load();await p.waitForFunction(()=>window.prismaReady&&document.querySelector('#art').width>=400,null,{timeout:130000});
await click('#single-flow-open');
await p.waitForFunction(()=>window.prismaPlayground?.engine?.decks?.A?.frames>8,null,{timeout:130000});
console.log('buffer',await p.evaluate(async names=>{
 window.buffers=[];
 const decoder=new OfflineAudioContext(1,48000,44100);
 for(const name of names){const bytes=await(await fetch('qa/'+name)).arrayBuffer();buffers.push(await decoder.decodeAudioData(bytes))}
 return buffers.map(b=>[b.duration,b.numberOfChannels]);
},names));
await p.locator('.pg-header .pc-go').first().evaluate(b=>b.click());await p.waitForFunction(()=>window.track?.readyState==='live'&&window.prismaPlayground.engine.audioLevels?.active,null,{timeout:12000});
console.log('start',new Date(),await p.evaluate(()=>{
 const e=window.prismaPlayground.engine,gl=e.mixer.gl;
 return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),e.mixer.canvas.width,e.mixer.canvas.height,e.config.flow.mode,Object.keys(e.audioLevels),e.config.flow.steering?.count]
}));
await p.evaluate(()=>{
 const e=window.prismaPlayground.engine,c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
 c.width=96;c.height=54;
 window.qa={start:performance.now(),rows:[],errs:[],steers:[],shots:[],loud:0,maxMix:0,maxDeck:0,loss:0,black:0,still:0,maxStill:0,frame:e.stats.frames,deck:e.decks.A.frames};
 const q=window.qa;let lm=q.start,ld=q.start,lp=0,next=0,prev,lastMask;
 document.addEventListener('webglcontextlost',()=>q.loss++,true);
 function loop(){
  if(q.done)return;
  const now=performance.now(),t=(now-q.start)*.001,d=e.decks.A,s=d.presented||d.lastScene,a=e.audioLevels||{};
  if(e.lastRenderError&&q.errs.at(-1)!==e.lastRenderError)q.errs.push(String(e.lastRenderError));
  if(e.stats.frames!==q.frame){q.maxMix=Math.max(q.maxMix,now-lm);q.frame=e.stats.frames;lm=now}
  if(d.frames!==q.deck){q.maxDeck=Math.max(q.maxDeck,now-ld);q.deck=d.frames;ld=now}
  if(now-lp>=95){
   lp=now;
   const mix=e.mixer.canvas;
   g.drawImage(mix,0,0,c.width,c.height);const img=g.getImageData(0,0,c.width,c.height).data;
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
    console.log('tick',Math.floor(t),q.rows.length,Math.round(q.maxMix),Math.round(q.maxDeck),q.black,q.maxStill,q.loss,JSON.stringify(q.rows.at(-1)),(document.querySelector('[data-style-report]')?.innerText||'').slice(0,60));
    next+=15;
   }
  }
  requestAnimationFrame(loop);
 }
 loop();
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
 if(t-lastShot>(qTime())){lastShot=t;await p.evaluate(()=>{
  const shot=document.createElement('canvas');shot.width=640;shot.height=360;
  shot.getContext('2d').drawImage(prismaPlayground.engine.mixer.canvas,0,0,640,360);
  qa.shots.push(shot.toDataURL('image/jpeg',.91));
 })}
}
const result=await p.evaluate(()=>{qa.done=true;qa.end=performance.now();qa.audioTime=ac.currentTime-originSec;qa.track=track.readyState;return qa});
const shots=result.shots;delete result.shots;
await fs.writeFile('local/'+tag+'.json',JSON.stringify(result));
for(const [n,img] of shots.entries())await fs.writeFile('local/'+tag+'-'+n+'.jpg',Buffer.from(img.split(',')[1],'base64'));
const {rows}=result;delete result.rows;console.log('final',JSON.stringify(result));await shot('finish');
await p.locator('.pg-header .pc-go').first().evaluate(b=>b.click());await wait(500);console.log('audioStop',await p.evaluate(()=>[track.readyState,!!prismaPlayground.engine.audioLevels?.active]));
assert.deepEqual(errors,[]);
assert.deepEqual(result.errs,[]);
assert.equal(result.loss,0);
assert.equal(result.black,0);
assert.ok(result.audioTime>=900&&result.end-result.start>=900000);
assert.ok(rows.filter(row=>row[20]).length>rows.length*.95);
assert.ok(result.steers.length>=12&&result.steers.every(({event,old,after})=>event[1]!==event[0]&&event[2]>0&&!event[3]&&after[1]>old[1]));
assert.ok(result.maxMix<500&&result.maxDeck<500&&result.maxStill<5,'A freeze exceeded the 500 ms alarm threshold');
}catch(e){console.log('FAIL',e.stack.slice(0,620));process.exitCode=1;await p.screenshot({path:'local/'+tag+'-fail.jpg',quality:75})}
}finally{await b.close();server.close()}