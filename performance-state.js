// Memories contain continuous performance controls, never project geometry.
const unit=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
export function cleanMemory(value,config){
 if(!Array.isArray(value?.macros)||value.macros.length!==8)return null;
 const fx={};
 for(const [bus,values] of Object.entries(config.liveFx)){
  fx[bus]={};
  for(const key of Object.keys(values))fx[bus][key]=unit(value.fx?.[bus]?.[key]);
 }
 return {macros:value.macros.map(unit),fx};
}
export function readPerformance(c){
 return cleanMemory({macros:c.macros.map(m=>m.value),fx:c.liveFx},c);
}
export function recallMemory(e,i){
 const c=e.config,to=c.memories[i];
 if(!to||c.flow.enabled||e.directed)return false;
 const start=c.quantize?Math.ceil(e.beats):e.beats;
 e.memory={start,from:readPerformance(c),to,duration:c.memoryBeats};
 return true;
}
export function advanceMemory(e){
 const job=e.memory;
 if(!job)return;
 const c=e.config;
 if(c.flow.enabled||e.directed){e.memory=null;return;}
 if(e.beats<job.start)return;
 const t=job.duration?unit((e.beats-job.start)/job.duration):1;
 const blend=(a,b)=>a+(b-a)*t*t*(3-2*t);
 job.to.macros.forEach((v,i)=>{
  if(c.memoryLocks[i]||v===job.from.macros[i])return;
  e.macro(i,blend(job.from.macros[i],v));
 });
 if(!c.memoryLocks[8])for(const [bus,fx] of Object.entries(job.to.fx)){
  let dirty=false;
  for(const [key,v] of Object.entries(fx)){
   if(job.from.fx[bus][key]===v)continue;
   c.liveFx[bus][key]=blend(job.from.fx[bus][key],v);dirty=true;
  }
  if(dirty&&bus!=='output')e.refresh(bus);
 }
 if(t>=1){e.memory=null;e.notify('change');}
}
export const tdSources=Array.from({length:16},(_,i)=>['td'+(i+1),'TD · Ingresso '+(i+1)]).concat([['tdBeat','TD · Battito'],['tdLow','TD · Bassi'],['tdMid','TD · Medi'],['tdHigh','TD · Alti'],['tdPhase','TD · Fase'],['tdTempo','TD · BPM (30–300)']]);
const inputs=new Map();
export function resetSignals(){inputs.clear();}
export function updateSignals(values){
 const t=performance.now();
 for(const [name] of tdSources){
  const v=values?.[name];if(!Number.isFinite(v))continue;
  inputs.set(name,{time:t,value:unit(name==='tdTempo'?(v-30)/270:v)});
 }
}
export function liveSignal(m){
 const input=inputs.get(m.source);
 if(!input||performance.now()-input.time>600&&!m.hold)return null;
 const x=input.value,t=m.smooth?x*x*(3-2*x):x;
 return (m.low??0)+((m.high??1)-(m.low??0))*t;
}

// Never rewind a running sequencer. Slew toward the projected phase and
// revert to the local BPM if the link stops receiving clock samples.
export function liveClock(c,beats,dt,now=performance.now()){
 const tempo=inputs.get('tdTempo'),phase=inputs.get('tdPhase');
 if(!c.externalClock||!tempo||now-tempo.time>600)return {bpm:c.bpm,beats:beats+dt*c.bpm/60};
 const bpm=tempo.value*270+30,delta=dt*bpm/60;
 let correction=0;
 if(phase&&now-phase.time<=600){
  const offset=phase.value+(now-phase.time)*bpm/60000-(beats+delta);
  correction=Math.max(-delta*.4,Math.min(delta*.4,(offset-Math.round(offset))*Math.min(1,dt*7)));
 }
 return {bpm,beats:beats+delta+correction};
}
