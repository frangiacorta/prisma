import {readVotes} from './flow-preferences.js?v=3946676ab150';
import {readSteering} from './flow-journey.js?v=3946676ab150';
import {MUSIC_MODES} from './music-style.js?v=3946676ab150';
import {actAt,flowRecipe,recipePalette,takeSeed} from './flow-recipe.js?v=3946676ab150';
import {mixSwatches as flowColorMix} from './material-color.js?v=3946676ab150';
import {flowMood} from './flow-mood.js?v=3946676ab150';
export {flowMood,setFlowMood} from './flow-mood.js?v=3946676ab150';
export {flowColorMix};

export const FLOW_DEPTHS=[['shapeDepth','Forma'],['turnDepth','Camera e rotazione'],['finishDepth','Materia'],['colorDepth','Colore'],['lightDepth','Luci']];
import {FLOW_GROWTH} from './growth-model.js?v=3946676ab150';
export const FLOW_MOODS=[['calm','Calmo'],['organic','Organico'],['electric','Elettrico'],['atmosphere','Atmosferico']];
export const FLOW_CAMERA_MODES=[['auto','Inquadrature variabili'],['forward','Avanti infinito']];
export const FLOW_COLORS=[['auto','Colori in evoluzione'],['current','Palette iniziale'],['custom','Personalizzata'],['pearl','Perla'],['ocean','Oceano'],['warm','Caldi'],['neon','Neon'],['mono','Bianco e nero']];
export const FLOW_PALETTES={pearl:['#ddd9ff','#b4e8ed','#f4bdd7'],ocean:['#204cad','#18bbbf','#a7f3db'],warm:['#ac3854','#f78d50','#ffe5aa'],neon:['#8c47ff','#ff36a5','#32e5dd'],mono:['#707985','#d5dbe2','#ffffff']};
const colors=value=>Array.isArray(value)&&value.length&&value.every(c=>/^#[a-f\d]{6}$/i.test(c))?value.slice(0,12):[];
export const flowRandom=(seed,offset=0)=>{const x=Math.sin((seed+offset*131)*12.9898)*43758.5453;return x-Math.floor(x);};
export function sceneSeed(flow,step=flow.step){return takeSeed(flow.seed,step);}
export function flowPalette(flow,step=flow.step){
 if(flow.colors!=='auto')return FLOW_PALETTES[flow.colors]||(flow.colors==='current'&&flow.sourcePalette?.length?flow.sourcePalette:flow.palette)||[];
 const palette=recipePalette(flow,step);
 if(step>0){
  // Carry one accent across the cut, keeping the incoming material's own lights and darks.
  const previous=recipePalette(flow,step-1),index=palette.length-1;
  palette[index]=flowColorMix(palette[index],previous.at(-1),.20+.22*(1-flow.variety));
 }
 return palette;
}
export function flowProfile(seed,mood='organic',variety=.65){
 const r=k=>flowRandom(seed,k),reach=Math.min(1,.36+variety);
 return {motion:Math.floor(r(11)*(3+7*reach)),material:Math.floor(r(12)*(3+6*reach)),pace:.57+r(13)*(.56+.6*variety),rhythm:(mood==='calm'?.16:mood==='electric'?.8:.48)*(.28+r(14)*.72)*(.58+variety*.6),cycles:1+Math.floor(r(15)*(mood==='electric'?4:3)),phase:r(16)*360,direction:r(17)<.5?-1:1};
}
const n=(v,f,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):f;
function readBackground(b){
 if(!b||typeof b!=='object'||Array.isArray(b))return null;
 const hex=value=>colors([value])[0]||'#000000';
 return {background:hex(b.background),background2:hex(b.background2),
  bgMode:['solid','gradient','studio','transparent'].includes(b.bgMode)?b.bgMode:'solid',
  bgAngle:n(b.bgAngle,35,-180,180),bgHeight:n(b.bgHeight,-.65,-2,2),
  bgSoftness:n(b.bgSoftness,1.1,.15,2.5),bgWash:n(b.bgWash,.12,0,1),bgShade:n(b.bgShade,.06,0,.5)};
}
export function normalizeFlow(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 const {x:moodX,y:moodY}=flowMood(raw);
 const step=Math.floor(n(raw.step,0,0,1e9));
 const history=(arr,n)=>Array.isArray(arr)?arr.filter(id=>typeof id==='string'&&id.length<20).slice(-n):[];
 const axes=list=>Array.isArray(list)?[...new Set(list.filter(k=>typeof k==='string'&&k.length<48))].slice(0,2):[];
 return {votes:readVotes(raw.votes),flowPad:axes(raw.flowPad),livePad:axes(raw.livePad),vision:raw.vision!==false,
  fxEnabled:raw.fxEnabled!==false,fxAmount:n(raw.fxAmount,1,0,1),matrix:n(raw.matrix,0,0,1),enabled:raw.enabled===true,paused:raw.paused===true,musicAuto:raw.musicAuto!==false,
  growth:FLOW_GROWTH.some(([k])=>k===raw.growth)?raw.growth:'auto',
  mode:raw.mode==='single'?'single':'mix',singleDeck:raw.singleDeck==='B'?'B':'A',
  ...Object.fromEntries(FLOW_DEPTHS.map(([key])=>[key,n(raw[key],1,0,1)])),
  steering:readSteering(raw.steering),originPhase:n(raw.originPhase,null,0,1e9),elapsed:n(raw.elapsed,0,0,1e9),style:MUSIC_MODES.some(([id])=>id===raw.style)?raw.style:'auto',
  cameraMode:raw.cameraMode==='forward'?'forward':'auto',
  mood:FLOW_MOODS.some(([k])=>k===raw.mood)?raw.mood:'organic',moodX,moodY,
  manualBlend:raw.mode==='single'&&raw.manualBlend===true,holdEvolution:raw.holdEvolution===true,
  backgroundLock:raw.backgroundLock===true,backgroundStyle:readBackground(raw.backgroundStyle),
  colors:FLOW_COLORS.some(([k])=>k===raw.colors)?raw.colors:'auto',engines:'both',
  grainMix:Number.isFinite(raw.grainMix)?n(raw.grainMix,0,0,1):raw.engines==='solid'?0:raw.engines==='particles'?1:null,
  mixLength:n(raw.mixLength,1,.25,2),mixForce:n(raw.mixForce,.65,0,1),
  speed:n(raw.speed,1,.25,3),intensity:n(raw.intensity,.55,0,1),variety:n(raw.variety,.65,0,1),
  seed:Math.floor(n(raw.seed,417,0,4294967295)),step,
  deckSteps:{A:Math.floor(n(raw.deckSteps?.A,step,0,1e9)),B:Math.floor(n(raw.deckSteps?.B,step,0,1e9))},
  mixHistory:history(raw.mixHistory,9),gestureHistory:history(raw.gestureHistory,7),
  sourcePalette:colors(raw.sourcePalette),palette:colors(raw.palette)};
}
// A manual draw starts a new stream. Never advance the live director or
// inherit its elapsed time, transient gesture history or scheduled transition.
export function randomFlowSettings(flow,seed){
 const fresh=seed??globalThis.crypto?.getRandomValues(new Uint32Array(1))[0]??Math.floor(Math.random()*4294967296);
 return normalizeFlow({...flow,seed:fresh,step:0,deckSteps:null,steering:null,originPhase:null,elapsed:0,mixHistory:[],gestureHistory:[],manualBlend:false});
}
export const flowChoice=flowRecipe;
export function flowTiming(flow){
 const {x,y}=flowMood(flow);
 const seed=sceneSeed(flow),v=flow.variety,holdBase=6.2+(1-y)*(12-3*x);
 const a=flow.act||actAt(flow),arc=1.37-.77*a.energy;
 return {hold:holdBase*((1-v)+v*(arc*(.8+.41*flowRandom(seed,23))))/flow.speed,
  transition:(1.85+(1-y)*(4.7-1.1*x))*(.78+.49*flowRandom(seed,24))*(1+v*(.42-.87*a.energy))*(flow.mixLength??1)/flow.speed};
}
export function flowTransition(f){
 const family=flowChoice(f).family,r=flowRandom(f.seed+f.step*113,78),styles=f.mood==='calm'?['fade','iris','zoom']:['fade','iris','swirl','zoom','luma','wipe','add'];
 const preferred=['ring','ribbon'].includes(family)?'swirl':['layers','shell','disc'].includes(family)?'iris':family==='polyhedron'?'wipe':null;
 return {transition:r<.6&&preferred?preferred:styles[Math.floor(flowRandom(f.seed+f.step*113,79)*styles.length)],direction:(Math.floor(f.step/4)+f.seed)%4,curve:'smooth'};
}
