// These two oscillators drive all their destinations from the same clock.
// Old projects stored frequency on the connections and had no source bypass.
export const LIVE_LFOS = [
 {source:'sine', name:'LFO 1', shape:'Seno', rate:.25, target:'fx.output.rgb'},
 {source:'triangle', name:'LFO 2', shape:'Triangolo', rate:.5, target:'fx.output.warp'}
];
export const LFO_RATE = [.03,4];
export const SEQ_DIVISIONS = [1,2,4,8];
const bounded=(n,f,min,max)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):f;

export function normalizeLfos(raw, routes){
 return Object.fromEntries(LIVE_LFOS.map(spec=>{
  const saved=raw?.[spec.source], legacy=routes.find(route=>route.source===spec.source);
  return [spec.source,{
   enabled:typeof saved?.enabled==='boolean'?saved.enabled:!!legacy,
   rate:bounded(saved?.rate,legacy?.rate??spec.rate,...LFO_RATE),
   depth:bounded(saved?.depth,1,0,1)
  }];
 }));
}

function connectDefault(config,spec){
 config.modulations.push({source:spec.source,target:spec.target,depth:1,rate:config.lfos[spec.source].rate});
}

export function seedLivePatches(config){
 for(const spec of LIVE_LFOS)connectDefault(config,spec);
 config.sequence.steps=[true,false,false,false,false,false,true,false,true,false,false,false,false,false,true,false];
}

export function setLfoControl(config,spec,field,value){
 const settings=config.lfos[spec.source];
 if(field==='enabled'){
  settings.enabled=value>=.5;
  if(settings.enabled&&!config.modulations.some(route=>route.source===spec.source)){
   connectDefault(config,spec);
   return true;
  }
 }else if(field==='rate'){
  settings.rate=LFO_RATE[0]+value*(LFO_RATE[1]-LFO_RATE[0]);
  for(const route of config.modulations)if(route.source===spec.source)route.rate=settings.rate;
 }else settings.depth=value;
 return false;
}

export function lfoWave(source,turns){
 const phase=turns-Math.floor(turns);
 return source==='triangle'?1-4*Math.abs(phase-.5):Math.sin(phase*Math.PI*2);
}

// Flow owns the crossfade and generates new decks. Live gestures can still
// treat the finished images while Flow prepares and mixes them.
export function flowControlAllowed(key){
 return key.startsWith('flow.')||directorOverlayControl(key);
}

export function directorOverlayControl(key){
 return key.startsWith('fx.')||key.startsWith('lfo.')||
  key.startsWith('step:')||key.startsWith('sequence.')||
  ['master','blackout','sequence','invert','impact','flash','strobe','freeze','rewind','bpm'].includes(key);
}

export function flowModulationAllowed(target){
 return target==='master'||target.startsWith('fx.');
}
