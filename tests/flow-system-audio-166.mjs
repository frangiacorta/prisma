import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {startCreativeServer} from '../../../creative-server.mjs';
import assert from 'node:assert/strict';
// Exercise the real transport and detector with a private file over a
// virtual MediaStream. No captures, audible output or online test host.
// node tests/flow-system-audio-166.mjs file.mp3 54 "Hard techno"
const [, ,file,from='0',expected]=process.argv;
if(!file){console.log('Pass a local audio file, optional offset (s) and expected style');process.exit(0);}
const offset=Number(from);
assert(Number.isFinite(offset)&&offset>=0);
const server=await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-audio-input','--disable-audio-output','--mute-audio']});
try {
 const p=await b.newPage({viewport:{width:1632,height:996},permissions:[]});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.route('**/*',route=>new URL(route.request().url()).origin===new URL(server.url).origin?route.continue():route.abort());
 await p.addInitScript(offset=>{
  navigator.mediaDevices.getUserMedia=async()=>{throw Error('capture blocked')};
  navigator.mediaDevices.getDisplayMedia=async opts=>{
   if(opts.systemAudio!=='include')throw Error('no system');
   const c=window.fake=new AudioContext(),sink=c.createMediaStreamDestination();
   const s=c.createBufferSource();
   s.buffer=window.testBuffer;
   await c.resume();
   s.connect(sink);
   s.start(0,offset);
   window.virtualTrack=sink.stream.getAudioTracks()[0];
   return sink.stream;
  };
 },offset);
 await p.goto(server.url+'?playground=single');
 await p.waitForFunction(()=>window.prismaPlayground?.active&&window.prismaPlayground?.getSnapshot()?.flow.elapsed>.5);
 const bytes=readFileSync(file,'base64');
 await p.evaluate(async ({bytes,offset})=>{
  const c=new OfflineAudioContext(1,48000,48000);
  window.testBuffer=await c.decodeAudioData(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer);
  if(testBuffer.duration<offset+14)throw Error('Use an excerpt of at least 14 seconds');
 },{bytes,offset});
 const read=()=>p.evaluate(()=>{
  const f=prismaPlayground.getSnapshot().flow;
  return {style:document.querySelector('[data-style-report]').innerText,tempo:document.querySelector('.pg-flow-tempo').innerText,
   elapsed:f.elapsed,step:f.step,mode:f.mode,depth:document.querySelector('.pg-flow-intervals')?.innerText,
   context:fake.state,virtualTrack:virtualTrack.readyState,profile:document.querySelector('.pg-flow-score strong')?.innerText};
 });
 await p.getByRole('button',{name:'Collega audio PC',exact:true}).first().click({timeout:6000});
 await p.waitForTimeout(1000);
 const start=await read();console.log(start);
 await p.waitForTimeout(11300);
 const live=await read();console.log(live);
 if(process.env.QA_OUT)await p.screenshot({path:process.env.QA_OUT+'/virtual-track.png'});
 await p.getByRole('button',{name:'Scollega',exact:true}).first().click({timeout:4000});
 await p.waitForTimeout(800);
 const end=await read();console.log(end);
 await p.evaluate(()=>fake.close());
 assert.equal(end.virtualTrack,'ended');assert.equal(live.step,start.step);assert(live.elapsed>start.elapsed);
 if(expected)assert(live.style.toLowerCase().includes(expected.toLowerCase()),live.style);
 assert.match(live.depth,/Dinamica/);assert.equal(end.mode,'single');assert.match(end.tempo,/Scollegato/);
 assert.equal(errors.length,0);
}finally{await b.close();server.server.close()}
