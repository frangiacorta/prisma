// These two oscillators drive all their destinations from the same clock.
// Old projects stored frequency on the connections and had no source bypass.
export const LIVE_LFOS = [
 {source:'sine', name:'LFO 1', shape:'Seno', rate:.25, target:'fx.output.rgb'},
 {source:'triangle', name:'LFO 2', shape:'Triangolo', rate:.5, target:'fx.output.warp'}
];
export const LFO_RATE = [.03,4];
export const SEQ_DIVISIONS = [1,2,4,8];
export const RHYTHM_NAME = 'Ritmo base';
const RHYTHM_TRACKS = [
 {target:'fx.output.glitch', depth:.65, hits:[1,7,9,15]},
 {target:'fx.output.mosaic', depth:.35, hits:[5,13]},
 {target:'fx.output.edge', depth:.28, hits:[4,8,12,16]}
];
const SEQ_LENGTH = 16;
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

export function normalizeSequence(saved, isTarget, destination=value=>value){
 const track=(raw,fallback)=>{
  const target=destination(raw?.target);
  return {
   target:isTarget(target)?target:fallback.target,
   depth:bounded(raw?.depth,fallback.depth,0,1),
   muted:raw?.muted===true,
   steps:Array.from({length:SEQ_LENGTH},(_,i)=>raw?.steps?.[i]===true)
  };
 };
 return {
  ...track(saved,RHYTHM_TRACKS[0]),
  enabled:saved?.enabled===true,
  division:SEQ_DIVISIONS.includes(saved?.division)?saved.division:4,
  tracks:RHYTHM_TRACKS.slice(1).map((fallback,i)=>track(saved?.tracks?.[i],fallback))
 };
}

export function sequenceTracks(sequence){
 return [sequence,...sequence.tracks];
}

export function mappedSequenceControl(sequence,key){
 if(key==='sequence')return {track:sequence,field:'enabled'};
 if(key==='sequence.division')return {track:sequence,field:'division'};
 if(key==='sequence.depth')return {track:sequence,field:'depth'};
 const legacy=/^step:([0-9]|1[0-5])$/.exec(key);
 if(legacy)return {track:sequence.steps,field:+legacy[1]};
 const match=/^sequence\.([1-3])\.(muted|depth|step\.([0-9]|1[0-5]))$/.exec(key);
 if(!match)return null;
 const track=match[1]==='1'?sequence:sequence.tracks[+match[1]-2];
 return match[3]===undefined?{track,field:match[2]}:{track:track.steps,field:+match[3]};
}

export function sequenceUnit(track,field){
 return field==='division'?SEQ_DIVISIONS.indexOf(track.division)/(SEQ_DIVISIONS.length-1):+track[field];
}

export function setSequenceUnit(track,field,value){
 if(field==='division')track.division=SEQ_DIVISIONS[Math.round(value*(SEQ_DIVISIONS.length-1))];
 else track[field]=field==='depth'?value:value>=.5;
}

export function sequenceControl(track,control){
 if(track===0){
  if(control==='depth')return 'sequence.depth';
  if(typeof control==='number')return 'step:'+control;
 }
 return `sequence.${track+1}.${typeof control==='number'?'step.'+control:control}`;
}

export function seedLivePatches(config,enabled=false){
 config.modulations=config.modulations.filter(route=>!config.lfos[route.source]);
 for(const spec of LIVE_LFOS){
  config.lfos[spec.source]={enabled,rate:spec.rate,depth:1};
  connectDefault(config,spec);
 }
 config.sequence.enabled=enabled;
 config.sequence.division=4;
 sequenceTracks(config.sequence).forEach((track,i)=>{
  const {hits,target,depth}=RHYTHM_TRACKS[i];
  Object.assign(track,{target,depth,muted:false,steps:Array.from({length:SEQ_LENGTH},(_,step)=>hits.includes(step+1))});
 });
}

export function setLfoControl(config,spec,field,value){
 const settings=config.lfos[spec.source];
 if(field==='enabled'){
  settings.enabled=value>=.5;
 }else if(field==='rate'){
  settings.rate=LFO_RATE[0]+value*(LFO_RATE[1]-LFO_RATE[0]);
  for(const route of config.modulations)if(route.source===spec.source)route.rate=settings.rate;
 }else settings.depth=value;
}

export function lfoWave(source,turns){
 const phase=turns-Math.floor(turns);
 return source==='triangle'?1-4*Math.abs(phase-.5):Math.sin(phase*Math.PI*2);
}

// Flow owns the crossfade. Direct parameter bindings still belong to the
// physical A/B deck in a mix, or to the pinned deck of a single scene.
import {growthTarget} from './growth-model.js?v=aade9976d11e';
export function flowSoloUnavailable(key,deck){
 if(!deck)return false;
 if(key.startsWith('param:'))return !key.startsWith('param:'+deck+':');
 if(key.startsWith('fx.'))return !key.startsWith('fx.output.')&&!key.startsWith('fx.'+deck+'.');
 return ['preview.B','bSignal','bDesaturation','flow.mixForce','flow.mixLength','flow.grainMix'].includes(key);
}
export function flowControlAllowed(key,soloDeck){
 if(flowSoloUnavailable(key,soloDeck))return false;
 return /^param:[AB]:.+/.test(key)||key.startsWith('flow.')||directorOverlayControl(key);
}

export function directorOverlayControl(key){
 return growthTarget(key)||key.startsWith('fx.')||key.startsWith('lfo.')||
  key.startsWith('step:')||key.startsWith('sequence.')||
  ['master','blackout','sequence','invert','impact','flash','strobe','freeze','rewind','bpm','bDesaturation','bSignal','preview.B'].includes(key);
}

export function flowModulationAllowed(target){
 return /^param:[AB]:.+/.test(target)||['master','bDesaturation','bSignal'].includes(target)||target.startsWith('fx.');
}
