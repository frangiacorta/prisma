// Causal harmonic/percussive separation by spectral masking. Use only
// preceding frames on the temporal axis so attacks are never delayed.
const clamp=x=>Math.min(1,Math.max(0,x));
function median5(a,b,c,d,e){
 let p=Math.min(a,b),q=Math.max(a,b),r=Math.min(c,d),s=Math.max(c,d);
 const low=Math.max(p,r),high=Math.min(q,s);
 return Math.max(Math.min(low,high),Math.min(e,Math.max(low,high)));
}
export class InstrumentMasks{
 history=new Float32Array(241*5);
 pos=0;
 split(mag,out){
  const ring=this.history;
  let bass=0,body=0,transients=0,high=0,all=0;
  for(let i=2;i<239;i++){
   const k=i*5,v=mag[i];
   const horizontal=median5(ring[k],ring[k+1],ring[k+2],ring[k+3],ring[k+4]);
   const vertical=median5(mag[i-2],mag[i-1],v,mag[i+1],mag[i+2]);
   const steady=horizontal*horizontal,noise=vertical*vertical;
   const tonal=steady/(steady+noise+.32*(v-horizontal)**2+1e-8);
   const h=v*tonal,p=v-h;
   if(i<6)bass+=h;
   else if(i<69)body+=h;
   if(i>82)high+=p;
   transients+=p;all+=v;ring[k+this.pos]=v;
  }
  this.pos=(this.pos+1)%5;
  const total=all+.04;
  for(const [key,val] of [['bassLine',bass*2.35],['harmonic',body*1.65],['drums',transients*1.18],['cymbals',high*4.3]]){
   const initial=out[key]||0;
   out[key]=initial+(clamp(val/total)-initial)*(key==='drums'?.56:.19);
  }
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
 const count=Math.min(i,24);
 for(let j=0;j<count;j++){
  const e=energy(history[i-1-j]);
  sum+=e;square+=e*e;
  if(j<4)now+=e*.25;
 }
 const mean=sum/count,sd=Math.sqrt(Math.max(0,square/count-mean*mean));
 let mass=.12,weighted=mass*mean;
 for(let lag=4;lag<=Math.min(i-4,56);lag++){
  let predicted=0,dist=0;
  for(let j=0;j<4;j++)predicted+=energy(history[i-lag+j])*.25;
  const span=Math.min(i-lag,12);
  for(let j=0;j<span;j++)dist+=Math.abs(energy(history[i-1-j])-energy(history[i-1-j-lag]));
  const w=Math.exp(-3.3*dist/(span*(sd+.027)))*Math.min(1,span/8);
  weighted+=w*predicted;mass+=w;
 }
 const diff=weighted/mass-now;
 const amount=Math.sign(diff)*clamp((Math.abs(diff)-.017)*3.85);
 let direction=0;
 for(let j=i-6;j<i;j++)direction+=Math.sign(energy(history[j])-energy(history[j-1]));
 if(Math.abs(direction)===6&&mass<.45)return 0;
 return .45*cue+.55*amount;
}
// Compare the last two bars to the track's own past. Use the best matching
// successors as a one-beat forecast, with a confidence gate on disagreement.
export class PhraseMemory{
 history=[];last=-1;pending=null;level=0;direction=0;lift=0;rest=0;
 feed(time,bpm,density,parts,treble){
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
  const bar=barContour(history,cue);
  this.lift=Math.max(0,bar);
  this.rest=Math.max(0,-bar);
  this.direction=Math.sign(average);
  this.level=clamp(Math.abs(average)*2.1)*confidence;
 }
}
