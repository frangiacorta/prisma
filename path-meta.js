import {usesMotionClock} from './animation-clock.js?v=4c9a2bb501a8';
import {LIGHT_META,TRACK_META} from './studio-model.js?v=4c9a2bb501a8';

// Deleted objects may still be addressed by a saved route. A new light or
// field must not silently inherit the old one's modulation.
export function nextSceneItemId(state,collection){
 const current=(state[collection]||[]).map(item=>item.id);
 const reserved=new Set(current);
 for(const row of state.parameterRoutes||[]){
  for(const path of [row.source,row.target]){
   const [kind,id]=String(path).split('.');
   if(kind===collection)reserved.add(Number(id));
  }
 }
 let id=Math.max(0,...current)+1;
 if(id>999999)id=1;
 while(reserved.has(id))id=id===999999?1:id+1;
 return id;
}

// Editor paths address lights by their saved id. Playground catalogues may
// supply just a path to obtain bounds without resolving the addressed light.
export function pathValue(state,path){
 const parts=path.split('.');
 let value=state;
 for(const [index,part] of parts.entries()){
  if(index===1&&parts[0]==='lights')value=value?.find(light=>light.id===Number(part));
  else value=value?.[part];
 }
 return value;
}

const motionRanges={
 pace:['Accelerazione / decelerazione',0,.95,.01],
 pacePhase:['Punto di massima velocità',0,360,1],
 hold:['Pausa a ogni giro',0,.8,.01],
 phase:['Fase di partenza',0,360,1],
 direction:['Verso',-1,1,2],
 enabled:['Attivo',0,1,1]
};
export function pathMeta(path,state){
 const parts=path.split('.'),key=parts.at(-1);
 if(key==='cycles'){
  const track=state&&pathValue(state,parts.slice(0,-1).join('.'));
  return [usesMotionClock(track)?'Ripetizioni nel periodo':'Ripetizioni nel loop',.1,8,.1];
 }
 if(key==='amplitude'){
  if(parts[0]==='motions'){
   const range=TRACK_META[parts[1]];
   return range&&['Ampiezza',...range.slice(1)];
  }
  return parts.at(-2)==='orbit'?['Ampiezza orbita',0,180,1]:['Ampiezza pulsazione',0,1,.01];
 }
 return motionRanges[key]||LIGHT_META[key];
}
