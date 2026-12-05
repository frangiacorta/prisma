import {FLOW_STUDIES,flowStudyPalette} from './flow-studies.js?v=99a93da0f5ef';

export const FLOW_MOODS=[['calm','Calmo'],['organic','Organico'],['electric','Elettrico']];
export const FLOW_COLORS=[['auto','Colori in evoluzione'],['current','Palette iniziale'],['custom','Personalizzata'],['pearl','Perla'],['ocean','Oceano'],['warm','Caldi'],['neon','Neon'],['mono','Bianco e nero']];
export const FLOW_PALETTES={pearl:['#ddd9ff','#b4e8ed','#f4bdd7'],ocean:['#204cad','#18bbbf','#a7f3db'],warm:['#ac3854','#f78d50','#ffe5aa'],neon:['#8c47ff','#ff36a5','#32e5dd'],mono:['#707985','#d5dbe2','#ffffff']};
const colors=value=>Array.isArray(value)&&value.length&&value.every(c=>/^#[a-f\d]{6}$/i.test(c))?value.slice(0,12):[];
export const flowRandom=(seed,offset=0)=>{const x=Math.sin((seed+offset*131)*12.9898)*43758.5453;return x-Math.floor(x);};
export const flowColorMix=(a,b,t)=>'#'+[1,3,5].map(k=>Math.round(parseInt(a.slice(k,k+2),16)*(1-t)+parseInt(b.slice(k,k+2),16)*t).toString(16).padStart(2,'0')).join('');
export function sceneSeed(flow,step=flow.step){return (flow.seed+step*113)>>>0;}
const colorScores={
 calm:[null,['#242539','#657389','#d7d4be','#f5eee1'],['#472927','#b85b47','#efa47c','#d2cdbd'],null,['#141d36','#304679','#83acf0','#f4e3c9'],['#20211a','#666848','#b4bf68','#e8edd3']],
 organic:[['#2c101c','#a32f38','#fb7244','#ffcb71'],null,['#0d2222','#246455','#8cad3b','#ebe09c'],['#291c40','#704a98','#e58fa9','#ffe0c4'],null,['#172539','#295eaf','#64b6ed','#dfebdf']],
 electric:[['#1b092b','#9125ab','#ff4383','#fcbe39'],['#071e31','#1647be','#00dae0','#e3ffba'],null,['#242227','#c84927','#ff842d','#eafa5c'],null,['#172222','#718382','#d9e8e2','#f64330']]
};
function scenePalette(flow,step){
 const own=flowStudyPalette(flowChoice({...flow,step}).id,sceneSeed(flow,step),flow.mood);
 const scores=colorScores[flow.mood],chapter=Math.floor(step/scores.length);
 const slot=(step+Math.floor(flowRandom(flow.seed+chapter,71)*scores.length))%scores.length;
 const colors=scores[slot];
 if(!colors)return own;
 return colors.map((color,i)=>flowColorMix(color,own[i%own.length],.06+.16*(1-flow.variety)));
}
export function flowPalette(flow,step=flow.step){
 if(flow.colors!=='auto')return FLOW_PALETTES[flow.colors]||(flow.colors==='current'&&flow.sourcePalette?.length?flow.sourcePalette:flow.palette)||[];
 const palette=scenePalette(flow,step);
 if(step>0){
  // Carry one accent across the cut, keeping the incoming material's own lights and darks.
  const previous=scenePalette(flow,step-1),index=palette.length-1;
  palette[index]=flowColorMix(palette[index],previous.at(-1),.20+.22*(1-flow.variety));
 }
 return palette;
}
export function flowProfile(seed,mood='organic',variety=.65){
 const r=k=>flowRandom(seed,k),reach=Math.min(1,.36+variety);
 return {motion:Math.floor(r(11)*(3+7*reach)),material:Math.floor(r(12)*(3+6*reach)),pace:.57+r(13)*(.56+.6*variety),rhythm:(mood==='calm'?.16:mood==='electric'?.8:.48)*(.28+r(14)*.72)*(.58+variety*.6),cycles:1+Math.floor(r(15)*(mood==='electric'?4:3)),phase:r(16)*360,direction:r(17)<.5?-1:1};
}
const n=(v,f,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):f;
export function normalizeFlow(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 const history=Array.isArray(raw.mixHistory)?raw.mixHistory.filter(id=>typeof id==='string'&&id.length<20).slice(-4):[];
 return {enabled:raw.enabled===true,paused:raw.paused===true,
  mood:FLOW_MOODS.some(([k])=>k===raw.mood)?raw.mood:'organic',
  colors:FLOW_COLORS.some(([k])=>k===raw.colors)?raw.colors:'auto',engines:'both',
  grainMix:Number.isFinite(raw.grainMix)?n(raw.grainMix,0,0,1):raw.engines==='solid'?0:raw.engines==='particles'?1:null,
  speed:n(raw.speed,1,.25,3),intensity:n(raw.intensity,.55,0,1),variety:n(raw.variety,.65,0,1),
  seed:Math.floor(n(raw.seed,417,0,4294967295)),step:Math.floor(n(raw.step,0,0,1e9)),mixHistory:history,
  sourcePalette:colors(raw.sourcePalette),palette:colors(raw.palette)};
}
// A complete chapter visits every study once. The closing pair is known before
// planning its neighbours, so a saved step can be resumed without replaying history.
export const FLOW_FAMILIES=[...new Set(FLOW_STUDIES.map(s=>s.family))];
const chapterCache=new Map();
const moodIndex={calm:1,organic:2,electric:3};
function orderChapter(flow,chapter){
 const variety=Math.round(flow.variety*16)/16;
 const key=[flow.seed,flow.mood,variety,chapter].join('/');
 if(chapterCache.has(key))return chapterCache.get(key);
 const count=FLOW_STUDIES.length,root=flow.seed+moodIndex[flow.mood]*1297;
 const endPair=n=>{
  const first=(root%count+((n+count)%count)*7)%count;
  let second=(first+4+Math.floor(flowRandom(root+n,31)*(count-6)))%count;
  while(FLOW_STUDIES[second].family===FLOW_STUDIES[first].family)second=(second+1)%count;
  return [FLOW_STUDIES[first],FLOW_STUDIES[second]];
 };
 const tail=endPair(chapter),previous=endPair(chapter-1);
 const bag=FLOW_STUDIES.filter(study=>!tail.includes(study)),order=[];
 let recent=previous.slice();
 while(bag.length){
  const rank=study=>{
   const i=FLOW_STUDIES.indexOf(study),p=order.length;
   let score=flowRandom(root+chapter*863+i*71,p+1)*(.72+.5*variety);
   if(study.moods.includes(flow.mood))score+=(1-p/count)*.58;
   if(recent.some(s=>s.id===study.id))score-=3;
   if(recent.some(s=>s.family===study.family))score-=1.2;
   if(recent.length>=2&&recent.slice(-2).every(s=>s.engine===study.engine))score-=1.4;
   if(bag.length<4&&study.family===tail[0].family)score-=.6;
   return score;
  };
  const scores=bag.map(rank),best=bag.splice(scores.indexOf(Math.max(...scores)),1)[0];
  order.push(best);recent=[...recent.slice(-2),best];
 }
 const result=[...order,...tail];
 if(chapterCache.size>=24)chapterCache.delete(chapterCache.keys().next().value);
 chapterCache.set(key,result);return result;
}
export function flowChoice(flow){
 const step=Math.max(0,flow.step||0),n=FLOW_STUDIES.length;
 return orderChapter(flow,Math.floor(step/n))[step%n];
}
export function flowTiming(flow){
 const seed=sceneSeed(flow),v=flow.variety,holdBase={calm:16,organic:10.5,electric:6.8}[flow.mood];
 const arcs=[1.05,.82,1.22,.69,1.12],arc=arcs[(flow.step+flow.seed)%arcs.length];
 return {hold:holdBase*((1-v)+v*(arc*(.8+.41*flowRandom(seed,23))))/flow.speed,
  transition:({calm:5.8,organic:3.9,electric:2.1}[flow.mood])*(.67+.78*flowRandom(seed,24))/flow.speed};
}
export function flowTransition(f){
 const family=flowChoice(f).family,r=flowRandom(f.seed+f.step*113,78),styles=f.mood==='calm'?['fade','iris','zoom']:['fade','iris','swirl','zoom','luma','wipe','add'];
 const preferred=['ring','ribbon'].includes(family)?'swirl':['layers','shell','disc'].includes(family)?'iris':family==='polyhedron'?'wipe':null;
 return {transition:r<.6&&preferred?preferred:styles[Math.floor(flowRandom(f.seed+f.step*113,79)*styles.length)],direction:(Math.floor(f.step/4)+f.seed)%4,curve:f.mood==='calm'?'smooth':['smooth','in','out'][Math.floor(flowRandom(f.seed+f.step*113,80)*3)]};
}
