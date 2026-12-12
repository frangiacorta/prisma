// A single live source for Studio, both decks and Flow. Capture is always opt-in.
import {PulseMeter} from './music-meter.js?v=1b0293013a77';
import {audioPreviewState} from './audio-model.js?v=1b0293013a77';
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
let capture=null,revision=0,pending=false,message='',source='',packet,stamp=0,queue=[],frame,previous=0;
export const musicSettings={strength:75,zoom:65,light:55,motion:60,release:160,delay:0,tempo:true,custom:false};
const settings=musicSettings;
try{
 const saved=JSON.parse(localStorage.getItem('prisma-pc-music')||'{}');
 for(const [k,max] of Object.entries({strength:150,zoom:100,light:100,motion:100,delay:250,release:450})){
  if(Number.isFinite(saved[k]))settings[k]=clamp(saved[k],k==='release'?40:0,max);
 }
 for(const k of ['tempo','custom'])if(typeof saved[k]==='boolean')settings[k]=saved[k];
}catch{}
const widgets=new Set(),clocks=new Set();
// Use capture cadence to wake a visible output if the compositor has
// throttled rAF. Never run two animation loops or queue duplicate work.
export function followMusicClock(wake){clocks.add(wake);return ()=>clocks.delete(wake);}
export function subscribeMusic(w){widgets.add(w);w.refresh();}
export function musicStatus(){return {pending,message,source,active:!!capture};}
export function changeMusic(k,v){
 settings[k]=v;
 if(k==='delay')queue=[];
 try{localStorage.setItem('prisma-pc-music',JSON.stringify(settings));}catch{}
 announce();
}
function announce(text=''){
 message=text;
 for(const w of widgets)w.refresh();
}
function dispose(c){
 c.reader?.cancel().catch(()=>{});
 c.stream?.getTracks().forEach(t=>t.stop());
 c.node?.disconnect();c.input?.disconnect();c.ctx?.close().catch(()=>{});
}
export function stopMusic(text=''){
 if(!capture&&!pending&&!text)return;
 revision++;pending=false;if(capture)dispose(capture);
 capture=null;packet=frame=null;queue=[];previous=0;stamp=0;source='';
 announce(text);
 if(typeof window!=='undefined')window.dispatchEvent(new Event('prisma-music-stop'));
}
export function musicActive(){return !!capture;}
function accept(p,token){
 if(token!==revision)return;
 const time=performance.now();
 if(settings.delay>0){queue.push([time,p]);if(queue.length>90)queue.shift();}
 else{packet=p;stamp=time;}
 if(!previous||time-previous>(p.hit&&!settings.delay?1:24)){
  for(const wake of clocks)wake(time);
 }
}
// Chrome can deliver audio frames before the Web Audio playback buffer.
// Bound the reader queue so a shader compilation cannot replay old beats.
async function direct(c,token){
 let channels=[],meter;
 try{
  while(token===revision){
   const {done,value}=await c.reader.read();
   if(done)break;
   try{
    if(!meter||meter.rate!==value.sampleRate)meter=new PulseMeter(value.sampleRate);
    const count=Math.min(value.numberOfChannels,2);
    if(channels.length!==count||channels[0]?.length!==value.numberOfFrames)
     channels=Array.from({length:count},()=>new Float32Array(value.numberOfFrames));
    for(let i=0;i<count;i++)value.copyTo(channels[i],{planeIndex:i,format:'f32-planar'});
    const p=meter.block(channels);
    if(p)accept({...p,levels:p.levels.slice()},token);
   }finally{value.close();}
  }
  if(token===revision)stopMusic('Condivisione terminata.');
 }catch{
  if(token===revision)stopMusic('La traccia audio è stata interrotta. Ricollega Audio PC.');
 }
}
export async function startMusic(){
 if(pending||capture){stopMusic();return;}
 if(!navigator.mediaDevices?.getDisplayMedia){announce('Apri Prisma in Chrome o Edge, in una finestra normale.');return;}
 const token=++revision;pending=true;announce('Seleziona Schermo intero e attiva Condividi audio di sistema. Per Spotify Web puoi scegliere la sua scheda.');
 const c={};
 try{
  // Both calls must originate in the click, before the first await.
  c.ctx=new AudioContext({latencyHint:'interactive'});
  const resumed=c.ctx.resume().catch(()=>{});
  c.stream=await navigator.mediaDevices.getDisplayMedia({
   video:{displaySurface:'monitor'},
   audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,suppressLocalAudioPlayback:false},
   systemAudio:'include',selfBrowserSurface:'exclude',surfaceSwitching:'exclude'
  });
  const video=c.stream.getVideoTracks(),kind=video[0]?.getSettings?.().displaySurface;
  // Never attach, decode, display or keep a screen track.
  for(const t of video)t.stop();
  if(token!==revision){dispose(c);return;}
  const track=c.stream.getAudioTracks()[0];
  if(!track||track.readyState==='ended')throw Error('no-audio');
  if(typeof MediaStreamTrackProcessor==='function'&&typeof AudioData==='function'){
   try{c.reader=new MediaStreamTrackProcessor({track,maxBufferSize:6}).readable.getReader();}catch{}
  }
  if(!c.reader){
   c.input=c.ctx.createMediaStreamSource(new MediaStream([track]));
   if(c.ctx.audioWorklet){
    try{
     await c.ctx.audioWorklet.addModule(new URL('./music-meter.js?v=1b0293013a77',import.meta.url));
     c.node=new AudioWorkletNode(c.ctx,'prisma-pulse',{outputChannelCount:[1]});
     c.node.port.onmessage=e=>accept(e.data,token);
     c.node.onprocessorerror=()=>{if(token===revision)stopMusic('Analisi interrotta. Premi di nuovo Audio PC.');};
     c.input.connect(c.node);c.node.connect(c.ctx.destination);
    }catch{c.node?.disconnect();c.node=null;}
   }
   if(!c.node){
    c.node=c.ctx.createAnalyser();c.node.fftSize=512;c.input.connect(c.node);
    const data=new Float32Array(512),meter=new PulseMeter(c.ctx.sampleRate);
    c.poll=()=>{c.node.getFloatTimeDomainData(data);const p=meter.block([data]);if(p)accept(p,token);};
   }
   await resumed;
  }else{
   c.ctx.close().catch(()=>{});c.ctx=null;
  }
  if(token!==revision){dispose(c);return;}
  if(track.readyState!=='live')throw Error('no-audio');
  if(c.ctx&&c.ctx.state!=='running')throw Error('suspended');
  track.addEventListener('ended',()=>{if(token===revision)stopMusic('Condivisione terminata.');},{once:true});
  c.track=track;capture=c;pending=false;source=kind==='browser'?'Scheda':'Sistema';
  if(c.reader)void direct(c,token);
  window.dispatchEvent(new Event('prisma-music-start'));
  announce();
 }catch(e){
  dispose(c);
  if(token!==revision)return;
  stopMusic(e.message==='no-audio'?'Audio assente. Seleziona Schermo intero e spunta Condividi audio di sistema.':e.name==='NotAllowedError'||e.name==='AbortError'?'Condivisione annullata o non consentita. Riprova in Chrome su HTTPS.':'Audio non disponibile. Riprova con una scheda musicale in Chrome.');
 }
}
export function musicFrame(now=performance.now()){
 if(!capture)return null;
 if(capture.track.readyState==='ended'){stopMusic('Condivisione terminata.');return null;}
 if(frame&&now-previous<1)return frame;
 const dt=previous?clamp(now-previous,0,500):16;previous=now;
 capture.poll?.();
 while(queue.length&&queue[0][0]+settings.delay<=now){
  const [time,p]=queue.shift();stamp=time+settings.delay;packet=p;
 }
 const fresh=packet&&now-stamp<100&&!capture.track.muted;
 const age=fresh?(packet.t-packet.last)*1000+now-stamp:Infinity;
 const gain=clamp(settings.strength/75,0,2);
 const decay=Math.exp(-dt/Math.max(20,settings.release*.52));
 const out={};
 for(const [i,k] of ['all','low','mid','high'].entries()){
  const raw=fresh?packet.levels[i]:0;
  out[k]=Math.max(raw,(frame?.[k]||0)*decay);
 }
 out.onset=age>settings.release*4?0:Math.exp(-age/Math.max(35,settings.release*.67));
 out.beat=out.onset;out.peak=Math.max(out.all,out.onset);
 out.brightness=out.high;out.texture=out.high*out.all;
 out.bpm=settings.tempo&&fresh&&packet.confidence>.53?packet.bpm:0;
 out.phase=out.bpm?((packet.t-packet.anchor+(now-stamp)/1000)*out.bpm/60)%1:0;
 out.hit=fresh?packet.last:-2;
 out.zoom=gain*settings.zoom*.001*(out.low*.45+out.onset*.88);
 out.light=gain*settings.light*.01*(out.high*.23+out.onset*.42);
 out.motion=gain*settings.motion*.01;
 out.rate=1+out.motion*(out.low*.45+out.onset*.9);
 out.active=out.peak>.002||out.high>.002;
 if(!out.active){out.light=out.zoom=0;out.rate=1;}
 frame=out;
 for(const w of widgets)w.meter(out,now);
 return frame;
}
export function musicClock(clock,p,beats,dt,external){
 if(!p?.bpm||external)return clock;
 const delta=dt*p.bpm/60,offset=p.phase-(beats+delta);
 return {bpm:p.bpm,beats:beats+delta+clamp((offset-Math.round(offset))*dt*8,-delta*.45,delta*.45)};
}
export function musicScene(state,p,editor=false){
 if(!p?.active)return state;
 if(editor&&settings.custom)return audioPreviewState({...state,audioReactive:{...state.audioReactive,mix:clamp((state.audioReactive?.mix??1)*settings.strength/75)}},p);
 if(!p.motion)return state;
 // Evaluate against the original state each frame. No accumulation in saved projects.
 const a=p.motion;
 return {...state,rotateZ:(state.rotateZ||0)+a*4.5*(p.mid-p.low),
  rotateY:(state.rotateY||0)+a*(p.mid*8+p.onset*3),
  gradientOffset:(state.gradientOffset||0)+a*p.high*.11,
  lightPower:(state.lightPower??1)*(1+a*p.mid*.21)};
}
export function musicStyle(canvas,p){
 canvas.style.scale=p?.zoom?String(1+p.zoom):'';
 canvas.style.filter=p?.light?'brightness('+(1+p.light)+') saturate('+(1+p.light*.58)+')':'';
}
if(typeof window!=='undefined')window.addEventListener('pagehide',()=>stopMusic());

