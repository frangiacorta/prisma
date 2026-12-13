import {flowPalette,flowColorMix as mix,sceneSeed} from './flow-model.js?v=bc5108ad1e9b';
import {flowLampColors} from './flow-lighting.js?v=bc5108ad1e9b';
import {journeyAt,journeyDepth} from './flow-journey.js?v=bc5108ad1e9b';
import {takeSeed,swatch} from './flow-recipe.js?v=bc5108ad1e9b';
import {sculptTargets,isPlainBody} from './music-sculpt.js?v=bc5108ad1e9b';
import {routeTarget} from './parameter-routing.js?v=bc5108ad1e9b';
import {grainMix} from './body-layers.js?v=bc5108ad1e9b';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);

// A seekable continuous random curve. Adjacent spans share a tangent, so a
// change of direction neither stops the whole scene nor jumps at a boundary.
function strand(seed,t){
 const k=Math.floor(t),u=t-k;
 const at=i=>takeSeed(seed,i)/2147483648-1;
 const a=at(k-1),b=at(k),c=at(k+1),d=at(k+2);
 return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));
}

// Feed the same changing gesture to the appropriate controls on each object.
// The crown, edge, folds and light lag one another; the underlying movements
// on the timeline and any live mappings are kept as the rest pose.
function strokeAt(time,seed,flow,style){
 const variety=flow.variety??.65;
 const drive=({calm:.76,atmosphere:.83,electric:1.16})[flow.mood]??1;
 const sway=style?.groove??1,attack=style?.attack??1;
 const energy=(style?.intensity??1)*drive;
 const path=(key,period)=>strand(seed^key,time/period);
 const q=time*.64+variety*(1.72*path(1,8)+.42*path(2,2.7));
 const shoulder=q+.28*sway*Math.sin(q*2.07)+.35*path(3,3.8)*variety;
 const pressure=clamp(.19*(style?.impact??1)/attack+.22*(drive-1),.05,.64);
 // Tight attacks concentrate the displacement into one part of a stroke.
 const stroke=x=>lerp(x,Math.tanh(3*x),pressure);
 const span=(.76+.31*variety)*energy;
 const open=stroke(Math.sin(shoulder-.71))*.77+.5*variety*path(4,4.7);
 const reach=.65*Math.cos(q*1.14+.92)+.62*variety*path(5,3.4);
 const roll=.75*Math.sin(q*.67+.5)+.78*variety*path(6,5.9);
 const ribs=.72*stroke(Math.sin(1.59*q-1.6))+.63*variety*path(7,2.2);
 const detail=Math.cos(shoulder*2.1-.6)+variety*path(8,1.3);
 const drift=Math.sin(q*.46-1.2)+.55*variety*path(9,6.8);
 return {
  open:clamp(open*span,-1.16,1.16),
  reach:clamp((reach-.24*open)*span*(style?.travel??1),-1.12,1.12),
  curl:clamp(roll*span*(style?.swirl??1),-1.2,1.2),
  fold:clamp(ribs*span*(style?.fold??1),-1.2,1.2),
  split:clamp((.56*detail-.3*reach)*span*(style?.detail??1),-1.2,1.2),
  drift:clamp(drift*drive*sway,-1,1),
  shine:clamp((.62*Math.sin(q*.87-.94)+.41*path(10,4.5))*(style?.light??1),-1,1),
  turn:clamp((.74*Math.sin(q*.41)+.56*variety*path(11,7))*(style?.travel??1),-1,1)
 };
}

function gesture(time,seed,flow,style,j){
 const v=strokeAt(time,seed,flow,style);
 const axes=['open','reach','curl','fold','split','drift','shine','turn'];
 const sound=['intensity','travel','swirl','fold','detail','groove','light','travel'];
 // A small residual motion at the quietest point keeps the return alive.
 // At the crest the short counterpoint is allowed to overtake the theme.
 const fast=clamp(((flow.speed??1)-1)*.5);
 const flutter=(.18+(.16+.19*(flow.variety??.65))*j.energy)*(1-.77*fast);
 const accents=[.42*j.bass,-.39*j.bass,.24*j.air,.52*j.air,.31*j.air,0,.52*j.air,0];
 for(let i=0;i<axes.length;i++){
  const key=axes[i],depth=style?.[sound[i]]??1;
  v[key]=clamp(j.pose[i]*(.66+.23*depth)+flutter*v[key]+accents[i],-1.22,1.22);
 }
 return v;
}

// Travel round the hue circle instead of crossing grey between complements.
// Keep the darkest stop as a recurring anchor while the lit rim moves farther.
function shift(hex,degrees){
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
 if(!d)return hex;
 const h=hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4;
 return swatch(h*60+degrees,clamp(d/(1-Math.abs(2*l-1))),l);
}
function pigments(s,flow,j,style,amount,plain){
 const base=s.palette;
 if(!base?.length||flow.colors==='current')return base;
 const auto=flow.colors==='auto',a=flowPalette(flow);
 if(!a.length)return base;
 const tint=auto?style?.palette:null;
 const n=base.length===1&&plain?a.length:base.length;
 const get=(colors,i)=>colors[n===1?Math.floor(colors.length/2):Math.round(i*(colors.length-1)/(n-1))];
 return Array.from({length:n},(_,i)=>{
  const fraction=n===1?.7:i/(n-1);
  const c=auto?shift(get(a,i),j.hue*(.23+.82*fraction)):get(a,i);
  const music=tint?.length?mix(c,shift(get(tint,i),j.hue*.21),(.64-.19*j.energy)*(style.weight??1)):c;
  return mix(get(base,i),music,amount);
 });
}

// Always evaluate against the unmodified deck, never against the previous
// output. The transport supplies elapsed seconds after speed integration.
export function evolveScene(s,flow,time,style=null,journey=null){
 if(!(time>0)||!Number.isFinite(time)||flow.intensity===0)return {...s};
 const j=journey||journeyAt(flow,time,style);
 const seed=sceneSeed(flow)^(s.seed??0),v=gesture(time,seed,flow,style,j);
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
 const luster=clamp(.37+.53*shine+.25*open+polish);
 move('metal',.88*luster-.52*s.metal);move('roughness',.35-.89*luster);
 move('gloss',.69*luster-.22*s.gloss);
 if(s.coat>0)move('coat',.5*shine,.001);
 if(s.iridescence>0)move('iridescence',.46*drift,.001);
 if(s.thinFilm>0||s.pFilm>0)move('filmThickness',205*curl);
 if(s.cellPearl>0)move('cellFilm',143*fold);
 move('environmentAngle',83*turn);move('environmentPower',.25*shine);
 const tint=clamp(gain*(.72+.24*(flow.variety??.65)+.08*shine));
 if(!locks.has('palette')&&flow.colorDepth!==0)out.palette=pigments(s,flow,j,style,tint*(flow.colorDepth??1),plain);
 const lamps=out.palette!==s.palette?flowLampColors(out.palette):null;
 for(const [i,l] of (s.lights||[]).entries()){
  if(flow.lightDepth===0||!l.enabled||locks.has('lights'))continue;
  const path='lights.'+l.id+'.',key=i%2===0;
  const a=(key?.54:-.74)*(turn+.31*shine),sn=Math.sin(a),cs=Math.cos(a);
  move(path+'x',l.x*(cs-1)-l.z*sn);move(path+'z',l.z*(cs-1)+l.x*sn);
  move(path+'power',l.power*(key?.31*shine:-.28*shine+.25*split));
  if(lamps&&l.color&&!locks.has(path+'color')){
   if(out.lights===s.lights)out.lights=s.lights.map(light=>({...light}));
   out.lights[i].color=mix(l.color,lamps[i%lamps.length],.78*tint*(flow.lightDepth??1));
  }
 }
 return out;
}
