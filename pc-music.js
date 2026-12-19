import {hasBotanicalGrowth} from './botanical-model.js?v=8ebd98b0900c';
import {rhythms,rhythmFrame} from './music-audition.js?v=8ebd98b0900c';
import {impactPose,impactScene,musicTravel,hasMusicWeb} from './music-impact.js?v=8ebd98b0900c';
import {FlowMusic} from './flow-music.js?v=8ebd98b0900c';
import {applyLinks,stepLinks,cleanLinks,sources} from './music-matrix.js?v=8ebd98b0900c';
// A single live source for Studio, both decks and Flow. Capture is always opt-in.
import {fileGenre} from './music-genre.js?v=8ebd98b0900c';
import {analyzeTimbre,styleAt,forgetStyle} from './music-listener.js?v=8ebd98b0900c';
import {PulseMeter} from './music-meter.js?v=8ebd98b0900c';
import {audioPreviewState} from './audio-model.js?v=8ebd98b0900c';
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
let capture=null,opening=null,epoch=0,offline='idle',message='',source='',packet,stamp=0,queue=[],frame,previous=null;
export const musicSettings={strength:75,impact:100,stemImpact:100,branchImpact:100,leafImpact:100,flowerImpact:100,evolution:100,zoom:65,light:55,motion:60,release:160,delay:0,tempo:true,sceneScore:true,custom:false,links:[],quick:true,followSections:false};
export const musicInputs=sources;
export const musicRoutes={
 body:['Espansione','kick',48],torsion:['Torsione','mid',38],ridges:['Ondulazioni','snare',42],
 orbit:['Rotazione','accent',40],tint:['Tonalità','brightness',44],split:['Separazione RGB','hat',23],
 keyLight:['Luci 3D','kick',53],speedUp:['Velocità','low',48]
};
const settings=musicSettings;
for(const [id,[,source,amount]] of Object.entries(musicRoutes)){
 settings[id]=amount;settings[id+'Source']=source;
}
const defaults={...settings};
export function normalizeMusic(saved){
 const settings={...defaults,links:cleanLinks(saved?.links)};
 if(!saved||typeof saved!=='object')return settings;
 for(const [k,max] of Object.entries({strength:150,impact:180,stemImpact:180,branchImpact:180,leafImpact:180,flowerImpact:180,evolution:150,zoom:100,light:100,motion:100,delay:250,release:450})){
  if(Number.isFinite(saved[k]))settings[k]=clamp(saved[k],k==='release'?40:0,max);
 }
 for(const id of Object.keys(musicRoutes)){
  const src=id+'Source';
  if(Object.hasOwn(musicInputs,saved[src]))settings[src]=saved[src];
  if(Number.isFinite(saved[id]))settings[id]=clamp(saved[id],-100,100);
 }
 // Retain hand-written responses and the old 'manual links only' setting.
 if(saved.sceneScore==null&&(saved.quick===false||saved.custom||settings.links.length||
  Object.keys(musicRoutes).some(k=>settings[k]!==defaults[k]||settings[k+'Source']!==defaults[k+'Source'])||
  ['zoom','motion','light'].some(k=>settings[k]!==defaults[k])))settings.sceneScore=false;
 for(const k of ['tempo','custom','quick','followSections','sceneScore'])if(typeof saved[k]==='boolean')settings[k]=saved[k];
 return settings;
}
export function musicSnapshot(){return normalizeMusic(settings);}
export function restoreMusic(saved){
 if(!saved)return;
 Object.assign(settings,normalizeMusic(saved));
 queue=[];packet=frame=null;previous=null;
 try{localStorage.setItem('prisma-pc-music',JSON.stringify(settings));}catch{}
 announce();
}
try{Object.assign(settings,normalizeMusic(JSON.parse(localStorage.getItem('prisma-pc-music')||'{}')));}catch{}
const widgets=new Set(),clocks=new Set();
// Use capture cadence to wake a visible output if the compositor has
// throttled rAF. Never run two animation loops or queue duplicate work.
export function followMusicClock(wake){clocks.add(wake);return ()=>clocks.delete(wake);}
export function subscribeMusic(w){widgets.add(w);w.refresh();}
let rehearsal=null;
const player=new FlowMusic();
let instrument=null,scoreTime=0;
export function scoreEditorPulse(state,p,now,revision){
 if(!p||settings.custom||!settings.sceneScore){
  if(instrument){player.clear();instrument=null;}
  return p;
 }
 if(!instrument||instrument.state!==state||instrument.revision!==revision)instrument={state,revision};
 const dt=Math.max(.001,Math.min(.1,(now-scoreTime)/1000));scoreTime=now;
 const sample=player.sample(instrument,'A',p,dt,{seed:state.seed,mood:'organic',colors:'auto',cameraMode:'auto',intensity:.65},settings);
 return {...sample,zoom:0,hue:0,light:0};
}
// An isolated, silent metronome for previewing the mapping. Never request
// a device and never displace a pending or active user capture.
export function rehearse(index){
 if(capture||opening||!rhythms[index])return;
 if(rehearsal?.index===index){stopMusic();return;}
 clearSignal();rehearsal={index,start:performance.now()};offline='idle';
 announce();dispatch('start');
}
const labels={
 idle:'Audio PC scollegato',pending:'Seleziona la sorgente',listening:'In ascolto',
 silent:'In attesa di suono',muted:'Sorgente silenziata',stale:'Segnale interrotto',
 ended:'Condivisione terminata',error:'Audio non disponibile'
};
const STALE_MS=450, HOLD_MS=110;
function blocked(c){
 if(c.track.readyState==='ended'||c.stream.active===false||c.ctx?.state==='closed')return 'ended';
 if(c.track.muted||c.track.enabled===false)return 'muted';
 if(c.ctx&&c.ctx.state!=='running')return 'stale';
 return '';
}
export function musicStatus(){
 if(rehearsal)return {connected:false,pending:false,active:true,signal:true,state:'test',epoch,
  index:rehearsal.index,label:'Prova muta',source:rhythms[rehearsal.index][0],message:''};
 const now=performance.now(),c=capture;
 const state=c?blocked(c)||c.block||(
  now-c.received>=STALE_MS?'stale':now-c.audible<HOLD_MS?'listening':'silent'
 ):opening?'pending':offline;
 const connected=!!c&&state!=='ended';
 return {pending:!!opening,message,source:connected?source:'',active:connected,
  connected,signal:state==='listening',state,label:labels[state],epoch};
}
export function changeMusic(k,v){
 settings[k]=k==='links'?cleanLinks(v):v;
 if(k==='delay'){queue=[];packet=frame=null;previous=null;}
 try{localStorage.setItem('prisma-pc-music',JSON.stringify(settings));}catch{}
 announce(message);
 if(typeof window!=='undefined')window.dispatchEvent(new Event('prisma-music-change'));
}
function announce(text=''){
 message=text;
 for(const w of widgets)w.refresh();
}
function dispatch(type){
 if(typeof window!=='undefined')window.dispatchEvent(new Event('prisma-music-'+type));
}
function dispose(c){
 if(!c)return;
 forgetStyle(c);clearInterval(c.timer);
 for(const off of c.listeners.splice(0))off();
 if(c.node?.port){c.node.port.onmessage=null;c.node.port.close?.();c.node.onprocessorerror=null;}
 // A cancelled picker may still return a stream. Stop any late tracks too.
 for(const track of c.stream?.getTracks()||[])if(track.readyState!=='ended')track.stop();
 if(c.disposed)return;
 c.disposed=true;
 c.reader?.cancel().catch(()=>{});
 c.node?.disconnect();c.input?.disconnect();c.ctx?.close().catch(()=>{});
}
function clearSignal(c){
 player.clear();instrument=null;scoreTime=0;
 epoch++;packet=frame=null;queue=[];previous=null;stamp=0;
 if(c){
  forgetStyle(c);c.audible=c.lastPacket=-Infinity;c.received=performance.now();
  c.meter=null;c.generation++;
  c.node?.port?.postMessage({reset:c.generation});
 }
}
function disconnect(text,state){
 const old=capture;
 capture=null;source='';offline=state;clearSignal();
 dispose(old);announce(text);dispatch('stop');
}
export function stopMusic(text=''){
 if(rehearsal){rehearsal=null;disconnect('','idle');return;}
 if(!opening&&!capture&&offline==='idle'&&!message&&!text)return;
 const pending=opening;opening=null;dispose(pending);
 disconnect(text,'idle');
}
function ended(c,reason='Condivisione terminata.'){
 if(capture===c)disconnect(reason,'ended');
}
export function musicActive(){return !!rehearsal||!!capture&&blocked(capture)!=='ended';}
function watch(c){
 if(capture!==c)return;
 const cause=blocked(c);
 if(cause==='ended'){ended(c);return;}
 const next=cause||((c.block==='stale'||performance.now()-c.received>=STALE_MS)?'stale':'');
 if(next===c.block)return;
 c.block=next;
 clearSignal(c);announce();
}
function listen(c,target,event,handler){
 if(!target?.addEventListener)return;
 target.addEventListener(event,handler);
 c.listeners.push(()=>target.removeEventListener(event,handler));
}
function accept(p,c){
 if(capture!==c||!p||!Number.isFinite(p.t)||p.t<=c.lastPacket||!p.levels||p.levels.length<4)return;
 if(blocked(c))return;
 const time=performance.now();
 if(c.block){
  if(c.block!=='stale')return;
  c.block='';announce();
 }
 analyzeTimbre(c,p,!!p.patch&&settings.links.some(l=>l.source==='voiced'));c.lastPacket=p.t;c.received=time;
 if(p.levels[0]>.002)c.audible=time;
 if(settings.delay>0){queue.push([time,p]);if(queue.length>90)queue.shift();}
 else{packet=p;stamp=time;}
 if(!previous||time-previous>((p.hit||p.strike?.time===p.t)&&!settings.delay?1:24)){
  for(const wake of clocks)wake(time);
 }
}
// Chrome can deliver audio frames before the Web Audio playback buffer.
// Bound the reader queue so a shader compilation cannot replay old beats.
async function direct(c){
 let channels=[];
 try{
  while(capture===c){
   const generation=c.generation;
   const {done,value}=await c.reader.read();
   if(done)break;
   try{
    if(capture!==c||c.generation!==generation||blocked(c))continue;
    if(c.meter?.rate!==value.sampleRate)c.meter=new PulseMeter(value.sampleRate);
    const count=Math.min(value.numberOfChannels,2);
    if(channels.length!==count||channels[0]?.length!==value.numberOfFrames)
     channels=Array.from({length:count},()=>new Float32Array(value.numberOfFrames));
    for(let i=0;i<count;i++)value.copyTo(channels[i],{planeIndex:i,format:'f32-planar'});
    const p=c.meter.block(channels);
    if(p)accept({...p,levels:p.levels.slice()},c);
   }finally{value.close();}
  }
  ended(c);
 }catch{
  ended(c,'La traccia audio è stata interrotta. Ricollega Audio PC.');
 }
}
export async function startMusic(){
 if(rehearsal){stopMusic();return;}
 if(opening&&capture){
  const pending=opening;opening=null;dispose(pending);announce();return;
 }
 if(capture&&blocked(capture)==='ended')ended(capture);
 if(opening||capture){stopMusic();return;}
 return changeMusicSource();
}
// Replace the running source only after the new input is ready. Cancelling
// the picker during a performance must not interrupt the current track.
export async function changeMusicSource(){
 if(opening||rehearsal)return;
 if(!globalThis.navigator?.mediaDevices?.getDisplayMedia){
  offline='error';announce('Apri Prisma in Chrome o Edge, in una finestra normale.');return;
 }
 const c=opening={listeners:[],generation:0,block:'',lastPacket:-Infinity,audible:-Infinity};
 announce('Seleziona Schermo intero e attiva Condividi audio di sistema. Per Spotify Web puoi scegliere la sua scheda.');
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
  if(opening!==c){dispose(c);return;}
  const track=c.track=c.stream.getAudioTracks()[0];
  if(!track||track.readyState==='ended')throw Error('no-audio');
  if(typeof MediaStreamTrackProcessor==='function'&&typeof AudioData==='function'){
   try{c.reader=new MediaStreamTrackProcessor({track,maxBufferSize:6}).readable.getReader();}catch{}
  }
  if(!c.reader){
   c.input=c.ctx.createMediaStreamSource(new MediaStream([track]));
   if(c.ctx.audioWorklet){
    try{
     await c.ctx.audioWorklet.addModule(new URL('./music-meter.js?v=8ebd98b0900c',import.meta.url));
     if(opening!==c){dispose(c);return;}
     c.node=new AudioWorkletNode(c.ctx,'prisma-pulse',{outputChannelCount:[1]});
     c.node.port.onmessage=e=>{
      if((e.data?.generation??0)!==c.generation)return;
      // Do not play back the queue of old beats after a long shader compile.
      if(c.ctx.currentTime-e.data?.contextTime>.12)return;
      accept(e.data,c);
     };
     c.node.onprocessorerror=()=>ended(c,'Analisi interrotta. Premi di nuovo Audio PC.');
     c.input.connect(c.node);c.node.connect(c.ctx.destination);
    }catch{c.node?.disconnect();c.node=null;}
   }
   if(!c.node){
    c.node=c.ctx.createAnalyser();c.node.fftSize=512;c.input.connect(c.node);
    const data=new Float32Array(512);
    c.poll=()=>{
     if(c.pollTime===c.ctx.currentTime)return;
     c.pollTime=c.ctx.currentTime;
     c.node.getFloatTimeDomainData(data);
     c.meter??=new PulseMeter(c.ctx.sampleRate);
     const p=c.meter.block([data]);
     if(p)accept({...p,levels:p.levels.slice()},c);
    };
   }
   let timeout;
   try{
    await Promise.race([resumed,new Promise((_,reject)=>{
     timeout=setTimeout(()=>reject(Error('suspended')),3000);
    })]);
   }finally{clearTimeout(timeout);}
  }else{
   c.ctx.close().catch(()=>{});c.ctx=null;
  }
  if(opening!==c){dispose(c);return;}
  if(track.readyState!=='live')throw Error('no-audio');
  if(c.ctx&&c.ctx.state!=='running')throw Error('suspended');
  listen(c,track,'ended',()=>ended(c));
  listen(c,c.stream,'inactive',()=>ended(c));
  listen(c,c.stream,'removetrack',e=>{if(e.track===track)ended(c);});
  for(const event of ['mute','unmute'])listen(c,track,event,()=>watch(c));
  listen(c,c.ctx,'statechange',()=>watch(c));
  const old=capture;capture=c;opening=null;offline='idle';
  clearSignal();dispose(old);
  c.received=performance.now();c.block=blocked(c);
  source=kind==='browser'?'Scheda':'Sistema';
  c.timer=setInterval(()=>watch(c),150);
  c.timer.unref?.();
  if(c.reader)void direct(c);
  dispatch('start');announce();
 }catch(e){
  dispose(c);
  if(opening!==c)return;
  opening=null;
  const cancelled=e.name==='NotAllowedError'||e.name==='AbortError';
  offline=cancelled?'idle':'error';
  const notice=e.message==='no-audio'?'Audio assente. Seleziona Schermo intero e spunta Condividi audio di sistema.':cancelled?'Condivisione annullata o non consentita.':'Audio non disponibile. Riprova con una scheda musicale in Chrome.';
  announce(notice+(capture?' La sorgente precedente resta collegata.':''));
 }
}
export function musicFrame(now=performance.now()){
 if(rehearsal){
  const seconds=Math.max(0,(now-rehearsal.start)/1000);
  const out=rhythmFrame(rehearsal.index,seconds);out.epoch=epoch;out.test=true;
  const dt=previous===null?16:Math.max(0,now-previous);previous=now;
  return mapPulse(out,dt,now);
 }
 if(!capture)return null;
 watch(capture);if(!capture)return null;
 if(frame&&now>=previous&&now-previous<1)return frame;
 const dt=previous===null?16:clamp(now-previous,0,30000);previous=now;
 if(!blocked(capture))capture.poll?.();
 while(queue.length&&queue[0][0]+settings.delay<=now){
  const [time,p]=queue.shift();stamp=time+settings.delay;packet=p;
 }
 const fresh=!!packet&&now-stamp<HOLD_MS&&!capture.block;
 const out=pulseFromPacket(packet,stamp,now,dt,frame,epoch,fresh,fresh?styleAt(capture,packet):undefined);
 return mapPulse(out,dt,now);
}
// Share identical beat, colour, stereo and transient measurements between
// desktop loopback and the independent Playground file input.
export function pulseFromPacket(packet,stamp,now,dt,frame,epoch,fresh=true,timbre){
 const unit=v=>Number.isFinite(v)?clamp(v):0;
 const age=k=>fresh&&packet[k]>=0?Math.max(0,(packet.t-packet[k])*1000+now-stamp):Infinity;
 const gain=clamp(settings.strength/75,0,2);
 const decay=Math.exp(-dt/Math.max(20,settings.release*.52));
 const out={epoch,signal:fresh&&packet.levels[0]>.002};
 for(const [i,k] of ['all','low','mid','high'].entries()){
  const raw=fresh?unit(packet.levels[i]):0;
  out[k]=Math.max(raw,(frame?.[k]||0)*decay);
  if(out[k]<.0005)out[k]=0;
 }
 out.onset=age('last')>settings.release*4?0:Math.exp(-age('last')/Math.max(35,settings.release*.67));
 out.beat=out.onset;out.peak=Math.max(out.all,out.onset);
 for(const id of ['kick','snare','hat']){
  const ms=age(id);
  const span=settings.release*(id==='hat'?.32:id==='snare'?.52:.85);
  out[id]=ms>5*span?0:Math.exp(-ms/span);
 }
 for(const key of ['percussion','melody','harmony','voiced','ambience','bassLine','harmonic','drums','cymbals','barLift','barRest','anticipation','releaseCue'])
  out[key]=out.signal?unit(packet.parts?.[key]):0;
 // The harmonic candidate works before the classifier has a full
 // spectrogram, including offline files and machines without a worker.
 if(Number.isFinite(timbre?.vocal))out.voiced*=.14+.86*unit(timbre.vocal);
 else out.voiced*=.64;
 out.brightness=fresh?unit(packet.tone)*out.all:0;out.texture=out.high*out.all;
 out.density=out.signal?unit(packet.density):0;out.accent=out.signal?unit(packet.accent):0;
 // Leave short spaces between drum hits intact, but do not synthesize a
 // beat indefinitely on silent buffers or when the stream is suspended.
 const audible=fresh&&out.all>.002;
 out.bpm=settings.tempo&&audible&&packet.confidence>.53&&Number.isFinite(packet.bpm)&&Number.isFinite(packet.anchor)?packet.bpm:0;
 if(fresh&&timbre)out.timbre=timbre;
 const grid=settings.tempo&&audible&&timbre?.energy>-1.6&&timbre.clock>=69&&timbre.clock<=260;
 const time=audible?packet.t+Math.max(0,now-stamp)/1000:0;
 if(grid)out.bpm=timbre.clock;
 const anchor=grid&&Number.isFinite(timbre.anchor)?timbre.anchor:packet?.anchor;
 out.phase=out.bpm&&Number.isFinite(anchor)?((time-anchor)*out.bpm/60%1+1)%1:0;
 // Slew towards a revised grid, including a half-/double-time correction.
 // The beat may wrap but cannot jump backward or replay the same onset.
 if(out.bpm&&frame?.bpm&&epoch===frame.epoch&&dt>=0&&dt<150&&(grid||frame.timbre?.clock)){
  const step=out.bpm*dt/60000,phase=frame.phase+step;
  const delta=out.phase-phase;
  out.phase=(phase+clamp(delta-Math.round(delta),-step*.24,step*.24))%1;
 }
 out.space=fresh?unit(packet.space)*out.all:0;
 out.rise=out.signal?unit(packet.rise):0;
 out.drop=audible&&age('drop')<1700?Math.exp(-age('drop')/250):0;
 out.swing=out.bpm?.5-.5*Math.cos(out.phase*2*Math.PI):0;
 out.offbeat=out.bpm?Math.exp(-((out.phase+.5)%1)*11):0;
 out.articulation=fresh?packet.articulation:null;
 out.liquid=fresh?packet.liquid:null;
 out.strike=fresh?packet.strike:null;
 out.strikeAge=out.strike?Math.max(0,packet.t-out.strike.time+(now-stamp)*.001):Infinity;
 out.hit=audible?packet.last:-2;
 for(const k of ['kick','snare','hat'])out[k+'Time']=audible?packet[k]:-2;
 if(fresh){out.bassShare=packet.bass;out.trebleShare=packet.treble;out.tone=packet.tone;out.width=packet.space;}
 return out;
}
function mapPulse(out,dt,now,prior=frame,local=false){
 const gain=clamp(settings.strength/75,0,2);
 out.links=stepLinks(settings.links,out,dt,prior?.links,gain);
 out.zoom=gain*settings.zoom*.001*(out.low*.45+out.onset*.88);
 out.light=gain*settings.light*.01*(out.high*.23+out.onset*.42);
 out.motion=gain*settings.motion*.01;
 const routes=out.routes={};
 for(const id of Object.keys(musicRoutes))routes[id]=gain*settings[id]*.01*(out[settings[id+'Source']]||0);
 if(!settings.quick){out.motion=out.zoom=out.light=0;for(const k of Object.keys(routes))routes[k]=0;}
 out.hue=routes.tint*175;
 out.rate=clamp(1+routes.speedUp*2.7,.1,5);
 out.active=gain>0&&(out.peak>.002||out.high>.002||out.links.some(link=>Math.abs(link.depth)>.00001));
 if(!out.active){out.hue=out.light=out.zoom=out.motion=0;out.rate=1;for(const k of Object.keys(routes))routes[k]=0;}
 if(local)return out;
 frame=out;
 for(const w of widgets)w.meter(out,now);
 return frame;
}
// The player's existing Web Audio source is tapped in parallel. This
// processor writes silence and never creates a second audible output.
export class LocalPulse{
 constructor(input,revision,file){
  if(file)fileGenre(file).then(id=>{if(!this.events.signal.aborted)this.genre=id;});
  this.input=input;this.ctx=input.context;this.revision=revision;this.generation=0;
  this.events=new AbortController();this.source=input.source;
  for(const name of ['pause','seeking','ended'])input.player?.addEventListener(name,()=>this.clear(),{signal:this.events.signal});
 }
 clear(){
  forgetStyle(this);this.packet=this.prior=this.meter=null;
  this.generation++;this.node?.port.postMessage({reset:this.generation});
 }
 async attach(){
  try{
   if(!this.ctx?.audioWorklet)return;
   await this.ctx.audioWorklet.addModule(new URL('./music-meter.js?v=8ebd98b0900c',import.meta.url));
   if(this.events.signal.aborted||this.ctx.state==='closed')return;
   const node=this.node=new AudioWorkletNode(this.ctx,'prisma-pulse',{outputChannelCount:[1]});
   if(this.generation)node.port.postMessage({reset:this.generation});
   node.port.onmessage=e=>{
    if(e.data.generation!==this.generation||this.ctx.currentTime-e.data.contextTime>.12)return;
    analyzeTimbre(this,e.data);this.packet=e.data;this.stamp=performance.now();
   };
   node.onprocessorerror=()=>{this.disconnect();this.clear();};
   this.source.connect(node);node.connect(this.ctx.destination);
  }catch{this.disconnect();}
 }
 disconnect(){
  if(!this.node)return;
  this.node.port.onmessage=null;this.node.port.close?.();this.node.disconnect();
  try{this.source.disconnect(this.node);}catch{}
  this.node=null;
 }
 dispose(){this.events.abort();this.disconnect();this.clear();}
 read(dt){
  const a=this.input;
  if(this.ctx?.state!=='running'||a.context!==this.ctx||this.events.signal.aborted||
     (a.player?a.player.paused||a.player.ended||a.player.seeking:!a.stream?.active))return null;
  const now=performance.now();
  if(!this.node&&a.analyser){
   this.meter??=new PulseMeter(this.ctx.sampleRate);
   a.analyser.getFloatTimeDomainData(a.waveform);
   const p=this.meter.block([a.waveform]);
   if(p){analyzeTimbre(this,p);this.packet=p;this.stamp=now;}
  }
  if(!this.packet||now-this.stamp>HOLD_MS)return null;
  const epoch='local-'+this.revision+'-'+this.generation;
  const out=pulseFromPacket(this.packet,this.stamp,now,dt*1000,this.prior,epoch,true,styleAt(this,this.packet));
  out.genreTag=this.genre;
  return this.prior=mapPulse(out,dt*1000,now,this.prior,true);
 }
}
export function musicClock(clock,p,beats,dt,external){
 if(external||!(p?.bpm>0)||!Number.isFinite(p.bpm)||!Number.isFinite(p.phase))return clock;
 if(!Number.isFinite(beats))beats=0;
 const delta=dt*p.bpm/60,offset=p.phase-(beats+delta);
 return {bpm:p.bpm,beats:beats+delta+clamp((offset-Math.round(offset))*dt*8,-delta*.45,delta*.45)};
}
export function musicScene(state,p,editor=false,deck){
 if(!p?.active)return state;
 const scored=p.impactGain!=null,magnetic=scored?state.cellMagnet*state.cellMorph:0;
 if((deck&&p.impactDeck&&p.impactDeck!==deck)||(!scored&&!settings.quick)||editor&&settings.custom||(!settings.impact&&!magnetic))return scoredScene(state,p,editor,deck);
 // Preserve manual routes on the fluid instrument. The analyser supplies
 // position, momentum and rebound instead of a second generic spin/zoom.
 if(magnetic>0){
  const keep=1-magnetic,manual=p.impactLinks||[];
  const trim=v=>({...v,depth:v.depth*keep});
  const links=keep?p.links.map(v=>manual.includes(v)?v:trim(v)):manual;
  const e=p.evolution;
  p={...p,links,evolution:keep&&e?{...e,links:e.links.map(trim),shell:e.shell?.map(x=>x*keep)}:null};
 }
 // The long phrase and the short attack both move the same branches.
 // Reserve headroom on automatic routes. Never attenuate a manual send.
 if(scored){
  const manual=p.impactLinks||[];
  const trim=v=>{
   const k=v.row.target;
   if(manual.includes(v))return v;
   if(!k.startsWith('bot')||!hasBotanicalGrowth(state)){
    const factor=musicTravel(state,k);
    return factor===1?v:{...v,depth:v.depth*factor};
   }
   const channel=/^bot(Petal|Flower|Bloom)/.test(k)?'flower':/^bot(Branch|Spread)/.test(k)?'branch':k.startsWith('botLeaf')?'leaf':'stem';
   const amount=settings[channel+'Impact']*.01;
   return {...v,depth:v.depth*amount*(k==='botStemDirection'||k==='botBranchBend' ? .14 : .29)};
  };
  p={...p,links:p.links?.map(trim),evolution:p.evolution&&{...p.evolution,links:p.evolution.links.map(trim)}};
 }
 const view=scoredScene(state,p,editor,deck);
 const gain=(p.impactGain??1)*settings.impact/100*settings.strength/75;
 return impactScene(view,impactPose(p,settings.release),gain,deck,settings.links,settings,p.impactDepths);
}
// Same order as the four direct sound inputs consumed by ultra.js.
const simulationInputs=[
 ['low','ultra.config.physics.axial_force'],['mid','ultra.config.physics.lateral_force'],
 ['high','ultra.config.physics.sensor_gain'],['onset','ultra.length']
];
function scoredScene(state,p,editor,deck){
 if(!p?.active)return state;
 // The raw spectrum feeds axial/lateral forces and sensor gain directly.
 // It must follow the same shape fader as the authored simulation links.
 // Explicit links remain independent and are applied below.
 if(state.ultra?.enabled&&state.ultra.freeze==null&&!(editor&&settings.custom)&&!state.controlLocks?.includes('ultra')){
  const automatic=p.simulationGain??p.impactGain??(settings.quick?1:0);
  const gain=automatic*settings.strength/75;
  if(gain>0&&(!deck||!p.impactDeck||deck===p.impactDeck)){
   const bands=simulationInputs.map(([source,path])=>{
    if(state.controlLocks?.includes(path)||state.ultra.motions?.[path.slice(path.lastIndexOf('.')+1)]?.enabled||
       state.parameterRoutes?.some(r=>r.enabled!==false&&r.target===path)||
       settings.links.some(r=>r.enabled!==false&&r.target===path&&(!deck||!r.deck||r.deck==='both'||r.deck===deck)))return 0;
    return clamp((p[source]||0)*gain);
   });
   if(bands.some(Boolean))state={...state,_ultraAudio:bands};
  }
 }
 const morph=p.evolution;
 if(!morph||deck&&morph.deck!==deck)return applyLinks(quickScene(state,p,editor),p.links,deck);
 const next=applyLinks(quickScene(state,p,editor),morph.links.concat(p.links||[]),deck);
 // The generic ring can swallow the entire fibre scaffold in a close-up.
 // Keep an authored profile, otherwise play the strands and junctions directly.
 if(!morph.shell||hasMusicWeb(state)&&!state._musicShell&&
    !state.shellRing&&!state.shellRoll&&!state.shellFlute&&!state.shellBend)return next;
 const base=[next.shellRing,next.shellFlute,next.shellRoll,next.shellBend];
 return {...next,_musicShell:morph.shell.map((x,i)=>{
  const v=base[i]||0;
  return clamp(v+x*(1-.63*Math.abs(v)),i?-1:0,1);
 })};
}
function quickScene(state,p,editor){
 if(!p?.active)return state;
 if(editor&&settings.custom)return audioPreviewState({...state,audioReactive:{...state.audioReactive,mix:clamp((state.audioReactive?.mix??1)*settings.strength/75)}},p);
 const r=p.routes;
 if(r){
  const a=p.motion,spin=r.orbit*58;
  if(!a&&!Object.values(r).some(Boolean))return state;
  const color=clamp((state.gradientOffset||0)+.58*r.tint,-1,1);
  const result={...state,
   rotateY:(state.rotateY||0)+spin+a*(p.mid*15+p.onset*7),
   rotateZ:(state.rotateZ||0)+a*14*(p.mid-p.low),
   scale:r.body?clamp((state.scale??1)*Math.exp(.49*r.body),.04,9):state.scale,
   gradientOffset:color,
   lightPower:(state.lightPower??1)*Math.exp(r.keyLight*1.35)
  };
  if(r.keyLight&&state.lights)result.lights=state.lights.map((l,i)=>l.enabled===false?l:{...l,power:clamp(l.power*Math.exp(r.keyLight*(i%2?-.62:1.55)),0,20)});
  if(r.torsion)result.twist=clamp((state.twist||0)+r.torsion*2.2,-4,4);
  if(r.ridges)result.waves=clamp((state.waves||0)+r.ridges*.38,0,1);
  if(r.split&&Math.abs(r.split)>.004&&state.finishEnabled!==false){
   const shift=r.split*72;
   result.finishRgb=true;result.finishRgbMix=state.finishRgb?state.finishRgbMix:clamp(Math.abs(r.split)*6);
   result.finishRgbR=clamp((state.finishRgb?state.finishRgbR:0)+shift,-120,120);
   result.finishRgbB=clamp((state.finishRgb?state.finishRgbB:0)-shift,-120,120);
  }
  return result;
 }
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
 canvas.style.filter=(p?.light?'brightness('+(1+p.light)+') saturate('+(1+p.light*.58)+')':'')+(p?.hue&&!settings.custom?' hue-rotate('+p.hue+'deg)':'');
}
if(typeof window!=='undefined')window.addEventListener('pagehide',()=>stopMusic());
