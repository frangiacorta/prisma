import {FlowCost} from './flow-cost.js?v=8ebd98b0900c';
import {liveBackdrop,drawTicket,RandomStandby} from './flow-stage.js?v=8ebd98b0900c';
import {FlowPacing,paceTake} from './flow-pacing.js?v=8ebd98b0900c';
import {LiveTake} from './live-take.js?v=8ebd98b0900c';
import {PerformanceTake} from './performance-take.js?v=8ebd98b0900c';
import {FlowProbe} from './flow-vision.js?v=8ebd98b0900c';
import {LocalPulse,musicInputs,musicSettings,musicFrame,musicScene,musicClock,stopMusic,followMusicClock} from './pc-music.js?v=8ebd98b0900c';
import {shareProgram} from './program-output.js?v=8ebd98b0900c';
import {liveSignal,advanceMemory,liveClock} from './performance-state.js?v=8ebd98b0900c';
import {Renderer,routedScene,sampleFrame} from './renderer.js?v=8ebd98b0900c';
import {animationPhase,usesFixedCadence,loopStatus} from './animation-clock.js?v=8ebd98b0900c';
import {FINISH_DEFAULTS,FINISH_FILTERS} from './finishing.js?v=8ebd98b0900c';
import {hasBotanicalGrowth} from './botanical-model.js?v=8ebd98b0900c';
import {hasFibres} from './ultra.js?v=8ebd98b0900c';

// Stage a new seed without blocking the mix in the compositor's thread.
// A blocked module worker (local file, CSP) falls back to the same builder.
function prepareLivePlant(state,cancelled,performancePlant){
 if(typeof Worker==='undefined')return null;
 return new Promise(resolve=>{
  let worker,timer;
  const done=result=>{clearInterval(timer);worker?.terminate();resolve(result);};
  try{
   worker=new Worker(new URL('./botanical-worker.js?v=8ebd98b0900c',import.meta.url),{type:'module'});
   const start=performance.now();
   timer=setInterval(()=>{if(cancelled()||performance.now()-start>6000)done(null);},80);
   worker.onmessage=e=>done(e.data);
   worker.onerror=e=>{e.preventDefault();done(null);};
   worker.onmessageerror=()=>done(null);
   worker.postMessage({performancePlant,seed:state.seed,shoots:Math.round(state.botShoots??1),order:Math.round(state.botBranchDepth??0)});
  }catch{done(null);}
 });
}
import {enableDeckPrecision} from './playground-deck-buffer.js?v=8ebd98b0900c';
import {activateEditedTint} from './studio-model.js?v=8ebd98b0900c';
import {FlowDirector,manualFlowScene} from './playground-flow.js?v=8ebd98b0900c';
import {passageLens} from './flow-camera.js?v=8ebd98b0900c';
import {PlaygroundMixer,bDesaturationAmount} from './playground-mixer.js?v=8ebd98b0900c';
import {hasMotion,normalizeCreation} from './creative-model.js?v=8ebd98b0900c';
import {LoopResolution,stillRefinementEnabled} from './still-preview.js?v=8ebd98b0900c';
import {PlaygroundStill} from './playground-still.js?v=8ebd98b0900c';
import {sceneOnly,parameterCatalog,readParameter,writeParameter,parameterFromUnit,colorMix,clamp,transitionSeconds,transitionValue} from './playground-model.js?v=8ebd98b0900c';
import {filterOverlay,mutationBetween} from './playground-performance.js?v=8ebd98b0900c';
import {BIO_META,bioValue,growthTarget,sources as growthSources} from './growth-model.js?v=8ebd98b0900c';
import {parameterUnits} from './parameter-units.js?v=8ebd98b0900c';
const modulationScales=new WeakMap();
import {LIVE_LFOS,lfoWave,flowModulationAllowed,flowSoloUnavailable,sequenceTracks} from './playground-signals.js?v=8ebd98b0900c';

import {autoStyle} from './music-style.js?v=8ebd98b0900c';
import {listenForStyle} from './music-listener.js?v=8ebd98b0900c';
const effects=Object.values(FINISH_FILTERS);
const effectGain=f=>!f?.enabled?1:f.fxEnabled===false?0:clamp(f.fxAmount??1);

// The performance recorder and the monitor must see the same effective mixes.
// Resolve routes and automation on this frame only, never on a preset or a bank.
export function flowFilters(scene,gain,phase=0){
 if(gain===1||scene.finishEnabled===false||scene.finishCompare||!effects.some(f=>scene[f.enabled]))return scene;
 const s=scene.parameterRoutes?.length?routedScene(scene,phase):scene;
 const out={...s};
 let frame;
 for(const {enabled,mix} of effects){
  if(!s[enabled])continue;
  if(s.motions?.[mix]?.enabled){
   if(gain)frame??=sampleFrame(s,animationPhase(s,phase));
   if(out.motions===s.motions)out.motions={...s.motions};
   out.motions[mix]={...s.motions[mix],enabled:false};
  }
  out[mix]=gain*clamp(frame?.[mix]??s[mix]??FINISH_DEFAULTS[mix]??1);
  if(!gain)out[enabled]=false;
 }
 return out;
}

export class PlaygroundEngine{
 randomStandby=new RandomStandby();
 liveTake=new LiveTake();performanceTake=new PerformanceTake();
 constructor(canvas,config,notify=()=>{}){
  this.config=config;this.notify=notify;this.mixer=new PlaygroundMixer(canvas);this.decks={A:null,B:null};this.generation={A:0,B:0};this.pending={A:false,B:false};this.closed=false;this.clock=0;this.beats=0;this.job=null;this.ratio=config.ratio||16/9;this.height=config.resolution;this.scale=1;this.workload=1;this.last=0;this.lastAdapt=0;this.slowWindows=0;this.stats={frames:0,fps:0,ms:0};this.flow=new FlowDirector(this);this.frame=()=>this.tick(performance.now());this.unfollowMusic=followMusicClock(t=>{if(!this.closed&&t>this.last)this.tick(t,true);});this.animationWindow=window;this.raf=this.animationWindow.requestAnimationFrame(this.frame);
  this.pacing=new FlowPacing();
  // Chrome can stop delivering RAF while the compositor waits for a new
  // surface. One guarded wake keeps live transport moving, even without audio.
  this.watch=setInterval(()=>{
   if(this.closed||!this.config.flow.enabled||(!this.config.autoQuality&&!this.flow.single)||this.animationWindow!==window||document.hidden)return;
   const now=performance.now();
   if(now-this.last>29)this.tick(now,true);
  },17);
  this.heldFx={A:{},B:{},output:{}};
  this.outputMix=config.mix;
  this.bColor={dose:config.bDesaturation,signal:config.bSignal,amount:bDesaturationAmount(config)};
  this.cueRevision=0;this.cueTask=Promise.resolve();this.cueBusy=false;this.cueError='';
  this.lfoTurns={sine:0,triangle:0};
  this.liveLevels={A:{},B:{},output:{}};
  this.listeners=new AbortController();
  this.still=new PlaygroundStill(this);
  shareProgram(canvas,this.listeners.signal);
  window.addEventListener('prisma-still-refinement',()=>{for(const id of ['A','B'])this.still.reset(id);},{signal:this.listeners.signal});
  let stillFrame;
  const clearStill=()=>{stillFrame?.remove();stillFrame=null;};
  this.listeners.signal.addEventListener('abort',clearStill,{once:true});
  canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();this.notify('notice','','Ripristino dell’uscita in corso…');
   if(!this.flow.single||this.config.blackout||!canvas.parentElement)return;
   const bank=this.decks[this.config.flow.singleDeck];
   const src=bank&&!bank.renderer.gl.isContextLost()&&!bank.submitted?bank.canvas:this.holdSource;
   if(!src?.width)return;
   clearStill();
   const cover=document.createElement('canvas');
   cover.width=src.width;cover.height=src.height;cover.setAttribute('aria-hidden','true');
   cover.getContext('2d').drawImage(src,0,0);
   cover.style.cssText='position:absolute;inset:0;pointer-events:none;object-fit:contain;background:#000';
   canvas.parentElement.style.position='relative';canvas.after(cover);stillFrame=cover;
  },{signal:this.listeners.signal});
  canvas.addEventListener('webglcontextrestored',()=>{
   if(this.closed)return;
   this.probe=null;this.probeDeck=null;
   this.mixer=new PlaygroundMixer(canvas);
   if(this.holdSource&&this.flow.single)this.mixer.upload(this.config.flow.singleDeck==='A'?0:1,this.holdSource);
   for(const [i,id] of ['A','B'].entries()){
    const d=this.decks[id];if(!d)continue;this.still.reset(id);
    this.mixer.aspects[i]=d.ratio/this.ratio;d.dirty=true;if(!d.renderer.gl.isContextLost()&&!d.renderer.lost)this.mixer.upload(i,d.canvas);
    if(d.mutation?.fallback){d.mutation.fallback=false;d.mutation.start=Infinity;d.mutation.position=1;}
   }
   clearStill();this.notify('notice','','Uscita ripristinata');
  },{signal:this.listeners.signal});
 }
 deckSnapshot(id){const d=this.decks[id];return d?{name:d.name,state:sceneOnly(d.state),phase:d.phase,ratio:d.ratio,playing:d.playing}:structuredClone(this.config.decks[id]);}
 rememberSimulation(id,state){
  if(state.ultra)(this.config.ultraBanks??={})[id]=state.ultra;
  else if(this.config.ultraBanks)delete this.config.ultraBanks[id];
 }
 captureManual(){
  if(this.manual)return;
  const keys=['mix','transition','direction','duration','unit','curve','quantize'];
  this.manual={decks:{A:this.deckSnapshot('A'),B:this.deckSnapshot('B')},settings:Object.fromEntries(keys.map(key=>[key,this.config[key]]))};
  this.manualDecks={...this.decks};
 }
 handoffSingle(){
  if(!this.flow.single)return;
  const id=this.config.flow.singleDeck,d=this.decks[id];
  // Regia takes the current image as its starting point. Restoring the
  // pre-Flow mixer here would replace the visible deck during connection.
  for(const [key,deck] of Object.entries(this.manualDecks||{})){
   if(deck&&deck!==this.decks[key])deck.renderer.dispose();
  }
  this.manualDecks=null;this.manual=null;
  this.flow.stop();
  d.state=sceneOnly(d.presented||d.lastScene||d.state);
  this.rememberSimulation(id,d.state);
  d.phase=d.presentedPhase??d.lastPhase??d.phase;
  d.catalog=parameterCatalog(d.state);
  Object.assign(this.config.decks[id],{state:d.state,phase:d.phase});
  this.refresh(id);
 }
 restoreManual(){
  const manual=this.manual;
  if(!manual||this.closed)return;
  this.standby?.dispose();this.standby=null;this.manual=null;this.restoring=manual;this.job=null;
  Object.assign(this.config,manual.settings,{decks:structuredClone(manual.decks)});
  const retained=this.manualDecks;this.manualDecks=null;
  const reload=[];
  for(const id of ['A','B']){
   const d=retained?.[id],snapshot=manual.decks[id];
   // Restore the original bank before load/install can inherit a rule from
   // the last generated scene, including when the manual scene had none.
   this.rememberSimulation(id,snapshot.state);
   if(!d||d.renderer.gl.isContextLost()){
    if(d&&d!==this.decks[id])d.renderer.dispose();
    reload.push(this.load(id,snapshot));continue;
   }
   this.generation[id]++;this.pending[id]=false;
   // Reuse the compiled manual scene. Flow may have advanced its clock,
   // recoloured it or replaced its slot, but the original renderer is warm.
   d.state=snapshot.state;d.phase=snapshot.phase;d.catalog=parameterCatalog(d.state);
   d.renderer.resetLiveDynamics();d.revision++;d.dirty=true;
   d.lastTime=this.clock;d.name=snapshot.name;d.ratio=snapshot.ratio;d.playing=snapshot.playing;d.mutation=null;
   if(this.decks[id]!==d){this.still.reset(id);this.installDeck(id,d);}
   else this.config.decks[id]={...snapshot,state:d.state};
   this.mixer.variantMix[id==='A'?0:1]=1;
  }
  const finish=()=>{
   if(this.restoring!==manual||this.closed)return;
   this.restoring=null;this.notify('flow');
  };
  if(reload.length)void Promise.allSettled(reload).then(finish);else finish();
 }
 setHeldFx(bus,key,level){this.heldFx[bus][key]=level;if(bus!=='output')this.refresh(bus);}
 overlays(bus,modulations){
  const levels={...this.config.liveFx?.[bus]};
  if(modulations)for(const [key,offset] of Object.entries(modulations))if(key.startsWith('fx.'+bus+'.')){
   const id=key.split('.').at(-1);levels[id]=clamp((levels[id]||0)+offset);
  }
  this.liveLevels[bus]=levels;
  return filterOverlay(levels,this.heldFx[bus]);
 }
 nextBeat(){return this.clock+(1-this.beats%1)*60/(this.liveBpm||this.config.bpm);}
 get mixMoving(){
  const c=this.config;
  return !!this.job&&!(c.flow.enabled&&(c.flow.paused||c.freeze));
 }
 async startAudio(file,host){
  stopMusic();this.stopAudio();
  const token=this.audioRevision=(this.audioRevision||0)+1;
  const {OrbAudioInput}=await import('./vendor/orb/orb-audio.js?v=8ebd98b0900c');
  if(this.closed||token!==this.audioRevision)return false;
  this.audio??=new OrbAudioInput();
  this.audio.attack=.055;this.audio.release=.2;
  try{
   const ok=file?await this.audio.file(file,host):await this.audio.microphone(()=>{if(this.audioRevision===token){this.stopAudio();this.notify('notice','','Ingresso audio scollegato.');}});
   if(!ok||this.closed||token!==this.audioRevision)return false;
   this.localPulse=new LocalPulse(this.audio,token,file);void this.localPulse.attach();
   return true;
  }
  catch(error){if(this.audioRevision===token)this.stopAudio();throw error;}
 }
 stopAudio(){this.localPulse?.dispose();this.localPulse=null;this.audioRevision=(this.audioRevision||0)+1;this.audio?.stop();this.audioLevels=null;}
 modulations(dt=0){
  for(const {source} of LIVE_LFOS){
   this.lfoTurns[source]+=dt*this.config.lfos[source].rate;
  }
  const directed=this.config.flow.enabled||this.directed;
  const paused=target=>directed&&(!flowModulationAllowed(target)||flowSoloUnavailable(target,this.flow?.single?this.config.flow.singleDeck:null));
  const values={};
  // Keep the worker warm at zero crossings, including empty sequencer steps.
  const arm=route=>{
   if(route.depth&&!route.muted&&!paused(route.target)&&growthTarget(route.target)&&[...growthSources,'bioCubes','bioTrails'].includes(route.target.slice(8)))values[route.target]=0;
  };
  for(const m of this.config.modulations||[])if(this.config.lfos[m.source]?.enabled!==false)arm(m);
  if(this.config.sequence?.enabled)for(const tr of sequenceTracks(this.config.sequence))arm(tr);
  for(const m of this.config.modulations||[]){
   if(!m.depth||paused(m.target))continue;
   if(m.source.startsWith('td')){
    const level=liveSignal(m);
    if(level!=null)values[m.target]=(values[m.target]||0)+m.depth*level;
    continue;
   }
   const oscillator=this.config.lfos[m.source];
   if(oscillator){
    if(!oscillator.enabled||!oscillator.depth)continue;
    // Keep distinct legacy per-route rates until their shared frequency is edited.
    const turns=m.rate===oscillator.rate?this.lfoTurns[m.source]:this.clock*m.rate;
    const amount=.5*lfoWave(m.source,turns)*oscillator.depth*m.depth;
    if(amount)values[m.target]=(values[m.target]||0)+amount;
    continue;
   }
   const audio=Object.hasOwn(musicInputs,m.source);
   let wave;
   if(audio)wave=this.audioLevels?.[m.source]||0;
   else if(m.source==='beat')wave=Math.exp(-(this.beats%1)*10);
   else wave=this.config.macros[m.source==='x'?this.config.xyX:this.config.xyY].value;
   const amount=m.depth*(wave-(audio?0:.5));
   if(amount)values[m.target]=(values[m.target]||0)+amount;
  }
  const seq=this.config.sequence;
  if(seq?.enabled){
   const position=this.beats*seq.division;
   this.step=Math.floor(position)%16;
   const pulse=Math.exp(-(position%1)*5);
   for(const track of sequenceTracks(seq)){
    if(track.muted||!track.depth||!track.steps[this.step]||paused(track.target))continue;
    values[track.target]=(values[track.target]||0)+track.depth*pulse;
   }
  }else this.step=-1;
  return values;
 }
 modulatedDeck(id,deck,values,observed){
  let state=deck.state;
  const findEntry=path=>{
   if(deck.catalogIndexSource!==deck.catalog){
    deck.catalogIndex=new Map(deck.catalog.map(entry=>[entry.path,entry]));deck.catalogIndexSource=deck.catalog;
   }
   return deck.catalogIndex.get(path);
  };
  const makeWritable=path=>{
   if(state===deck.state)state={...state};
   if(!path.includes('.')||/^(?:ultra\.|imageGraph\.|signal:)/.test(path))return;
   let copy=state,original=deck.state;
   for(const key of path.split('.').slice(0,-1)){
    if(copy[key]===original[key])copy[key]=Array.isArray(original[key])?[...original[key]]:{...original[key]};
    copy=copy[key];original=original[key];
   }
  };
  for(const [name,amount] of Object.entries(values)){
   if(!name.startsWith('macro:'))continue;
   const macro=this.config.macros[+name.slice(6)],v=clamp(macro.value+amount);
   for(const route of macro.routes){
    if(route.deck!==id||deck.state.controlLocks?.includes(route.path))continue;
    const entry=findEntry(route.path);if(!entry)continue;
    makeWritable(route.path);
    this.applyRoute(state,entry,route,v);
    if(observed)observed[route.path]=readParameter(state,route.path);
   }
  }
  const variation=values['variant.'+id],job=deck.mutation;
  if(job&&variation&&!job.fallback){
   if(state===deck.state)state={...state};
   const t=clamp(job.position+variation);
   for(const [key,a,b] of job.numbers){state[key]=a+(b-a)*t;if(observed)observed[key]=state[key];}
   if(job.palette){const [a,b]=job.palette;state.palette=a.map((c,i)=>colorMix(c,b[i%b.length],t));if(observed)observed.palette=state.palette;}
  }
  for(const [path,delta] of Object.entries(values)){
   if(!path.startsWith('param:'+id+':')||!Number.isFinite(delta))continue;
   const key=path.slice(8);
   if(state.controlLocks?.includes(key)||(key.startsWith('motions.')&&state.controlLocks?.includes(key.split('.')[1])))continue;
   if(!growthTarget(path)){
    const entry=findEntry(key);
    if(!entry||entry.kind!=='number'||!delta)continue;
    const value=readParameter(state,key);
    if(!Number.isFinite(value))continue;
    // A depth of 0.1 spans 10% of the actual editor slider, even on a
    // logarithmic diameter or a bipolar curve. Never sum light IDs.
    let units=modulationScales.get(entry);
    if(!units){units=parameterUnits(key,[entry.name,entry.min,entry.max,entry.step]);modulationScales.set(entry,units);}
    const choices=entry.choices||units.choices;
    let next;
    if(choices){
     const index=Math.max(0,choices.findIndex(c=>c.value===value));
     next=choices[Math.round(clamp(index+delta*(choices.length-1),0,choices.length-1))]?.value;
    }else next=units.fromFraction(clamp(units.toFraction(value)+delta));
    if(!Number.isFinite(next)||next===value)continue;
    makeWritable(key);
    if(writeParameter(state,entry,next)&&observed)observed[key]=readParameter(state,key);
    continue;
   }
   if(state===deck.state)state={...state};
   const [,min,max]=BIO_META[key];
   state[key]=bioValue(key,state[key]+delta*(max-min));
   if(growthSources.includes(key)||key==='bioTrails'||key==='bioCubes')state._bioRoutes=[...(state._bioRoutes||[]),key];
   if(observed)observed[key]=state[key];
  }
  return state;
 }
 applyRoute(s,e,r,t,phase){
  // Discrete shadow selectors traverse the actual lights, even when IDs have gaps.
  if(e.choices){
   const index=value=>{const i=e.choices.findIndex(x=>x.value===value);return i>=0?i:value<=e.min?0:e.choices.length-1;};
   const a=index(r.min),b=index(r.max);
   return writeParameter(s,e,e.choices[Math.round(a+(b-a)*clamp(t))].value,phase);
  }
  const v=e.kind==='color'?colorMix(r.from,r.to,t):e.kind==='boolean'?t>0:e.kind==='enum'?parameterFromUnit(e,t):r.min+(r.max-r.min)*t;
  return writeParameter(s,e,v,phase);
 }
 mutate(id,kind){
  const d=this.decks[id];
  if(!d||this.pending[id]||this.config.flow.enabled)return false;
  if(d.mutation?.fallback)this.mixer.variantMix[id==='A'?0:1]=1;
  const seed=globalThis.crypto.getRandomValues(new Uint32Array(1))[0],values=mutationBetween(d.state,seed,kind,this.config.variationAmount);
  if(!values.numbers.length&&!values.palette)return false;
  const target={...d.state,...Object.fromEntries(values.numbers.map(([key,,end])=>[key,end]))};
  const middle=values.numbers.some(([key])=>key==='sceneGrains')?{...target,sceneGrains:.5}:null;
  d.mutation={...values,start:Infinity,waiting:middle?[middle,target]:[target],seconds:transitionSeconds({...this.config,bpm:this.liveBpm||this.config.bpm}),position:0,requested:this.clock};
  this.notify('change',id);return true;
 }
 mutationPosition(id,value,manual=true){if(manual)this.decks[id]?.renderer.cancelCooperative();
  const d=this.decks[id],job=d?.mutation;if(!job)return false;
  const t=clamp(value);job.position=t;
  if(manual){job.start=Infinity;job.waiting=[];job.fallback=false;this.mixer.variantMix[id==='A'?0:1]=1;}
  for(const [k,a,b] of job.numbers)d.state[k]=a+(b-a)*t;
  if(job.palette){const [a,b]=job.palette;d.state.palette=a.map((c,i)=>colorMix(c,b[i%b.length],t));}
  d.dirty=true;d.revision++;return true;
 }
 // A third slot is enough to prepare the next cut while A/B stay on air.
 // Retain compiled programs only on an idle automatic deck. Never recycle
 // the artist's original scenes, pending fences, or a previous feedback image.
 retireCandidate(r){
  // ANGLE can synchronously wait for a linking program during deleteProgram.
  // Leave abandoned compiles off the active frame path, poll without waiting.
  const g=r.gl,ext=g.getExtension('KHR_parallel_shader_compile');
  const pending=new Set();
  for(const impl of new Set([r.impl,...Object.values(r.implementations||{})].filter(Boolean))){
   for(const p of impl.pendingPrograms||[])if(!p.ready)pending.add(p.program);
   for(const p of impl.programs?.values?.()||[])if(!p.ready&&p.program)pending.add(p.program);
  }
  const done=()=>{
   if(ext&&!g.isContextLost())for(const program of pending){
    // isProgram does a synchronous driver round trip even for a pending
    // link. A deleted program returns null, only false means still linking.
    if(g.getProgramParameter(program,ext.COMPLETION_STATUS_KHR)===false){setTimeout(done,250);return;}
    pending.delete(program);
   }
   r.dispose();
  };
  if(!pending.size||!ext)r.dispose();else setTimeout(done,250);
 }
 recycleDeck(d){
  const r=d.renderer;
  if(!this.closed&&this.config.flow.enabled&&this.flow.bank.park(d))return;
  if(this.closed||!d.generated||!this.config.flow.enabled||this.standby||d.submitted||
     r.completionSync||r.gl.isContextLost()||r.cooperativePreview?.job){r.dispose();return;}
  r.resetLiveDynamics();r.dynamics.reset();
  this.standby=r;
 }
 // Once on air, only one new context may enter the driver at a time.
 // Let initial A/B load in parallel. Superseded jobs die before allocation.
 async prepareScene(definition,cancelled){
  if(!this.decks.A&&!this.decks.B&&!definition.score)return this.prepareCandidate(definition,cancelled);
  return this.scheduleGpu(cancelled,!!definition.score,()=>this.prepareCandidate(definition,cancelled));
 }
 async scheduleGpu(cancelled,defer,work){
  const ahead=this.preparing;
  let release;
  this.preparing=new Promise(resolve=>{release=resolve;});
  this.queued=(this.queued||0)+1;
  try{
   if(ahead)await ahead;
   if(cancelled())return false;
   // Give a pending output frame the first turn before any synchronous GL setup.
   if(defer)await new Promise(resolve=>setTimeout(resolve,12));
   if(cancelled())return false;
   return await work();
  }finally{if(!--this.queued)this.preparing=null;release();}
 }
 // Draw once, before the show, every new set of layers the single journey will reach in the next minutes.
 // Each shader family is compiled here and not on air later. The bank shows those future moments while
 // it works: this is for the minutes before a show, not for the show.
 async warmJourney(id=this.config.flow.singleDeck,seconds=1200,progress=null){
  const d=this.decks[id],r=d?.renderer;
  if(!d||!r||d.warming||this.pending[id]||!this.flow.single||id!==this.config.flow.singleDeck||!d.flowSource)return 0;
  d.warming=true;
  let done=0;
  d.cancelWarm=false;
  try{
   const fxGain=effectGain(this.config.flow),source=d.flowSource;
   // The same options as the on-air draw, so the same programs. Time does not advance.
   const opts={preview:true,quality:'fast',alphaPreview:this.config.alphaOutput,liveDynamics:true,retainFields:true,steadyFields:true,reuseLivePlan:true,primeOpticalMRT:true,dynamicsFrame:r.dynamicsFrame,frameInterval:0,liveBotany:this.config.flow.enabled&&(this.config.autoQuality||this.flow.single),geometryBudget:this.workload};
   if(opts.liveBotany){opts.webRest=d.state;opts.performancePlant=!!d.generated;}
   const alive=()=>!d.cancelWarm&&!this.closed&&this.decks[id]===d&&this.flow.single&&this.config.flow.singleDeck===id&&!r.gl.isContextLost();
   opts.cancelled=()=>!alive();if(!await r.waitForGpu(opts))return 0;
   progress?.(0,0);
   await new Promise(resolve=>setTimeout(resolve,16));
   if(!alive())return -1;
   const states=this.flow.futureStates(source,d,seconds);
   progress?.(0,states.length);
   const sceneFor=state=>{
    let scene=liveBackdrop(flowFilters(state,fxGain,d.phase),this.config.flow);
    const colony=scene.ultra??source.ultra??this.config.ultraBanks?.[id]??d.state.ultra;
    if(colony)scene={...scene,ultra:colony,_ultraAudio:source._ultraAudio};
    return d.audition?.size?this.audition(scene,d):scene;
   };
   let next=r.linkJourney&&!d.audition?.size?1:states.length;
   for(const state of states){
    if(!alive())return -1;
    const scene=sceneFor(state);
    // Use exactly the live plan, including the combined camera/colour pass.
    // Preparing the export plan here would compile a second depth program
    // and still miss the first real draw. Keep the last published pose.
    const expiry=performance.now()+120000;
    while(alive()){
     const drawn=r.prepare(scene,d.phase,opts)&&r.draw(scene,d.phase,d.canvas.width,d.canvas.height,opts);
     // Give the current pose first priority. While its links or submitted
     // frame are in flight, queue up to three upcoming poses exactly once.
     while(next<states.length&&next<=done+3&&alive()){
      try{r.linkJourney(sceneFor(states[next++]),d.phase,opts);}
      catch{next=states.length;} // ordinary prepare still verifies every pose
     }
     if(drawn)break;
     if(performance.now()>expiry||!await r.waitForGpu(opts))throw Error('Disegno incompleto');
     await new Promise(resolve=>setTimeout(resolve,12));
    }
    if(!await r.waitForGpu(opts)||!alive())return -1;
    done++;progress?.(done,states.length);
    await new Promise(resolve=>setTimeout(resolve,0));
   }
  }catch(error){
   // What is compiled so far stays. The live draw takes over again.
   this.notify('notice',id,'Preparazione interrotta. Le scene già pronte restano.');return -1;
  }finally{d.warming=false;d.submitted=false;d.dirty=true;}
  return done;
 }
 async prepareCandidate(definition,cancelled){
  const options={preview:true,quality:'fast',alphaPreview:this.config.alphaOutput,liveDynamics:true,steadyFields:true,liveBotany:this.flow.single||!!definition.score&&this.config.autoQuality,geometryBudget:this.workload,cancelled};
  let r,prepared;
  try{
   const state=normalizeCreation(sceneOnly(definition.state)),phase=definition.phase||0;
   // Generated cues must warm the same program that will be on air.
   // Explicit projects, including a deliberate disabled flag, win.
   if(!state.ultra&&definition.score&&this.config.flow.enabled){
    const from=this.config.mix<.5?'A':'B',to=from==='A'?'B':'A';
    const movement=this.config.ultraBanks?.[to]??this.decks[from]?.state?.ultra??this.config.ultraBanks?.[from];
    if(movement)state.ultra=structuredClone(movement);
   }
   const reused=!!definition.slot?.renderer;
   if(reused){
    r=definition.slot.renderer;definition.slot.renderer=null;
    if(!await r.waitForGpu(options)||cancelled())return false;
    r.resetLiveDynamics();r.dynamics.reset();
   }else if(definition.score&&this.standby){
    r=this.standby;this.standby=null;
    if(r.gl.isContextLost()){r.dispose();r=null;}
    else{
     if(!await r.waitForGpu(options)||cancelled())return false;
     r.resetLiveDynamics();r.dynamics.reset();
    }
   }
   const canvas=r?.canvas||document.createElement('canvas');
   if(!r){r=new Renderer(canvas);enableDeckPrecision(r.gl);canvas.addEventListener('webglcontextlost',()=>{r.lost=true;},{once:true});}
   r.flowPlayback=!!definition.score||this.flow.single;
   // Rest topology is shared with the live pass, even on a native A/B take.
   // Animated poses keep sampling their current anchors on the GPU.
   if(options.liveBotany||this.config.flow.enabled)options.webRest=state;
   options.warmRadiance=this.config.flow.enabled&&this.config.flow.vision&&this.config.flow.lightDepth>0;
   options.performancePlant=!!definition.score&&options.liveBotany;
   const pendingPlant=options.liveBotany&&hasBotanicalGrowth(state)&&r.flowPlantSeed!==state.seed?
    prepareLivePlant(state,cancelled,options.performancePlant):null;
   const initialDepth=definition.resumeCameraDepth??passageLens(definition.score?.recipe)?.entry;
   let firstView=definition.recovering?state:this.flow.single?this.flow.renderState(state):initialDepth!=null?{...state,flowCameraDepth:initialDepth,flowCameraOrigin:definition.resumeCameraOrigin??state.pVolumeDolly}:state;
   // Prepare the actual volume program while the deck is still off air.
   // A trace of medium keeps its colour contribution below one 8-bit step.
   const flow=this.config.flow;
   if(!definition.recovering&&flow.enabled&&flow.matrix>0&&flow.intensity>0&&flow.shapeDepth>0&&
      !state.motions?.pVolumeContinuity?.enabled&&!state.controlLocks?.includes('pVolumeContinuity'))
    firstView={...firstView,_matrixMotion:true,pVolumeContinuity:Math.max(.0005,firstView.pVolumeContinuity||0)};
   const yieldLive=()=>new Promise(resolve=>setTimeout(resolve,12));
   if(definition.score){
    await yieldLive();
    if(flow.enabled&&!this.flow.single&&initialDepth==null&&this.flow.journey)
     firstView=this.flow.renderState(firstView);
   }
   const fxGain=effectGain(flow);
   firstView=liveBackdrop(flowFilters(firstView,fxGain,phase),this.config.flow);
   // ANGLE/D3D11 links for one output, then compiles a second time on
   // the first OIT draw. Prepare the real strand passes on the unpublished
   // canvas. Only the probes use fewer roots. The show uses its full budget.
   const warmHair=this.flow.single&&flow.enabled&&flow.intensity>0&&flow.variety>0&&flow.shapeDepth>0&&
    !definition.recovering&&!this.decks.A&&!this.decks.B&&firstView.engine==='solid'&&!firstView.pLiving&&
    !firstView.filLength&&!firstView.motions?.filLength?.enabled&&!firstView.controlLocks?.includes('filLength')&&
    /Direct3D/i.test(r.hardwareInfo().name);
   const hair=warmHair?{...firstView,_flowProfile:[.025,0,0,0],filLength:.2,filWrap:.1,filCount:120}:null;
   let strands=hair;
   // Optional preflight must not prevent a non-filament scene from opening
   // on hardware without float render targets.
   if(strands&&!r.gl.getExtension('EXT_color_buffer_float'))strands=null;
   // Issue the independent veil program while the body links. Drawing a
   // tiny full veil off air also primes D3D's second render target. Avoid
   // stepping any running simulation, dynamic field or feedback history.
   const warmVeil=strands&&!firstView.dynAmount&&!firstView.ultra&&!firstView.finishFeedback&&
    !firstView.growthAmount&&!firstView.botGrowth&&!firstView.bioTree&&!firstView.bioFan&&
    !firstView.bioSmoke&&!firstView.bioCoral&&!firstView.bioLenia&&!firstView.bioCubes&&
    !firstView.veilAmount&&!firstView.motions?.veilAmount?.enabled&&!firstView.controlLocks?.includes('veilAmount');
   const veil=warmVeil?{...firstView,veilAmount:1,pVeilMemory:0,pVolumeContinuity:0,pCount:120}:null;
   if(strands){
    r.liveFilamentFinish=true;
    r.prepareFilaments(strands,phase);
    if(veil){
     const layer=r.veilFrame(veil,phase);
     r.select(layer).prepare(layer,phase,options);
     r.select(firstView);
    }
   }
   if(cancelled()||!await r.prepareAsync(firstView,phase,options)||cancelled())return false;
   if(strands&&r.kind==='solid'){
    const deadline=performance.now()+3200;
    while(performance.now()<deadline&&!r.prepareFilaments(strands,phase)){
     if(cancelled()||r.gl.isContextLost())return false;
     await yieldLive();
    }
    if(performance.now()<deadline){
     r.filamentPass.draw(strands,phase,32,32,r.impl,options);
     r.filamentPass.draw({...strands,filWrap:0},phase,32,32,r.impl,options);
     r.fence();
     if(!await r.waitForGpu(options)||cancelled())return false;
    }
   }
   if(veil){
    if(r.prepare(veil,phase,options)&&r.draw(veil,phase,48,32,options)){
     r.fence();
     if(!await r.waitForGpu(options)||cancelled())return false;
    }
    r.select(firstView);
   }
   if(pendingPlant)options.botanicalData=await pendingPlant;
   if(definition.score){await yieldLive();if(cancelled())return false;}
   const ratio=definition.ratio||this.ratio;
   // Reusing a live renderer at thumbnail size and restoring it a few
   // frames later would discard and recreate the entire HDR render chain.
   const warm=reused&&r.canvas.height&&definition.score&&this.config.autoQuality;
   const network=this.config.autoQuality&&firstView.structWeave>0&&firstView.structWeaveBranching>0;
   const small=definition.recovering?216:network?Math.round(192/Math.sqrt(Math.max(.5,ratio))):definition.score&&this.config.autoQuality?(this.pressure?180:324):540;
   const target=Math.min(Math.max(144,Math.round(this.config.resolution*this.scale)),Math.floor(2048/Math.max(1,ratio)));
   const h=!this.config.autoQuality?target:warm?Math.min(r.canvas.height,target,network?small:Infinity):Math.min(small,Math.round(this.config.resolution*this.scale),Math.floor(960/Math.max(1,ratio))),w=Math.round(h*ratio);
   // The first density/anchor read can otherwise block the on-air deck while
   // the GPU is still compiling. Only retry an unpublished, fixed-phase frame.
   const warmed=new Set(),pending={},g=r.gl;
   let finishDeck;
   const beforeRead=(gl,kind,collect)=>{
    if(gl!==g||warmed.has(kind))return;
    warmed.add(kind);
    const fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(!fence)return;
    g.flush();pending.fence=fence;pending.collect=collect;throw pending;
   };
   // A released fence is only useful if we consume the result *before*
   // resubmitting the off-air pose. Keep each anchor array in this one draw.
   beforeRead.captured=new Map();
   if(options.warmRadiance&&r.radiance){
    try{r.radiance.allocate(w,h);}finally{g.bindFramebuffer(g.FRAMEBUFFER,null);g.activeTexture(g.TEXTURE0);}
   }
   for(;;){
    try{
     if(!r.draw(firstView,phase,w,h,{...options,beforeRead,deferDeckFinish:fn=>{finishDeck=fn;}}))return false;
     break;
    }catch(error){
     if(error!==pending)throw error;
     const start=performance.now();
     try{
      while(!cancelled()&&!g.isContextLost()){
       const result=g.clientWaitSync(pending.fence,0,0);
       if(result===g.WAIT_FAILED||performance.now()-start>60000)return false;
       if(result!==g.TIMEOUT_EXPIRED)break;
       await new Promise(resolve=>setTimeout(resolve,8));
      }
     }finally{g.deleteSync(pending.fence);}
     if(cancelled()||g.isContextLost())return false;
     pending.collect?.();pending.collect=null;
    }
   }
   if(!await r.waitForGpu(options)||cancelled())return false;
   if(finishDeck&&finishDeck()){
    r.fence();
    if(!await r.waitForGpu(options)||cancelled())return false;
   }
   r.flowPlantSeed=options.liveBotany&&hasBotanicalGrowth(state)?state.seed:null;
   prepared={state,phase,ratio,fxGain,slot:definition.slot,generated:!!definition.score,name:definition.name||'Scena',playing:definition.playing!==false,renderer:r,canvas,entryDepth:initialDepth,catalog:parameterCatalog(state),frames:1,dirty:false,submitted:false,lastTime:this.clock,revision:0,drawRevision:0,lastScene:firstView,lastPhase:phase,lastImage:{n:1,w,h,plant:!!options.liveBotany,budget:options.geometryBudget}};
   return prepared;
  }finally{if(!prepared&&r){if(!this.closed&&cancelled())this.retireCandidate(r);else r.dispose();}}
 }
 installDeck(id,d){
  if(!d.state.ultra&&this.config.ultraBanks?.[id]){d.state.ultra=structuredClone(this.config.ultraBanks[id]);d.catalog=parameterCatalog(d.state);d.dirty=true;}
  this.rememberSimulation(id,d.state);
  const index=id==='A'?0:1;
  d.presented=d.lastScene;d.presentedPhase=d.lastPhase;d.presentedImage=d.lastImage;d.presentedDynamics=d.renderer.dynamicsFrame;this.mixer.upload(index,d.canvas);this.mixer.variantMix[index]=1;this.mixer.aspects[index]=d.ratio/this.ratio;
  const old=this.decks[id];d.lastTime=this.clock;this.decks[id]=d;
  this.config.decks[id]={state:d.state,name:d.name,phase:d.phase,ratio:d.ratio,playing:d.playing};
  if(old&&old!==this.manualDecks?.[id])this.recycleDeck(old);
 }
 recoverBank(id,d){
  if(this.closed||this.decks[id]!==d||this.pending[id]||this.clock<(d.recoverAt||0))return;
  d.cancelWarm=true;d.recoverAt=this.clock+5;
  this.notify('notice',id,'Ripristino scena '+id+'…');
  const definition={...this.deckSnapshot(id),recovering:true,prepareBudget:150000,
   score:this.flow.scores.get(d),resumeCameraDepth:this.flow.cameraDepth(d),resumeCameraOrigin:this.flow.camera.routes.get(d)?.manualOrigin};
  void this.load(id,definition).then(ok=>{
   if(ok&&!this.closed){
    const fresh=this.decks[id];this.flow.recover(d,fresh);fresh.dirty=true;
    fresh.recoverAt=this.clock+8;this.lastRenderError='';
    this.notify('notice',id,'Scena '+id+' ripristinata');
   }
  });
 }
 async load(id,definition){
  if(this.closed)return false;this.still.reset(id);const token=++this.generation[id];this.pending[id]=true;
  if(this.job&&(this.job.to>this.config.mix?'B':'A')===id)this.job=null;
  this.notify('loading',id);
  const started=performance.now();
  const deadline=definition.prepareBudget?performance.now()+definition.prepareBudget:Infinity;
  const superseded=()=>this.closed||token!==this.generation[id];
  const cancelled=()=>superseded()||performance.now()>=deadline;let d;
  try{
   const inherit=!definition.state?.ultra&&this.config.ultraBanks?.[id];
   const input=inherit?{...definition,state:{...definition.state,ultra:structuredClone(inherit)}}:definition;
   const ticket=definition[drawTicket];
   if(ticket&&!inherit){
    ticket.stale=cancelled;
    d=await ticket.work;
    if(d?.renderer.gl.isContextLost()){d.renderer.dispose();d=null;}
    if(d)d.dirty=true;
   }else{
    if(ticket){ticket.cancelled=true;ticket.deck?.renderer.dispose();}
    this.randomStandby?.drop();
   }
   if(!d&&!cancelled())d=await (definition.recovering?this.prepareCandidate(input,cancelled):this.prepareScene(input,cancelled));
   if(!d||cancelled()||d.renderer.gl.isContextLost()||this.mixer.gl.isContextLost())return false;
   if(!this.decks[id]&&!definition.score)this.startupMs=Math.max(this.startupMs||0,performance.now()-started);
   this.installDeck(id,d);this.pending[id]=false;this.notify('ready',id);return true;
  }catch(e){if(!cancelled()){this.pending[id]=false;this.notify('error',id,e.message);}return false;}
  finally{if(!superseded())this.pending[id]=false;if(d&&this.decks[id]!==d)d.renderer.dispose();}
 }
 cueDeck(){
  if(this.closed||this.restoring||this.directed||this.config.flow.enabled||this.job||this.outputMix!==this.config.mix)return null;
  const id=this.outputMix===0?'B':this.outputMix===1?'A':null;
  return id&&!this.pending[id]&&this.decks.A&&this.decks.B?id:null;
 }
 cueStatus(){
  const saved=this.config.cue.prepared;
  return {status:this.cueBusy?'loading':this.cueError?'error':this.cueDeckScene?'ready':saved?'saved':'empty',
   name:saved?.name||'',availableDeck:this.cueDeck(),error:this.cueError};
 }
 suspendCue(){
  this.cueRevision++;this.cueBusy=false;this.cueError='';
  this.cueDeckScene?.renderer.dispose();this.cueDeckScene=null;
 }
 generateCue(restore=false){
  if(this.closed||this.config.flow.enabled||this.directed||this.restoring)return Promise.resolve(false);
  const cue=this.config.cue;
  if(restore&&!cue.prepared)return Promise.resolve(false);
  const recipe=structuredClone(restore?cue.prepared.recipe:cue.settings),ratio=restore?cue.prepared.ratio:this.ratio;
  if(!restore){
   cue.settings.step=(cue.settings.step+1)%1000000001;
   const current=this.decks[this.outputMix<.5?'A':'B']?.state.palette;
   if(current?.length)recipe.sourcePalette=[...current];
  }
  const ticket=++this.cueRevision;
  const cancelled=()=>this.closed||ticket!==this.cueRevision||this.config.flow.enabled||!!this.directed||!!this.restoring;
  this.cueBusy=true;this.cueError='';this.notify('cue');
  // Serialize preparations. Repeated key presses supersede a pending shader
  // compile instead of allocating a renderer for every press.
  this.cueTask=this.cueTask.then(async()=>{
   let prepared;
   try{
    if(cancelled())return false;
    const definition=manualFlowScene(recipe,ratio);
    prepared=await this.prepareScene(definition,cancelled);
    if(cancelled())return false;
    if(!prepared)throw Error('Anteprima interrotta. Riprova.');
    this.cueDeckScene?.renderer.dispose();this.cueDeckScene=prepared;
    cue.prepared={recipe,ratio,name:prepared.name};
    return true;
   }catch(error){if(!cancelled())this.cueError=error.message||'Anteprima non disponibile.';return false;}
   finally{
    if(prepared&&this.cueDeckScene!==prepared)prepared.renderer.dispose();
    if(!this.closed&&ticket===this.cueRevision){this.cueBusy=false;this.notify('cue');}
   }
  });
  return this.cueTask;
 }
 loadCue(id){
  const d=this.cueDeckScene;
  if(!d||this.cueBusy||!id||id!==this.cueDeck())return false;
  if(d.renderer.gl.isContextLost()){this.cueDeckScene=null;d.renderer.dispose();void this.generateCue(true);return false;}
  this.still.reset(id);this.installDeck(id,d);this.cueDeckScene=null;this.config.cue.prepared=null;this.cueError='';
  this.notify('ready',id);return true;
 }
 refresh(id){const d=this.decks[id];if(!d)return;this.still.reset(id,true);d.renderer.cancelCooperative();d.dirty=true;d.revision++;this.notify('change',id);}
 retimeDeck(id,previous){
  const d=this.decks[id],s=d.state;
  if(previous===s.duration||!usesFixedCadence(s))return;
  const ratio=previous/s.duration,closed=loopStatus(s).closed;
  const retime=phase=>closed?(phase*ratio)%(Math.PI*2):phase*ratio;
  d.phase=retime(d.phase);
  const f=this.config.flow;
  if(this.flow.single&&f.singleDeck===id&&Number.isFinite(f.originPhase))f.originPhase=retime(f.originPhase);
 }
 // Audition the actual slider on this deck. The temporary override belongs
 // to the open inspector, never to saved locks, audio routes or automation.
 audition(state,d){
  if(!d.audition?.size)return state;
  const frame={...state},motions={...state.motions};
  for(const [path,entry] of d.audition){
   if(motions[path]?.enabled)motions[path]={...motions[path],enabled:false};
   writeParameter(frame,entry,readParameter(d.state,path));
  }
  frame.motions=motions;
  return frame;
 }
 // Persist a manual gesture on this deck. Temporary LFO/sequence values bypass
 // this step and therefore never leak into a later cue or the saved project.
 commitParameter(id,path,previousDuration,hadFibres){
  const d=this.decks[id];
  if(path==='duration')this.retimeDeck(id,previousDuration);
  if(path.startsWith('ultra.'))this.rememberSimulation(id,d.state);
  // Only rebuild the large catalog when the available destinations change.
  if(hasFibres(d.state)!==hadFibres)d.catalog=parameterCatalog(d.state);
  this.refresh(id);
 }
 setParameter(id,path,value,listen=false){
  const d=this.decks[id];if(!d)return false;
  const entry=d.catalog.find(x=>x.path===path),previous=d.state.duration,hadFibres=hasFibres(d.state);
  if(!writeParameter(d.state,entry,value,path==='grainMotion'?animationPhase(d.state,d.phase):undefined))return false;
  if(listen&&entry.kind==='number'&&!path.includes('.')&&!path.startsWith('signal:')&&path!=='duration'){
   (d.audition??=new Map()).set(path,entry);
  }
  if(entry.kind==='color')activateEditedTint(d.state,path);
  this.commitParameter(id,path,previous,hadFibres);return true;
 }
 macro(index,value){
  const m=this.config.macros[index];if(!m)return;m.value=clamp(value);
  for(const route of m.routes){
   const d=this.decks[route.deck];if(!d)continue;
   const e=d.catalog.find(x=>x.path===route.path),previous=d.state.duration,hadFibres=hasFibres(d.state);
   if(!e||!this.applyRoute(d.state,e,route,m.value,e.path==='grainMotion'?animationPhase(d.state,d.phase):undefined))continue;
   this.commitParameter(route.deck,route.path,previous,hadFibres);
  }
  this.notify('macro',index);
 }
 readyForMix(id){return !!this.decks[id]&&!this.pending[id];}
 // Never increase the contribution of a deck that is being replaced.
 // Keep the other direction available, including an immediate safe cut.
 availableMix(value,from=this.config.mix){
  if(!this.decks.B)return 0;
  if(!this.decks.A)return 1;
  const to=clamp(value);
  return this.readyForMix(to>from?'B':'A')?to:from;
 }
 canMoveTo(value){
  if(value===this.availableMix(value))return true;
  const id=value>this.config.mix?'B':'A';
  this.notify('notice',id,'Attendi che la scena '+id+' sia pronta.');
  return false;
 }
 take(target){
  const needed=target>this.config.mix||target===1?'B':'A',deck=this.decks[needed];
  if(!this.canMoveTo(target)||!this.readyForMix(needed))return false;
  const warming=!(this.config.flow.enabled&&deck.cued)&&deck.playing&&!this.config.freeze&&(this.clock-(deck.lastDraw??-Infinity)>.15);
  if(warming)deck.dirty=true;
  this.job={from:this.config.mix,to:target,start:this.config.quantize?this.nextBeat():this.clock,seconds:transitionSeconds({...this.config,bpm:this.liveBpm||this.config.bpm}),curve:this.config.curve,ready:warming?{id:needed,after:deck.frames,until:this.clock+2}:null};
  this.notify('transition');return true;
 }
 mix(value){
  const to=clamp(value);
  if(!this.canMoveTo(to))return false;
  this.job=null;this.config.mix=to;this.notify('mix');return true;
 }
 toggle(id){const d=this.decks[id];if(d){this.still.reset(id,!d.playing&&d.timeVarying);d.playing=!d.playing;d.lastTime=this.clock;this.config.decks[id].playing=d.playing;this.notify('change',id);}}
 snapshot(){
  const saved=this.manual||this.restoring;
  const {flowMixStyle,singleScene,...config}=this.config;
  if(config.flow.mode==='single'){
   const id=config.flow.singleDeck;
   if(this.flow.manualBlending&&flowMixStyle){
    config.transition=flowMixStyle.id;
    config.recalledMix={style:flowMixStyle,force:config.flow.mixForce};
   }
   config.singleScene=this.flow.single&&this.decks[id]?this.deckSnapshot(id):this.flow.manualBlending?null:singleScene;
   if(config.flow.enabled&&!this.restoring)return structuredClone({...config,decks:{A:this.deckSnapshot('A'),B:this.deckSnapshot('B')}});
  }
  if(saved)return structuredClone({...config,...saved.settings,decks:saved.decks});
  return structuredClone({...config,decks:{A:this.deckSnapshot('A'),B:this.deckSnapshot('B')}});
 }
 useOutputWindow(output){
  if(this.closed)return;
  const next=output&&!output.closed?output:window;
  if(next===this.animationWindow)return;
  if(this.outputClosed)this.animationWindow.removeEventListener('pagehide',this.outputClosed);
  this.animationWindow.cancelAnimationFrame(this.raf);
  this.animationWindow=next;
  this.outputClosed=next===window?null:()=>this.useOutputWindow(null);
  if(this.outputClosed)next.addEventListener('pagehide',this.outputClosed,{once:true,signal:this.listeners.signal});
  this.raf=next.requestAnimationFrame(this.frame);
 }
 deckComplete(d){
  const r=d.renderer;
  if(!d.submitted||r.completionSync)return false;
  if(d.gridReads?.size){
   for(const surface of d.gridReads)surface.collectBounds();
   d.gridReads.clear();
  }
  const finish=d.finishDeck;
  if(!finish)return true;
  d.finishDeck=null;
  try{
   if(!finish())return true;
   r.fence();
   return false;
  }catch(e){d.submitted=false;d.dirty=true;throw e;}
 }
 observePressure(frameCost,dt,deckMs,completed){
  if(this.config.autoQuality&&(frameCost>65||dt>.08||deckMs>80))this.pressure=(this.pressure||0)+1;
  else if(completed||!this.config.autoQuality)this.pressure=0;
 }
 watchSolo(id,d){
  const image=d.lastImage,r=d.renderer;
  this.pacing.watchCompletion(d.drawBegan,r.gpuMilliseconds,now=>{
   // RAF, music or a bank swap may already have consumed this frame.
   if(this.closed||document.hidden||this.restoring||this.review||this.config.autoQuality||
      !this.config.flow.enabled||!this.flow.single||this.config.flow.singleDeck!==id||
      this.decks[id]!==d||!d.submitted||d.lastImage!==image||d.warming||d.finishDeck||
      r.lost||r.gl.isContextLost()||r.cooperativePreview?.busy)return true;
   r.pollCompletion();
   if(r.completionSync)return false;
   // This is a new image, never a repeated mix. tick still enforces the
   // output queue limit and samples the actual music and transport clocks.
   this.pacing.next=now;
   this.tick(now,true);
   return d.lastImage!==image||!d.submitted;
  },!r.completionSync);
 }
 tick(time,fromAudio=false){
  if(this.closed)return;
  if(this.animationWindow.closed)this.animationWindow=window;
  if(!fromAudio)this.raf=this.animationWindow.requestAnimationFrame(this.frame);
  if(this.review&&!this.review.hasAttribute('data-live-history'))return;
  // Audio callbacks may have advanced the clock since RAF was sampled.
  if(!Number.isFinite(time)||time<=this.last)return;
  // Keep GPU backpressure and presentation timing even with a fixed pixel budget.
  if(!this.config.autoQuality)this.scale=this.workload=1;
  // Native auto takes need the same fence polling as manual ones. Otherwise
  // a background link can queue many stale mixes before the driver responds.
  const live=this.config.flow.enabled;
  if(live&&!document.hidden){
   if(time<this.pacing.next){
    // Use spare refreshes on high-Hz monitors for the deferred effect pass.
    // Wait for the next presentation tick before touching the mixer again.
    if(!fromAudio)for(const d of Object.values(this.decks)){
     if(!d?.finishDeck||!d.submitted||d.renderer.gl.isContextLost())continue;
     try{d.renderer.pollCompletion();this.deckComplete(d);}
     catch(error){d.dirty=true;this.notify('error','',error.message);}
    }
    // On a high-refresh display a heavy bank may finish just after the
    // last mix. Publish the completed frame on this refresh instead of
    // idling until the next 60 Hz slot. Never queue a duplicate mix here.
    const bank=this.flow.single&&this.decks[this.config.flow.singleDeck];
    if(!bank?.submitted||fromAudio||bank.finishDeck||time-this.last<7||
       bank.renderer.gl.isContextLost()||bank.renderer.gpuMilliseconds<14)return;
    bank.renderer.pollCompletion();
    if(bank.renderer.completionSync)return;
    this.pacing.next=time;
   }
   if(!this.pacing.admit(time,this.mixer.saturated(),!this.config.autoQuality))return;
  }
  if(!this.last)this.last=time;const dt=Math.max(0,(time-this.last)/1000);this.last=time;
  if(document.hidden&&this.animationWindow===window){this.frameRate=null;this.idleGap=true;for(const d of Object.values(this.decks))if(d)d.lastTime=this.clock;return;}
  listenForStyle(this.flow.autoMusic&&autoStyle(this.config.flow.style)?this.config.flow.style:this.config.modulations?.some(m=>m.depth&&m.source==='voiced')?'auto':false);
  // A bounded simulation step must not shorten a recorded performance.
  // Time while the entire desk is hidden is intentionally excluded.
  const deltaTime=Math.min(dt,.25);
  if(!this.idleGap&&dt>deltaTime)this.recordOffset=(this.recordOffset||0)+dt-deltaTime;
  this.idleGap=false;
  this.clock+=deltaTime;const pulse=musicFrame()||(this.flow.autoMusic?this.localPulse?.read(deltaTime):null);
  this.musicBpm=this.config.externalClock||!Number.isFinite(pulse?.phase)||!Number.isFinite(pulse?.bpm)||pulse.bpm<30||pulse.bpm>300?0:pulse.bpm;
  const clock=musicClock(liveClock(this.config,this.beats,deltaTime),this.musicBpm?pulse:null,this.beats,deltaTime,this.config.externalClock);this.beats=clock.beats;this.liveBpm=clock.bpm;const start=performance.now();
  if(this.restoring||this.mixer.gl.isContextLost())return;
  this.phrasePulse=!this.config.externalClock&&(musicSettings.followSections||this.flow.autoMusic)&&pulse?.active?pulse:null;
  if(!document.hidden)this.flow.recordStall(dt);
  const travel=this.pacing.travel(deltaTime,!live||this.config.freeze||this.config.flow.paused||
   this.config.externalClock||!!pulse?.active||this.musicBpm>0);
  advanceMemory(this);this.flow.tick(travel,pulse);
  if(this.job?.ready){
   const {id,after,until}=this.job.ready;
   if(this.decks[id]?.frames>after||this.clock>=until){this.job.ready=null;this.job.start=!this.job.immediate&&(this.config.quantize||this.musicBpm&&this.config.flow.enabled)?this.nextBeat():this.clock;}
  }
  if(live&&this.mixMoving)paceTake(this.job,this.clock,deltaTime);
  if(this.mixMoving&&!this.job.ready){this.config.mix=transitionValue(this.job,this.clock);if(this.clock>=this.job.start+this.job.seconds){this.config.mix=this.job.to;this.job=null;this.notify('transition-end');}}
  this.audioLevels=pulse||this.audio?.read(deltaTime)||null;
  const single=this.flow.single;
  const mods=this.modulations(deltaTime),mix=single?this.config.mix:this.flow.manualBlending?this.availableMix(this.config.mix,this.outputMix):this.availableMix(this.config.mix+(mods.mix||0),this.outputMix),master=clamp(this.config.master+(mods.master||0));
  const fxGain=effectGain(this.config.flow);
  const output=this.overlays('output',mods);
  const outputFx=fxGain?flowFilters(output,fxGain):{};
  const contributes=id=>id==='A'?mix<1:mix>0;
  const onAir=id=>!!this.job||contributes(id);
  let completed=0,deckMs=0,passes=1,published=false;
  try{
   // Read the previous frame's thumbnail only before issuing this frame's
   // deck uploads, filters and full-size draw. A signalled fence alone
   // cannot prevent getBufferSubData from waiting on *subsequent* work.
   const f=this.config.flow;
   const inspectable=!!this.decks[mix<.5?'A':'B']&&f.enabled&&f.vision&&!f.holdEvolution&&!this.job&&!this.config.freeze&&!f.paused&&master>.2&&!this.config.blackout&&
    (!live||single||((!this.preparing||this.flow.phase==='loading'&&this.flow.progress<.46)&&!this.pressure&&dt<.05&&
     this.pacing.cost<37&&!(this.flow.phase==='ready'&&this.flow.progress>.48)));
   if(this.probe?.sync){
    const deck=this.decks[mix<.5?'A':'B'],eye=this.flow.vision,reads=eye.reads;
    if(!inspectable||this.probeDeck!==deck||this.clock-this.probeTime>.48)this.probe.owner=null;
    if(!live||!this.mixer.outputQueue?.length){
     if(this.probe.poll(this.clock,eye,this.flow.cycles,this.flow.scores.get(deck)?.recipe)&&f.intensity>0)this.flow.observe();
     if(eye.reads!==reads&&master>.9&&f.intensity>0&&f.lightDepth!==0&&(mix<.01||mix>.99))eye.expose(deck);
     if(!this.probe.sync)this.probeDeck=null;
    }
   }
   // Interleave expensive draws, never the mix itself. Every deck still
   // advances its phase and publishes completed frames at each tick.
   const pair=this.config.autoQuality&&this.config.flow.enabled&&(this.job||this.flow.manualBlending);
   const cost=id=>this.decks[id]?.renderer.gpuMilliseconds||0;
   // Alternating banks itself pushes delivery above 24 ms. Using the
   // resulting frame age as the sole gate can keep a cheap pair at half
   // rate forever. Let GPU and submission cost admit both again.
   const gpuPair=cost('A')+cost('B');
   const stagger=pair&&(time<this.pacing.reserveUntil||this.pressure>0||this.stats.ms>12||
    gpuPair>16||(!gpuPair&&this.pacing.cost>32)||dt>.035);
   const priority=this.job?.ready?.id||this.drawFirst;
   let submitted=false,afterOutput=null;
   for(const id of pair&&priority==='B'?['B','A']:['A','B']){
    const d=this.decks[id];if(!d)continue;const r=d.renderer;
    if(single&&id!==this.config.flow.singleDeck){
     // Drain an outstanding draw once. The second bank is never rendered in solo.
     if(d.submitted){r.pollCompletion();if(this.deckComplete(d))d.submitted=false;}
     d.lastTime=this.clock;continue;
    }
    // The journey is being drawn ahead of the show (warmJourney). Its time stands still meanwhile.
    if(r.lost||r.gl.isContextLost()||d.broken){
     this.recoverBank(id,d);continue;
    }
    const expected=onAir(id)&&this.config.flow.enabled&&!d.warming&&!document.hidden&&!this.config.freeze&&!this.config.flow.paused&&
     !this.config.blackout&&this.config.flow.intensity>0&&(d.dirty||d.submitted||single);
    if(!expected||d.watchFrames!==d.frames){d.watchFrames=d.frames;d.watchAt=time;}
    if(d.warming){d.lastTime=this.clock;continue;}
    if((d.fxGain??1)!==fxGain)d.dirty=true;
    if(single&&(this.config.flow.paused||this.config.freeze)&&!d.submitted&&!d.dirty){d.lastTime=this.clock;continue;}
    r.pollCompletion();
    if(!r.completionSync&&d.submitted)r.pollGpuTime();
    // On costly material passes, keep the last complete frame on air while
    // the GPU is busy. Never upload an intermediate image without its effects.
    const completedDeck=this.deckComplete(d);
    // Poll before declaring a stall. A long first draw may already have
    // completed while ANGLE was busy. Rebuilding the context then would
    // throw out a valid image and compile the entire bank again.
    if(!completedDeck&&expected&&time-(d.watchAt??=time)>(d.linking?60000:8500)&&!this.pending[id]){
     d.watchAt=time;this.recoverBank(id,d);
    }
    if(completedDeck&&id===(mix<.5?'A':'B'))published=true;
    if(this.config.flow.enabled&&onAir(id)&&!f.holdEvolution&&!f.paused&&!this.config.freeze&&!d.warming&&!this.performanceTake.session){
     d.gestureCost??=new FlowCost();
     d.gestureCost.departing=this.job&&!this.flow.sceneHeld&&!this.flow.manualBlending&&
      (id==='A'?this.job.to===1:this.job.to===0)?d.lastScene:null;
     d.gestureCost.advance(dt);
     if(completedDeck&&!d.linking&&!d.wasStandIn&&!d.cueSent&&d.playing)d.gestureCost.sample(time,d.flowSource,d.lastScene);
    }else d.gestureCost?.reset();
    if(completedDeck&&onAir(id)&&d.drawBegan!=null){
     const elapsed=performance.now()-d.drawBegan;
     if(elapsed>deckMs){deckMs=elapsed;passes=d.drawPasses||1;}
    }
    if(completedDeck){d.presented=d.lastScene;d.presentedPhase=d.lastPhase;d.presentedImage=d.lastImage;d.presentedDynamics=r.dynamicsFrame;this.mixer.upload(id==='A'?0:1,d.canvas);d.submitted=false;if(d.cueSent){
      d.cueSent=false;
      d.cueFrames=(d.cueFrames||0)+1;
      const latency=performance.now()-d.drawBegan;
      const staged=d.generated&&this.config.autoQuality&&!this.flow.single&&(this.flow.cycles>0||this.flow.bank.status==='ready');
      // The first full-size pass can trigger a deferred pipeline build.
      // Let the driver finish it before starting a live crossfade.
      d.cued=!staged||r.feedbackFinishing?.previous!=null||d.cueFrames>=4||d.cueFrames>=2&&latency<80;
      if(staged&&!this.job&&this.pacing.cue(this,d,time))d.cued=false;
      if(staged&&latency>85)d.settleUntil=this.clock+.25;
      if(staged&&!this.flow.cycles&&d.cued)d.settleUntil=Math.max(d.settleUntil||0,this.clock+.17);
     }d.frames++;completed++;this.notify('frame',id);}
    const job=d.mutation,index=id==='A'?0:1;
    if(job?.waiting?.length&&!r.completionSync){
     if(this.clock-job.requested>110){d.mutation=null;this.notify('notice',id,'Variante non pronta. La scena corrente è ancora disponibile.');}
     else if(r.prepare(job.waiting[0],d.phase,{preview:true,quality:'fast',steadyFields:true,dynamicsFrame:r.dynamicsFrame})){
      job.waiting.shift();
      if(!job.waiting.length){
       const delayed=this.clock-job.requested>.35&&onAir(id)&&!job.numbers.some(([k])=>k==='sceneGrains');
       if(delayed){
        // Keep the last finished frame on air until the new variant is ready.
        this.mixer.upload(index+2,d.canvas);this.mixer.variantMix[index]=0;
        this.mutationPosition(id,1,false);job.position=0;job.fallback=true;job.after=d.frames;
       }else job.start=this.config.quantize?this.nextBeat():this.clock;
      }
     }
    }
    if(job?.fallback&&d.frames>job.after&&job.start===Infinity)job.start=this.config.quantize?this.nextBeat():this.clock;
    if(job&&Number.isFinite(job.start)&&this.clock>=job.start){
     const x=clamp((this.clock-job.start)/job.seconds),t=x*x*(3-2*x);
     if(job.fallback){job.position=t;this.mixer.variantMix[index]=clamp(t+(mods['variant.'+id]||0));}
     else this.mutationPosition(id,t,false);
     if(x>=1){job.start=Infinity;job.fallback=false;this.mixer.variantMix[index]=1;}
    }
    const observed={},modulated=this.modulatedDeck(id,d,mods,observed);
    const deckPulse=this.flow.audioPulse(d,id,this.config.freeze?null:pulse,deltaTime);
    const react=!!deckPulse?.active;
    if(react||d.musicMoving)d.dirty=true;
    d.musicMoving=react;
    const delta=this.clock-d.lastTime;d.lastTime=this.clock;
    const visible=onAir(id)||id==='B'&&this.config.previewB;
    const overlay=this.overlays(id,mods);
    const inputSignature=JSON.stringify(Object.assign(observed,overlay));
    const inputChanged=inputSignature!==(d.inputSignature||'{}');
    if(inputChanged){
     // Continuously changing live input already guarantees a new image.
     // Inspect the underlying tracks once, after the control settles.
     d.timeVarying=true;d.motionRevision=-1;
    }else if(d.motionRevision!==d.revision){
     d.timeVarying=hasMotion({...modulated,...overlay});d.motionRevision=d.revision;
    }
    d.inputSignature=inputSignature;
    if(inputChanged)d.dirty=true;
    const hasFeedback=fxGain>0&&(!!r.feedbackFinishing?.previous||(
     (overlay.finishFeedback||d.state.finishEnabled!==false&&!d.state.finishCompare&&d.state.finishFeedback)&&
     (overlay.finishFeedbackMix??d.state.finishFeedbackMix)>0));
    const advances=d.playing&&!this.config.freeze&&!(single&&this.config.flow.paused)&&(!this.config.flow.enabled||visible);
    if(advances){
     d.phase+=Math.min(live?travel:delta,modulated.dynAmount>0?.1:.25)*(modulated.speed??1)*(deckPulse?.rate??1)
      *(this.config.flow.enabled&&!d.state.controlLocks?.includes('speed')?(this.flow.journey?.animationRate??1):1)/Math.max(.001,modulated.duration||12)*Math.PI*2;
     const movement=modulated.ultra??this.config.ultraBanks?.[id];
     if(d.timeVarying||hasFeedback||movement?.enabled&&movement.mix>0&&(movement.freeze==null||d.renderer?.ultra?.pending))d.dirty=true;
    }
    // A frozen target may still be preparing over several GPU submissions.
    if(r.ultra?.pending&&visible)d.dirty=true;
    // Spend the tail of the hold rendering one full-size incoming frame.
    // The hidden deck keeps its entry phase until the take.
    const cue=!visible&&this.config.flow.enabled&&this.flow.phase==='ready'&&
     this.flow.destination===id&&this.flow.progress>=.52&&!d.cued&&!this.config.flow.paused;
    const cameraDepth=cue?d.entryDepth:this.flow.cameraDepth(d);
    const activeMutation=job?.waiting?.length||job?.fallback||Number.isFinite(job?.start);
    const inOutput=contributes(id)||id==='B'&&this.config.previewB;
    const progression=d.loopResolution??=new LoopResolution();
    const headroom=live&&(this.job||this.flow.phase==='ready'&&this.flow.progress>=.55);
    const stableLoop=!single&&!headroom&&this.config.autoQuality&&stillRefinementEnabled()&&this.scale>=1&&this.workload>=1&&inOutput&&advances&&(d.timeVarying||react)&&
      !activeMutation&&(!inputChanged||this.config.flow.enabled)&&!hasFeedback&&!this.mixMoving&&!this.pending[id]&&!outputFx.finishFeedback&&cameraDepth===d.drawCameraDepth;
    if(headroom||!this.config.autoQuality||!stillRefinementEnabled()||this.scale<1||this.workload<1)progression.reset();
    else if(completedDeck&&inOutput){
     const ms=Math.max(this.stats.ms||0,r.gpuMilliseconds||0,(this.clock-d.lastDraw)*520);
     progression.update([this.config.resolution,d.ratio].join('/'),time,ms,22,stableLoop);
    }
    // A ray-marched bank can still take hundreds of ms at the mixer floor.
    // Budget that bank alone. Pausing and exact renders bypass this limit.
    const maxBankHeight=liveBankHeight(d,this.config.autoQuality&&advances&&
       (d.timeVarying||single||react||modulated.ultra?.enabled),completedDeck,time);
    const h=Math.min(maxBankHeight,Math.max(144,Math.round(this.config.resolution*this.scale*progression.gain)),Math.floor(2048*progression.gain/Math.max(1,d.ratio)),Math.floor(Math.sqrt(8388608/d.ratio))),w=Math.round(h*d.ratio);
    const still=inOutput&&!this.pending[id]&&!this.mixMoving&&!this.config.blackout&&!outputFx.finishFeedback&&!activeMutation&&
      !hasFeedback&&!(advances&&d.timeVarying)&&cameraDepth===d.drawCameraDepth&&
      !r.completionSync&&!d.dirty&&!d.submitted&&d.canvas.width===w&&d.canvas.height===h;
    this.still.observe(id,still,w,h);
    if(r.completionSync)continue;
    if(!visible&&!cue&&d.revision===d.drawRevision&&(!d.cued||d.fxGain===fxGain))continue;
    if(cue)d.dirty=true;
    if(cameraDepth!==d.drawCameraDepth)d.dirty=true;
    if(!d.dirty&&d.canvas.width===w&&d.canvas.height===h)continue;
    if(submitted&&pair&&(stagger||performance.now()-start>10))continue;
    if(this.preparing&&!pair&&this.config.flow.enabled&&this.config.autoQuality&&
      (cost(id)>10||this.pressure>0)&&this.clock-d.lastDraw<.016)continue;
    const opts={preview:true,quality:'fast',alphaPreview:this.config.alphaOutput,liveDynamics:true,retainFields:true,steadyFields:true,frameInterval:Math.min(deltaTime,.067),liveBotany:this.config.flow.enabled&&(single||!!d.generated&&this.config.autoQuality),geometryBudget:this.workload};
    opts.reuseLivePlan=live;
    if(live||react)opts.webRest=d.state;
    if(opts.liveBotany)opts.performancePlant=!!d.generated;
    if(advances&&d.liveBudget?.rays)opts.rayBudget=d.liveBudget.rays;
    if(live&&advances&&d.generated&&!this.performanceTake.session&&!this.config.flow.paused)
     opts.queueBounds=surface=>(d.gridReads??=new Set()).add(surface);
    const soundState=musicScene({...modulated,...overlay,ultra:modulated.ultra??this.config.ultraBanks?.[id]},react?deckPulse:null,false,id);
    d.flowSource=soundState;
    let renderState=this.config.flow.enabled?this.flow.renderState(soundState,d):soundState;
    renderState=liveBackdrop(flowFilters(renderState,fxGain,d.phase),this.config.flow);
    if(d.audition?.size)renderState=this.audition(renderState,d);
    const colony=renderState.ultra??soundState.ultra??this.config.ultraBanks?.[id]??d.state.ultra;if(colony)renderState={...renderState,ultra:colony,_ultraAudio:soundState._ultraAudio};
    // Only split the first allocation of a graph. A warmed graph can
    // finish in the same submission, avoiding a second display interval.
    if(renderState.imageGraph?.enabled&&renderState.imageGraph.output!=='scene'&&
       (!live||r.imageGraphPass?.width!==w||r.imageGraphPass?.height!==h)){
     opts.deferDeckFinish=fn=>{d.finishDeck=fn;};
    }
    if(cameraDepth!=null){
     renderState.flowCameraDepth=cameraDepth;
     renderState.flowCameraOrigin=this.flow.camera.routes.get(d)?.manualOrigin;
    }
    opts.gardenChanged=()=>{d.dirty=true};
    // A bank whose time advances is redrawn at once: it may keep recent bounds.
    opts.liveBounds=advances;
    d.linking=!r.prepare(renderState,d.phase,opts);
    if(d.linking){
     // Switching the effect on mid-performance must never freeze the last
     // frame. Keep the current lights, camera and trajectory on the hot path.
     let waiting;
     const readyScene=d.presented||d.lastScene||d.state;
     if(live&&readyScene){
      // Stand-ins read completed buffers without replacing a pending garden job.
      waiting={...liveBackdrop(readyScene,this.config.flow)};opts.standIn=true;
      for(const k of ['stretchX','stretchY','stretchZ','rotateX','rotateY','rotateZ','scale','positionX','positionY','palette','gradientAngle','gradientOffset','gradientScale','environmentAngle','environmentPower','exposure','roughness','metal','gloss']){
       waiting[k]=renderState[k];
      }
      // Keep moving in the already compiled family while a new one builds.
      for(const k of ['deform','twist','waves','pWarp','pVortex','pOrganic','pTravel','structWeaveTension','bioScale','bioFlex','bioTurn','botStemLength','botBranchBend']){
       if(waiting[k]&&Number.isFinite(renderState[k])&&renderState[k])waiting[k]=renderState[k];
      }
      if(waiting._musicShell&&renderState._musicShell)waiting._musicShell=renderState._musicShell;
      if(waiting._flowProfile&&renderState._flowProfile)waiting._flowProfile=renderState._flowProfile;
     }else if(renderState._matrixMotion){
      waiting={...renderState,_matrixMotion:false};
      for(const k in soundState)if(k.startsWith('pVolume'))waiting[k]=soundState[k];
     }else continue;
     if(!r.prepare(waiting,d.phase,opts)){
      if(!live||!readyScene)continue;
      // Even a material or palette edit can change the shader signature.
      // Keep the last compiled inputs and move its camera and axes only.
      waiting={...liveBackdrop(readyScene,this.config.flow)};
      for(const k of ['rotateX','rotateY','rotateZ','scale','positionX','positionY','stretchX','stretchY','stretchZ']){
       if(Number.isFinite(renderState[k]))waiting[k]=renderState[k];
      }
      if(!r.prepare(waiting,d.phase,opts))continue;
     }
     renderState=waiting;
    }
    // A single GL canvas has ordered writes. Queue its upload before the
    // next render and let mixer.saturated() cap in-flight compositions at
    // two. Keep the explicit per-deck fence for split jobs, captures,
    // deferred effects and readbacks which require CPU-visible results.
    opts.fenceAtMixer=live&&single&&!this.config.autoQuality&&!this.performanceTake.session&&
     !this.job&&!d.mutation&&!opts.deferDeckFinish&&!opts.queueBounds&&!d.gridReads?.size&&
     !r.cooperativePreview?.busy&&!this.restoring;
    d.drawPasses=opts.deferDeckFinish?2:1;
    const submit=()=>{
     const began=performance.now();
     if(r.draw(renderState,d.phase,w,h,opts)){
      d.linking=false;d.wasStandIn=!!opts.standIn;d.fxGain=fxGain;d.cueSent=cue;submitted=true;this.drawFirst=id==='A'?'B':'A';d.drawBegan=began;
      d.lastImage={n:(d.lastImage?.n||0)+1,w,h,dt:opts.frameInterval,plant:!!opts.liveBotany,budget:opts.geometryBudget};
      d.lastScene=renderState;d.lastPhase=d.phase;d.lastDraw=this.clock;d.submitted=true;d.dirty=false;d.drawRevision=d.revision;d.drawCameraDepth=cameraDepth;
      if(live&&single&&!this.config.autoQuality&&!this.performanceTake.session&&!d.finishDeck)this.watchSolo(id,d);
     }
    };
    // Submit output first on the expensive solo path. A long ray march
    // must not sit in front of the already-rendered image in the GPU queue.
    if(live&&single&&completedDeck&&r.gpuMilliseconds>14&&!this.performanceTake.session)afterOutput=submit;
    else submit();
   }
   if(!this.preparing)this.still.start();
   const h=Math.min(this.config.resolution,Math.floor(4096/this.ratio),Math.floor(Math.sqrt(8388608/this.ratio)));
   this.outputMix=mix;
   const bDesaturation=clamp(this.config.bDesaturation+(mods.bDesaturation||0));
   const bSignal=clamp(this.config.bSignal+2*(mods.bSignal||0),-1,1);
   const quickPulse=this.flow.autoMusic?null:pulse;
   const mixState={...this.config,flowSignal:this.flow.autoMusic&&pulse?.active?pulse:null,musicZoom:quickPulse?.zoom||0,musicLight:quickPulse?.light||0,musicHue:quickPulse?.hue||0,mix,master,bDesaturation,bSignal,blackout:this.config.blackout||this.config.strobe&&this.clock%.5>=.25,impact:Math.max(0,(this.impactUntil-this.clock||0)*3)*.29,flash:Math.max(0,(this.flashUntil-this.clock||0)*3)*.65};
   this.bColor={dose:bDesaturation,signal:bSignal,amount:bDesaturationAmount(mixState)};
   this.mixer.draw(mixState,Math.round(h*this.ratio),h,outputFx,this.clock,dt);this.stats.frames++;this.mixer.canvas.dataset.frame=String(this.stats.frames);
   if(!this.restoring)this.performanceTake.session?.prime(this.decks,this.mixer);
   if(!this.restoring)this.performanceTake.sample(this.clock+(this.recordOffset||0),this.decks,mixState,outputFx,this.mixer.variantMix,{clock:this.clock,w:this.mixer.canvas.width,h:this.mixer.canvas.height,dt});
   if(!this.config.freeze&&!this.restoring&&!(f.enabled&&f.paused))
    this.liveTake.sample(this.performanceTake.historyTime,this.decks[mix<.5?'A':'B']);
   if(inspectable&&!this.probe?.sync&&!mixState.blackout&&!(mixState.flash||mixState.impact)){
    this.probe??=new FlowProbe(this.mixer.gl);
    this.probe.poll(this.clock,this.flow.vision,this.flow.cycles);
    if(this.probe.sync){this.probeDeck=this.decks[mix<.5?'A':'B'];this.probeTime=this.clock;}
   }
   if(live)this.mixer.markOutput();
   afterOutput?.();
   this.notify('monitor');
   const frameCost=performance.now()-start;
   this.stats.ms=this.stats.ms*.95+frameCost*.05;
   // RAF times can precede a slow draw. Sample after both scene upload
   // and mixer draw so their visible delay is assigned to this frame.
   const delivered=performance.now();
   const rate=this.frameRate??={start:delivered,output:0,scene:0};
   rate.output++;
   if(!live||this.config.freeze||f.paused||this.config.blackout)rate.previous=0;
   if(published){
    rate.scene++;
    if(rate.previous)rate.gap=Math.max(rate.gap||0,delivered-rate.previous);
    if(live&&!this.config.freeze&&!f.paused&&!this.config.blackout)rate.previous=delivered;
   }
   if(delivered-rate.start>=1000){
    const hz=1000/(delivered-rate.start);
    this.stats.outputFps=rate.output*hz;this.stats.sourceFps=rate.scene*hz;
    this.stats.sceneGapMs=Math.round(rate.gap||0);
    rate.start=delivered;rate.output=rate.scene=rate.gap=0;
   }
   this.stats.fps=this.stats.fps*.95+(dt>0?Math.min(240,1/dt):60)*.05;
   // Do not wait several 1.8 s intervals when a live scene exceeds its
   // budget by an order of magnitude. Discount isolated startup hiccups.
   this.observePressure(frameCost,dt,deckMs,completed);
   if(live){
    const subject=this.decks[mix<.5?'A':'B'];
    this.pacing.delivery(time,subject,!!subject?.playing&&!this.config.freeze&&!this.config.flow.paused&&
     !this.config.blackout&&this.config.flow.intensity>0&&!this.review,published);
    if(completed||frameCost>35||dt>.04)this.pacing.sample(time,dt,frameCost,deckMs,passes,this.pressure);
    if(this.config.autoQuality)this.pacing.adjust(this,time,completed);
    if(time-this.lastAdapt>350){this.lastAdapt=time;this.notify('stats');}
   }else if(this.config.autoQuality&&this.pressure>=3&&time-this.lastAdapt>350){
    this.workload=Math.min(this.workload,.5);
    this.scale=Math.max(.38,this.scale*.79);
    this.pressure=0;this.lastAdapt=time;
    for(const d of Object.values(this.decks))if(d)d.dirty=true;
   }else if(time-this.lastAdapt>((this.scale<1||this.workload<1)&&!this.mixMoving&&this.pressure===0?215:360)&&(completed||!this.config.autoQuality)){
    const times=Object.entries(this.decks).filter(([id,d])=>d&&onAir(id)&&this.clock-(d.lastDraw||0)<2).map(([,d])=>d.renderer.gpuMilliseconds||0),cost=Math.max(this.stats.ms,times.reduce((a,b)=>a+b,0));
    if(this.config.autoQuality&&cost>28&&++this.slowWindows>=2){if(this.workload>.5)this.workload*=.75;else this.scale=Math.max(.38,this.scale*.84);for(const d of Object.values(this.decks))if(d)d.dirty=true;}
    else if(this.config.autoQuality&&cost<16&&(this.scale<1||this.workload<1)){this.scale=Math.min(1,this.scale*1.26);this.workload=Math.min(1,this.workload*1.28);for(const d of Object.values(this.decks))if(d)d.dirty=true;}
    else if(!this.config.autoQuality&&(this.scale!==1||this.workload!==1)){this.scale=this.workload=1;for(const d of Object.values(this.decks))if(d)d.dirty=true;}
    if(cost<=28||this.slowWindows>=2)this.slowWindows=0;
    this.lastAdapt=time;this.notify('stats');
   }
  }catch(e){
   const message=e.message||'Rendering momentaneamente sospeso.';
   if(/Composizione dei livelli|framebuffer|contesto grafico/i.test(message)){
    for(const id of ['A','B'])if(onAir(id)&&this.decks[id])this.decks[id].broken=true;
   }
   if(this.lastRenderError!==message){this.lastRenderError=message;this.notify('error','',message);}
  }
 }
 dispose(defer=false){
  if(this.closed)return;
  this.closed=true;this.randomStandby.drop();clearInterval(this.watch);this.pacing.cancelCompletion();this.cueRevision++;
  this.generation.A++;this.generation.B++;
  this.animationWindow.cancelAnimationFrame(this.raf);this.listeners.abort();this.unfollowMusic?.();
  this.stopAudio();listenForStyle(false);this.review?.close();this.flow.bank.close();
  const resources=new Set([this.standby,this.cueDeckScene?.renderer,this.probe,this.still,this.mixer]);
  for(const id of ['A','B']){
   resources.add(this.decks[id]?.renderer);resources.add(this.manualDecks?.[id]?.renderer);
  }
  this.manualDecks=null;this.standby=null;this.cueDeckScene=null;
  // Deleting an in-flight program can force ANGLE to finish compilation.
  // Stop input and audio now. Retire the detached contexts one per idle task.
  const retire=()=>{
   for(const resource of resources){
    resources.delete(resource);if(!resource)continue;
    if(resource===this.still)resource.release();else resource.dispose();
    if(defer&&resources.size){schedule();return}
   }
  };
  const schedule=()=>window.requestIdleCallback?requestIdleCallback(retire,{timeout:850}):setTimeout(retire,90);
  if(defer)setTimeout(schedule,320);else retire();
 }
}

// Exact stills, pauses and exports keep the full 1800 steps.
const LIVE_NETWORK_RAY_STEPS=900;

// Work in pixels for portrait and landscape scenes alike. Two consecutive
// measurements are needed to change the budget after a shader compilation.
export function liveBankHeight(deck,active,completed,now){
 if(!active){deck.liveBudget=null;return Infinity;}
 const ratio=Math.max(.1,deck.ratio||1);
 const minimum=Math.ceil(160/Math.sqrt(ratio));
 const network=deck.state.structWeave>0&&deck.state.structWeaveBranching>0;
 // Below about 400 x 225 the cost of a woven bank no longer follows its
 // pixels: the longest ray sets it. Bound that ray while the bank is live.
 const budget=deck.liveBudget??={height:network?Math.ceil(192/Math.sqrt(ratio)):Infinity,rays:network?LIVE_NETWORK_RAY_STEPS:0,slow:0,quick:0,until:0};
 if(!network)budget.rays=0;
 else if(!budget.rays)budget.rays=LIVE_NETWORK_RAY_STEPS;
 if(!completed||now<budget.until)return budget.height;
 const h=deck.presentedImage?.h||deck.canvas.height;
 const r=deck.renderer,query=r.gpuSample;
 const ms=query&&query!==budget.query&&r.gpuMilliseconds>0?r.gpuMilliseconds:
   !r.timerExtension&&deck.drawBegan!=null?performance.now()-deck.drawBegan:0;
 budget.query=query;
 if(!h||!ms)return budget.height;
 budget.slow=ms>46?budget.slow+1:0;
 budget.quick=ms<18?budget.quick+1:0;
 if(budget.slow>=2){
  if(network&&budget.rays>480)budget.rays=Math.max(480,Math.round(budget.rays*.68));
  else budget.height=Math.min(budget.height,Math.max(minimum,Math.round(h*Math.sqrt(24/ms))));
  budget.slow=0;budget.until=now+350;
 }else if(budget.quick>=9&&Number.isFinite(budget.height)){
  if(network&&budget.rays<1800&&h>minimum*1.35)budget.rays=Math.min(1800,Math.ceil(budget.rays*1.4));
  else budget.height=h+2<budget.height?Infinity:Math.ceil(h*1.18);
  budget.quick=0;budget.until=now+220;
 }
 return budget.height;
}
