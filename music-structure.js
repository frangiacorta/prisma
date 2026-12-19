import {anticipate} from './cue-contour.js?v=aade9976d11e';
// Causal time/frequency masks. Preserve absolute energy per source:
// a louder snare must not suppress a held bass note just by changing
// the denominator. One shared reference tracks the recording level.
const clamp=x=>Math.min(1,Math.max(0,x));
function median5(a,b,c,d,e){
 const p=Math.min(a,b),q=Math.max(a,b),r=Math.min(c,d),s=Math.max(c,d);
 const low=Math.max(p,r),high=Math.min(q,s);
 return Math.max(Math.min(low,high),Math.min(e,Math.max(low,high)));
}
export class InstrumentMasks{
 history=new Float32Array(241*5);
 floor=new Float32Array(241);
 peaks=new Float32Array(83);
 backing=new Float32Array(91);
 pos=0;ref=.08;
 bands=new Float32Array(5);
 floorBands=new Float32Array(5);
 lastBands=new Float32Array(5);
 split(mag,out){
  const ring=this.history,avg=this.floor,peaks=this.peaks;
  const band=this.bands;band.fill(0);
  let bass=0,body=0,transients=0,high=0,all=0;
  for(let i=1;i<239;i++){
   const k=i*5,v=mag[i],a=avg[i];
   const horizontal=median5(ring[k],ring[k+1],ring[k+2],ring[k+3],ring[k+4]);
   const vertical=median5(mag[Math.max(0,i-2)],mag[i-1],v,mag[i+1],mag[i+2]);
   const steady=horizontal*horizontal,noise=vertical*vertical;
   const tonal=steady/(steady+.72*noise+.49*(v-horizontal)**2+1e-8);
   const detail=Math.max(0,v-1.8*a);
   band[i<5?0:i<13?1:i<45?2:i<110?3:4]+=v*v;
   const sustained=Math.min(v,horizontal*1.35);
   const h=sustained*tonal;
   const air=i>82;
   const p=(v-h)*Math.min(1,1.8*vertical/(v+.001));
   if(i<6)bass+=h*h*(i===5?.45:1);
   else if(i<91){
    // Sustained notes build a local floor. Clip short leading peaks
    // against it, but let a quiet chord begin before the floor settles.
    const base=this.backing[i];
    this.backing[i]=base+(v-base)*(v>base?.024:.013);
    body+=Math.min(h,.12*h+base*.58)**2*(i>36?.74:1);
   }
   if(i<83)peaks[i]=h;
   const drum=p*p*.55+detail*detail*.8;
   if(air)high+=drum;
   transients+=drum*(i<6?.12:i<42?.32:3.4);
   all+=v*v*(i<6?.48:i<42?1:.55);ring[k+this.pos]=v;
   avg[i]+=(v-a)*(v>a?.17:.065);
  }
  this.pos=(this.pos+1)%5;
  const level=Math.sqrt(all);
  const ref=this.ref=Math.max(.08,level,this.ref*.998);
  // Register-strength estimate for a voiced line. Check several harmonics
  // of the same candidate instead of summing unrelated peaks.
  let voice=0;
  for(let n=12;n<=58;n++){
   const f=n*.25;
   let power=0,mass=0;
   for(let j=1;j<=9&&j*f<80;j++){
    const i=Math.round(j*f);
    const v=Math.max(0,peaks[i]-.45*(peaks[i-2]+peaks[i+2]));
    if(i>5){power+=v*v;mass+=v;}
   }
   voice=Math.max(voice,Math.min(Math.sqrt(power),1.44*(mass-Math.sqrt(power))));
  }
  const norm=1/(8+.48*ref);
  // Soften the common gain on upper registers. A kick should not
  // make both the sustained line and the voice disappear.
  const adjust=(8+.48*ref)/(11+.25*ref);
  const filter=(key,v,rise,fall)=>{
   const prev=out[key]||0,x=clamp(v*norm);
   out[key]=prev+(x-prev)*(x>prev?rise:fall);
  };
  filter('bassLine',Math.sqrt(bass)*1.6,.34,.15);
  filter('harmonic',Math.sqrt(Math.max(0,body-.7*voice*voice))*1.92*adjust,.28,.13);
  // The sustained bed carries some of the same harmonics as the lead.
  // Subtract a small amount in normalised units, then let the faster
  // envelope follow syllables without waiting for the chord to decay.
  filter('voiced',voice*1.88*adjust-.085*out.harmonic/norm,.52,.2);
  let coincident=0,impact=0;
  for(let i=0;i<5;i++){
   const v=Math.sqrt(band[i]),base=this.floorBands[i],last=this.lastBands[i];
   const edge=Math.max(0,v-1.14*Math.min(last,base));
   const rise=clamp((v-1.14*base)/(v+.12));
   coincident+=rise;
   impact+=edge*rise*(i===0?1.2:i===4?4:i===2?.5:1);
   this.floorBands[i]=base+(v-base)*(v>base?.24:.12);
   this.lastBands[i]=v;
  }
  const broad=clamp(coincident*.54);
  filter('drums',adjust*(impact*(.15+1.6*broad)+Math.sqrt(transients)*broad*broad*1.12),.98,.12);
  filter('cymbals',Math.sqrt(high)*3.2*(.35+.65*broad),.62,.14);
 }
}
const energy=p=>1.6*p[0]+.8*p[1]+.42*p[3];
// A timbre match can miss a phrase repeated with a different instrument.
// Compare its amplitude contour separately. With little evidence, pull
// the estimate towards the local level. Never extrapolate through a ramp.
function barContour(history,cue){
 const i=history.length;
 if(i<10)return cue;
 let sum=0,square=0,now=0;
 const count=Math.min(i,16);
 for(let j=0;j<count;j++){
  const e=energy(history[i-1-j]);
  sum+=e;square+=e*e;
  if(j<4)now+=e*.25;
 }
 const mean=sum/count,sd=Math.sqrt(Math.max(0,square/count-mean*mean));
 let mass=.2,weighted=mass*mean;
 for(let lag=4;lag<=Math.min(i-4,56);lag++){
  let predicted=0,dist=0;
  for(let j=0;j<4;j++)predicted+=energy(history[i-lag+j])*.25;
  const span=Math.min(i-lag,12);
  for(let j=0;j<span;j++)dist+=Math.abs(energy(history[i-1-j])-energy(history[i-1-j-lag]));
  const w=Math.exp(-5.3*dist/(span*(sd+.027)))*Math.min(1,span/8);
  weighted+=w*predicted;mass+=w;
 }
 const diff=weighted/mass-now;
 const amount=Math.sign(diff)*clamp((Math.abs(diff)-.017)*3.85);
 let direction=0;
 for(let j=i-6;j<i;j++)direction+=Math.sign(energy(history[j])-energy(history[j-1]));
 if(Math.abs(direction)===6)return 0;
 // Favor the contour when it disagrees with the instrument match. Reduce the visual wind-up when the underlying groove is flat.
 const strength=clamp(sd*5.2);
 const weight=cue*amount<0?.29:.48;
 return Math.tanh((weight*cue+(1-weight)*amount)*(.49+.76*strength));
}
// Compare the last two bars to the track's own past. Use the best matching
// successors as a one-beat forecast, with a confidence gate on disagreement.
// Separate one-beat estimate. Two- and four-beat ostinatos often supply
// enough evidence several beats before the first full phrase match.
function shortCue(history,base){
 const n=history.length;
 if(n<7)return base;
 const last=energy(history[n-1]),len=Math.min(n,14);
 let mean=0,scatter=0,sign=0;
 for(let j=1;j<=len;j++){
  const a=energy(history[n-j]);mean+=a;scatter+=a*a;
  if(j<=6)sign+=Math.sign(a-energy(history[n-j-1]));
 }
 if(Math.abs(sign)===6)return 0;
 mean/=len;
 const sd=Math.sqrt(Math.max(0,scatter/len-mean*mean));
 let prediction=0,mass=0,agreement=0;
 for(let lag=2;lag<=Math.min(32,n-4);lag++){
  let cost=0,norm=0;
  const span=Math.min(n-lag,8);
  for(let j=1;j<=span;j++){
   const weight=1/(1+.24*j);
   cost+=weight*Math.abs(energy(history[n-j])-energy(history[n-j-lag]));norm+=weight;
  }
  const w=Math.exp(-4.5*cost/(norm*(.032+sd)))*Math.min(1,span/6);
  const delta=energy(history[n-lag])-last;
  prediction+=w*delta;mass+=w;agreement+=w*Math.sign(delta);
 }
 const hint=prediction/(mass+.05);
 const force=clamp(Math.abs(agreement)/(mass+.02))*clamp(3*mass);
 const extra=Math.sign(hint)*clamp((Math.abs(hint)-.05)*1.95)*force*clamp(1.25*mass)*clamp(Math.abs(agreement)/(mass+.02))*clamp(4.5*sd);
 return Math.min(1,Math.max(-1,base*(base*extra<0?.72:1-.125*force)+.55*extra));
}
export class PhraseMemory{
 history=[];last=-1;pending=null;level=0;direction=0;lift=0;rest=0;
 feed(time,bpm,density,parts,treble){
  // Realign the incomplete beat after a tempo correction. Keep the
  // completed patterns for subsequent half/double-tempo estimates.
  if(bpm&&this.bpm&&Math.abs(bpm-this.bpm)>.15*this.bpm&&time>=this.last&&time-this.last<1.8){
   this.pending=null;
   this.last=time;
   this.level=this.direction=this.lift=this.rest=0;
  }
  if(bpm)this.bpm=bpm;
  if(!bpm||bpm<54||bpm>280||!density||time<this.last||this.last>=0&&time-this.last>1.8){
   this.level=this.direction=this.lift=this.rest=0;this.pending=null;
   if(time<this.last||this.last>=0&&time-this.last>1.8){this.history=[];this.last=-1;}
   return;
  }
  const beat=60/bpm;
  if(this.last<0)this.last=time;
  const p=this.pending??=[0,0,0,0,0,0,0];
  const v=[clamp(density),parts.bassLine,parts.harmonic,parts.drums,parts.harmony,treble];
  for(let k=0;k<6;k++)p[k]+=v[k]||0;
  if(++p[6]&&time-this.last<beat)return;
  this.last+=beat;this.pending=null;
  for(let k=0;k<6;k++)p[k]/=p[6];
  const history=this.history;history.push(p);if(history.length>256)history.shift();
  const count=history.length,matches=[];
  for(let end=count-6;end>=7;end--){
   let distance=0;
   for(let j=0;j<8;j++){
    const a=history[end-j],b=history[count-1-j];
    for(let k=0;k<6;k++)distance+=Math.abs(a[k]-b[k])*(j<3?1.4:.76);
   }
   distance/=48;
   if(distance>.16)continue;
   const now=history[end],next=history[end+1];
   const change=1.6*(next[0]-now[0])+.8*(next[1]-now[1])+.42*(next[3]-now[3]);
   // Four completed beats *after* a similar passage. No samples
   // from beyond the present are required, even when the tempo changes.
   const score=energy;
   const bar=.25*(score(next)+score(history[end+2])+score(history[end+3])+score(history[end+4])
     -score(now)-score(history[end-1])-score(history[end-2])-score(history[end-3]));
   matches.push({distance,change,bar});
  }
  const best=matches.sort((a,b)=>a.distance-b.distance).slice(0,3);
  const average=best.reduce((n,x)=>n+x.change,0)/Math.max(1,best.length);
  const confidence=best.length<2?0:clamp(1-7*best[0].distance)*clamp(1-best.reduce((n,x)=>n+Math.abs(average-x.change),0));
  const trend=best.reduce((sum,m)=>sum+m.bar,0)/Math.max(1,best.length);
  const agree=best.length>=2?clamp(1-best.reduce((v,m)=>v+Math.abs(m.bar-trend),0))*clamp(1-7*best[0].distance):0;
  const cue=Math.sign(trend)*clamp(4.5*(Math.abs(trend)-.018))*agree;
  const rawBar=barContour(history,cue);
  const step=shortCue(history,clamp(Math.abs(average)*2.1)*confidence*Math.sign(average));
  const [ahead,bar]=anticipate(history,step,rawBar);
  this.lift=Math.max(0,bar);
  this.rest=Math.max(0,-bar);
  this.direction=Math.sign(ahead);this.level=Math.abs(ahead);
 }
}
