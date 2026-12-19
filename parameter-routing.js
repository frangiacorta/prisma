import {ultraParameters,ULTRA_PARAMS} from './ultra.js?v=ceb9788a771e';
import {GROUPS,META} from './model.js?v=ceb9788a771e';
import {CONTROL_NAMES} from './control-vocabulary.js?v=ceb9788a771e';
import {LIGHT_META,lightLabel,syncMaterialControl} from './studio-model.js?v=ceb9788a771e';
import {FORCE_META} from './particle-forces.js?v=ceb9788a771e';
import {PATH_META} from './particle-paths.js?v=ceb9788a771e';
import {cloudBody,grainMix} from './body-layers.js?v=ceb9788a771e';
import {parameterUnits} from './parameter-units.js?v=ceb9788a771e';
import {smoothUnit} from './animation-clock.js?v=ceb9788a771e';
import {hasMotionPoints,motionPointOffset,pointTurns} from './motion-keyframes.js?v=ceb9788a771e';

export const MAX_ROUTES=64;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const ROUTE_CURVES=[['linear','Lineare'],['smooth','Morbida'],['early','Prima metà'],['late','Seconda metà']];
const curves=new Set(ROUTE_CURVES.map(([key])=>key));
// Phaser's published GLSL kernel, adapted to JavaScript for staggered routes.
// https://github.com/DBraun/PhaserCHOP/tree/5f06605f0ac357a50269c0cb3d232de5ee48c5c0#the-phaser-glsl-function
/*
MIT License

Copyright (c) 2019 David Braun

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
function phaser(progress,phase,edge){
 return clamp((phase-1+progress*(1+edge))/edge,0,1);
}
export function routeResponse(unit,curve='linear',inputStart=0,inputEnd=1,bend=0){
 // Endpoints are fractions of the source domain; equal endpoints act as a gate.
 let t=inputEnd===inputStart?Number(unit>=inputStart):clamp((unit-inputStart)/(inputEnd-inputStart),0,1);
 if(curve==='early'||curve==='late')t=smoothUnit(phaser(t,curve==='early'?1:0,1));
 else if(curve==='smooth')t=smoothUnit(t);
 return bend?t/(t+(1-t)*2**(3*bend)):t;
}
const collections={lights:LIGHT_META,forcePoints:FORCE_META,forcePaths:PATH_META};
const componentPath=/^(lights|forcePoints|forcePaths)\.([1-9]\d{0,6})\.([A-Za-z]+)$/;
// Clock configuration, selectors, legacy storage and alternate names for the
// same material property do not represent independent continuous signals.
const excluded=new Set('duration speed motion motionPeriod baseForm pTarget pFamily pLiving pFilm pVeilSourceKind pVeilFromForm pVeilMorph pVolumeSource finishGlitchSoftness hollow wallThickness thinShell pShadowLight'.split(' '));
const parameters=new Map();
for(const [key,meta] of Object.entries(META)){
 if(excluded.has(key)||/Version$|Seed$|^light2?(?:Angle|Height|Power|Size)$/.test(key)||parameterUnits(key,meta).choices)continue;
 const group=key==='pVolumeDolly'?'background':key.startsWith('finish')?'filters':key.startsWith('dyn')?'interaction':Object.entries(GROUPS).find(([,keys])=>keys.includes(key))?.[0]||'shape';
 parameters.set(key,{path:key,name:CONTROL_NAMES[key]||meta[0],min:meta[1],max:meta[2],step:meta[3],group});
}

export function routeTarget(path){
 if(typeof path!=='string')return;
 if(path.startsWith('ultra.'))return ULTRA_PARAMS.find(e=>e.path===path);
 if(parameters.has(path))return parameters.get(path);
 const parts=componentPath.exec(path);
 if(!parts)return;
 const [,collection,id,key]=parts,table=collections[collection];
 if(!Object.hasOwn(table,key)||Number(id)>1000000)return;
 const [name,min,max,step]=table[key];
 return {path,name,min,max,step,collection,id:Number(id),key,group:collection==='lights'?'light':'interaction'};
}

const descriptor=routeTarget;
export function routeCatalog(state){
 const result=[...parameters.values()].filter(entry=>entry.path==='sceneGrains'||Number.isFinite(state[entry.path]));
 // Fluoddity stays addressable while it is off: a link made now waits for it.
 result.push(...ultraParameters({...state.ultra,enabled:true},state));
 for(const [collection,meta] of Object.entries(collections)){
  for(const [index,element] of (state[collection]||[]).entries()){
   const label=collection==='lights'?lightLabel(element,index):(collection==='forcePoints'?'Campo ':'Percorso ')+element.id;
   for(const key of Object.keys(meta)){
    const entry=descriptor(collection+'.'+element.id+'.'+key);
    if(entry&&Number.isFinite(element[key]))result.push({...entry,name:label+' · '+entry.name});
   }
  }
 }
 return result;
}

export function routeProblem(rows,{source,target}={}){
 if(!descriptor(source)||!descriptor(target))return 'Scegli una sorgente e una destinazione.';
 if(source===target)return 'Sorgente e destinazione coincidono.';
 if(rows.length>=MAX_ROUTES)return 'Hai raggiunto il limite di '+MAX_ROUTES+' collegamenti.';
 if(rows.some(row=>row.source===source&&row.target===target))return 'Questo collegamento esiste già.';
 const pending=[target],seen=new Set();
 while(pending.length){
  const key=pending.pop();
  if(key===source)return 'Questo collegamento chiuderebbe un ciclo.';
  if(seen.has(key))continue;
  seen.add(key);
  for(const row of rows)if(row.source===key)pending.push(row.target);
 }
 return '';
}

export function normalizeRoutes(raw){
 const rows=[];
 if(!Array.isArray(raw))return rows;
 for(const row of raw.slice(0,MAX_ROUTES)){
  if(!row||routeProblem(rows,row))continue;
  const clean={source:row.source,target:row.target,depth:Number.isFinite(row.depth)?clamp(row.depth,-1,1):.5,enabled:row.enabled!==false};
  if(row.curve!=='linear'&&curves.has(row.curve))clean.curve=row.curve;
  if(Number.isFinite(row.delayMs)&&row.delayMs>0)clean.delayMs=clamp(Math.round(row.delayMs),0,4000);
  for(const [key,fallback,min] of [['inputStart',0,0],['inputEnd',1,0],['bend',0,-1]]){
   if(Number.isFinite(row[key])){
    const value=clamp(row[key],min,1);
    if(value!==fallback)clean[key]=value;
   }
  }
  rows.push(clean);
 }
 return rows;
}

const plans=new WeakMap(),routeKeys=['source','target','enabled','depth','curve','inputStart','inputEnd','bend','delayMs'];
function routePlan(routes){
 const saved=plans.get(routes);
 if(saved&&saved.keys.length===routes.length&&saved.keys.every((key,i)=>{
  const row=routes[i];
  return routeKeys.every(name=>key[name]===row?.[name]);
 }))return saved.plan;
 const inputs=new Map();
 for(const row of normalizeRoutes(routes)){
  if(!row.enabled||row.depth===0)continue;
  const incoming=inputs.get(row.target)||[];
  incoming.push({...row,source:descriptor(row.source)});
  inputs.set(row.target,incoming);
 }
 const sorted=[],seen=new Set();
 function visit(key){
  if(seen.has(key)||!inputs.has(key))return;
  seen.add(key);
  const edges=inputs.get(key);
  for(const edge of edges)visit(edge.source.path);
  sorted.push({target:descriptor(key),edges});
 }
 for(const key of inputs.keys())visit(key);
 const keys=routes.slice(0,MAX_ROUTES).map(row=>({...row}));
 const plan={sorted,inputs,rest:sorted.filter(({target})=>!target.ultra)};
 plans.set(routes,{plan,keys});
 return plan;
}

export {read as routeValue};
function read(state,entry){
 if(entry.ultra)return entry.ultra.reduce((obj,k)=>obj?.[k],state.ultra);
 if(entry.collection)return state[entry.collection]?.find(item=>item.id===entry.id)?.[entry.key];
 if(entry.path==='sceneGrains')return grainMix(state);
 if(entry.path==='thinFilm'&&cloudBody(state)&&grainMix(state)>=1)return state.pFilm;
 return state[entry.path];
}

export function sceneSignal(state,path){
 const entry=descriptor(path);
 if(!entry)return;
 const value=read(state,entry);
 if(Number.isFinite(value))return clamp((value-entry.min)/(entry.max-entry.min),0,1);
}

// Keep the stored controls and tracks untouched. Bake only routed values for
// this frame so subsequent geometry, material, simulation and filter passes
// all see the same inputs and cannot sample a target's automation twice.
export function applyParameterRoutes(state,sample=()=>state){
 if(!Array.isArray(state.parameterRoutes)||!state.parameterRoutes.length)return state;
 const {sorted,rest,inputs}=routePlan(state.parameterRoutes);
 // A switched-off Fluoddity keeps its links but receives nothing: the frame
 // stays the authored state until the simulation is enabled.
 const plan=state.ultra?.enabled?sorted:rest;
 if(!plan.length)return state;
 const frame=sample(0),values=new Map(),frames=new Map([[0,frame]]),samples=new Map();
 // Sample the automation at its past timestamp, including upstream links.
 // Scrubbing and export can start on any frame without replaying the scene.
 function at(target,lag){
  if(!samples.has(lag))samples.set(lag,new Map());
  const cached=samples.get(lag);
  if(cached.has(target.path))return cached.get(target.path);
  if(target.ultra&&!state.ultra?.enabled)return undefined;
  if(!frames.has(lag))frames.set(lag,sample(lag));
  const base=read(frames.get(lag),target);
  if(!Number.isFinite(base))return base;
  let delta=0;
  for(const {source,depth,curve,inputStart,inputEnd,bend,delayMs=0} of inputs.get(target.path)||[]){
   const value=at(source,lag+delayMs);
   if(Number.isFinite(value))delta+=routeResponse((value-source.min)/(source.max-source.min),curve,inputStart,inputEnd,bend)*depth;
  }
  let next=base;
  if(delta){
   next=clamp(base+delta*(target.max-target.min),target.min,target.max);
   if(target.step>=1)next=clamp(target.min+Math.round((next-target.min)/target.step)*target.step,target.min,target.max);
  }
  cached.set(target.path,next);
  return next;
 }
 for(const {target} of plan){
  const next=at(target,0);
  if(Number.isFinite(next)&&next!==read(frame,target))values.set(target.path,next);
 }
 if(!values.size)return state;
 const result={...state,parameterRoutes:[]};
 // Keep the compiled geometry pass through a zero crossing. This flag
 // belongs to the evaluated frame and never enters the authored project.
 if(inputs.has('fieldShift')||inputs.has('fieldTwist'))result._spatialMotionRoute=true;
 for(const {target} of plan){
  if(!values.has(target.path))continue;
  const value=values.get(target.path);
  if(target.ultra){
   if(result.ultra)writeColony(result,state,target,value);
   continue;
  }
  if(target.collection){
   const collection=target.collection;
   if(result[collection]===state[collection])result[collection]=state[collection].map(item=>({...item}));
   const item=result[collection].find(item=>item.id===target.id);
   if(collection==='lights'){
    if(['x','y','z'].includes(target.key)&&item.orbit?.enabled){
     const pose=frame.lights.find(item=>item.id===target.id);
     Object.assign(item,{x:pose.x,y:pose.y,z:pose.z,orbit:{...item.orbit,enabled:false}});
    }
    if(target.key==='power'&&item.pulse?.enabled)item.pulse={...item.pulse,enabled:false};
   }
   item[target.key]=value;
  }else{
   const key=target.path;
   result[key]=value;
   if(state.motions?.[key]?.enabled){
    if(result.motions===state.motions)result.motions={...state.motions};
    result.motions[key]={...state.motions[key],enabled:false};
   }
   if(key==='environmentAngle')result.environmentRotate=false;
   syncMaterialControl(result,key);
  }
 }
 return result;
}
// One Fluoddity value goes into this frame's private copy of the simulation.
function writeColony(result,state,entry,value){
 if(result.ultra===state.ultra)result.ultra=structuredClone(state.ultra);
 const object=entry.ultra.slice(0,-1).reduce((obj,k)=>obj?.[k],result.ultra);
 if(object)object[entry.ultra.at(-1)]=value;
}

// Timeline keys of Fluoddity live beside the simulation, in ultra.motions,
// one curve per control. Bake them like a link: the colony, the gates that
// read it and the links that start from it see one value for this frame.
export function colonyKeys(state,phase){
 const tracks=state.ultra?.enabled&&state.ultra.motions;
 if(!tracks)return state;
 let result=state;
 for(const entry of ULTRA_PARAMS){
  const track=tracks[entry.ultra.at(-1)],base=read(state,entry);
  if(!hasMotionPoints(track)||!Number.isFinite(base))continue;
  const value=clamp(base+motionPointOffset(track.points,pointTurns(track,state,phase/(Math.PI*2))),entry.min,entry.max);
  if(!Number.isFinite(value))continue;
  if(result===state)result={...state};
  writeColony(result,state,entry,value);
 }
 // The copy is final: a later pass over this frame must not key it again.
 if(result!==state)result.ultra.motions={};
 return result;
}
