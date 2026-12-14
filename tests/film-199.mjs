import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {FlowPacing} from '../flow-pacing.js';
const budget=new FlowPacing(),desk={pressure:0,mixMoving:true,flow:{},decks:{},scale:1,workload:1};
let now=0;
function sample(ms,cost=ms,blocked=false){
 now+=ms;
 if(blocked){desk.pressure++;budget.lastPressure=now;}
 budget.sample(now,ms/1000,3,cost,1,desk.pressure);
 budget.adjust(desk,now,1);
}
for(let i=0;i<32;i++)sample(17);
for(const delay of [263,551,158]){
 sample(delay,delay,true);
 sample(17,delay+17,true);
 for(let i=0;i<9;i++)sample(16);
}
assert.equal(desk.scale,1);
for(let i=0;i<6;i++)sample(81,81,true);
assert(desk.scale<1);
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'}),errors=[];
 const base=new URL(process.env.PRISMA_URL||server.url);
 const build=base.searchParams.get('build')||'';
 if(build)assert.match(build,/^[a-f0-9]{12}$/);
 const url=new URL('test-film',base).href;
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
 await page.goto(url);page.on('pageerror',e=>errors.push(e.message));
 if(process.env.PRISMA_CAPTURES)await page.exposeFunction('save',(key,data)=>{
  mkdirSync(process.env.PRISMA_CAPTURES,{recursive:true});
  writeFileSync(process.env.PRISMA_CAPTURES+'/'+key+'.mp4',Buffer.from(data.split(',')[1],'base64'));
 });
 const result=await page.evaluate(async v=>{
  const {newCreation}=await import('./creative-model.js'+v);
  const {normalizePlayground}=await import('./playground-model.js'+v);
  const {PerformanceTake}=await import('./performance-take.js'+v);
  const {SessionRecorder,openSession}=await import('./performance-session.js'+v);
  const {reviewPerformance}=await import('./performance-review.js'+v);
  const {between,mixerTime}=await import('./performance-film.js'+v);
  const tape=new PerformanceTake(),ratio=16/9;
  tape.session=new SessionRecorder(ratio);
  const opts={...normalizePlayground({}),master:1,transition:'fade',flow:{enabled:false}};
  const base={...newCreation(),volume:1.04,scale:.72,sceneGrains:0,finishFeedback:false,rotateX:22,rotateY:15};
  const A={name:'Profilo',ratio},B={name:'Grani',ratio};
  const filters=Object.fromEntries(Object.entries(base).filter(([k])=>k.startsWith('finish')));
  const w=512,h=288;
  for(let n=0;n<7;n++){
   const t=n*.32,c=Math.sin(n*1.76);
   A.lastScene={...base,palette:['#42c4ff','#bbabf0'],metal:.64,shellPleat:c*.76,shellBend:.47*c,shellRays:.58*c,positionX:c*.65};
   B.lastScene={...base,palette:['#ffa77c','#eb3958'],sceneGrains:1,pCount:8200,pSize:2.6,positionX:-c*.45,twist:1.5*c};
   A.presentedImage=B.presentedImage={w,h,n,dt:.05};
   A.phase=B.phase=n*.08;
   tape.sample(t,{A,B},{...opts,mix:Math.min(1,Math.max(0,(n-1)/4))},filters,[1,1],{w,h,clock:n*.25,dt:.32});
   if(n===2)tape.session.flush();
  }
  const blob=await tape.session.finish(),session=await openSession(blob);
  const left=await session.at(2),right=await session.at(3);
  const extra=between(left,right,.8);
  if(!extra||Math.abs(mixerTime(extra)-.625)>.00001)throw Error('wrong archive clock');
  const hold=right.take.frames[right.i];
  hold.fx.finishFeedback=true;
  if(between(left,right,.8))throw Error('inserted a frame in feedback');
  hold.fx.finishFeedback=false;
  const engine={};reviewPerformance(engine,blob,session);
  const panel=engine.review,$=q=>panel.querySelector(q);
  const link=$('[data-download]'),btn=$('[data-film]'),note=$('[data-note]');
  async function until(fn){
   const start=performance.now();
   while(!fn()){
    if(performance.now()-start>120000)throw Error(note.textContent+' '+$('output').textContent);
    await new Promise(resolve=>setTimeout(resolve,12));
   }
  }
  await until(()=>!btn.disabled);
  btn.click();btn.click();await until(()=>btn.textContent==='Esporta MP4'&&!btn.disabled);
  if(!note.textContent.includes('annullata'))throw Error(note.textContent);
  const data=[];
  for(const [rate,smooth] of [[30,false],[60,true]]){
   const key=smooth?'passaggi':'originale';
   $('[data-rate]').value=rate;
   $('[data-smooth]').checked=smooth;
   btn.click();
   await until(()=>btn.textContent==='Esporta MP4'&&!btn.disabled);
   if(link.hidden||!note.textContent.includes(rate+' fps'))throw Error(note.textContent);
   const v=document.createElement('video');v.muted=true;
   v.src=link.href;
   await new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=()=>fail(Error('invalid mp4'))});
   if(window.save){
    const movie=await (await fetch(link.href)).blob();
    const raw=await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(movie)});
    await window.save(key,raw);
   }
   const img=document.createElement('canvas'),g=img.getContext('2d',{willReadFrequently:true});
   img.width=w;img.height=h;
   const samples=[];
   for(const time of [.04,.15,.25,1.3,1.8]){
    await new Promise(ok=>{v.onseeked=ok;v.currentTime=time});
    g.drawImage(v,0,0);
    const p=g.getImageData(0,0,w,h).data;
    let weight=0,moment=0;
    for(let i=0;i<p.length;i+=4){weight+=p[i+2];moment+=((i/4)%w)*p[i+2]}
    samples.push(Math.round(moment/weight));
   }
   data.push({rate,note:note.textContent,duration:v.duration,w:v.videoWidth,h:v.videoHeight,samples});
   v.removeAttribute('src');v.load();
  }
  const seek=$('input[type=range]');seek.value=4;seek.dispatchEvent(new Event('input'));
  await until(()=>$('output').textContent.startsWith('1.28 /'));
  panel.close();
  return data;
 },build?'?v='+build:'');
 console.log(result,errors);
 assert.deepEqual(errors,[]);
 for(const x of result){
  assert(x.duration>=1.92&&x.duration<1.92+1/x.rate&&x.w===512&&x.h===288);
  assert(x.samples.every(Number.isFinite));
 }
 assert(Math.abs(result[0].samples[0]-result[0].samples[2])<4);
 assert(Math.abs(result[1].samples[0]-result[1].samples[2])>12);
}finally{await b.close();server?.server.close()}
