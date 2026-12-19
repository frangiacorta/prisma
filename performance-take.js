import {recordLattice} from './dynamics.js?v=8ebd98b0900c';
import {FINISH_FILTERS} from './finishing.js?v=8ebd98b0900c';
import {LIVE_FILTERS,normalizePlayground} from './playground-model.js?v=8ebd98b0900c';
import {normalizeCreation} from './creative-model.js?v=8ebd98b0900c';
import {shellVectors,shellKeys} from './phrase-shell.js?v=8ebd98b0900c';
import {presetDocument,uniqueDownloadName} from './preset-files.js?v=8ebd98b0900c';

const mixerKeys='mix resolution autoQuality master transition direction duration curve unit bpm bSignal bDesaturation flowMixStyle recalledMix musicHue musicZoom musicLight flash blackout freeze impact alphaOutput invert'.split(' ');
const privateKeys=new Set(['audioClip','playground','bodyTracking','audioReactive','assistantHistory','_dynamics','_veilSource']);
const transient=new Set(['_musicShell','_flowProfile','_matrixMotion','_flowWarpPhase','_volumeDolly','_volumeCamera','_grainIntersections','_spatialMotionRoute']);
const allowed=k=>!privateKeys.has(k)&&(!k.startsWith('_')||transient.has(k))&&!['__proto__','prototype','constructor'].includes(k);
const parts=(s,keys)=>Object.fromEntries(keys.filter(k=>s?.[k]!==undefined).map(k=>[k,s[k]]));
const copy=x=>JSON.parse(JSON.stringify(x));
export function saveTake(data,name){
 const link=document.createElement('a');
 link.download=uniqueDownloadName(name,data instanceof Blob?'prisma':'json');
 link.href=URL.createObjectURL(data instanceof Blob?data:new Blob([JSON.stringify(data)],{type:'application/json'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
// A frame references two independent scene versions. The ring stores deltas
// from immutable keyframes, never from a previous frame that could expire.
export class PerformanceTake{
 frames=[];versions=new WeakMap();serial=0;
 historyTime=0;pauseStarted=null;pausedTime=0;
 get duration(){return this.frames.length?this.frames.at(-1).time-this.frames[0].time:0}
 scene(deck){
  if(!deck?.lastScene)return null;
  const s=deck.presented||deck.lastScene,phase=deck.presentedPhase??deck.lastPhase??deck.phase;
  let base=this.versions.get(deck);
  // A modulation may mutate the same motion track object in place.
  const signature=JSON.stringify(Object.fromEntries(Object.entries(s.motions||{}).filter(([,m])=>m?.enabled)));
  if(!base){
   base={id:++this.serial,name:deck.name,ratio:deck.ratio,state:copy(parts(s,Object.keys(s).filter(allowed))),signature};
   this.versions.set(deck,base);
  }
  const diff={};
  if(base.signature!==signature)diff.motions=JSON.parse(signature);
  for(const key in s){
   if(!allowed(key)||key==='motions')continue;
   const val=s[key],v=base.state[key];
   if(val===v||val===undefined)continue;
   if(val&&typeof val==='object'){
    if(JSON.stringify(v)!==JSON.stringify(val))diff[key]=copy(val);
   }else diff[key]=val;
  }
  for(const k of transient)if(k in base.state&&s[k]===undefined)diff[k]=null;
  // A deck can present one image for many mixer ticks. Replaying a held
  // image as another render advances its feedback and physical simulation.
  const image=deck.presentedImage,grid=s.dynAmount>0&&image?recordLattice(deck.presentedDynamics):null;
  return {base,phase,diff,playing:deck.playing!==false,image:grid?{...image,grid}:image};
 }
 sample(time,decks,mix,filters,variants,output){
  // The short history follows the performance transport. A separately
  // armed set must still record the actual duration of a held image.
  const held=mix.flow?.enabled&&(mix.flow.paused||mix.freeze);
  if(held)this.pauseStarted??=time;
  else if(this.pauseStarted!==null){
   this.pausedTime+=time-this.pauseStarted;
   this.pauseStarted=null;
  }
  this.historyTime=(this.pauseStarted??time)-this.pausedTime;
  if(this.historyTime<(this.frames.at(-1)?.time??-1))this.frames=[];
  const rolling=!held&&this.historyTime-(this.frames.at(-1)?.time??-1)>=1/20-.001;
  if(!rolling&&!this.session)return;
  const control=parts(mix,mixerKeys);
  control.flow=parts(mix.flow,['enabled','mixForce']);
  control.flowSignal=parts(mix.flowSignal,['low','kick','high','hat','accent','onset','drop']);
  const A=this.scene(decks.A),B=this.scene(decks.B);
  if(!A&&!B)return;
  const frame={time,A,B,output,mix:copy(control),fx:copy(filters||{}),variants:Array.from(variants)};
  this.session?.push(frame);
  if(!rolling)return;
  this.frames.push({...frame,time:this.historyTime});
  while(this.historyTime-this.frames[0].time>30)this.frames.shift();
 }
 // Select the nearest presented sample even when the frame rate varies.
 nearest(time){
  const frames=this.frames;
  if(!frames.length)return -1;
  let low=0,high=frames.length-1;
  while(low<high){
   const mid=(low+high)>>1;
   if(frames[mid].time<time)low=mid+1;else high=mid;
  }
  return low&&time-frames[low-1].time<frames[low].time-time?low-1:low;
 }
 document(ratio){
  if(this.duration<.35)throw Error('Attendi almeno un secondo di esecuzione.');
  const bases={},start=this.frames[0].time;
  function compact(row){
   if(!row)return null;
   const {base,phase,diff}=row;
   bases[base.id]??={name:base.name,ratio:base.ratio,state:base.state};
   return {id:base.id,phase,diff,playing:row.playing,image:row.image};
  }
  return {prismaPerformance:1,ratio,start,bases,frames:this.frames.map(({time,A,B,...other})=>({at:time-start,A:compact(A),B:compact(B),...other}))};
 }
}
const valid=x=>x&&typeof x==='object'&&!Array.isArray(x);
const within=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
function validImage(im,deck){
 return im===undefined||valid(im)&&Number.isInteger(im.w)&&Number.isInteger(im.h)&&
  within(im.w,1,4096)&&within(im.h,1,4096)&&im.w*im.h<=8392704&&
  (im.clock===undefined||within(im.clock,0,1e10))&&(im.dt===undefined||within(im.dt,0,86400))&&(!deck||
    Number.isSafeInteger(im.n)&&im.n>=0&&
    (im.samples===undefined||Number.isInteger(im.samples)&&within(im.samples,1,16)&&['balanced','final'].includes(im.quality))&&(im.budget===undefined||within(im.budget,0,1)));
}
export function openTake(file,fragment=false){
 if(file?.prismaPerformance!==1||!valid(file.bases)||!within(file.ratio,.1,10)||!Array.isArray(file.frames)||!within(file.frames.length,fragment?1:2,1000)||Object.keys(file.bases).length>160)throw Error('Scegli una performance Prisma A/B.');
 const bases=new Map();
 for(const [id,b] of Object.entries(file.bases)){
  if(!valid(b?.state)||!within(b.ratio,.1,10))throw Error('Scena mancante.');
  bases.set(+id,{name:String(b.name).slice(0,120),ratio:b.ratio,state:parts(b.state,Object.keys(b.state).filter(allowed))});
 }
 let last=-1;
 for(const f of file.frames){
  if(!within(f.at,0,30.01)||f.at<=last||!within(f.mix?.mix,0,1)||!valid(f.fx)||!f.A&&!f.B)throw Error('Sequenza incompleta.');
  for(const row of [f.A,f.B])if(row&&(!bases.has(row.id)||!valid(row.diff)||!Number.isFinite(row.phase)))throw Error('Banco mancante.');
  if(!validImage(f.output,false)||[f.A,f.B].some(side=>!validImage(side?.image,true)))throw Error('Dimensione o tempo del fotogramma non valido.');
  const style=f.mix.flowMixStyle;
  if(style&&(!Array.isArray(style.source)||!Array.isArray(style.target)))throw Error('Transizione non valida.');
  last=f.at;
 }
 function state(row){
  if(!row)return null;
  const base=bases.get(row.id),raw={...base.state,...parts(row.diff,Object.keys(row.diff).filter(allowed))};
  const s=normalizeCreation({...raw,playground:null,audioClip:null});
  for(const k of ['flowCameraDepth','flowCameraOrigin'])if(within(raw[k],-1e5,1e5))s[k]=raw[k];
  const shell=shellVectors(raw).flat();
  shellKeys.forEach((k,i)=>{if(within(shell[i],-1,1))s[k]=shell[i]});
  for(const k of transient)if(typeof raw[k]==='boolean'||within(raw[k],-1e5,1e5))s[k]=raw[k];
  return {name:base.name,ratio:base.ratio,state:s,phase:row.phase,playing:row.playing!==false};
 }
 return {duration:last,frames:file.frames,ratio:file.ratio,start:Number(file.start)||0,state,
  // Test raw flags before normalizing a scene. Large archived sets are
  // compressed in independent blocks and may have thousands of frames.
  temporal(index){
   const f=file.frames[index];
   if(!f.mix.blackout&&f.fx.finishFeedback&&f.fx.finishEnabled!==false)return true;
   return [f.A,f.B].some((row,i)=>{
    if(!row)return false;
    const state=bases.get(row.id).state;
    const get=k=>Object.hasOwn(row.diff,k)?row.diff[k]:state[k];
    return f.variants?.[i]<1||(!row.image?.grid&&(get('dynAmount')>0||get('motions')?.dynAmount?.enabled))||
      (get('finishFeedback')&&get('finishEnabled')!==false&&!get('finishCompare'));
   });
  },
  project(index){
   const f=file.frames[index],A=state(f.A),B=state(f.B);
   if(!A||!B)return null;
   // The deck filters are already in the two presented states. Only the
   // post-mix bus has to be restored to the editable pad levels.
   const output={};
   for(const [key] of LIVE_FILTERS){
    const op=FINISH_FILTERS[key];
    if(f.fx[op.enabled])output[key]=f.fx[op.mix];
   }
   const style=f.mix.flow?.enabled?f.mix.flowMixStyle:f.mix.recalledMix?.style;
   const recalledMix=style?{style,force:f.mix.flow?.enabled?f.mix.flow.mixForce:f.mix.recalledMix.force,
    signal:f.mix.flow?.enabled?f.mix.flowSignal:f.mix.recalledMix.signal}:undefined;
   const pg=normalizePlayground({...f.mix,transition:style?.id||f.mix.transition,recalledMix,
    liveFx:{output},ratio:file.ratio,flow:{enabled:false},decks:{A,B}});
   const d=f.mix.mix<.5?A:B;
   return presetDocument({...d,name:'Ripresa A e B · '+f.at.toFixed(2)+' s',state:{...d.state,playground:pg}});
  },
  scene:(index,id)=>{const s=state(file.frames[index][id]);return s&&presetDocument(s)}};
}

