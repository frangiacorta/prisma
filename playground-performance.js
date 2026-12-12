import {META,GROUPS} from './model.js?v=bbd86c1cf400';
import {grainMix} from './body-layers.js?v=bbd86c1cf400';
import {varyCreation} from './creative-model.js?v=bbd86c1cf400';
import {LIVE_FILTERS} from './playground-model.js?v=bbd86c1cf400';
import {FINISH_FILTERS} from './finishing.js?v=bbd86c1cf400';
export const MUTATIONS=[['shape','Forma'],['grains','Superficie ↔ granelli'],['color','Colore'],['material','Materia'],['motion','Moto'],['all','Tutto']];
const clamp=x=>Math.min(1,Math.max(0,x));
export function filterOverlay(levels,held={}){
 const changes={};
 for(const [key] of LIVE_FILTERS){
  const amount=Math.max(levels?.[key]||0,held[key]||0);
  if(amount<=0)continue;
  const filter=FINISH_FILTERS[key];
  changes[filter.enabled]=true;changes[filter.mix]=clamp(amount);
  if(key==='glitch')Object.assign(changes,{finishGlitchAnimate:false,finishGlitchCoverage:.55,finishGlitchAmount:120});
  if(key==='feedback')Object.assign(changes,{finishFeedbackMemory:.68,finishFeedbackZoom:.025});
 }
 if(Object.keys(changes).length)Object.assign(changes,{finishEnabled:true,finishCompare:false});
 return changes;
}
export function mutationBetween(state,seed,kind,amount=.27){
 if(kind==='grains')return {numbers:[['sceneGrains',grainMix(state),grainMix(state)>.52?0:1]],palette:null};
 const variant=varyCreation(state,seed,amount,kind);
 // Interpolate continuous controls from the same groups that Studio uses.
 // Counts, menu indices, clocks and random seeds must never be fractional.
 const families=kind==='all'?['shape','color','material','motion']:[kind];
 const keys=[...new Set(families.flatMap(k=>GROUPS[k]||[]))].filter(k=>{
  const meta=META[k];
  return meta&&meta[3]<1&&!/seed|cycles|count|duration|sceneGrains/i.test(k)&&!state.controlLocks?.includes(k);
 });
 const numbers=keys.filter(k=>Number.isFinite(state[k])&&Number.isFinite(variant[k])&&state[k]!==variant[k]).map(k=>[k,state[k],variant[k]]);
 // When no routes are active a change of speed alone wouldn't be visible.
 if(kind==='motion'&&!state.controlLocks?.includes('rotateY')&&!Object.values(state.motions||{}).some(t=>t.enabled))numbers.push(['rotateY',state.rotateY,state.rotateY+Math.min(180,220*amount)]);
 return {numbers,palette:['color','all'].includes(kind)?[state.palette.slice(),variant.palette.slice()]:null};
}
