import {ultraParameters,ULTRA_PARAMS,colonyDefaults} from './ultra.js?v=0c194c4c59e0';
import {tdSources,cleanMemory} from './performance-state.js?v=0c194c4c59e0';
// Project-only data: never retain devices, canvases or a nested performance.
import {locationFor,LEGACY_KEYS} from './parameter-directory.js?v=0c194c4c59e0';
import {META} from './model.js?v=0c194c4c59e0';
import {setDuration,setKeepMotionSpeed} from './animation-clock.js?v=0c194c4c59e0';
import {cloudBody,grainMix,setGrainMotion} from './body-layers.js?v=0c194c4c59e0';
import {CONTROL_NAMES,FIBER_TARGETS} from './control-vocabulary.js?v=0c194c4c59e0';
import {PARTICLE_META,migrateGrainSizes} from './particle-model.js?v=0c194c4c59e0';
import {migrateFiberMaterial} from './fiber-material.js?v=0c194c4c59e0';
import {LIGHT_META,LIGHT_TYPES,ENVIRONMENTS,syncMaterialControl} from './studio-model.js?v=0c194c4c59e0';
import {pathMeta} from './path-meta.js?v=0c194c4c59e0';
import {IMAGE_OPERATORS} from './image-graph.js?v=0c194c4c59e0';
import {FORCE_META} from './particle-forces.js?v=0c194c4c59e0';
import {PATH_META} from './particle-paths.js?v=0c194c4c59e0';
import {normalizeFlow} from './flow-model.js?v=0c194c4c59e0';
import {normalizeMapping,migrateMacroRoute} from './playground-mapping.js?v=0c194c4c59e0';
import {normalizeLfos,normalizeSequence,seedLivePatches} from './playground-signals.js?v=0c194c4c59e0';
export {normalizeBinding,bindingName} from './playground-mapping.js?v=0c194c4c59e0';
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const number=(x,f,a,b)=>Number.isFinite(x)?clamp(x,a,b):f;
const label=(x,f='',n=80)=>typeof x==='string'?x.replace(/[\x00-\x1f<>]/g,'').slice(0,n):f;
const forbidden=new Set(['__proto__','prototype','constructor','playground']);
const legacyLight=/^light(?:2)?(?:Angle|Height|Power|Size|Color)?$/;
export const MOD_SOURCES=[['sine','LFO 1'],['triangle','LFO 2'],['beat','Battito'],['low','Bassi'],['mid','Medi'],['high','Alti'],['onset','Colpi'],['kick','Audio PC · Cassa'],['snare','Audio PC · Rullante'],['hat','Audio PC · Hi-hat'],['accent','Audio PC · Accenti'],['density','Audio PC · Densità'],['brightness','Audio PC · Brillantezza'],['rise','Audio PC · Crescendo'],['drop','Audio PC · Ripresa'],['space','Audio PC · Ampiezza stereo'],['phase','Audio PC · Fase del beat'],['swing','Audio PC · Onda sul beat'],['offbeat','Audio PC · Levare'],['percussion','Audio PC · Percussioni'],['melody','Audio PC · Registro melodico'],['harmony','Audio PC · Cambio armonico'],['voiced','Audio PC · Presenza vocale stimata'],['ambience','Audio PC · Coda ambientale'],['all','Volume audio'],['x','Pad X'],['y','Pad Y'],...tdSources];
// The catalog is authoritative for the actual deck. Preserve addresses of
// optional elements when a scene that doesn't contain them is on the other deck.
const simulationPaths=new Set(ULTRA_PARAMS.map(p=>p.path));
export function numericTarget(key){
 if(typeof key!=='string'||!/^param:[AB]:/.test(key)||key.length>190)return false;
 const path=key.slice(8);
 if(Object.hasOwn(META,path))return !LEGACY_KEYS.has(path);
 if(simulationPaths.has(path))return true;
 if(/^motions\.[a-zA-Z0-9]+\.(?:amplitude|cycles|phase|direction|pace|pacePhase|hold)$/.test(path)){
  const prop=path.split('.')[1];return Object.hasOwn(META,prop)&&!LEGACY_KEYS.has(prop);
 }
 if(/^(?:lights|forcePoints|forcePaths)\.\d{1,5}\.(?:(?:orbit|pulse)\.)?[a-zA-Z0-9]+$/.test(path))return true;
 return /^imageGraph\.node\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(path)||/^signal:[a-zA-Z0-9.]+:[a-zA-Z0-9.]+:(?:depth|delayMs)$/.test(path);
}
export const modTarget=key=>numericTarget(key)||typeof key==='string'&&/^(?:macro:[0-7]|mix|master|bDesaturation|bSignal|variant\.[AB]|fx\.(?:A|B|output)\.(?:mosaic|rgb|glitch|glyph|edge|warp|glass|feedback|scan|palette))$/.test(key);
export const MIX_CHOICES=[
 ['fade','Dissolvenza'],['wipe','Tendina'],['luma','Luminanza'],['add','Somma'],['iris','Radiale'],['swirl','Torsione'],['zoom','Zoom'],
 ['focus','Fuoco'],['ink','Inchiostro'],['grain','Scie'],['ribs','Pieghe'],['prism','Dispersione'],['thread','Intreccio'],['contour','Luce'],['tide','Vortice'],['passage','Immersione']
];
export const TRANSITIONS=MIX_CHOICES.map(entry=>entry[0]);
export const LIVE_FILTERS=[
 ['mosaic','Mosaico'],['rgb','RGB'],['glitch','Glitch'],['glyph','Segni'],
 ['edge','Contorni'],['warp','Distorsione'],['glass','Rifrazione 2D'],['feedback','Eco'],['scan','Linee modulate'],['palette','Mappa tonale']
];
export const LIVE_BUSES=[['A','Scena A'],['B','Scena B'],['output','Uscita']];
export function sceneOnly(raw){
 let count=0;const copy=(v,depth)=>{if(++count>150000||depth>14)return null;if(v===null||typeof v==='boolean'||typeof v==='string')return v;if(typeof v==='number')return Number.isFinite(v)?v:0;if(Array.isArray(v))return v.slice(0,10000).map(x=>copy(x,depth+1));if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v))if(!forbidden.has(k))o[k]=copy(v[k],depth+1);return o;}return null;};return copy(raw,0)||{};
}
const humanName=key=>key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^finish /,'Filtro ').replace(/^p([A-Z])/,'Granelli $1');
function route(v){return {deck:v?.deck==='B'?'B':'A',path:label(v?.path,'scale',120),min:number(v?.min,0,-1e6,1e6),max:number(v?.max,1,-1e6,1e6),from:/^#[a-f\d]{6}$/i.test(v?.from)?v.from:'#000000',to:/^#[a-f\d]{6}$/i.test(v?.to)?v.to:'#ffffff'};}
export function normalizePlayground(raw){
 if(!raw||typeof raw!=='object')return null;
 const deck=d=>{
  const state=sceneOnly(d?.state),hasScene=state&&typeof state==='object'&&!Array.isArray(state)&&Object.keys(state).length;
  if(hasScene){migrateGrainSizes(state,state);migrateFiberMaterial(state);}
  return {name:label(d?.name,'Scena'),state:hasScene?state:{},phase:number(d?.phase,0,0,1e9),ratio:number(d?.ratio,number(raw.ratio,16/9,.1,10),.1,10),playing:d?.playing!==false};
 };
 const c={version:2,decks:{A:deck(raw.decks?.A),B:deck(raw.decks?.B)},mix:number(raw.mix,0,0,1),transition:TRANSITIONS.includes(raw.transition)?raw.transition:'fade',direction:number(raw.direction,0,0,3)|0,duration:number(raw.duration,2,.05,64),unit:raw.unit==='beats'?'beats':'seconds',bpm:number(raw.bpm,120,30,300),curve:['linear','smooth','in','out'].includes(raw.curve)?raw.curve:'smooth',quantize:!!raw.quantize,master:number(raw.master,1,0,1),blackout:false,resolution:[360,540,720,1080].includes(raw.resolution)?raw.resolution:540,autoQuality:raw.autoQuality!==false,macros:[],bindings:{},xyX:number(raw.xyX,0,0,7)|0,xyY:number(raw.xyY,1,0,7)|0};
 if(raw.ultraBanks)c.ultraBanks=sceneOnly(raw.ultraBanks);
 c.ratio=number(raw.ratio,16/9,.1,10);const old=Array.isArray(raw.slots)?raw.slots:[];
 c.flow=normalizeFlow(raw.flow);
 // Keep a recovered transition editable without restarting the director.
 const recall=raw.recalledMix,style=recall?.style;
 if(style&&style.id===c.transition&&TRANSITIONS.indexOf(style.id)>=7){
  const pair=a=>[0,1].map(i=>number(a?.[i],.5,-2,3));
  const recovered={id:style.id,source:pair(style.source),target:pair(style.target),reverse:!!style.reverse,
   gesture:label(style.gesture,''),medium:label(style.medium,''),direction:style.direction===-1?-1:1};
  for(const key of ['angle','amount','pitch','seed','level','motif','accent'])recovered[key]=number(style[key],0,-1e6,1e6);
  const signal={};
  for(const k of ['low','kick','high','hat','accent','onset','drop'])signal[k]=number(recall.signal?.[k],0,0,1);
  c.recalledMix={style:recovered,force:number(recall.force,.65,0,2),signal};
 }
 if(c.flow.mode==='single'&&raw.singleScene&&Number.isFinite(raw.singleScene.state?.volume))c.singleScene=deck(raw.singleScene);
 c.bDesaturation=number(raw.bDesaturation,0,0,1);
 c.bSignal=number(raw.bSignal,1,-1,1);
 c.previewB=raw.previewB===true;
 // A prepared scene is reproducible from its recipe. Store that recipe instead
 // of a third copy of the complete render state in every performance project.
 const manual=raw.cue||{};
 const settings=normalizeFlow({seed:(c.flow.seed^0x6d2b79f5)>>>0,...manual.settings});
 const saved=manual.prepared;
 c.cue={settings,prepared:saved?.recipe&&Number.isFinite(saved.recipe.seed)&&Number.isFinite(saved.recipe.step)
  ?{recipe:normalizeFlow(saved.recipe),ratio:number(saved.ratio,c.ratio,.1,10),name:label(saved.name,'Scena generata')}:null};
 c.liveFx=Object.fromEntries(LIVE_BUSES.map(([bus])=>[bus,Object.fromEntries(LIVE_FILTERS.map(([id])=>[id,number(raw.liveFx?.[bus]?.[id],0,0,1)]))]));
 c.freeze=false;c.strobe=false;c.invert=raw.invert===true;
 c.banks=Object.fromEntries(['A','B'].map(id=>[id,Array.from({length:8},(_,i)=>{
  const source=raw.banks?.[id]?.[i];if(!source?.state)return null;
  const thumbnail=typeof source.thumbnail==='string'&&source.thumbnail.length<35900&&/^data:image\/(?:webp|png);base64,[a-zA-Z0-9+/=]+$/.test(source.thumbnail)?source.thumbnail:'';
  return {...deck(source),thumbnail};
 })]));
 c.alphaOutput=!!raw.alphaOutput;c.externalClock=!!raw.externalClock;
 c.variationAmount=number(raw.variationAmount,.27,.1,1);
 c.memories=Array.from({length:8},(_,i)=>cleanMemory(raw.memories?.[i],c));
 c.memoryBeats=number(raw.memoryBeats,2,0,32);
 c.memoryLocks=Array.from({length:9},(_,i)=>!!raw.memoryLocks?.[i]);
 c.modulations=(Array.isArray(raw.modulations)?raw.modulations:[]).slice(0,252)
  .filter(m=>MOD_SOURCES.some(([source])=>m?.source===source)&&modTarget(m.target))
  .map(m=>({source:m.source,target:m.target,depth:number(m.depth,.35,-1,1),...(m.source.startsWith('td')?{low:number(m.low,0,0,1),high:number(m.high,1,0,1),smooth:!!m.smooth,hold:!!m.hold}:{}),rate:number(m.rate,.25,.03,4)}));
 c.lfos=normalizeLfos(raw.lfos,c.modulations);
 c.sequence=normalizeSequence(raw.sequence,modTarget);
 c.director={brief:typeof raw.director?.brief==='string'?raw.director.brief.slice(0,4000):'',memory:typeof raw.director?.memory==='string'?raw.director.memory.slice(0,3000):'',history:Array.isArray(raw.director?.history)?raw.director.history.slice(-8).map(h=>({at:label(h.at,'',40),observation:label(h.observation,'',1000),intent:label(h.intent,'',1000),name:label(h.name),source:label(h.source,'',20)})):[]};
 c.macros=Array.from({length:8},(_,i)=>{const v=raw.macros?.[i]||old[i]||{};return {name:label(v.name||v.label,'Macro '+(i+1),40),value:number(v.value,0,0,1),routes:(Array.isArray(v.routes)?v.routes:old[i]?[{deck:'A',path:v.param,min:v.min,max:v.max}]:[]).slice(0,16).map(route)};});
 for(const macro of c.macros)for(const route of macro.routes)migrateMacroRoute(c,route);
 normalizeMapping(c,raw);
 return c;
}
export function defaultPlayground(snapshot){
 const s=sceneOnly(snapshot.state),b=sceneOnly(snapshot.state);
 Object.assign(b,{sceneGrains:grainMix(s)>.5?.16:1,pCount:28000,pTrailCount:0,pOpacity:.55,pSize:2.3,pFill:.15});
 b.palette=s.palette.length>1?s.palette.slice().reverse():['#3249a3',s.palette[0], '#c2faff'];
 const specs=[['Dimensione','scale',.5,1.7],['Deformazione','deform',0,.75],['Velocità','speed',.25,2],['Colore','gradientOffset',0,1],['Metallo','metal',0,1],['Luce','environmentPower',0,2],['Bagliore','glow',0,1],['Granelli','sceneGrains',0,1]];
 const seed=globalThis.crypto?.getRandomValues(new Uint32Array(1))[0]??Math.floor(Math.random()*4294967296);
 const c=normalizePlayground({flow:{seed},resolution:1080,ratio:snapshot.ratio,decks:{A:{name:snapshot.name,state:s,phase:snapshot.phase,ratio:snapshot.ratio},B:{name:snapshot.name+' · B',state:b,phase:snapshot.phase,ratio:snapshot.ratio}},macros:specs.map(([name,path,min,max])=>({name,value:clamp(((s[path]??min)-min)/(max-min)),routes:[{deck:'A',path,min,max}]}))});
 c.macros[7].value=grainMix(s);
 seedLivePatches(c);return c;
}
import {isMotionAngle} from './motion-keyframes.js?v=0c194c4c59e0';
import {CELLULAR_PHASES} from './cellular-form.js?v=0c194c4c59e0';
const enumValues={environment:ENVIRONMENTS.map(([v])=>v),fiberTarget:Object.keys(FIBER_TARGETS),bgMode:['solid','gradient','studio','transparent'],blendMode:['normal','add','screen'],curve:['sine','triangle','soft'],mode:['wave','cycle'],axis:['x','y','z']};
export function parameterCatalog(s){
 const entries=[];
 const add=(path,name,kind,min=0,max=1,step=.01,values)=>{
  const location=locationFor(path);
  entries.push({path,name,kind,min,max,step,values,group:location?.group||'shape',section:location?.section,order:location?.order});
 };
 add('ultra.enabled','Simulazione organica','boolean');
 for(const e of ultraParameters({...s.ultra,enabled:true},s)){
  add(e.path,e.name,'number',e.min,e.max,e.step);entries.at(-1).group=e.group;
 }
 add('thinShellMode',CONTROL_NAMES.thinShellMode,'boolean');
 add('sceneGrains',CONTROL_NAMES.sceneGrains||'Quota di granelli','number',0,1,.001);
 for(const row of s.parameterRoutes||[]){
  const address='signal:'+row.source+':'+row.target+':';
  const title=(CONTROL_NAMES[row.source]||META[row.source]?.[0]||row.source)+' → '+(CONTROL_NAMES[row.target]||META[row.target]?.[0]||row.target);
  add(address+'depth',title+' · quantità','number',-1,1,.01);
  add(address+'delayMs',title+' · ritardo (ms)','number',0,4000,1);
  add(address+'enabled',title+' · attivo','boolean',0,1,1);
 }
 if(s.imageGraph?.nodes?.length){
  add('imageGraph.enabled','Rete di filtri · attiva','boolean',0,1,1);
  for(const node of s.imageGraph.nodes){
   if(!Object.hasOwn(IMAGE_OPERATORS,node.op))continue;
   const base='imageGraph.node.'+node.id+'.',op=IMAGE_OPERATORS[node.op],label=op.label+' · '+node.id+' · ';
   add(base+'enabled',label+'attivo','boolean',0,1,1);
   for(const [key,p] of Object.entries(op.params)){
    if(p.choices)add(base+key,label+p.label,'enum',0,p.choices.length-1,1,p.choices);
    else add(base+key,label+p.label,'number',p.min,p.max,p.step);
   }
  }
 }
 const meta={...META,...PARTICLE_META};
 for(const [key,value]of Object.entries(s)){
  if(forbidden.has(key)||key==='sceneGrains'||key==='thinShellMode'||LEGACY_KEYS.has(key)||legacyLight.test(key)||/Version$|^seed$|^motionPeriod$/.test(key))continue;
  if(key==='pShadowLight'){
   const [label,min,max,step]=meta[key];add(key,CONTROL_NAMES[key]||label,'number',min,max,step);
   entries.at(-1).choices=[{value:-1,label:'Automatica · più intensa'},...(s.lights||[]).map((l,i)=>({value:l.id,label:'Luce '+(i+1)}))];
  }
  else if(typeof value==='number'&&Object.hasOwn(meta,key)){const m=meta[key];add(key,(CONTROL_NAMES[key]||m[0]).replace(/ · [×°]$/,''),'number',m[1],m[2],m[3]);}
  else if(typeof value==='boolean'&&!/^(animate|assistant)/.test(key))add(key,CONTROL_NAMES[key]||({grainMotion:'Movimento dei granelli',finishEnabled:'Filtri',finishTone:'Correzione colore',photoAll:'Correggi anche il fondale',environmentRotate:'Ruota ambiente',light2:'Seconda luce',thinShellMode:'Lamine trasparenti · senza rifrazione'}[key]??humanName(key)),'boolean',0,1,1);
  else if(typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value))add(key,CONTROL_NAMES[key]||({background:'Colore del fondale',background2:'Secondo colore del fondale',internalColor:'Colore interno',sssColor:'Colore della diffusione'}[key]??humanName(key)),'color');
  else if(Object.hasOwn(enumValues,key)&&enumValues[key].includes(value))add(key,CONTROL_NAMES[key]||key,'enum',0,enumValues[key].length-1,1,enumValues[key]);
 }
 for(const [i,color]of (s.palette||[]).entries())if(/^#[a-f\d]{6}$/i.test(color))add('palette.'+i,'Palette · colore '+(i+1),'color');
 for(const [i,color] of (s.finishPaletteColors||[]).entries())if(/^#[a-f0-9]{6}$/i.test(color))add('finishPaletteColors.'+i,'Mappa tonale · colore '+(i+1),'color');
 function addTrack(path,name,track){
  if(!track)return;
  for(const prop of ['enabled','amplitude','cycles','phase','direction','pace','pacePhase','hold']){
   if(!Object.hasOwn(track,prop))continue;
   const key=path+'.'+prop,range=pathMeta(key);
   if(range)add(key,name+' · '+range[0],prop==='enabled'?'boolean':'number',...range.slice(1));
  }
  for(const [prop,label] of [['mode','Modalità'],['curve','Curva'],['axis','Asse']]){
   const key=path.split('.').at(-1);
   // Only expose modes that the renderer can apply to this track.
   if(prop==='mode'&&!isMotionAngle(key)&&!CELLULAR_PHASES.includes(key)&&
      !['petalPhase','gradientOffset','colorWavePhase','petalFlowPhase','petalOrbitPhase','structFlowPhase','loopPhase','filPhase'].includes(key))continue;
   const values=enumValues[prop];
   if(values.includes(track[prop]))add(path+'.'+prop,name+' · '+label,'enum',0,values.length-1,1,values);
  }
 }
 for(const [key,track] of Object.entries(s.motions||{})){
  if(key!=='pVeilMorph')addTrack('motions.'+key,'Moto · '+(CONTROL_NAMES[key]||meta[key]?.[0]||key),track);
 }
 for(const [i,l]of (s.lights||[]).entries()){
  const types=LIGHT_TYPES.map(([id])=>id);
  if(types.includes(l.type))add('lights.'+i+'.type','Luce '+(i+1)+' · forma della sorgente','enum',0,types.length-1,1,types);
  for(const [k,m]of Object.entries(LIGHT_META))if(Number.isFinite(l[k]))add(`lights.${i}.${k}`,`Luce ${i+1} · ${m[0]}`,'number',m[1],m[2],m[3]);
  for(const k of ['enabled','visible'])if(typeof l[k]==='boolean')add(`lights.${i}.${k}`,`Luce ${i+1} · ${k==='enabled'?'Accesa':'Visibile'}`,'boolean',0,1,1);
  if(/^#[a-f\d]{6}$/i.test(l.color))add(`lights.${i}.color`,`Luce ${i+1} · colore`,'color');
  for(const [kind,name] of [['orbit','Orbita'],['pulse','Pulsazione']])addTrack('lights.'+i+'.'+kind,'Luce '+(i+1)+' · '+name,l[kind]);
 }
 // Individual force controls retain their existing fields and dimensions.
 for(const collection of ['forcePoints','forcePaths'])for(const [i,f]of (s[collection]||[]).entries())for(const [k,v]of Object.entries(f)){
  const fieldMeta=collection==='forcePaths'?PATH_META:FORCE_META;
  if(typeof v==='number'&&Object.hasOwn(fieldMeta,k)){const m=fieldMeta[k];add(`${collection}.${i}.${k}`,`${collection==='forcePaths'?'Percorso':'Campo'} ${i+1} · ${m[0]}`,'number',m[1],m[2],m[3]);}
  if(typeof v==='boolean'){
   const target=collection==='forcePaths'?'Percorso':'Campo';
   const property={enabled:'attivo',closed:'chiuso'}[k]||k;
   add(`${collection}.${i}.${k}`,`${target} ${i+1} · ${property}`,'boolean',0,1,1);
  }
 }
 return entries;
}
function imageParameter(s,path){
 const [,id,key]=/^imageGraph\.node\.([a-zA-Z0-9_-]+)\.([a-zA-Z0-9]+)$/.exec(path)||[];
 const node=id&&s.imageGraph?.nodes.find(n=>n.id===id);
 return node&&(key==='enabled'||Object.hasOwn(IMAGE_OPERATORS[node.op].params,key))?{node,key}:null;
}
function signalParameter(s,path){
 const [,source,target,key]=path.split(':');
 if(!['depth','delayMs','enabled'].includes(key))return;
 const route=s.parameterRoutes?.find(row=>row.source===source&&row.target===target);
 return route&&{route,key};
}
export function readParameter(s,path){
 if(path==='thinShellMode')return (s.thinShell||0)>.5;
 if(path.startsWith('ultra.')&&!s.ultra?.config)s={ultra:colonyDefaults(s.ultra)};
 if(path.startsWith('signal:')){
  const slot=signalParameter(s,path);
  return slot?(slot.route[slot.key]??(slot.key==='enabled'?true:0)):undefined;
 }
 if(path.startsWith('imageGraph.node.')){
  const slot=imageParameter(s,path);return slot?(slot.key==='enabled'?slot.node.enabled:slot.node.params[slot.key]):undefined;
 }
 if(path==='sceneGrains')return grainMix(s);if(path==='thinFilm'&&cloudBody(s)&&grainMix(s)>=1)return s.pFilm;let o=s;for(const k of path.split('.')){if(forbidden.has(k)||!o||!Object.hasOwn(o,k))return undefined;o=o[k];}return o;}
export function writeParameter(s,entry,value,phase){
 if(!entry)return false;
 if(entry.path==='grainMotion'&&Number.isFinite(phase)){
  setGrainMotion(s,!!value,phase);return true;
 }
 if(entry.path==='thinShellMode'){s.thinShellMode=!!value;syncMaterialControl(s,'thinShellMode');return true;}
 if(entry.path==='keepMotionSpeed'){setKeepMotionSpeed(s,!!value);return true;}
 if(entry.path==='duration'){
  if(!Number.isFinite(value))return false;
  setDuration(s,clamp(value,entry.min,entry.max));return true;
 }
 if(entry.path.startsWith('signal:')){
  const slot=signalParameter(s,entry.path);
  if(!slot||slot.key!=='enabled'&&!Number.isFinite(value))return false;
  const next=slot.key==='enabled'?!!value:slot.key==='depth'?clamp(value,-1,1):clamp(Math.round(value),0,4000);
  s.parameterRoutes=s.parameterRoutes.map(row=>row===slot.route?{...row,[slot.key]:next}:row);
  return true;
 }
 if(entry.path.startsWith('imageGraph.node.')){
  const slot=imageParameter(s,entry.path);if(!slot)return false;
  const {node,key}=slot,p=IMAGE_OPERATORS[node.op].params[key];
  let next;
  if(key==='enabled')next={...node,enabled:!!value};
  else{
   if(p.choices?!p.choices.includes(value):!Number.isFinite(value))return false;
   const val=p.choices?value:clamp(p.step===1?Math.round(value):value,p.min,p.max);
   next={...node,params:{...node.params,[key]:val}};
  }
  s.imageGraph={...s.imageGraph,nodes:s.imageGraph.nodes.map(n=>n.id===node.id?next:n)};
  return true;
 }
 if(entry.path==='imageGraph.enabled'){if(!s.imageGraph)return false;s.imageGraph={...s.imageGraph,enabled:!!value};return true;}
 if(entry.path.startsWith('ultra.')){
  if(entry.path==='ultra.enabled'){s.ultra=colonyDefaults({...s.ultra,enabled:!!value});return true}
  const route=ULTRA_PARAMS.find(e=>e.path===entry.path);
  if(!route||!Number.isFinite(value))return false;
  const u=colonyDefaults(s.ultra),last=route.ultra.at(-1);
  if(route.ultra.length===1)u[last]=clamp(value,route.min,route.max);
  else {
   const group=route.ultra[1];
   u.config={...u.config,[group]:{...u.config[group],[last]:clamp(value,route.min,route.max)}};
  }
  s.ultra=u;return true;
 }
 const keys=entry.path.split('.');let o=s;for(const k of keys.slice(0,-1)){if(forbidden.has(k)||!o||!Object.hasOwn(o,k))return false;o=o[k];}const k=keys.at(-1);if(forbidden.has(k)||!o||k!=='sceneGrains'&&!Object.hasOwn(o,k))return false;
 if(entry.kind==='color'){if(!/^#[a-f\d]{6}$/i.test(value))return false;o[k]=value;}
 else if(entry.kind==='enum'){if(!entry.values.includes(value))return false;o[k]=value;}
 else if(entry.kind==='boolean')o[k]=!!value;
 else {if(!Number.isFinite(value))return false;const v=clamp(value,entry.min,entry.max);o[k]=entry.step>=1?clamp(entry.min+Math.round((v-entry.min)/entry.step)*entry.step,entry.min,entry.max):v;}
 if(o===s)syncMaterialControl(s,k);
 return true;
}
export function colorMix(a,b,t){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');}
export function parameterFromUnit(entry,v){v=clamp(v);if(entry.choices)return entry.choices[Math.round(v*(entry.choices.length-1))].value;return entry.kind==='boolean'?v>=.5:entry.kind==='enum'?entry.values[Math.round(v*(entry.values.length-1))]:entry.min+v*(entry.max-entry.min);}
export function axisValue(value){return clamp((Math.abs(value)<.12?0:Math.sign(value)*(Math.abs(value)-.12)/.88)/2+.5);}
export function catchesValue(previous,next,current){return Math.abs(next-current)<.06||(Number.isFinite(previous)&&(previous-current)*(next-current)<=0);}
export function transitionSeconds(c){return c.duration*(c.unit==='beats'?60/c.bpm:1);}
export function ease(t,curve){return curve==='smooth'?t*t*(3-2*t):curve==='in'?t*t:curve==='out'?1-(1-t)*(1-t):t;}
export function transitionValue(job,time){const t=clamp((time-job.start)/job.seconds);return job.from+(job.to-job.from)*ease(t,job.curve);}
