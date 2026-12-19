import {takeSeed} from './flow-recipe.js?v=8ebd98b0900c';
import {flowMood} from './flow-mood.js?v=8ebd98b0900c';

const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const rnd=(seed,k)=>takeSeed(seed,k)/4294967296;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>x*x*x*(10+x*(6*x-15));
const follow=(a,b,dt,tau)=>a+(b-a)*-Math.expm1(-dt/tau);

// Independent edits to aperture, reach, curl, fold, filigree, drift,
// finish, turn, hue, profile, animation speed, lighting and colour depth.
// Each has its own irregular clock. No global keyframes, poses or reset.
const periods=[8.3,12.6,7.6,6.1,4.7,14.2,10.8,14.6,17.4,11.9,6.8,9.3,23.1];
const count=periods.length;
const bands=[
 [0,1,3,7,10], [2,3,9,6,5], [4,11,8,6,12], [7,10,5,2,8]
];
function pencil(key,t){
 const edge=n=>n+.64*(rnd(key,n+116)-.5);
 let i=Math.floor(t);
 if(t<edge(i))i--;
 else if(t>=edge(i+1))i++;
 const a=edge(i),duration=edge(i+1)-a;
 const u=(t-a)/duration;
 // Some adjustments last the whole span, others settle early and hold.
 const width=Math.min(1,Math.max(.39+.62*rnd(key,i+389),.36/duration));
 const fraction=clamp((u-(1-width)*rnd(key,i+59))/width);
 const target=n=>Math.tanh(2.15*(2*rnd(key,n)-1));
 return mix(target(i),target(i+1),ease(fraction));
}

// The clock offsets and unfinished edits are all that must survive a save.
// No audio samples, history of frames or list growing with session length.
export function readSteering(o){
 if(!o||typeof o!=='object')return null;
 const number=(x,lo,hi)=>Number.isFinite(x)?clamp(x,lo,hi):0;
 const vector=(k,n)=>periods.map((_,i)=>number(o[k]?.[i],-n,n));
 return {clock:vector('clock',1e9),offset:vector('offset',2),goal:vector('goal',2),
  count:Math.floor(number(o.count,0,4294967295)),last:Math.floor(number(o.last,0,count-1))};
}

export function journeyAt(flow,time,style=null,audio=null){
 const root=takeSeed(flow.seed,8901),t=Number.isFinite(time)?Math.max(0,time):0;
 const variety=flow.variety??.65,memory=flow.steering;
 const {x:organic,y:energyAxis}=flowMood(flow);
 const power=.69+.43*energyAxis+.09*organic;
 const voices=periods.map((seconds,i)=>{
  const key=takeSeed(root,i),position=t+(memory?.clock[i]||0);
  const x=position/(seconds*(.76+.47*rnd(root,i+63)))+rnd(root,124+i);
  const local=pencil(key,x),broad=pencil(key^0x9fe127a,x*.241);
  const stroke=.72*local+.43*broad;
  // The broad edits can rest for tens of seconds at low transport speeds.
  // Counterpoint uses a separate, flowing curve per parameter. Its phase
  // depends only on the saved clock, never on a new slider value.
  const weave=position*(.56+.64*rnd(root,801+i))+6.283*rnd(root,700+i);
  const curve=Math.sin(weave+.86*Math.sin(.53*weave+.43*i));
  const cross=Math.sin(.41*weave+1.32*Math.cos(.32*position+.79*i));
  // Keep the transport position unchanged while dragging the pad. Mix
  // broad waves with faster articulation instead of jumping to a new time.
  const inflection=variety*(.74+.47*energyAxis)*(.22*pencil(key^0x792ca4e,x*1.83)+
   (.59*curve+.33*cross)*(i===8||i===12?.75:1));
  return Math.tanh((1.12+.32*variety)*stroke+inflection+(memory?.offset[i]||0));
 });
 const [open,reach,curl,fold,split,drift,shine,turn,tint,profile,rate,lamp,wash]=voices;
 const bass=audio?.bass||0,air=audio?.air||0,pressure=audio?.pressure||0;
 const energy=clamp(.29+.39*energyAxis+.24*rate+.13*reach+.12*shine+.22*pressure);
 const pace=clamp(flow.intensity??.55)*clamp(flow.turnDepth??1);
 const hue=(151*tint+87*wash)*(.47+.79*variety)+37*air+92*(audio?.harmony||0);
 const forecast=(audio?.barLift||0)-(audio?.barRest||0);
 const tension=(audio?.anticipation||0)-2*(audio?.releaseCue||0);
 const pose=[open+.46*(audio?.bassLine||0)-.44*tension+.26*bass+.47*(audio?.voiced||0),reach-.26*bass-.53*forecast,curl+.28*air+.78*(audio?.melody||0),
  fold+.29*air+.61*(audio?.harmonic||0),split+.35*(audio?.drums||0)+.47*(audio?.percussion||0),drift+.35*tension+.37*forecast,shine- .41*forecast+.39*(audio?.cymbals||0)+.59*(audio?.ambience||0),turn];
 // Low X favours an axial opening, repeated ribs and crisp folds. High
 // X favours drifting asymmetry, twisting and branching off that axis.
 pose[0]*=1.28-.38*organic;
 pose[2]*=.48+.79*organic;
 pose[3]*=1.36-.47*organic;
 pose[4]*=.75+.37*organic;
 pose[5]*=.43+.81*organic;
 const motif=rnd(root,233);
 return {strokes:audio?.hand?{...audio.hand,lanes:undefined}:null,pose,voices,hue,air,bass,energy,lamp:lamp+.36*forecast,wash,profile:.5+.5*profile,
  gain:power*(.96+.12*variety),animationRate:Math.max(.28,1+pace*(.84*rate+.36*pressure-.35*tension+.84*(energyAxis-.56))),
  act:{direction:motif>.5?1:-1,motif,energy,progress:.5+.5*drift,accent:pressure}};
}

// Separate the arrival of a note from its sustained loudness. A compressed
// dance track can be near 1 for an entire set. Keep a local contrast scale
// and transfer each new attack into travel, not a repeated scale pulse.
function musicalStroke(m,p,dt,depth,flow){
 const live=p?.active&&p.signal!==false&&depth>0;
 const t=Math.min(.12,dt);
 if(!t||!live&&!m.hand)return;
 const h=m.hand??={gain:0,lanes:[],pitch:0,drive:0,wind:0};
 h.gain=follow(h.gain,live?depth:0,t,live?.33:.38);
 if(!live){if(h.gain<.001)m.hand=null;return;}
 const rate=(flow?.speed??1)**.42*(.76+.43*flowMood(flow).y);
 const unit=x=>Number.isFinite(x)?clamp(x):0;
 const bass=unit(p.bassLine??p.low),drum=unit(p.drums??p.onset),timbre=unit(p.harmonic??p.mid);
 const air=unit(p.cymbals??p.high),note=unit(p.voiced??p.melody);
 const kick=unit(p.kick),snare=unit(p.snare),hat=unit(p.hat);
 const signal=[.6*bass+.4*kick,.48*drum+.31*snare+.21*unit(p.onset),.76*timbre+.24*note,.61*air+.39*hat];
 for(let i=0;i<4;i++){
  const x=signal[i];
  const a=h.lanes[i]??={avg:x,range:.15,edge:x,carry:0,motion:0,rate:0};
  const rise=Math.max(0,x-a.edge);
  a.edge=x>=a.edge?x:follow(a.edge,x,t,.067);
  a.avg=follow(a.avg,x,t,1.9);
  a.range=follow(a.range,Math.abs(x-a.avg),t,1.14);
  const contrast=Math.tanh((x-a.avg)/(.055+1.6*a.range));
  // Integrate an exponentially decaying velocity so the same accent
  // covers the same distance at both video and display refresh rates.
  const tail=[.45,.29,.72,.34][i]/rate,decay=Math.exp(-t/tail);
  a.rate+=Math.min(.85,rise/(.18+2.6*a.range))*.67;
  // Adjacent attacks form a sustained gesture. Bound travel per second,
  // not per frame or per detected peak in a dense orchestral passage.
  const limit=[.74,.94,.64,1.05][i]*rate;
  a.carry+=t*limit*Math.tanh(a.rate*(1-decay)/(t*limit));a.rate*=decay;
  a.motion=follow(a.motion,contrast,t,[.36,.22,.52,.24][i]);
 }
 const [l,d,b,r]=h.lanes;
 // Relative spacing of strong attacks, independent of tempo. A run of
 // off-beats opens a sheet, held beats let it fold back into the volume.
 h.since=(h.since??0)+t;
 const attack=Math.max(kick,.83*snare,unit(p.onset)*.75);
 if(attack>.44&&!h.hit&&h.since>.105){
  const gap=h.since*clamp((p.bpm||120)/60,.8,3.8);
  const displaced=Math.sin(Math.PI*gap)**2;
  h.offbeat=h.heard?displaced:0;
  h.heard=true;h.since=0;h.hit=true;
 }else if(attack<.24)h.hit=false;
 h.sync=follow(h.sync||0,h.since<.85?h.offbeat||0:0,t,.38);
 const torque=unit(p.harmony)+unit(p.barLift)-unit(p.barRest);
 const speed=unit(p.bpm/210);
 // Let the balance of sustained notes and short hits choose the
 // direction and speed of the folds. A noisy break and a legato
 // passage with the same BPM must not share an orbit.
 const bias=follow(h.balance||0,Math.tanh(2.4*(bass-timbre)),t,.98);
 h.balance=bias;
 h.pitch+=t*rate*(.18*timbre+.43*note+.25*torque);
 h.drive+=t*rate*(.18*bass+.21*speed+.19*drum);
 h.bow=follow(h.bow||0,Math.tanh(1.7*l.rate+.53*d.rate)-.36,t,.31);
 h.wind=follow(h.wind,b.motion+.48*torque,t,.32);
 h.lift=follow(h.lift||0,unit(p.anticipation)-2*unit(p.releaseCue),t,.36);
 h.arch=h.pitch+1.14*b.carry+.43*l.carry-1.09*bias;
 h.orbit=h.drive+.64*l.carry+.37*d.carry+1.17*bias;
 h.cut=.42*h.pitch+.81*r.carry+1.06*d.carry;
 h.twist=.31*h.drive+.76*b.carry-.53*d.carry+.39*r.carry-.86*bias;
 h.swing=l.motion;
 // Preserve articulation in the highlights without punching the camera.
 h.glint=follow(h.glint||0,Math.max(attack,.75*hat),t,Math.max(attack,.75*hat)>(h.glint||0)?.036:.23);
 h.snare=d.motion;
 h.rim=r.motion;
}
// A change of register can redirect one tool even at a constant tempo.
export class JourneyMusic{
 constructor(){this.reset();}
 reset(){
  this.hand=null;
  this.bass=this.air=this.pressure=this.tempo=this.presence=0;
  this.pace=1;this.fast=null;this.slow=null;this.epoch=null;this.rest=0;this.cool=0;
  this.bassLine=this.harmonic=this.drums=this.cymbals=this.anticipation=this.releaseCue=this.barLift=this.barRest=0;
  this.melody=this.harmony=this.voiced=this.ambience=this.percussion=0;
  this.lastDrop=false;this.event=0;this.novelty=0;
 }
 listen(meter,p,dt,depth,externalClock,flow){
  const active=p?.active&&p.signal!==false;
  meter.listen(active?p:null,dt);
  musicalStroke(this,p,dt,depth,flow);
  const gain=active?depth:0;
  const glide=(k,v,tau)=>this[k]=follow(this[k],gain*v,dt,tau);
  const pressure=active?2*meter.drive-1:0;
  glide('pressure',pressure,pressure>this.pressure?.54:1.15);
  for(const [k,t] of [['bassLine',.29],['harmonic',.73],['drums',.28],['cymbals',.19],['barLift',.52],['barRest',.64],['anticipation',.41],['releaseCue',.51],['melody',.72],['harmony',1.8],['ambience',1.9],['voiced',.55],['percussion',.32]])glide(k,p?.[k]||0,t);
  glide('bass',clamp(p?.low||0)-clamp(p?.mid||0),.7);
  glide('air',clamp(meter.shimmer*1.7)-.52,1.2);
  glide('tempo',!externalClock&&p?.bpm?clamp((p.bpm-120)/150,-.3,.4):0,2.4);
  this.presence=follow(this.presence,active&&depth?Math.min(1,depth):0,dt,.75);
  this.event=0;this.cool=Math.max(0,this.cool-dt);
  if(!active||!depth){
   this.rest+=dt;this.novelty=0;this.lastDrop=false;
   if(!p||!depth){this.fast=null;this.rest=0;}
   return;
  }
  const sample=[p.low,p.mid,p.high,p.density??p.all].map(x=>clamp(x||0));
  const drop=p.drop>.56,first=!this.fast||this.epoch!==p.epoch;
  if(first){this.fast=sample.slice();this.slow=sample.slice();this.epoch=p.epoch;this.cool=0;}
  let motion=0,band=0,contrast=0;
  for(let i=0;i<4;i++){
   const a=this.fast[i]=follow(this.fast[i],sample[i],dt,.24);
   const b=this.slow[i]=follow(this.slow[i],sample[i],dt,5.6);
   const d=a-b;
   motion+=Math.abs(d);
   if(Math.abs(d)>Math.abs(contrast)){band=i;contrast=d;}
  }
  const resume=this.rest>.32,reentry=resume||drop&&!this.lastDrop||meter.dropAge<.12;
  this.lastDrop=drop;this.rest=0;
  this.novelty=clamp(.62*motion+.9*Math.abs(contrast));
  if(resume||(!this.cool&&(reentry||this.novelty>.39||first))){
   if(first||reentry)band=sample.slice(0,3).indexOf(Math.max(...sample.slice(0,3)));
   this.band=band;this.sign=reentry||first||contrast>=0?1:-1;
   this.event=depth*(reentry?1:first?.61:this.novelty);
   this.cool=reentry?.82:1.1+1.65*(1-this.novelty);
   // Consume this difference. A held chord cannot continually retrigger.
   this.slow=this.fast.slice();
  }
 }
 redirect(f,plan){
  if(!plan.length)return;
  const m=f.steering??=readSteering({});
  const before=journeyAt(f,f.elapsed).voices;
  for(const [i,direction] of plan){
   const push=direction||(before[i]>0?-1:1);
   m.goal[i]=clamp(.24*m.offset[i]+1.37*push,-1.85,1.85);
  }
  m.last=plan[0][0];m.count=(m.count+1)>>>0;
 }
 steer(f,manual=false){
  const m=f.steering??=readSteering({});
  const root=takeSeed(f.seed,m.count+218);
  const band=manual?Math.floor(rnd(root,85)*4):this.band;
  const options=bands[band],force=manual?1:this.event;
  const n=manual?2+Math.floor(3*rnd(root,320)):1+Math.floor(2.6*clamp(force));
  const chosen=new Set(),before=journeyAt(f,f.elapsed).voices;
  if(manual){
   // Commit a new direction now. Ramp it in from the next rendered frame.
   for(const i of [0,2,3,9]){
    const sign=before[i]>0?-1:1;
    m.goal[i]=sign*(1.12+.6*rnd(root,522+i));
   }
  }
  for(let k=0;k<n;k++){
   let slot=k?Math.floor(rnd(root,72+k)*options.length):manual?Math.floor(rnd(root,52)*3):0;
   while(chosen.has(options[slot]))slot=(slot+1)%options.length;
   const i=options[slot];chosen.add(i);
   const current=before[i];
   const sign=manual||k?(current>0?-1:1):this.sign;
   m.goal[i]=clamp(.25*m.offset[i]+sign*(.78+.83*rnd(root,k))*force,-1.85,1.85);
   if(!k)m.last=i;
  }
  m.count=(m.count+1)>>>0;
 }
 advance(f,step,push=0){
  if(this.event)this.steer(f);
  const m=f.steering;
  if(!m)return;
  for(let i=0;i<count;i++){
   // In sustained passages let only the corresponding tools wander.
   // Preserve the work so far on a rest, disconnection or tempo change.
   const band=i===10?3:i%3;
   const level=this.fast?.[band]||0;
   const speed=clamp(.12+level*1.47+.71*this.novelty+.27*this.pressure,.045,2.2);
   // Do not compound spectral tempo with the transport and style clocks.
   // Keep the framing and colour on long arcs, let folds travel further.
   const response=i===7||i===8||i===11?.16:.43;
   m.clock[i]+=step*this.presence*response*(speed-1);
   const change=step*(1+3*push)/(.63+.9*rnd(f.seed,i+395));
   m.offset[i]=follow(m.offset[i],m.goal[i],change,1);
   m.goal[i]*=Math.exp(-step/(17+31*rnd(f.seed,i+490)));
  }
 }
}
// The same parameter can be addressed by the long trajectory, a generated
// hit or a musical phrase. Its group depends only on the destination.
export function journeyDepth(key,flow){
 if(/^(rotate[XYZ]|position[XY]|scale)$/.test(key))return flow.turnDepth??1;
 if(/^(pVolumeBounce|lightBounce|lights?\.|environment|light[A-Z]|exposure|glow|pLighting|structWeaveCupLight)/.test(key))return flow.lightDepth??1;
 if(/^(gradient|color|temperature|saturation|contrast|photoTint|brightness|pColor|cellColor|botPetalColor|pVeilLayerColor|growthColor)/.test(key))return flow.colorDepth??1;
 if(/^(roughness|metal|gloss|coat|film|thinFilm|irid|transparency|cellFilm|pFilm|finish|texture|absorption|refraction|tintStrength|pLumaVar|pSoftness|filRootShade|filRibbon|pVeilOpacity|botPetalOpacity|growthContrast|pTrailFade)/.test(key))return flow.finishDepth??1;
 return flow.shapeDepth??1;
}
