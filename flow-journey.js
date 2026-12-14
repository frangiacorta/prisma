import {takeSeed} from './flow-recipe.js?v=aa2b274c2d0f';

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
 const power=({calm:.76,atmosphere:.85,electric:1.07})[flow.mood]??1;
 const voices=periods.map((seconds,i)=>{
  const key=takeSeed(root,i),position=t+(memory?.clock[i]||0);
  const x=position/(seconds*(.76+.47*rnd(root,i+63)))+rnd(root,124+i);
  const local=pencil(key,x),broad=pencil(key^0x9fe127a,x*.241);
  const stroke=.72*local+.43*broad;
  const inflection=.24*variety*pencil(key^0x792ca4e,x*1.83);
  return Math.tanh((1.12+.32*variety)*stroke+inflection+(memory?.offset[i]||0));
 });
 const [open,reach,curl,fold,split,drift,shine,turn,tint,profile,rate,lamp,wash]=voices;
 const bass=audio?.bass||0,air=audio?.air||0,pressure=audio?.pressure||0;
 const energy=clamp(.51+.24*rate+.13*reach+.12*shine+.22*pressure);
 const pace=clamp(flow.intensity??.55)*clamp(flow.turnDepth??1);
 const hue=(151*tint+87*wash)*(.47+.79*variety)+37*air+92*(audio?.harmony||0);
 const forecast=(audio?.barLift||0)-(audio?.barRest||0);
 const tension=(audio?.anticipation||0)-2*(audio?.releaseCue||0);
 const pose=[open+.46*(audio?.bassLine||0)-.44*tension+.26*bass+.47*(audio?.voiced||0),reach-.26*bass-.53*forecast,curl+.28*air+.78*(audio?.melody||0),
  fold+.29*air+.61*(audio?.harmonic||0),split+.35*(audio?.drums||0)+.47*(audio?.percussion||0),drift+.35*tension+.37*forecast,shine- .41*forecast+.39*(audio?.cymbals||0)+.59*(audio?.ambience||0),turn];
 const motif=rnd(root,233);
 return {pose,voices,hue,air,bass,energy,lamp:lamp+.36*forecast,wash,profile:.5+.5*profile,
  gain:power*(.96+.12*variety),animationRate:Math.max(.28,1+pace*(.84*rate+.36*pressure-.35*tension)),
  act:{direction:motif>.5?1:-1,motif,energy,progress:.5+.5*drift,accent:pressure}};
}

// Contrast in each register is measured relative to that track. A change
// can redirect one control even if the beat grid and genre do not change.
export class JourneyMusic{
 constructor(){this.reset();}
 reset(){
  this.bass=this.air=this.pressure=this.tempo=this.presence=0;
  this.fast=null;this.slow=null;this.epoch=null;this.rest=0;this.cool=0;
  this.bassLine=this.harmonic=this.drums=this.cymbals=this.anticipation=this.releaseCue=this.barLift=this.barRest=0;
  this.melody=this.harmony=this.voiced=this.ambience=this.percussion=0;
  this.lastDrop=false;this.event=0;this.novelty=0;
 }
 listen(meter,p,dt,depth,externalClock){
  const active=p?.active&&p.signal!==false;
  meter.listen(active?p:null,dt);
  const gain=active?depth:0;
  const glide=(k,v,tau)=>this[k]=follow(this[k],gain*v,dt,tau);
  const pressure=active?2*meter.drive-1:0;
  glide('pressure',pressure,pressure>this.pressure?.54:1.15);
  for(const [k,t] of [['bassLine',.29],['harmonic',.73],['drums',.05],['cymbals',.09],['barLift',.52],['barRest',.64],['anticipation',.11],['releaseCue',.22],['melody',.72],['harmony',1.8],['ambience',1.9],['voiced',.55],['percussion',.12]])glide(k,p?.[k]||0,t);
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
 advance(f,step){
  if(this.event)this.steer(f);
  const m=f.steering;
  if(!m)return;
  for(let i=0;i<count;i++){
   // In sustained passages let only the corresponding tools wander.
   // Preserve the work so far on a rest, disconnection or tempo change.
   const band=i===10?3:i%3;
   const level=this.fast?.[band]||0;
   const speed=clamp(.12+level*1.47+.71*this.novelty+.27*this.pressure,.045,2.2);
   m.clock[i]+=step*this.presence*(speed-1);
   const change=step/(.63+.9*rnd(f.seed,i+395));
   m.offset[i]=follow(m.offset[i],m.goal[i],change,1);
   m.goal[i]*=Math.exp(-step/(17+31*rnd(f.seed,i+490)));
  }
 }
}
// The same parameter can be addressed by the long trajectory, a generated
// hit or a musical phrase. Its group depends only on the destination.
export function journeyDepth(key,flow){
 if(/^rotate[XYZ]/.test(key))return flow.turnDepth??1;
 if(/^(pVolumeBounce|lights?\.|environment|light[A-Z]|exposure|glow|pLighting|structWeaveCupLight)/.test(key))return flow.lightDepth??1;
 if(/^(gradient|color|temperature|saturation|contrast|photoTint|brightness|pColor|cellColor|botPetalColor|pVeilLayerColor|growthColor)/.test(key))return flow.colorDepth??1;
 if(/^(roughness|metal|gloss|coat|film|thinFilm|irid|transparency|cellFilm|pFilm|finish|texture|absorption|refraction|tintStrength|pLumaVar|pSoftness|filRootShade|filRibbon|pVeilOpacity|botPetalOpacity|growthContrast|pTrailFade)/.test(key))return flow.finishDepth??1;
 return flow.shapeDepth??1;
}
