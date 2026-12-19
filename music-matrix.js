import {routeValue,routeResponse,routeTarget,routeCatalog} from './parameter-routing.js?v=aade9976d11e';
import {syncMaterialControl} from './studio-model.js?v=aade9976d11e';
import {cloudBody,grainMix} from './body-layers.js?v=aade9976d11e';

// Times and envelopes belong to the transport. The editor and both decks
// sample one signal per route, independent of how often the scene renders.
export const sources={kick:'Cassa',snare:'Rullante',hat:'Hi-hat',bassLine:'Basso tonale',harmonic:'Strumenti armonici',drums:'Componente ritmica',cymbals:'Piatti e fruscii',barLift:'Crescita prevista · 4 battiti',barRest:'Pausa prevista · 4 battiti',anticipation:'Cambio previsto',releaseCue:'Calo previsto',percussion:'Percussioni',melody:'Registro melodico',harmony:'Cambio armonico',voiced:'Presenza vocale stimata',ambience:'Coda ambientale',onset:'Attacchi',accent:'Accenti',low:'Bassi',mid:'Medi',high:'Alti',brightness:'Brillantezza',density:'Densità',all:'Volume',rise:'Crescendo',drop:'Ripresa',phase:'Fase del beat',swing:'Onda sul beat',space:'Stereo',offbeat:'Levare'};
export const curves={linear:'Lineare',smooth:'Morbida',early:'Attacco rapido',late:'Picchi',gate:'Scatto'};
const limit=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
const num=(v,d,min,max)=>Number.isFinite(v)?limit(v,min,max):d;
export const MAX_LINKS=32;
export function cleanLink(row){
 if(!row||!routeTarget(row.target)||!Object.hasOwn(sources,row.source))return null;
 return {source:row.source,target:row.target,amount:num(row.amount,10,-100,100),
  threshold:num(row.threshold,0,0,99),attack:num(row.attack,0,0,1200),release:num(row.release,120,0,3000),
  curve:Object.hasOwn(curves,row.curve)?row.curve:'linear',enabled:row.enabled!==false,
  deck:['A','B'].includes(row.deck)?row.deck:'both'};
}
export const cleanLinks=rows=>Array.isArray(rows)?rows.slice(0,MAX_LINKS).map(cleanLink).filter(Boolean):[];
export function linkShape(row,signal){
 const start=row.threshold*.01;
 return row.curve==='gate'?+(signal>start):routeResponse(signal,row.curve,start,1);
}
export function stepLinks(rows,levels,dt,previous=[],gain=1,blends=null){
 dt=num(dt,0,0,60000);
 return rows.map((row,i)=>{
  const raw=num(blends?.[i]??levels[row.source],0,0,1);
  const target=row.enabled?linkShape(row,raw):0;
  const before=previous[i]?.row;
  const last=before?.target===row.target&&before.source===row.source&&before.deck===row.deck?previous[i].value:0;
  const time=target>last?row.attack:row.release;
  let value=time&&row.enabled?target+(last-target)*Math.exp(-dt/time):target;
  if(value<.0005)value=0;
  return {row,value,depth:value*row.amount*.01*gain};
 });
}
const fx=/^finish(Rgb|Mosaic|Glitch|Feedback|Glass|Warp|Glyph|Palette|Scan|Edge)/;
export function audioRestValue(scene,t){
 const filter=fx.exec(t.path)?.[0];
 if(filter&&!scene[filter]&&t.path.endsWith('Mix'))return 0;
 return routeValue(scene,t);
}
export function applyLinks(scene,links,deck){
 if(!links?.length)return scene;
 const sums=new Map(),mixes=new Set(),bounds=new Map();
 for(const {row} of links)if(row.enabled&&(!deck||row.deck==='both'||row.deck===deck)&&row.target.endsWith('Mix'))mixes.add(row.target);
 for(const {row,depth} of links){
  if(!row.enabled||!depth||deck&&row.deck!=='both'&&row.deck!==deck)continue;
  sums.set(row.target,(sums.get(row.target)||0)+depth);
  if(row.role&&Number.isFinite(row.min)&&Number.isFinite(row.max))bounds.set(row.target,row);
 }
 let out=scene;
 for(const [key,depth] of sums){
  const t=routeTarget(key);
  if(!t||!depth)continue;
  // Simulation parameters share the editor catalogue but live under ultra.
  // Clone only the path being written, never the particle snapshot.
  if(t.ultra){
   const path=t.ultra,base=path.reduce((obj,k)=>obj?.[k],scene.ultra);
   if(!Number.isFinite(base)||!scene.ultra?.enabled)continue;
   if(out===scene)out={...scene};
   if(out.ultra===scene.ultra)out.ultra={...scene.ultra};
   let target=out.ultra;
   for(const k of path.slice(0,-1))target=target[k]={...target[k]};
   target[path.at(-1)]=limit(base+depth*(t.max-t.min),t.min,t.max);
   continue;
  }
  const group=t.collection,member=group?scene[group]?.find(x=>x.id===t.id):scene;
  if(!member)continue;
  const prop=t.key||key,filter=fx.exec(key)?.[0];
  if(bounds.has(key)&&filter&&!scene[filter])continue;
  const base=key==='sceneGrains'?grainMix(scene):key==='thinFilm'&&cloudBody(scene)&&grainMix(scene)>=1?scene.pFilm:
    filter&&!scene[filter]&&key.endsWith('Mix')?0:member[prop];
  if(!Number.isFinite(base))continue;
  let next=limit(base+depth*(t.max-t.min),t.min,t.max);
  if(t.step>=1)next=limit(t.min+Math.round((next-t.min)/t.step)*t.step,t.min,t.max);
  // Flow keeps currently active materials/geometry above the feature switch
  // even with a loud track at double gain. Manual links have the full range.
  const guard=bounds.get(key);
  if(guard)next=limit(next,Math.min(base,guard.min),Math.max(base,guard.max));
  if(next===base)continue;
  if(out===scene)out={...scene};
  if(group){
   if(out[group]===scene[group])out[group]=scene[group].map(x=>({...x}));
   out[group].find(x=>x.id===t.id)[prop]=next;
  }else{
   // If a dry/wet link owns activation, secondary parameter changes must
   // never switch the effect to 100% in the silence between two beats.
   if(filter&&scene.finishEnabled!==false&&(key===filter+'Mix'||!mixes.has(filter+'Mix')))out[filter]=true;
   if(key==='fieldTwist'||key==='fieldShift')out._spatialMotionRoute=true;
   out[key]=next;syncMaterialControl(out,key);
  }
 }
 return out;
}
export function linkTargets(states){
 const unique=new Map();
 for(const s of states)if(s)for(const t of routeCatalog(s))unique.set(t.path,t);
 return [...unique.values()];
}
const link=(source,target,amount,attack,release,threshold=0,curve='smooth')=>({source,target,amount,attack,release,threshold,curve});
export const patches={
 'Percussioni':[link('kick','scale',7,0,85),link('snare','waves',48,0,145),link('hat','finishRgbMix',58,0,48,18),link('accent','rotateZ',-6,32,280),link('kick','exposure',14,0,94)],
 'Vetro liquido':[link('low','iridescence',80,68,580),link('mid','twist',31,180,430),link('brightness','finishGlassMix',66,20,280),link('rise','glow',45,30,330),link('space','rotateY',9,120,540)],
 'Vortice locale':[link('low','fieldTwist',36,65,480),link('mid','fieldShift',19,85,340),link('swing','fieldX',-9,28,140),link('space','fieldY',8,52,240),link('accent','waves',31,0,180)],
 'Eco cromatica':[link('low','finishFeedbackMix',87,30,510),link('rise','finishFeedbackZoom',18,150,360),link('snare','finishRgbMix',74,0,72),link('offbeat','finishWarpMix',35,0,90),link('kick','emission',26,0,125)],
 'Tagli ritmici':[link('snare','finishGlitchMix',98,0,42,29,'early'),link('hat','finishMosaicMix',72,0,34,41),link('kick','rotateZ',4,0,95),link('offbeat','finishWarpMix',30,24,110),link('drop','exposure',20,0,110)],
 'Respiro':[link('density','scale',9,380,950),link('low','waves',30,200,720),link('mid','twist',-24,320,850),link('brightness','gradientOffset',24,180,640),link('rise','glow',35,110,440)]
};
