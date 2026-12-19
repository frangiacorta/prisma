import {instrument,conductColony,musicTravel,hasMusicWeb} from './music-impact.js?v=8ebd98b0900c';
import {shellKeys,shellVectors,profileActive} from './phrase-shell.js?v=8ebd98b0900c';
import {flowPalette,flowColorMix as mix,sceneSeed} from './flow-model.js?v=8ebd98b0900c';
import {flowMood} from './flow-mood.js?v=8ebd98b0900c';
import {flowLampColors} from './flow-lighting.js?v=8ebd98b0900c';
import {journeyAt,journeyDepth} from './flow-journey.js?v=8ebd98b0900c';
import {swatch,takeSeed} from './flow-recipe.js?v=8ebd98b0900c';
import {sculptTargets,isPlainBody} from './music-sculpt.js?v=8ebd98b0900c';
import {routeTarget} from './parameter-routing.js?v=8ebd98b0900c';
import {grainMix,cloudBody} from './body-layers.js?v=8ebd98b0900c';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const ease=t=>t*t*(3-2*t);
// A freshly generated deck has s.seed === sceneSeed(flow). Plain XOR
// collapses every one of those performances to exactly the same stream.
function motionSeed(flow,s){
 const seed=sceneSeed(flow),source=s.seed??0;
 return seed===source?takeSeed(seed,7861):seed^source;
}

// A single take can wander away from its starting silhouette. Sample
// independent, overlapping curves in transport time, never random per frame.
// The saved steering clocks retain the distance travelled with the music.
function wander(flow,time,seed,j,v,playing){
 const drift=(lane,seconds,salt)=>{
  const key=takeSeed(seed,salt);
  const t=(time+(flow.steering?.clock?.[lane]||0))/seconds+key/4294967296;
  const n=Math.floor(t),u=t-n;
  const a=takeSeed(key,n)/2147483648-1,b=takeSeed(key,n+1)/2147483648-1;
  return a+(b-a)*ease(u);
 };
 const winding=drift(2,8.7,811),pull=drift(0,6.1,503);
 const slow=drift(5,24.3,717),fan=drift(4,11.8,223);
 const accent=playing?.motion||0;
 // A spiral can develop before the centre opens or outlive its closure.
 const torque=accent*(.52*(j.bass||0)+.82*(j.strokes?.sync||0)+.41*(j.strokes?.swing||0));
 const spin=Math.tanh(2.1*winding+.88*slow+.49*v.curl+torque);
 const throat=Math.tanh(1.86*pull+.73*slow+.45*v.open+.61*accent*((j.bass||0)-(j.air||0)));
 const sheet=Math.tanh(1.53*fan-.77*slow+.51*v.fold-.34*throat);
 const driftWeight=ease(clamp((flow.variety??.65)*1.24));
 const weight=driftWeight*(.52+.45*ease(clamp(.45+.65*drift(9,16.9,334)+.22*j.energy)));
 // Let the same broad motion travel through the scene's native degrees
 // of freedom, including media without an analytic surface.
 const lean=(key,to)=>{v[key]+=weight*(to-.51*v[key])*(.58-.22*accent);};
 lean('open',1.21*throat);
 lean('curl',1.22*spin);
 lean('fold',sheet);
 lean('reach',.73*slow-.49*throat+.31*sheet);
 lean('split',fan-.36*spin);
 // A slower current carries the detail after the leading fold reverses.
 // Its phase comes from the same clock that survives pause/save/restore.
 const x=time+(flow.steering?.clock?.[2]||0);
 const arc=.47*x+2.9*slow+1.6*fan+seed%157;
 const tide=Math.sin(arc),wake=Math.sin(arc-.94);
 const surge=Math.tanh(.94*throat+.72*tide+.68*accent*(j.strokes?.swing||0));
 return {spin,throat,sheet,weight,tide,wake,surge};
}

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

// Apply a single continuous musical trajectory to the native controls of
// the current scene. Strokes share momentum across decks and after a beat.
function conduct(h,f,style,j,v){
 const depth=f.intensity??.55;
 const motion=clamp(h.gain*Math.pow(depth,.62)*1.52);
 const variety=.24+.36*(f.variety??.65);
 const sway=(style?.swirl??1),bite=(style?.impact??1);
 const a=h.arch+variety*j.voices[1],b=h.orbit+variety*j.voices[0];
 const c=h.cut+variety*j.voices[4],w=h.twist+variety*j.voices[2];
 const arc=Math.sin(.77*a+.6*Math.sin(b*.33));
 const roll=Math.cos(.73*b+.6*arc);
 const lift=Math.sin(.81*w+.63*Math.sin(.53*a));
 const tip=Math.sin(.66*c+1.04*lift);
 const open=Math.tanh(1.26*roll+.68*h.swing+.77*h.bow+.48*arc-.47*h.lift);
 const curl=Math.tanh((1.38*lift+.72*h.wind+.43*tip+.56*h.snare)*sway);
 const fold=Math.tanh((1.35*tip+.6*h.rim+.61*h.snare+.39*roll)*bite);
 const reach=Math.tanh(1.15*arc-.52*roll-.68*h.swing+.59*h.wind);
 const split=Math.sin(.53*c-.42*b+.34*h.rim);
 const drift=Math.sin(.7*a-.51*w+.47*h.swing);
 for(const [key,x] of Object.entries({open,curl,fold,reach,split,drift})){
  // Let the score bend an existing gesture instead of replacing its
  // silhouette on every note. Retain the autonomous contour underneath.
  v[key]+=.64*motion*(x-v[key]);
 }
 return {motion,open,curl,fold,reach,split,drift,
  tint:Math.sin(.34*b+.48*lift)};
}
// Travel round the hue circle instead of crossing grey between complements.
function shift(hex,degrees,wash=0,accent=0){
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
 if(!d&&!wash&&!accent)return hex;
 const h=!d?3.5:hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4;
 const sat=d?d/(1-Math.abs(2*l-1)):0;
 const chroma=clamp(sat+(1-sat)*(.34+.22*accent));
 return swatch(h*60+degrees,chroma,clamp(l+(.18*wash+.09*accent)*4*l*(1-l)));
}
// In automatic mode one slow hue feeds shadow, body and glancing light.
 // Leave authored colours intact when the palette is fixed.
function lustre(colors,flow,j,drift){
 const {x,y}=flowMood(flow);
 const base=360*takeSeed(sceneSeed(flow),1281)/4294967296;
 const angle=base+42*(x-.5)+.39*j.hue+29*drift.wake;
 const warm=38+74*y+72*Math.tanh(j.wash+drift.tide+.8*j.bass);
 return colors.map((_,i)=>{
  const t=i/Math.max(1,colors.length-1);
  const h=angle+warm*(t-.34)+20*Math.sin(t*6+drift.wake);
  return swatch(h,.17+.29*y+.39*Math.sin(Math.PI*t),.105+.83*t);
 });
}
function pigments(s,flow,j,style,amount,plain,travel){
 const base=s.palette;
 if(!base?.length||flow.colors==='current')return base;
 const auto=flow.colors==='auto',a=auto?base:flowPalette(flow);
 if(!a.length)return base;
 const tint=auto?style?.palette:null;
 // The opening scene is often a neutral one-stop material. Auto colour
 // needs actual pigments to work with, even before the first crossfade.
 const neutral=auto&&base.length===1;
 const colors=neutral?flowPalette(flow,0):a;
 const n=base.length===1&&plain?colors.length:base.length;
 const glaze=travel&&flow.mode==='single'&&auto?lustre(colors,flow,j,travel):null;
 const veil=glaze?clamp((flow.variety??.65)*(.79+.18*travel.tide)*(neutral?1.32:.58)):0;
 const get=(colors,i)=>colors[n===1?Math.floor(colors.length/2):Math.round(i*(colors.length-1)/(n-1))];
 return Array.from({length:n},(_,i)=>{
  const fraction=n===1?.7:i/(n-1);
  // Keep chroma through a complementary hue turn. Crossfading RGB
  // towards its complement produces a grey midpoint.
  if(auto&&!neutral){
   const start=get(base,i);
   const moving=shift(start,j.hue*(.49+.76*fraction)*amount,j.wash*amount,j.pose[4]*amount);
   const vivid=mix(start,moving,Math.min(1,amount*2.7));
   const dyed=tint?.length?mix(vivid,shift(get(tint,i),j.hue*.21),amount*(.64-.19*j.energy)*(style.weight??1)):vivid;
   return glaze?mix(dyed,get(glaze,i),veil*amount):dyed;
  }
  const c=auto?shift(get(colors,i),j.hue*(.49+.76*fraction),j.wash,j.pose[4]):get(a,i);
  const music=tint?.length?mix(c,shift(get(tint,i),j.hue*.21),(.64-.19*j.energy)*(style.weight??1)):c;
  return mix(get(base,i),glaze?mix(music,get(glaze,i),veil):music,amount);
 });
}

// Always evaluate against the unmodified deck, never against the previous
// output. The transport supplies elapsed seconds after speed integration.
export function evolveScene(s,flow,time,style=null,journey=null,assigned=null){
 if(!(time>0)||!Number.isFinite(time)||flow.intensity===0)return {...s};
 const j=journey||journeyAt(flow,time,style);
 const seed=motionSeed(flow,s),v=gesture(j,style);
 const {x:organic,y:energyAxis}=flowMood(flow);
 // The camera follows the broad composition even if several instruments
 // strike at once. These voices are continuous before note articulation.
 const view=j.strokes?.gain?gesture({pose:j.voices},style):{...v};
 if(j.strokes?.gain){
  const weight=ease(clamp(j.strokes.gain*1.6));
  for(const k in view)view[k]=v[k]+weight*(view[k]-v[k]);
 }
 const playing=j.strokes?.gain?conduct(j.strokes,flow,style,j,v):null;
 const drive=clamp((flow.intensity??.55)/.55,0,1.82);
 const variety=clamp(flow.variety??.65);
 const gain=j.gain*ease(clamp(time/1.45))*Math.pow(drive,.68)*
  (1+(.58*variety)*(1-clamp(drive)))*(flow.mode==='mix'?.91:1);
 const out={...s},locks=new Set(s.controlLocks);
 if(assigned)for(const k of assigned)locks.add(k);
 for(const r of s.parameterRoutes||[])if(r.enabled!==false)locks.add(r.target);
 const shape=flow.shapeDepth??1;
 // Vapour can continue to billow inside a slowly opening spiral.
 const vapor=ease(clamp(.32-.84*v.fold-.32*v.split));
 const travel=shape&&variety?wander(flow,time,seed,j,v,playing):null;
 const current=travel;
 // Route bounds matter even between animation keys. In particular keep
 // films, roots, membrane layers and thin ribbons on their existing shader.
 function move(path,delta,low,high){
  const amount=journeyDepth(path,flow);
  if(!amount||locks.has(path)||!delta||!Number.isFinite(delta)||s.motions?.[path]?.enabled)return;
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
 const plain=isPlainBody(s.pVolumeContinuity&&s.pVolumeSource!==2?{...s,pVolumeContinuity:0}:s)&&!s.hollow&&!s.transparency&&!s.motions?.transparency?.enabled&&
  !s.motions?.sceneGrains?.enabled&&!s.forcePoints?.length&&!s.forcePaths?.length&&!s.dynAmount&&!s.flowWarpAmount;
 for(const {key,span,axis,min,max} of sculptTargets(s,{},seed,Infinity)){
  const strength=(plain?.64:s.botGrowth?.72:.89)*musicTravel(s,key);
  // The compact glass shader uses a separate lighting path for flat shells.
  if(key==='volume'&&(s.pVolumeContinuity||s.forcePoints?.length||s.transparency)){
   if(s.motions?.volume?.enabled||s.volume<.45)continue;
   move(key,span*v[axis]*strength,.45,max);
  }else move(key,span*v[axis]*strength,min,max);
 }
 const profileFixed=shellKeys.map(k=>locks.has(k)||s.motions?.[k]?.enabled);
 // Keep one profile program throughout the take, including while its
 // opening is closed. Linked point graphs keep their original rest data.
 const surfaceTravel=travel&&(!cloudBody(s)||grainMix(s)===0)&&!s.pLinks&&!s.pLiving&&!s.pVolumeContinuity&&
  !s.veilAmount&&(!s.botGrowth||s.botAttach);
 const profileDepth=flow.mode!=='single'&&hasMusicWeb(s)&&!profileActive(s)?0:shape*(plain||flow.matrix>0||profileActive(s)?1:surfaceTravel?ease(clamp(2*variety)):0);
 if(profileDepth&&!profileFixed.every(Boolean)&&!['hole','lobeAmount','twist','waves','structFold'].some(k=>locks.has(k))){
  // The analytic sphere can close, open a throat and grow flutes in the
  // same program. Keep the audible gesture when both inputs are active.
  const [shell,initialProfile]=shellVectors(s);
  // A positive-only opening added to an already open ring used to pin
  // both music and gesture to 1. Steer around the current cross-section,
  // reserving space in both directions even at performance gain.
  function steer(base,delta,i){
   const room=delta>0?1-base:base+(i?1:0);
   if(room<=0)return base;
   const tail=Math.abs(delta)/room-.66;
   if(tail<=0)return base+delta;
   return base+Math.sign(delta)*room*(.66+.34*tail/Math.hypot(.34,tail));
  }
  const shellPose=[.54*(1-2*shell[0])+.68*v.open+.13*v.reach,v.fold,v.curl,v.drift];
  out._flowProfile=[j.profile-initialProfile[0],.77*v.reach,v.split,v.curl].map((x,i)=>profileFixed[i+4]?initialProfile[i]:steer(initialProfile[i],x*gain*profileDepth,i));
  // Fade the contribution proportionally. A silent track can leave a zero
  // vector for one frame before the audio controller removes the property.
  out._musicShell=shellPose.map((x,i)=>{
   const audio=shell?.[i]??0;
   if(profileFixed[i])return audio;
   return steer(audio,x*gain*profileDepth,i);
  });
 }
 const {drift,reach,fold,shine,turn,curl,split,open}=v;
 // Continuous volume transport. No scene/reload, no timed targets.
 // Keep a stable shader family and constant atlas size throughout a take.
 const depth=clamp(flow.matrix||0)*shape;
 if(depth>0&&!locks.has('pVolumeContinuity')&&!s.motions?.pVolumeContinuity?.enabled){
  const a=clamp(depth*gain);out._matrixMotion=true;
  if(plain&&s.volume>=.62&&!locks.has('volume')&&!s.motions?.volume?.enabled)out.volume=Math.max(out.volume,.64*a);
  const set=(k,x)=>{if(!locks.has(k)&&!s.motions?.[k]?.enabled)out[k]=(s[k]||0)*(1-a)+x*a;};
  const link=ease(clamp(.51+.94*split+.42*curl));
  const drop=ease(clamp(.31+.89*open-.54*shine));
  // Let the substrate show through between banks of vapour. Keep a
  // positive density floor to retain the same pipeline during the reveal.
  const veil=ease(clamp(.53+.54*reach-.34*drift+.28*fold+.16*split));
  set('pVolumeContinuity',.085+.91*veil);
  set('pVolumeSkin',.015+.98*ease(clamp(.46+.96*drift-.25*split)));
  set('pVolumeLattice',link*(1-.83*vapor));
  set('pVolumeDroplets',drop*(1-.95*vapor));
  set('pVolumeCohesion',clamp(.12+.37*fold+.16*open));
  if(flow.colorDepth!==0&&!locks.has('palette')){
   const color=flow.colorDepth??1;
   set('colorLayers',s.colorLayers*(1-color)+color*clamp(.65+.25*curl+.12*shine,.28,.96));
   set('colorLayerShift',s.colorLayerShift*(1-color)+color*clamp(.39+.27*turn));
   set('colorLayerMix',s.colorLayerMix*(1-color)+color*clamp(.19+.12*split));
  }
  set('pVolumePitch',clamp(1.63+.56*curl+.15*reach,.58,2.38));
  set('pVolumeTurbulence',clamp(.39+.46*vapor+.15*turn));
  set('pVolumeSmoke',clamp(.21+.21*reach+.57*vapor));
  set('pVolumeViscosity',clamp(.65-.48*reach));
  set('pVolumeRoll',clamp(.41*turn+.24*curl,-.72,.72));
  set('pVolumePleat',clamp(.24+.27*fold+.1*vapor,.02,.65));
  set('pVolumePorosity',clamp(.08+.45*vapor,0,.54));
  set('pVolumeDensity',.8+1.14*link+.84*vapor+.32*shine+.62*veil);
  if(flow.lightDepth!==0){
   set('pVolumeShadow',.81);set('pVolumeBounce',clamp(.56+.48*shine));
  }
 }else if(s.pVolumeContinuity>0){
  if(s.pVolumeLattice||s.pVolumeDroplets){
   move('pVolumePitch',.46*reach);move('pVolumeCohesion',.21*fold);
   if(s.pVolumeDroplets)move('pVolumeDroplets',.4*open);
  }
  if(s.pVolumeSkin)move('pVolumeSkin',.42*curl);
  if(s.pVolumeBounce)move('pVolumeBounce',.38*shine);
 }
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
 // Respond to actual visual stagnation on the current material. Use
 // the resident program. No switch of primitive, layer or transparency.
 const living=variety*clamp(.65+.35*j.energy);
 if((j.redraw||living)&&shape){
  const d=Math.max(j.redraw||0,living);
  const sculpt=(k,v)=>{
   if(!s.motions?.[k]?.enabled)move(k,d*v);
  };
  if(out._flowProfile&&out._flowProfile!==s._flowProfile){
   const edge=[Math.tanh(1.7*curl-.67*fold),Math.tanh(1.46*reach+.75*open),
    .5+.5*Math.tanh(1.54*split+.93*drift),Math.tanh(1.1*turn-1.28*curl)];
   for(let i=0;i<4;i++){
    const k=shellKeys[i+8];
    if(!profileFixed[i+8])sculpt(k,1.56*(edge[i]-(s[k]||0)));
   }
  }
  if(s.botGrowth||s.botFlowerGrowth){
   sculpt('botStemDirection',.78*drift);
   sculpt('botBranchBend',.67*curl);
   // If the corolla is the only botanical organ, pushing its population to
   // zero would erase the whole subject. Keep its original first flowers
   // and bend the petals instead. Explicit zero and authored tracks win.
   const flowerOnly=s.botFlowerGrowth>0&&!s.botGrowth&&!s.botLeafGrowth&&!s.botBranchGrowth;
   move('botBloom',d*.72*open,flowerOnly?Math.min(.08,s.botBloom):0);
   if(flowerOnly)sculpt('botFlowerBend',.51*open);
   sculpt('botPetalWidth',.46*reach);
  }
  if(s.pLiving===4||s.veilAmount>0){
   sculpt('pVeilSpread',.64*open);sculpt('pVeilTwist',1.25*curl);
   sculpt('pVeilCrease',.53*fold);sculpt('pVeilStyle',1.12*reach);
  }
  if(s.filLength>0&&s.filWrap)move('filWrap',.46*d*fold,.001);
  if(s.pVolumeContinuity>0&&!depth){
   // Roll and pleats also set the volume texture dimensions.
   // Vary the flow within the existing grid instead.
   sculpt('pVolumeTurbulence',.42*split);sculpt('pVolumeViscosity',.71*drift);
  }
  if(grainMix(s)>0&&s.grainSource==='cloud'){
   if(!s.pLinks)sculpt('pLobeDepth',.54*open);
   if(s.pWarp)sculpt('pWarp',1.2*curl);
   if(s.pOrbitTilt)sculpt('pOrbitTilt',43*turn);
  }
  if(s.structWeaveBranching>0){
   sculpt('structWeaveReach',.63*reach);sculpt('structWeaveSpread',.56*split);
   sculpt('structWeaveCup',.43*open);
  }
 }
 // Keep the relative motion of the subject and lighting legible.
 // Articulate existing geometry without turning layers on or off. Keep
 // the broad pose across A/B, but let each medium articulate its own parts.
 const free=(k,x,min,max)=>{if(!s.motions?.[k]?.enabled)move(k,x*living,min,max);};
 if(s.filLength>0){
  free('filLength',s.filLength*.72*reach,.002);
  free('filBend',.61*curl);free('filComb',.62*drift);free('filCurl',.75*fold);
 }
 if(s.botGrowth>0){
  free('botBranchLength',s.botBranchLength*.5*reach,.04);
  free('botSpread',.57*split);free('botFlowerSize',s.botFlowerSize*.48*open,.01);
 }
 if(s.loopAmount>0){
  free('loopTwist',1.45*curl);
 }
 if(grainMix(s)>0&&s.grainSource==='cloud'){
  free('pRadius',s.pRadius*.41*reach,.08);
  if(s.pOrganic)free('pOrganic',.86*open);if(s.pVortex)free('pVortex',.82*curl);
  if(s.pTrailLength>0)free('pTrailLength',s.pTrailLength*.78*fold,.01);
 }
 if(s.pLiving===4||s.veilAmount>0){
  free('pVeilRipple',.32*split);free('pVeilSpacing',.14*reach);
 }
 const orbit=s.botGrowth||s.structWeaveBranching||s.scale>1.8?.49:1;
 const focus=playing?.motion||0;
 const pan=orbit*(1-.28*focus);
 move('rotateX',pan*(23*view.drift+13*view.curl));
 move('rotateY',pan*(47*view.turn-16*view.reach));
 move('rotateZ',pan*(23*view.curl-17*view.open));
 if(playing){
  const {motion,open,curl,fold,reach,split,drift}=playing;
  const amount=clamp(motion*profileDepth*(plain?.79:.54));
  if(out._musicShell&&out._flowProfile&&out._flowProfile!==s._flowProfile&&amount){
   const edge=[
    Math.tanh(1.23*split+.81*fold+.44*reach+.76*j.strokes.sync),Math.tanh(1.34*drift+.57*curl-.71*reach),
    .5+.5*Math.sin(.53*j.strokes.arch-.42*j.strokes.cut+.76*reach+1.66*j.strokes.sync),Math.tanh(1.44*curl-.87*drift+.36*split)
   ];
   for(let i=0;i<4;i++){
    const k=shellKeys[i+8];
    if(!profileFixed[i+8])out[k]=(s[k]||0)+amount*(edge[i]-(s[k]||0));
   }
   const morph=[.51+.49*open,fold,curl,drift];
   const rib=[.5+.49*split,reach,.89*fold+.42*drift,.76*curl-.43*split];
   for(let i=0;i<4;i++){
    if(!profileFixed[i])out._musicShell[i]+=amount*(clamp(morph[i],i?-1:0,1)-out._musicShell[i]);
    if(!profileFixed[i+4])out._flowProfile[i]+=amount*(clamp(rib[i],i?-1:0,1)-out._flowProfile[i]);
   }
  }
  if(plain&&amount){
   // Leave the authored proportions visible even at full intensity.
   const pull=(k,x)=>{
    if(locks.has(k)||s.motions?.[k]?.enabled)return;
    const target=routeTarget(k);
    if(target&&Number.isFinite(out[k]))out[k]+=amount*(clamp(x,target.min,target.max)-out[k]);
   };
   pull('stretchX',1.09+.45*reach+.16*open);
   pull('stretchY',1.03-.36*reach+.18*drift);
   pull('stretchZ',1.02+.48*split);
   pull('volume',.74-.31*open+.13*drift);
  }
 }
 if(travel&&out._flowProfile&&out._flowProfile!==s._flowProfile){
  const {weight,spin,throat,sheet}=travel;
  const influence=clamp(weight*gain*shape);
  const ring=ease(clamp(.67-.33*organic+.83*throat+(current?.surge||0)*.35));
  const sweep=(current?.tide||0)*.59,lag=(current?.wake||0)*.48;
  const targets=[
   ring,.73*fold+.32*sheet+lag,(.35+.91*organic)*spin+.44*sweep,(.25+organic)*(.5*drift-.37*sheet-sweep),
   .5+.5*split+.42*lag,.8*reach-.66*lag,.65*fold-.33*spin+sweep,(.22+organic)*(spin-lag),
   .77*split-.3*sheet,.78*fold,(1-.24*organic)*ease(clamp(.45+.62*sheet)),spin
  ];
  // Blend after the short attacks, retaining their articulation. Use the
  // existing profile vectors so captured performances keep the deformation.
  for(let i=0;i<targets.length;i++){
   if(profileFixed[i])continue;
   const host=i<4?out._musicShell:i<8?out._flowProfile:out;
   const key=i<8?i%4:shellKeys[i],base=host[key]||0;
   const amount=influence*(i===0?1:.8-.32*focus);
   host[key]=base+amount*(clamp(targets[i],i===0||i===4||i===10?0:-1,1)-base);
  }
 }
 move('gradientAngle',71*drift);move('gradientScale',.83*reach);
 move('gradientOffset',.24*turn);move('colorSoftness',.49*fold);
 if(j.calm){
  for(const key of ['grain','glow','pVolumeGrain','pJitter','pColorScatter','finishGlitchMix','finishWarpMix','finishFeedbackMix']){
   if(s[key]>0&&!s.motions?.[key]?.enabled)move(key,-s[key]*j.calm);
  }
  if(!s.motions?.saturation?.enabled)move('saturation',-.23*j.calm);
 }
 // A saturated cloud needs less returned flux and a stronger extinction
 // gradient. Preserve explicit animation, locks and the light depth control.
 if(j.framing&&flow.cameraMode!=='forward'&&flow.turnDepth!==0){
  const frame=j.framing;
  const camera=(k,v)=>{
   if(!s.motions?.[k]?.enabled&&!assigned?.has?.(k))move(k,v);
  };
  camera('positionX',frame.x);
  camera('positionY',frame.y);
 }
 const relief=(j.relief||0)*(flow.lightDepth??1);
 if(j.framing&&!s.motions?.lightBounce?.enabled&&!assigned?.has?.('lightBounce')){
  const lift=.108+.065*shine+.075*j.lamp+.32*relief;
  move('lightBounce',lift*j.framing.light);
 }
 if(relief&&s.pVolumeContinuity>0){
  if(s.pVolumeBounce>0&&!s.motions?.pVolumeBounce?.enabled)move('pVolumeBounce',.38*relief);
  if(s.pVolumeShadow>0&&!s.motions?.pVolumeShadow?.enabled)move('pVolumeShadow',-.32*relief);
 }
 if(flow.cameraMode!=='forward'&&flow.turnDepth!==0&&!s.motions?.scale?.enabled){
  const track=clamp(j.framing?.z||0,-.55,.55);
  const widen=s.scale>1.6?.12:.29;
  move('scale',s.scale*(track+living*widen*(1-.37*focus)*(.74*view.reach-.37*view.fold+.36*view.drift)));
 }
 const polish=.34*((style?.impact??1)-1)+.26*((style?.fold??1)-1)+.37*(energyAxis-.56)+.24*(.74-organic);
 const luster=clamp(.44+.58*shine+.12*open+polish);
 // move() always starts from the original material. Combine the two
 // contributions before applying it, or the slower polish erases the
 // whole change in roughness when the single journey is silent.
 const glaze=current&&!playing&&!(s.coat>0)?current.weight:0;
 const surfaceRoughness=.35-.89*luster;
 move('metal',.88*luster-.52*s.metal);
 move('roughness',playing?surfaceRoughness*(1-.55*playing.motion)+.55*playing.motion*((.29-s.roughness)+.17*shine-.12*j.strokes.glint):
  surfaceRoughness+glaze*(.12*(.25-s.roughness)+.22*(current?.surge||0)));
 move('gloss',.69*luster-.22*s.gloss+glaze*(.16*(.76-s.gloss)+.06*(current?.wake||0)));
 if(s.coat>0)move('coat',.5*shine,.001);
 if(s.iridescence>0)move('iridescence',.46*drift,.001);
 if(s.thinFilm>0||s.pFilm>0)move('filmThickness',205*curl);
 if(s.cellPearl>0)move('cellFilm',143*fold);
 move('environmentAngle',83*j.lamp);move('environmentPower',.25*j.lamp+(j.assist||0));
 if(playing){
  move('exposure',playing.motion*(.19+.11*playing.open+.21*j.strokes.glint));
  move('gradientAngle',71*drift+playing.motion*59*playing.tint);
 }
 if(current){
  const k=current.weight,film=.5+.5*current.wake;
  // A highlight moves from the crest onto the lip as the throat closes.
  const polish=(key,delta)=>{if(!s.motions?.[key]?.enabled)move(key,delta*k);};
  // No first-use shader switch during the attack. When clearcoat is absent
  // move the specular lobe with the existing roughness and gloss instead.
  if(s.iridescence>0)polish('iridescence',(.19+.55*film)*(1-s.iridescence));
  if(s.coat>0){
   polish('coat',(.33+.34*film)*(1-s.coat));
   polish('coatRoughness',.12*current.surge);
  }
  polish('environmentAngle',84*current.wake+34*current.spin);
  polish('gradientAngle',60*current.tide+48*drift);
  if(flow.cameraMode!=='forward'&&plain&&!j.framing){
   polish('positionX',.12*current.wake);
   polish('positionY',-.082*current.surge);
  }
 }
 const tint=clamp(gain*(.71+.20*(flow.variety??.65)+.18*j.wash));
 if(!locks.has('palette')&&flow.colorDepth!==0)out.palette=pigments(s,flow,j,style,tint*(flow.colorDepth??1),plain,current);
 const lamps=out.palette!==s.palette?flowLampColors(out.palette):null;
 for(const [i,l] of (s.lights||[]).entries()){
  if(flow.lightDepth===0||!l.enabled||locks.has('lights'))continue;
  const path='lights.'+l.id+'.',key=i%2===0;
  const a=(key?.54:-.74)*(j.lamp+.21*shine),sn=Math.sin(a),cs=Math.cos(a);
  move(path+'x',l.x*(cs-1)-l.z*sn);move(path+'z',l.z*(cs-1)+l.x*sn);
  const fill=(j.fillSide||0)*Math.tanh(l.x)*.46;
  move(path+'power',l.power*((key?.36*j.lamp:-.34*j.lamp+.19*split)+(j.assist||0)+fill));
  if(lamps&&l.color&&!locks.has(path+'color')){
   if(out.lights===s.lights)out.lights=s.lights.map(light=>({...light}));
   out.lights[i].color=mix(l.color,lamps[i%lamps.length],.78*tint*(flow.lightDepth??1));
  }
 }
 // Share the gesture vocabulary with audio on both decks. Keep authored
 // curves, live mappings and dedicated movement above in control.
 const strength=.81*gain*(playing?.58:1);
 instrument(s,{...v,articulation:{bass:reach,body:open,air:split,bloom:shine,tail:drift}},(key,delta,lo,hi)=>{
  if(s.motions?.[key]?.enabled||out[key]!==s[key]||s._musicOffsets?.[key])return;
  move(key,delta*musicTravel(s,key)*(playing?.48:.93),lo,hi);
 });
 if(out.structWeaveTension!==s.structWeaveTension)out._musicRestTension=s._musicRestTension??s.structWeaveTension;
 conductColony(out,s,v,strength*shape,locks,true);
 return out;
}

// In a single performance the carrier stays put. Each material can appear,
// recede and leave another exposed. The clocks belong to the take, not the
// frame rate, so scrubbing or resuming never needs a list of past frames.
export function evolveMatter(s,out,f,j,assigned,otherDeckPresence,cost){
 const t=f.elapsed,level=clamp(f.intensity/.55)*clamp(f.shapeDepth??1);
 if((f.mode!=='single'&&!Number.isFinite(otherDeckPresence))||!level||!f.variety||!(t>0)||!Number.isFinite(t))return out;
 const amount=level*ease(clamp(f.variety/.65))*ease(clamp(t/5));
 if(!amount)return out;
 j??=journeyAt(f,t);
 const seed=motionSeed(f,s),memory=f.steering;
 const {x:organic,y:energyAxis}=flowMood(f);
 const blocked=new Set(s.controlLocks);
 for(const key of assigned||[])blocked.add(key);
 for(const key of s._bioRoutes||[])blocked.add(key);
 for(const r of s.parameterRoutes||[])if(r.enabled!==false)blocked.add(r.target);
 const free=k=>!blocked.has(k)&&!s.motions?.[k]?.enabled;
 // Numbers on real editor controls only. Never change the seed, primitive,
 // engine, source, effect order or authored curves to manufacture a cut.
 function pull(k,target,a){
  if(!(a>0)||!free(k))return;
  const meta=routeTarget(k),base=k==='sceneGrains'?grainMix(s):out[k];
  if(!meta||!Number.isFinite(base+target))return;
  out[k]=base+clamp(a)*(clamp(target,meta.min,meta.max)-base);
 }
 const [open,reach,curl,fold,split,drift,shine]=j.voices;
 const hand=j.strokes,accent=clamp(hand?.gain||0);
 const hit=accent*(hand?.glint||0);
 const push=Math.tanh(.51*open+.72*j.bass+accent*(hand?.swing||0)+1.08*hit);
 const detail=Math.tanh(.51*split+.62*j.air+accent*(hand?.rim||0)-.51*hit);
 // Each layer has an independent low frequency random field. Competition
 // lets peaks overlap, but prevents the full stack being drawn all at once.
 const weight=(k,stream)=>takeSeed(k,stream)/4294967296;
 const rates=[7.8,11.3,9.4,13.7,10.6,16.9,12.7,19.1,14.4];
 const lanes=[0,5,2,4,1,6,9,3,12];
 const life=organic-.55,surge=energyAxis-.54;
 const bias=[-.105+.04*surge,.12*life-.13*surge,.11*life,.07*surge-.07*life,.22*life,.14*life+.08*surge,
  -.16*surge,.19*life,-.25*life+.085*surge];
 const score=rates.map((period,i)=>{
  const lane=lanes[i],key=takeSeed(seed,5701+i);
  const x=(t+(memory?.clock?.[lane]||0))/(period*(.84+.32*weight(key,19)))+weight(key,20);
  const n=Math.floor(x),u=x-n;
  // Bounded cubic interpolation. Neighbouring edits inherit velocity.
  const v=1-u;
  const random=(weight(key,n+63)*v**3+weight(key,n+64)*(4-6*u*u+3*u**3)
    +weight(key,n+65)*(4-6*v*v+3*v**3)+weight(key,n+66)*u**3)/6;
  const slow=Math.sin(.21*x+6.283*weight(key,21));
  const accentBias=[j.air, -j.air, curl, split, reach, shine, fold, drift, open][i]||0;
  return .5+bias[i]+1.23*(random-.5)+.113*slow+.069*(memory?.offset?.[lane]||0)+.051*accentBias;
 });
 // Incompatible hosts keep their native representation and use its own
 // motion controls. A grain source can grow, sprout hairs and collect mist.
 const cloud=cloudBody(s)||s.pLiving>0;
 const canGrow=f.growth!=='off';
 const canGrain=!Number.isFinite(f.grainMix)&&free('sceneGrains')&&!s.pLiving&&!(s.botGrowth&&!s.botAttach&&!s.pOpacity)&&
  (s.pCount>0||free('pCount'))&&(s.pOpacity>0||free('pOpacity'));
 if(!canGrain)score[0]=-1;
 if(f.matrix>0||!free('pVolumeContinuity'))score[1]=-1;
 if(!free('filLength'))score[2]=-1;
 if(!free('structWeaveCradle')&&!free('structWeaveNodes'))score[3]=-1;
 if(!canGrow||!free('botGrowth'))score[4]=-1;
 if(cloud||!free('cellMorph'))score[5]=-1;
 if(!free('veilAmount')||s.pLiving===4)score[6]=-1;
 if(!canGrow)score[7]=-1;
 if(!canGrow||!('bioCubes' in s)||!free('bioCubes'))score[8]=-1;
 cost?.weigh(score,s);
 const ranked=[...score].sort((a,b)=>b-a);
 const top=Math.max(.65,ranked[0]);
 // Let the quieter layer recede while another image is in the mix.
 // Once it reaches zero, only the leading material needs a GPU pass.
 // The endpoints are identical to the single-deck path.
 const overlap=Number.isFinite(otherDeckPresence)?ease(clamp(2*otherDeckPresence)):0;
 const cutoff=Math.max(top-.296,ranked[2]);
 // The third signal's crossing point is shared by the outgoing and
 // incoming layers. Each reaches zero speed there before exchanging rank.
 const solo=score.map(x=>{
  // Don't compile a whole extra pipeline for a passing trace of a layer.
  // Ease in the weaker contender, retaining the full range of the leader.
  const a=ease(clamp((x-cutoff)/.235))*ease(clamp((x-.45)/.27));
  return a*ease(clamp((a-.14)/.37));
 });
 const peaks=overlap>0?solo.map((peak,i)=>{
  const margin=ease(clamp((score[i]-ranked[1])/.16));
  return peak*(1-overlap*(1-margin));
 }):solo;
 cost?.continueLayers?.(peaks,s);
 const [points,fog,hair,thread,bloom,cell,veil,wild,crystal]=peaks;
 const travel=amount*Math.max(...peaks);
 const lift=(k,x,force=travel)=>pull(k,x,force);
 // Do not uncover brighter points or cubes as a competing veil fades.
 const surface=1-Math.max(solo[1]*.89,solo[4]*.83,solo[3]*.74,solo[5]*.9,solo[7]*.72);
 if(canGrain){
  const n=points*surface;
  lift('sceneGrains',clamp(n*(1+.18*push)));
  if(n>0){
   if(!s.pCount&&free('pCount'))out.pCount=24000;
   lift('pOpacity',.76+.18*detail,amount*points);
   lift('pSize',Math.max(1.15,Math.min(7,s.pSize||1)*1.32)+.55*push,amount*points);
   lift('pSizeVar',.56+.26*detail,amount*points);
   if(!s.pLinks&&!s.pLiving&&s.grainMotion!==false){
    lift('pVortex',1.73*curl+.74*push,amount*points);
    lift('pBreath',.19+.13*reach,amount*points);
   }
  }
 }
 if(!f.matrix){
  lift('pVolumeContinuity',fog*.994);
  if(fog>0&&out.pVolumeContinuity>0){
   out._matrixMotion=true;
   const a=amount*fog;
   lift('pVolumeSmoke',.86+.14*reach,a);
   lift('pVolumeDensity',2.93+1.6*push+.65*shine,a);
   lift('pVolumeTurbulence',.57+.32*detail,a);
   lift('pVolumeRoll',.74*curl+.32*detail,a);
   lift('pVolumePitch',1.45+.73*reach+.31*push,a);
   lift('pVolumeFilaments',.38+.32*fold+.18*detail,a);
   lift('pVolumeViscosity',.44+.32*fold,a);
   lift('pVolumeSkin',.21+.18*open,a);
   lift('pVolumeBounce',.66+.23*shine,a*(f.lightDepth??1));
  }
 }
 lift('filLength',hair*(.63+.32*reach+.17*push));
 if(hair>0&&out.filLength>0){
  const a=amount*hair;
  lift('filCurl',.72*curl+.25*detail,a);
  lift('filBend',.68*fold+.28*push,a);
  lift('filComb',.76*drift,a);
  lift('filWidth',.0036+.0017*push,a);
  lift('filWind',.36+.19*open,a);
  lift('filClump',.43+.33*push,a);
  lift('filWrap',.77*curl-.43*detail,a);
  lift('filSpread',.35+.32*fold,a);
 }
 lift('structWeaveCradle',thread*.94);
 lift('structWeaveNodes',thread*(.58+.33*push));
 lift('structWeaveMembrane',thread*(.49+.43*fold));
 if(thread>0){
  const a=amount*thread;
  lift('structWeaveFinesse',1.17+.54*detail,a);
  lift('structWeaveArch',.55*curl,a);
  lift('structWeaveCupSize',.78+.36*push,a);
  lift('structWeaveGrowth',.5+.34*open+.24*push,a);
  lift('structWeaveCup',.54+.35*fold,a);
  lift('structWeaveTipBend',.51*curl-.3*detail,a);
  if(!s.structWeaveBranching&&!s.structWeaveTension)lift('structWeaveTension',.45+.32*push,a);
 }
 if(canGrow){
  const a=amount*bloom;
  lift('botGrowth',bloom);
  lift('botBranchGrowth',ease(clamp(1.44*bloom-.28+.14*push))*bloom);
  lift('botLeafGrowth',ease(clamp(1.65*bloom-.47+.2*detail))*bloom);
  lift('botFlowerGrowth',ease(clamp(2*bloom-.84+.23*push))*bloom);
  if(bloom>0){
   if(!s.botGrowth&&!s.botBranchGrowth&&!s.botLeafGrowth&&!s.botFlowerGrowth&&s.botShoots===1&&free('botShoots'))out.botShoots=3+takeSeed(seed,778)%3;
   lift('botStemLength',1.25+.41*reach,a);
   lift('botStemWidth',1.62+.51*push,a);
   lift('botBranchBend',.72*curl,a);
   lift('botBranching',.75+.16*fold,a);
   lift('botSpread',.64+.24*open,a);
   lift('botBloom',.87+.13*detail,a);
   lift('botFlowerSize',2.1+.77*push,a);
   lift('botLeaves',.55+.28*detail,a);
  }
  // Alternate independent growth models only between their own pulses.
  // Mesh connectivity is independent of audio, so notes flex existing roots.
  const kinds=['bioTree','bioFan','bioSmoke','bioCoral','bioLenia','bioWater','bioSwarm'];
  if((crystal>0||wild>0)&&s.bioSites===1&&free('bioSites')&&!s.bioCubes&&!s.bioTrails&&!kinds.some(k=>s[k]||!free(k)))out.bioSites=5+takeSeed(seed,777)%4;
  const k=takeSeed(seed,6917),x=(t+(memory?.clock?.[3]||0))/13.8;
  const n=Math.floor(x),u=ease(x-n);
  const active=i=>kinds.includes(f.growth)?f.growth:kinds[takeSeed(k,i)%kinds.length];
  const prev=active(n),next=active(n+1);
  for(const key of kinds)if(s[key]||wild&&(key===prev||key===next)){
   lift(key,wild*((key===prev?1-u:0)+(key===next?u:0)));
  }
  if(wild){
   lift('bioFlex',.57+.29*push,amount*wild);
   lift('bioFlow',.62+.26*detail,amount*wild);
   lift('bioScale',.77+.22*reach,amount*wild);
   lift('bioTurn',98*curl,amount*wild);
  }
 }
 if(!cloud){
  lift('cellMorph',cell);
  if(cell>0){
   const a=amount*cell;
   lift('cellBubbles',.8+.16*open,a);
   lift('cellSpines',.48+.38*fold,a);
   lift('cellMagnet',.54+.43*reach,a);
   lift('cellPull',1.46*push+.47*curl,a);
   lift('cellExposure',.53+.31*detail,a);
   lift('cellStretch',.59*curl,a);
   const unfold=ease(clamp(.5+.41*reach-.33*fold+.42*push));
   lift('cellSpineLength',.12+1.74*unfold,a);
   lift('cellSpineBend',.42*curl+.32*detail,a);
   lift('cellSize',.72-.43*unfold,a);
   lift('cellSpread',.73+.24*open,a);
   lift('cellPearl',.74+.23*shine,a*(f.finishDepth??1));
  }
 }
 if(s.pLiving!==4)lift('veilAmount',veil*.988);
 if(veil>0){
  lift('pVeilTwist',1.53*curl,amount*veil);
  lift('pVeilSpread',.78+.34*open,amount*veil);
  lift('pVeilRipple',.21+.17*detail,amount*veil);
 }
 if(canGrow&&'bioCubes' in s){
  // Crystals grow as facets on the carrier and as a lattice inside mist.
  // Don't pin opaque blocks to empty space when the surface evaporates.
  const solid=1-Math.max(solo[0],solo[1],solo[6],solo[2]);
  lift('bioCubes',crystal*solid*(.138+.089*push));
  if(crystal>0){
   lift('shellRays',.81*fold,amount*crystal);
   lift('shellPleat',.67*curl,amount*crystal);
   if(!f.matrix&&fog>0)lift('pVolumeLattice',.81+.17*detail,amount*crystal*fog);
  }
 }
 return out;
}
