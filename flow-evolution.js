import {shellKeys,shellVectors,profileActive} from './phrase-shell.js?v=8fe2b23e1cdc';
import {flowPalette,flowColorMix as mix,sceneSeed} from './flow-model.js?v=8fe2b23e1cdc';
import {flowLampColors} from './flow-lighting.js?v=8fe2b23e1cdc';
import {journeyAt,journeyDepth} from './flow-journey.js?v=8fe2b23e1cdc';
import {swatch} from './flow-recipe.js?v=8fe2b23e1cdc';
import {sculptTargets,isPlainBody} from './music-sculpt.js?v=8fe2b23e1cdc';
import {routeTarget} from './parameter-routing.js?v=8fe2b23e1cdc';
import {grainMix} from './body-layers.js?v=8fe2b23e1cdc';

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
function pigments(s,flow,j,style,amount,plain){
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
 const get=(colors,i)=>colors[n===1?Math.floor(colors.length/2):Math.round(i*(colors.length-1)/(n-1))];
 return Array.from({length:n},(_,i)=>{
  const fraction=n===1?.7:i/(n-1);
  // Keep chroma through a complementary hue turn. Crossfading RGB
  // towards its complement produces a grey midpoint.
  if(auto&&!neutral){
   const start=get(base,i);
   const moving=shift(start,j.hue*(.49+.76*fraction)*amount,j.wash*amount,j.pose[4]*amount);
   const vivid=mix(start,moving,Math.min(1,amount*2.7));
   return tint?.length?mix(vivid,shift(get(tint,i),j.hue*.21),amount*(.64-.19*j.energy)*(style.weight??1)):vivid;
  }
  const c=auto?shift(get(colors,i),j.hue*(.49+.76*fraction),j.wash,j.pose[4]):get(a,i);
  const music=tint?.length?mix(c,shift(get(tint,i),j.hue*.21),(.64-.19*j.energy)*(style.weight??1)):c;
  return mix(get(base,i),music,amount);
 });
}

// Always evaluate against the unmodified deck, never against the previous
// output. The transport supplies elapsed seconds after speed integration.
export function evolveScene(s,flow,time,style=null,journey=null,assigned=null){
 if(!(time>0)||!Number.isFinite(time)||flow.intensity===0)return {...s};
 const j=journey||journeyAt(flow,time,style);
 const seed=sceneSeed(flow)^(s.seed??0),v=gesture(j,style);
 // The camera follows the broad composition even if several instruments
 // strike at once. These voices are continuous before note articulation.
 const view=j.strokes?.gain?gesture({pose:j.voices},style):v;
 if(view!==v){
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
 const plain=isPlainBody(s.pVolumeContinuity&&s.pVolumeSource!==2?{...s,pVolumeContinuity:0}:s)&&!s.hollow&&!s.transparency&&!s.motions?.transparency?.enabled&&
  !s.motions?.sceneGrains?.enabled&&!s.forcePoints?.length&&!s.forcePaths?.length&&!s.dynAmount&&!s.flowWarpAmount;
 for(const {key,span,axis,min,max} of sculptTargets(s,{},seed)){
  const strength=plain?.64:s.botGrowth?.72:.89;
  // The compact glass shader uses a separate lighting path for flat shells.
  if(key==='volume'&&(s.pVolumeContinuity||s.forcePoints?.length||s.transparency)){
   if(s.motions?.volume?.enabled||s.volume<.45)continue;
   move(key,span*v[axis]*strength,.45,max);
  }else move(key,span*v[axis]*strength,min,max);
 }
 const profileFixed=shellKeys.map(k=>locks.has(k)||s.motions?.[k]?.enabled);
 if(shape&&(plain||flow.matrix>0||profileActive(s))&&!profileFixed.every(Boolean)&&!['hole','lobeAmount','twist','waves','structFold'].some(k=>locks.has(k))){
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
  out._flowProfile=[j.profile-initialProfile[0],.77*v.reach,v.split,v.curl].map((x,i)=>profileFixed[i+4]?initialProfile[i]:steer(initialProfile[i],x*gain*shape,i));
  // Fade the contribution proportionally. A silent track can leave a zero
  // vector for one frame before the audio controller removes the property.
  out._musicShell=shellPose.map((x,i)=>{
   const audio=shell?.[i]??0;
   if(profileFixed[i])return audio;
   return steer(audio,x*gain*shape,i);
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
  const vapor=ease(clamp(.32-.84*fold-.32*split));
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
   sculpt('botBloom',.72*open);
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
  const amount=motion*shape*(plain?.64:.5);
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
 const polish=.34*((style?.impact??1)-1)+.26*((style?.fold??1)-1);
 const luster=clamp(.44+.58*shine+.12*open+polish);
 move('metal',.88*luster-.52*s.metal);move('roughness',.35-.89*luster);
 move('gloss',.69*luster-.22*s.gloss);
 if(s.coat>0)move('coat',.5*shine,.001);
 if(s.iridescence>0)move('iridescence',.46*drift,.001);
 if(s.thinFilm>0||s.pFilm>0)move('filmThickness',205*curl);
 if(s.cellPearl>0)move('cellFilm',143*fold);
 move('environmentAngle',83*j.lamp);move('environmentPower',.25*j.lamp+(j.assist||0));
 if(playing){
  move('exposure',playing.motion*(.19+.11*playing.open+.21*j.strokes.glint));
  move('roughness',(.35-.89*luster)*(1-.55*playing.motion)+.55*playing.motion*((.29-s.roughness)+.17*shine-.12*j.strokes.glint));
  move('gradientAngle',71*drift+playing.motion*59*playing.tint);
 }
 const tint=clamp(gain*(.71+.20*(flow.variety??.65)+.18*j.wash));
 if(!locks.has('palette')&&flow.colorDepth!==0)out.palette=pigments(s,flow,j,style,tint*(flow.colorDepth??1),plain);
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
 return out;
}
