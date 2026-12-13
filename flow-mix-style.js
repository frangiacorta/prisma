// A pair of successive cues shares two candidates. The material of the first
// incoming scene decides their order; the next cue takes the unused one.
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
// Pair the material cue with an independent movement phrase. Six gestures
// against eight material cues break the short repeat even in forward mode,
// where the camera replaces every material cue with the same passage lens.
export const FLOW_GESTURES=['refraction','roots','twin','silk','wake','fold'];
function gestureAt(seed,step){
 const length=FLOW_GESTURES.length,chapter=Math.floor(step/length),slot=step%length;
 const permutation=n=>{
  const r=generator(seed^Math.imul(n+1,0x697a349b)),list=FLOW_GESTURES.slice();
  for(let i=length-1;i>0;i--){
   const j=Math.floor(r()*(i+1));[list[i],list[j]]=[list[j],list[i]];
  }
  return list;
 };
 const list=permutation(chapter);
 if(slot<2&&chapter&&list[0]===permutation(chapter-1).at(-1))[list[0],list[1]]=[list[1],list[0]];
 return list[slot];
}
export function planFlowMix(flow,{from={},to={},history=[],reverse=false,act}={}){
 const energy=clamp(flow.intensity??.55,0,1),variety=clamp(flow.variety??.65,0,1);
 const atmosphere=flow.mood==='atmosphere',quiet=flow.mood==='calm'||atmosphere,step=Math.max(0,Math.floor(flow.step||0));
 const deck=atmosphere?scores.filter(s=>['focus','grain','tide',...(variety>.35?['ink','contour','thread']:[])].includes(s.id)):
  variety<.23?scores.filter(s=>s.mood===flow.mood||s.id==='focus'):scores.slice();
 const chapter=Math.floor(step/deck.length),slot=step%deck.length;
 const shuffle=generator((flow.seed||0)^Math.imul(chapter+1,0x85ebca6b));
 for(let i=deck.length-1;i>0;i--){
  const j=Math.floor(shuffle()*(i+1));
  [deck[i],deck[j]]=[deck[j],deck[i]];
 }
 const start=slot-slot%2,pair=deck.slice(start,start+2);
 const random=generator((flow.seed||0)^Math.imul(step+1,0x27d4eb2d));
 const affinity=cue=>(flow.musicVoice?.mood===cue.mood?.36:0)+clamp(cue.affinity(to),0,1)*.52+clamp(cue.affinity(from),0,1)*.18+(cue.mood===flow.mood?.3:0);
 const prior=history.at(-1);
 let cue=deck[slot];
 if(pair.length===2&&history.length){
  if(slot%2&&pair.some(s=>s.id===prior))cue=pair.find(s=>s.id!==prior);
  else{
   const ranked=pair.map(s=>({cue:s,score:affinity(s)+random()*.35-(history.slice(-3).includes(s.id)?.85:0)-(s.id===prior?2:0)}));
   cue=ranked[0].score>=ranked[1].score?ranked[0].cue:ranked[1].cue;
  }
 }else if(!step&&pair.length===2&&affinity(pair[1])>affinity(pair[0])+.15)cue=pair[1];
 const src=center(from),dst=center(to);
 const rotation=Number.isFinite(to.rotateZ)?to.rotateZ/180*Math.PI:0;
 // A recurring axis carries the same phrase across the cut. In the crest
 // the incoming detail emerges sooner; a release leaves the source longer.
 const level=clamp(act?.energy??energy,0,1),motif=clamp(act?.motif??random(),0,1);
 const direction=act?.direction===-1?-1:act?.direction===1?1:random()<.5?-1:1;
 const phase=clamp(act?.progress??.5,0,1);
 const accent=({open:-.42,grow:.22,crest:.94,release:-.74,echo:-.22})[act?.role]??0;
 const gesture=gestureAt(flow.seed||0,step);
 return {id:cue.id,label:cue.label,reverse:!!reverse,
  gesture,direction,motif,level:level*(quiet?.66:1)*(.5+.5*variety),accent,
  angle:rotation+Math.PI*(2*motif+direction*(phase-.5)*.8+(random()-.5)*variety),
  amount:(flow.musicVoice?.swirl??1)*(quiet?.29:flow.mood==='electric'?.66:.51)*(.42+.8*energy)*(.73+.34*variety)*(.78+.46*level),
  pitch:.16+random()*.54+.24*phase,seed:random()*61,
  source:src,target:dst};
}
