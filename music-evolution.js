import {sculptTargets,isPlainBody} from './music-sculpt.js?v=fd2a8b8520aa';
import {routeTarget} from './parameter-routing.js?v=fd2a8b8520aa';
import {shellKeys} from './phrase-shell.js?v=fd2a8b8520aa';
import {flowRandom} from './flow-model.js?v=fd2a8b8520aa';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const unit=v=>Number.isFinite(v)?clamp(v):0;
const follow=(a,b,t,tau)=>a+(b-a)*-Math.expm1(-t/tau);
const axes=['open','curl','fold','reach','split','drift'];
// Follow a continuous contour instead of cycling through a bank of poses.
// The three time scales are in musical travel units. The long contour is
// shared by all axes and the two finer ones are unique to each axis.
const lag=[0,.19,.38,.08,.23,.47],response=[.145,.24,.1,.19,.12,.32];
function line(t,seed,salt){
 const i=Math.floor(t),u=t-i;
 const a=flowRandom(seed,salt+i),b=flowRandom(seed,salt+i+1);
 return (a+(b-a)*u*u*(3-2*u))*2-1;
}
function pose(t,i,seed){
 const broad=line(.213*t,seed,71731);
 const bend=line(.73*t,seed,2311+3571*i);
 const detail=line(1.47*t,seed,42271+1183*i);
 const sign=i===0||i===2||i===4?1:-1;
 return Math.tanh(sign*.82*broad+1.23*bend+.51*detail);
}
// Keep the shape of the preceding musical idea as the line changes.
// Fast percussion folds it, a sustained bass note changes its aperture,
// the harmonic bed winds it and the high register splits its edges.
function followParts(e,p,t,live){
 const state=e.parts??={avg:new Float64Array(6),motion:new Float64Array(6),clock:new Float64Array(6)};
 const signal=[p.bassLine,p.harmonic,p.drums,p.voiced,p.cymbals,p.harmony];
 for(let i=0;i<6;i++){
  const v=live?unit(signal[i]):0;
  const avg=state.avg[i]=follow(state.avg[i],v,t,2.7+.23*i);
  const a=state.motion[i]=follow(state.motion[i],v,t,i===2?.042:i===4?.075:i===0?.19:.33);
  if(live)state.clock[i]+=t*(.61*a+.45*Math.abs(a-avg));
 }
 return state;
}
export function evolutionPlan(s,recipe,occupied,seed){
 seed=(s.seed??seed??0)>>>0;
 const tracks=[];
 for(const m of sculptTargets(s,recipe||{},seed)){
  if(occupied.has(m.key))continue;
  const t=routeTarget(m.key);
  if(!t||t.max===t.min)continue;
  tracks.push({...m,index:axes.indexOf(m.axis),delta:m.span/(t.max-t.min)});
 }
 // The shared profile also follows anchored material and free systems.
 // A manually scored profile or a lock always has priority over the music.
 const channels=shellKeys.slice(0,4).map(k=>!occupied.has(k)&&!s.controlLocks?.includes(k)&&!s.motions?.[k]?.enabled);
 const shell=channels.some(Boolean)&&!['hole','lobeAmount','twist','waves','structFold'].some(k=>occupied.has(k));
 return {tracks,seed,shell,channels,plain:isPlainBody(s),plant:s.botGrowth>0,dir:recipe?.act?.direction??(seed%2?-1:1),travel:flowRandom(seed,141)*7,
  axes:axes.map(()=>0),presence:0,low:0,body:0,air:0,excitation:0};
}
// Audio-driven gesture in the same six coordinates used by the scene rig.
// Use subphrases of the beat clock, so a change of BPM cannot restart a gesture.
// No synthetic kick if there is no signal, nor any screen-wide flash.
export function clubGesture(id,p,beats,transient){
 const a=unit(p.kick),b=unit(p.snare),h=unit(p.hat),x=unit(p.low),y=unit(p.mid),z=unit(p.high);
 const q=beats*Math.PI/2,shuttle=Math.sin(q),turn=Math.cos(q*.5);
 const off=unit(p.offbeat),ring=unit(p.swing),surge=unit(p.rise);
 const coil=Math.sin(q+2.7*y+1.6*ring),ripples=Math.cos(q*2.5+.7*z);
 switch(id){
  case 'minimal':return [-.42*x+.3*off,.26*turn,.35*h,.3*shuttle,.21*y,.32*turn];
  case 'techno':return [.46-a,.37*shuttle,a-.38,.35*turn,.5*h,.48*shuttle];
  case 'acid':return [coil*.82,1.14*Math.sin(q*.67+4*y),.6*ripples,.74*coil,ring-.35,.73*turn];
  case 'hardtechno':return [.56-1.6*a,.23*turn,1.48*a-.48,shuttle*(.67+x),b-.6*x,.37*off];
  case 'hardcore':return [1.73*a-.64,-.91*shuttle,1.27*transient-.24,-1.23*a,1.17*x-.41,.46*turn];
  case 'hardtek':return [.86*shuttle+.35*off,turn*(.75+off),.78*ripples,1.15*(off-a),.7*coil,-shuttle];
  case 'melodic':return [turn*.87,Math.sin(.36*q+y),.32*z,shuttle*.46+surge,.49*turn,.86*Math.sin(.28*q)];
  case 'deep':return [.53*x,turn*.52,.31*y,Math.sin(q*.32)*.68,.42*off-.31,.82*shuttle];
  case 'techhouse':return [off-.46*x,shuttle,.65*b,ring-.42,off-.42,.56*turn];
  case 'trance':return [Math.sin(.25*q)+surge,.62*turn,.44*shuttle,.76*turn,.38*h,.81*shuttle];
  case 'psytrance':return [.7*coil,Math.sin(q*1.5+ring),.91*ripples,off-a,1.24*ring-.42,-turn];
  case 'dubstep':return [x-.66,coil*x,1.05*x-.4,turn*x,.86*b,Math.sin(q*.5+x*2)];
  case 'breakbeat':return [b-a,.82*ripples,b-.3,.65*coil,.95*h-.34,off-.45];
  default:return null;
 }
}
export function evolve(plan,p,dt,dynamics,flow,settings,act,id){
 const amount=clamp((settings.evolution??100)/100,0,1.5);
 const gain=amount*clamp((settings.strength??75)/75,0,2)*Math.pow(unit(flow.intensity??.65)/.65,.68);
 if(!gain)return null;
 const t=Math.min(.12,dt),e=plan,m=dynamics,live=p.active&&p.signal!==false;
 const soft=flow.mood==='calm'||flow.mood==='atmosphere',fast=flow.mood==='electric';
 const low=live?unit(p.low):0,mid=live?unit(p.mid):0,air=live?unit(p.high):0;
 const flux=Math.abs(low-e.low)+.68*Math.abs(mid-e.body)+.54*Math.abs(air-e.air);
 e.low=follow(e.low,low,t,.37);e.body=follow(e.body,mid,t,.54);e.air=follow(e.air,air,t,.27);
 const transient=live?Math.max(m.impact,unit(p.onset)*.75,unit(p.snare)*.77):0;
 const drive=unit(.58*flux+.48*transient+.58*m.reentry+.44*unit(p.rise));
 e.excitation=follow(e.excitation,drive,t,drive>e.excitation?.065:.38);
 // Incoming and outgoing decks share the phrase, but the reply trails
 // the lead. Give an opening time to unfold before the denser crest.
 const tempo=.72+.52*(act?.energy??.54);
 const voice=flow.musicVoice;
 const speed=(fast?1.26:soft?.67:1)*tempo*(voice?.travel??1);
 // Integrate detected rhythm and spectral movement; no independent timer.
 // Tempo re-estimates and an off-grid attack cannot reset the arc.
 const hz=p.bpm>0?clamp(p.bpm/60,.72,4.34):0;
 const advance=hz*(.21+.23*e.excitation)+.82*e.excitation;
 if(live)e.travel+=advance*speed*t;
 const env=live?unit(.22+1.15*m.bed+.38*e.excitation):0;
 e.presence=follow(e.presence,env,t,env>e.presence?.13:.26);
 const parts=followParts(e,p,t,live);
 const [bass,chord,drum,voiceLine,shimmer,change]=parts.motion;
 const phraseLift=unit(p.barLift)-unit(p.barRest);
 const accents=[
  .48*(low-e.low)+.44*m.reentry, .56*(mid-e.body)+.41*(m.bed-m.reference),
  .53*transient+.58*(air-e.air), .51*(mid-low)+.33*unit(p.rise),
  .39*(air-mid)+.54*m.reentry, .49*(m.bed-m.reference)
 ];
 const delta=i=>parts.motion[i]-parts.avg[i];
 accents[0]+=.78*delta(0)+.33*(bass-drum)-.23*phraseLift;
 accents[1]+=e.dir*(.81*delta(1)+.46*(chord-bass));
 accents[2]+=.84*delta(2)+.32*(drum-shimmer);
 accents[3]+=.9*delta(3)+.33*(voiceLine-change);
 accents[4]+=.83*delta(4)+.48*(shimmer-chord);
 accents[5]+=.49*phraseLift+.67*delta(5)+.37*(change-voiceLine);
 if(live)e.beats=(e.beats||0)+hz*t;
 const pattern=live&&voice&&hz?clubGesture(voice.id,p,e.beats,transient):null;
 const mix=pattern ? .72*unit(voice.weight??1):0;
 const lift=.86+.28*unit(act?.energy??.6);
 for(let i=0;i<axes.length;i++){
  const phrase=act?.motif;
  const time=e.travel-lag[i]+parts.clock[i];
  const path=pose(time,i,e.seed);
  const echo=Number.isFinite(phrase)?pose(time-.33,i,Math.floor(phrase*65535)):path;
  const morph=path+(echo-path)*(.27-.23*(act?.accent??0));
  const gesture=pattern?morph+(pattern[i]-morph)*mix:morph;
  const target=live?clamp((gesture*lift+accents[i]*(voice?.impact??1))*e.presence*(voice?.[['fold','swirl','detail','groove','light','travel'][i]]??1),-1,1):0;
  e.axes[i]=follow(e.axes[i],target,t,response[i]/speed);
 }
 if(!live&&e.axes.every(v=>Math.abs(v)<.0006))return null;
 const v=e.axes;
 const links=e.tracks.map(({key,index,delta,min,max})=>({
  row:{enabled:true,target:key,deck:id,role:'evolution',min,max},
  depth:delta*clamp(v[index]*gain*(e.shell&&e.plain?.57:e.plant?.74:1),-1.42,1.42)
 }));
 const shellGain=gain*(e.plain?1:e.plant?.33:.56);
 const shell=e.shell?[
  clamp((.44*e.presence+.84*v[0]+.13*v[4])*shellGain),
  clamp((.25*e.presence+.45*v[4]+.47*v[2])*shellGain,-1,1),
  clamp(v[1]*shellGain*e.dir,-1,1),
  clamp((.8*v[5]+.34*v[3])*shellGain,-1,1)
 ].map((v,i)=>e.channels?.[i]===false?0:v):null;
 return {links,shell,deck:id};
}
