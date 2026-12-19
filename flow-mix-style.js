import {flowMood,mistWeight} from './flow-mood.js?v=3946676ab150';

// A take is chosen from the sound and the two live materials. Memories
// discourage repeats without ever scheduling the next take in advance.
const scores=[
 {id:'focus',label:'Fuoco elastico',mood:'calm',affinity:s=>Math.max(s.transparency||0,s.veilAmount||0)},
 {id:'ink',label:'Diffusione d’inchiostro',mood:'organic',affinity:s=>Math.max(s.roughness||0,s.colorLayers||0,s.growthAmount||0)},
 {id:'grain',label:'Scie di particelle',mood:'organic',affinity:s=>Math.max(s.sceneGrains||0,s.pVolumeContinuity||0,s.pSheetFray||0)},
 {id:'ribs',label:'Pieghe ottiche',mood:'electric',affinity:s=>Math.max(s.structSlices||0,s.structLayers||0,s.loopFlat||0)},
 {id:'prism',label:'Dispersione cromatica',mood:'electric',affinity:s=>Math.max(s.thinFilm||0,s.cellPearl||0,s.metal||0)},
 {id:'thread',label:'Intreccio di fili',mood:'organic',affinity:s=>Math.max(s.structFibres||0,s.structWeft||0,s.filLength||0,s.pLinks||0)},
 {id:'contour',label:'Passaggio di luce',mood:'calm',affinity:s=>Math.max(s.coat||0,s.gloss||0,s.emission||0)},
 {id:'tide',label:'Vortice',mood:'calm',affinity:s=>Math.max(s.loopAmount||0,s.pVortex||0,s.structRadial||0,Math.abs(s.pVolumeRoll||0),s.pSheetRoll||0)}
];
export const FLOW_MIX_STYLES=scores.map(({id,label})=>({id,label}));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function generator(value){
 let seed=value>>>0;
 return ()=>{
  seed=(seed+0x6d2b79f5)>>>0;
  let t=Math.imul(seed^(seed>>>15),1|seed);
  t^=t+Math.imul(t^(t>>>7),61|t);
  return ((t^(t>>>14))>>>0)/4294967296;
 };
}
function center(s){
 return [clamp(.5+(s.positionX||0)*.20,.20,.80),clamp(.5+(s.positionY||0)*.23,.20,.80)];
}
export const FLOW_GESTURES=['refraction','roots','twin','silk','wake','fold'];
function choose(items,past,random,affinity){
 let best,high=-Infinity;
 for(const id of items){
  const chance=random();
  if(past.at(-1)===id&&items.length>1)continue;
  let familiarity=0;
  for(let i=past.length-2;i>=0;i--)if(past[i]===id)familiarity+=1.35/(past.length-i-1);
  const score=chance+affinity(id)-familiarity;
  if(score>high){best=id;high=score;}
 }
 return best;
}
export function planFlowMix(flow,{from={},to={},history=[],gestures=[],reverse=false,act,music}={}){
 const energy=clamp(flow.intensity??.55,0,1),variety=clamp(flow.variety??.65,0,1);
 const {x,y}=flowMood(flow);
 const atmosphere=mistWeight(x,y)>.72,step=Math.max(0,Math.floor(flow.step||0));
 const deck=atmosphere?scores.filter(s=>['focus','grain','tide',...(variety>.35?['ink','contour','thread']:[])].includes(s.id)):
  variety<.23?scores.filter(s=>s.mood===flow.mood||s.id==='focus'):scores.slice();
 const random=generator((flow.seed||0)^Math.imul(step+1,0x27d4eb2d));
 const level=clamp(act?.energy??energy,0,1),motif=clamp(act?.motif??random(),0,1);
 const live=music?.active&&music.signal!==false;
 const pressure=live?clamp((music.low||0)-(music.high||0),-1,1):0;
 const returnHit=live?clamp(Math.max(music.drop||0,music.kick||0),0,1):0;
 const float=1-level,cut=level+.35*returnHit;
 const tone={focus:float,ink:float+.46*pressure,grain:cut-.61*pressure,ribs:cut+.72*returnHit,
  prism:cut-.59*pressure,thread:float+.45*(live?music.mid||0:0),contour:float-.55*pressure,tide:level+.76*pressure};
 const affinity=cue=>{
  const point=flowMood({mood:cue.mood});
  return (flow.musicVoice?.mood===cue.mood?.19:0)+clamp(cue.affinity(to),0,1)*.38+
   clamp(cue.affinity(from),0,1)*.18+.25*(1-Math.hypot(x-point.x,y-point.y))+tone[cue.id]*.57;
 };
 const material=choose(deck.map(c=>c.id),history.slice(-9),random,id=>affinity(deck.find(c=>c.id===id)));
 const cue=deck.find(c=>c.id===material);
 const src=center(from),dst=center(to);
 const rotation=Number.isFinite(to.rotateZ)?to.rotateZ/180*Math.PI:0;
 // Both the geometry of the passage and its timing can change on a beat.
 const direction=act?.direction===-1?-1:act?.direction===1?1:random()<.5?-1:1;
 const phase=clamp(act?.progress??.5,0,1);
 const accent=clamp(act?.accent??(level-.5)*1.6,-1,1);
 const stroke={refraction:float-.59*pressure,roots:float+.45*pressure,twin:level+.46*returnHit,
  silk:float+.4*(live?music.mid||0:0),wake:cut+.55*pressure,fold:cut-.54*pressure};
 const gesture=choose(FLOW_GESTURES,gestures.slice(-7),random,id=>.67*stroke[id]);
 return {id:cue.id,label:cue.label,reverse:!!reverse,
  gesture,direction,motif,level:level*(.61+.39*y)*(.5+.5*variety),accent,
  angle:rotation+Math.PI*(2*motif+direction*(phase-.5)*.8+(random()-.5)*variety),
  amount:(flow.musicVoice?.swirl??1)*(.19+.45*y+.08*x)*(.42+.8*energy)*(.73+.34*variety)*(.78+.46*level),
  pitch:.16+random()*.54+.24*phase,seed:random()*61,
  source:src,target:dst};
}
