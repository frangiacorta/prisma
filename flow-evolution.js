import {flowPalette,flowColorMix as mix,sceneSeed} from './flow-model.js?v=de6ef6e95a17';
import {flowLampColors} from './flow-lighting.js?v=de6ef6e95a17';
import {journeyAt,journeyDepth} from './flow-journey.js?v=de6ef6e95a17';
import {swatch} from './flow-recipe.js?v=de6ef6e95a17';
import {sculptTargets,isPlainBody} from './music-sculpt.js?v=de6ef6e95a17';
import {routeTarget} from './parameter-routing.js?v=de6ef6e95a17';
import {grainMix} from './body-layers.js?v=de6ef6e95a17';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const ease=t=>t*t*(3-2*t);

// The slow edits are independent. Pressure, articulated beats and the
// existing scene animation remain separate inputs to the renderer.
function gesture(j,style){
 const axes=['open','reach','curl','fold','split','drift','shine','turn'];
 const sound=['intensity','travel','swirl','fold','detail','groove','light','travel'];
 const v={};
 for(let i=0;i<axes.length;i++){
  const depth=style?.[sound[i]]??1;
  v[axes[i]]=clamp(j.pose[i]*(.62+.58*depth),-1.22,1.22);
 }
 return v;
}

// Travel round the hue circle instead of crossing grey between complements.
// Keep the darkest stop as a recurring anchor while the lit rim moves farther.
function shift(hex,degrees,wash=0,accent=0){
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
 if(!d&&!wash&&!accent)return hex;
 const h=!d?3.5:hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4;
 const sat=d?d/(1-Math.abs(2*l-1)):0;
 const chroma=clamp(sat+(1-sat)*(.34+.22*accent));
 return swatch(h*60+degrees,chroma,clamp(l+(.18*wash+.09*accent)*4*l*(1-l)));
}
function pigments(s,flow,j,style,amount,plain){
 const base=s.palette;
 if(!base?.length||flow.colors==='current')return base;
 const auto=flow.colors==='auto',a=flow.mode==="mix"&&auto?base:flowPalette(flow);
 if(!a.length)return base;
 const tint=auto?style?.palette:null;
 const n=base.length===1&&plain?a.length:base.length;
 const get=(colors,i)=>colors[n===1?Math.floor(colors.length/2):Math.round(i*(colors.length-1)/(n-1))];
 return Array.from({length:n},(_,i)=>{
  const fraction=n===1?.7:i/(n-1);
  const c=auto?shift(get(a,i),j.hue*(.29+.84*fraction),j.wash,j.pose[4]):get(a,i);
  const music=tint?.length?mix(c,shift(get(tint,i),j.hue*.21),(.64-.19*j.energy)*(style.weight??1)):c;
  return mix(get(base,i),music,amount);
 });
}

// Always evaluate against the unmodified deck, never against the previous
// output. The transport supplies elapsed seconds after speed integration.
export function evolveScene(s,flow,time,style=null,journey=null){
 if(!(time>0)||!Number.isFinite(time)||flow.intensity===0)return {...s};
 const j=journey||journeyAt(flow,time,style);
 const seed=sceneSeed(flow)^(s.seed??0),v=gesture(j,style);
 const gain=j.gain*ease(clamp(time/2.1))*Math.pow(clamp((flow.intensity??.55)/.55,0,1.82),.74);
 const out={...s},locks=new Set(s.controlLocks);
 const shape=flow.shapeDepth??1;
 // Route bounds matter even between animation keys. In particular keep
 // films, roots, membrane layers and thin ribbons on their existing shader.
 function move(path,delta,low,high){
  const amount=journeyDepth(path,flow);
  if(!amount||locks.has(path)||!delta||!Number.isFinite(delta))return;
  const target=routeTarget(path);
  if(!target)return;
  const {collection,id}=target,key=target.key||path;
  const original=collection?s[collection]?.find(item=>item.id===id):s;
  const base=original?.[key],min=low??target.min,max=high??target.max;
  if(!Number.isFinite(base)||base<min||base>max)return;
  const room=delta>0?max-base:base-min;
  if(room<=0)return;
  const value=base+room*Math.tanh(gain*amount*delta/room);
  if(collection){
   if(out[collection]===s[collection])out[collection]=s[collection].map(item=>({...item}));
   out[collection].find(item=>item.id===id)[key]=value;
  }else out[key]=value;
 }
 const plain=isPlainBody(s)&&!s.hollow&&!s.transparency&&!s.motions?.transparency?.enabled&&
  !s.motions?.sceneGrains?.enabled&&!s.forcePoints?.length&&!s.forcePaths?.length&&!s.dynAmount&&!s.flowWarpAmount;
 for(const {key,span,axis,min,max} of sculptTargets(s,{},seed)){
  const strength=plain?.64:s.botGrowth?.72:.89;
  // The compact glass shader uses a separate lighting path for flat shells.
  if(key==='volume'&&(s.pVolumeContinuity||s.forcePoints?.length||s.transparency)){
   if(s.motions?.volume?.enabled||s.volume<.45)continue;
   move(key,span*v[axis]*strength,.45,max);
  }else move(key,span*v[axis]*strength,min,max);
 }
 if(shape&&plain&&!['hole','lobeAmount','twist','waves','structFold'].some(k=>locks.has(k))){
  // The analytic sphere can close, open a throat and grow flutes in the
  // same program. Keep the audible gesture when both inputs are active.
  const shell=s._musicShell;
  const shellPose=[clamp(.54+.68*v.open+.13*v.reach),v.fold,v.curl,v.drift];
  out._flowProfile=[j.profile,.77*v.reach,v.split,v.curl].map(x=>clamp(x*gain*shape,-1,1));
  // Fade the contribution proportionally. A silent track can leave a zero
  // vector for one frame before the audio controller removes the property.
  out._musicShell=shellPose.map((x,i)=>{
   const audio=shell?.[i]??0;
   return clamp(audio+x*gain*shape*(1-.55*Math.abs(audio)),i?-1:0,1);
  });
 }
 const {drift,reach,fold,shine,turn,curl,split,open}=v;
 if(s.structWeaveBranching>0){
  move('structWeaveTipBend',.33*curl);move('structWeaveRootBend',-.21*drift);
  move('structWeaveCupLight',.44*shine);move('structWeavePitch',.23*reach);
 }
 if(s.botGrowth>0){
  move('botLeafDirection',.4*curl);move('botFlowerDirection',.37*drift);
  move('botFlowerDepth',s.botFlowerDepth*.46*open);
 }
 if(s.filLength>0){
  move('filFrizz',.17*split);move('filWidth',s.filWidth*.32*fold);
  move('filWind',.18*(1+drift));move('filPhase',.5+.47*turn);
 }
 if(s.growthAmount>0)move('growthCoverage',.18*open);
 if(s.pLiving===4||s.veilAmount>0){
  move('pVeilEdge',.31*shine);move('pVeilBreath',.17*reach);
 }
 if(grainMix(s)>0||s.pVolumeContinuity>0){
  move('pDepthFade',.31*reach);move('pLighting',.27*shine);
  move('pColorScatter',.12*split);move('pSizeVar',.21*fold);
  if(s.pLinks>0)move('pLinkWidth',s.pLinkWidth*.48*open);
  if(s.pTrailLength>0)move('pTrailTaper',.47*curl);
 }
 // Roll the subject gently, letting the relative light motion describe
 // the contour. Keep zoom, frame, background and camera depth user-owned.
 const orbit=s.botGrowth||s.structWeaveBranching||s.scale>1.8?.29:1;
 move('rotateX',orbit*(23*drift+13*curl));
 move('rotateY',orbit*(47*turn-16*reach));
 move('rotateZ',orbit*(23*curl-17*open));
 move('gradientAngle',71*drift);move('gradientScale',.83*reach);
 move('gradientOffset',.24*turn);move('colorSoftness',.49*fold);
 const polish=.34*((style?.impact??1)-1)+.26*((style?.fold??1)-1);
 const luster=clamp(.44+.58*shine+.12*open+polish);
 move('metal',.88*luster-.52*s.metal);move('roughness',.35-.89*luster);
 move('gloss',.69*luster-.22*s.gloss);
 if(s.coat>0)move('coat',.5*shine,.001);
 if(s.iridescence>0)move('iridescence',.46*drift,.001);
 if(s.thinFilm>0||s.pFilm>0)move('filmThickness',205*curl);
 if(s.cellPearl>0)move('cellFilm',143*fold);
 move('environmentAngle',83*j.lamp);move('environmentPower',.25*j.lamp);
 const tint=clamp(gain*(.71+.20*(flow.variety??.65)+.18*j.wash));
 if(!locks.has('palette')&&flow.colorDepth!==0)out.palette=pigments(s,flow,j,style,tint*(flow.colorDepth??1),plain);
 const lamps=out.palette!==s.palette?flowLampColors(out.palette):null;
 for(const [i,l] of (s.lights||[]).entries()){
  if(flow.lightDepth===0||!l.enabled||locks.has('lights'))continue;
  const path='lights.'+l.id+'.',key=i%2===0;
  const a=(key?.54:-.74)*(j.lamp+.21*shine),sn=Math.sin(a),cs=Math.cos(a);
  move(path+'x',l.x*(cs-1)-l.z*sn);move(path+'z',l.z*(cs-1)+l.x*sn);
  move(path+'power',l.power*(key?.36*j.lamp:-.34*j.lamp+.19*split));
  if(lamps&&l.color&&!locks.has(path+'color')){
   if(out.lights===s.lights)out.lights=s.lights.map(light=>({...light}));
   out.lights[i].color=mix(l.color,lamps[i%lamps.length],.78*tint*(flow.lightDepth??1));
  }
 }
 return out;
}
