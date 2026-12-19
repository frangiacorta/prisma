// Runs in the audio thread. No samples leave the analyser.
import {PhraseMemory} from './music-structure.js?v=6b251bbf4cf8';
import {AudioPatch} from './music-mel.js?v=6b251bbf4cf8';
// Integrate once per audio packet, not once per deck or video frame.
// A driven, damped column feeds a slower tip and lateral capillary mode.
// Keep velocities as well as positions, so reversing the field never
// teleports the surface. Substeps also bound the media-reader fallback.
class LiquidModes {
 constructor(){
  this.level=0;this.presence=0;this.drive=0;this.bias=0;this.swing=1;this.hit=-1;
  this.p=0;this.v=0;this.tip=0;this.speed=0;this.side=0;this.turn=0;
  this.waveAngle=0;this.column=0;this.slip=0;this.anchor=0;this.crest=0;this.wave=0;this.press=0;
 }
 step(m,dt,lo,mid,hi,total){
  const unit=x=>Math.max(0,Math.min(1,x));
  const rms=m.env[0],bass=lo/total,bright=(mid+.8*hi)/total;
  // Absolute floor during the first quiet notes, relative headroom after
  // a sustained input. Relative-only AGC overdrives quiet introductions.
  const floor=.009+.205*Math.exp(-this.level*1.35);
  this.level+=dt*(unit(rms*25)-this.level*.37);
  // A quiet master can sit below the initial pressure floor for minutes.
  // Learn the gain only from sustained signal. A pause or a quiet passage
  // after a loud hit must not turn background noise into a full jet.
  const gate=unit((rms-.0014)/.0025);
  this.presence+=(gate-this.presence)*(1-Math.exp(-dt/(gate>this.presence ? .26 : .18)));
  const relative=unit((rms-.0012)/Math.max(.006,m.ref[0]*.69));
  const assist=unit((.065-m.ref[0])/.04)*unit((this.presence-.24)*1.7);
  const energy=Math.max(unit((rms-.003)/Math.max(floor,m.ref[0]*.63)),relative*assist);
  const s=m.strike;
  if(s&&s.time!==this.hit&&energy>.075){
   this.hit=s.time;
   const blow=energy*s.power;
   if(blow>.19){
    this.swing=-this.swing;
    this.bias=this.swing*(.33+.67*bright);
    this.turn+=this.swing*blow*16;
   }
   this.v+=blow*(bass*12-bright*9);
   this.wave+=blow*(bright*23+5);
  }
  const input=energy*energy;
  const force=unit(input*(.25+1.9*bass))*1.18-unit(input*(bright-.4)*2.5)*.81;
  this.drive=force<-.09?force:Math.max(force,this.drive*Math.exp(-dt/.088));
  this.press=Math.max(input,this.press*Math.exp(-dt/.34));
  // Once a jet reaches the upper pole, capillarity resists the next
  // pressure drop. A drum fill can pull the whole mass off its seat.
  this.anchor+=(unit((this.p-.53)*2.2)-this.anchor)*(1-Math.exp(-dt/(this.p>.64?.126:.27)));
  const n=Math.max(1,Math.ceil(Math.min(.15,dt)*240)),h=Math.min(.15,dt)/n;
  for(let i=0;i<n;i++){
   const k=this.drive>this.p?27:16;
   this.v+=h*(k*k*(this.drive-this.p)-1.21*k*this.v);
   this.p+=this.v*h;
   const hold=unit((this.anchor-.24)*2.2)*unit((this.press-.36)*4.8);
   const target=this.p*.52+this.tip*.34+.14*this.anchor;
   this.column+=h*((target>this.column?34:17)*(target-this.column)+hold*7*(1-this.column));
   this.slip+=h*(19*(unit((this.anchor-.09)*2.65)*unit((.79-this.column)*2.4)-this.slip));
   this.speed+=h*(355*(this.p-this.tip)-21*this.speed);
   this.tip+=h*this.speed;
   this.turn+=h*(244*(this.bias*this.press-this.side)-17*this.turn);
   this.side+=h*this.turn;
   this.wave+=h*(1250*(input*bright-this.crest)-34*this.wave);
   this.crest+=h*this.wave;
  }
  // Integrated pressure excites a transverse wave. Its phase only
  // advances while the upper pole is loaded, never from a beat counter.
  this.waveAngle=(this.waveAngle+Math.min(dt,.1)*this.anchor*(2.08+input*(1.55+2.55*bright)))%(2*Math.PI);
  const cross=unit((.32-Math.cos(this.waveAngle))*.96);
  return {cross,arc:Math.sin(this.waveAngle)*this.anchor,column:this.column,slip:this.slip,anchor:this.anchor,jet:this.p,tip:this.tip,side:this.side,ripple:this.crest,
   velocity:this.v*.055,pressure:this.press,drain:unit((this.tip-this.p)*1.6)};
 }
}
// Fast displacement relative to the recent level of each band. Worklet
// time keeps the release identical on the two decks and at different fps.
class Articulation {
 constructor(){
  this.fast=[0,0,0];this.base=[.24,.24,.24];this.velocity=[0,0,0];this.position=[0,0,0];
  this.hit=[0,0,0];this.tail=0;this.bloom=0;
 }
 sample(m,dt,lo,mid,hi){
  const unit=x=>Math.min(1,Math.max(0,x));
  const weight=unit((m.env[0]-.0008)/Math.max(.006,m.ref[0]*.32));
  const follow=(a,b,t)=>a+(b-a)*(1-Math.exp(-dt/t));
  this.tail=follow(this.tail,weight,weight>this.tail?.024:.245);
  for(let i=0;i<3;i++){
   const flux=i===0?lo:i===1?mid:hi;
   const level=m.level[i+1]*weight;
   const fast=this.fast[i]=follow(this.fast[i],level,level>this.fast[i]?.012:.063);
   const mean=this.base[i]=follow(this.base[i],level,.56);
   const hit=this.hit[i]=Math.max(unit((flux-.045)*3.9)*weight,this.hit[i]*Math.exp(-dt/(.092-i*.019)));
   const target=Math.tanh((fast-mean)*3.3+hit*1.52-.26*this.tail);
   const k=i===0?31:i===1?38:54;
   const steps=Math.max(1,Math.ceil(Math.min(.12,dt)*180)),h=Math.min(.12,dt)/steps;
   for(let j=0;j<steps;j++){
    this.velocity[i]+=h*k*(k*(target-this.position[i])-1.29*this.velocity[i]);
    this.position[i]+=h*this.velocity[i];
   }
  }
  const [bass,body,air]=this.position;
  const opening=.52*air+.61*body+.32*this.hit[0];
  this.bloom=follow(this.bloom,opening,opening>this.bloom?.041:.107);
  return {bass,body,air,bloom:this.bloom,tail:this.tail};
 }
}
export class PulseMeter {
 constructor(rate){
  this.articulation=new Articulation();this.liquid=new LiquidModes();this.memory=new PhraseMemory();this.patch=new AudioPatch(rate);this.rate=rate; this.t=0; this.n=0; this.next=0;
  this.k1=1-Math.exp(-2*Math.PI*165/rate);this.k2=1-Math.exp(-2*Math.PI*2450/rate);
  this.l=[0,0];this.m=[0,0];this.sum=[0,0,0,0];
  this.level=[0,0,0,0];this.env=[0,0,0,0];this.ref=[.004,.004,.004,.004];this.prev=[0,0,0,0];
  this.last=-2;this.times=[];this.bpm=0;this.confidence=0;this.anchor=0;this.floor=.025;this.events=[-2,-2,-2];this.slow=0;this.fast=0;this.tone=0;this.width=0;this.side=0;this.background=0;this.quiet=0;this.drop=-10;
 }
 block(input){
  const count=Math.min(2,input.length);
  if(!count)return;
  this.patch.push(input);
  const length=input[0].length;
  for(let c=0;c<count;c++){
   const data=input[c];let l=this.l[c],m=this.m[c];
   for(let i=0;i<length;i++){
    const v=data[i];l+=(v-l)*this.k1;m+=(v-m)*this.k2;
    this.sum[0]+=v*v;this.sum[1]+=l*l;this.sum[2]+=(m-l)*(m-l);this.sum[3]+=(v-m)*(v-m);
   }
   this.l[c]=l;this.m[c]=m;
  }
  if(count===2)for(let i=0;i<length;i++){const side=input[0][i]-input[1][i];this.side+=side*side;}
  this.n+=length*count;this.t+=length/this.rate;
  if(this.t<this.next)return;
  this.next=this.t+.004;
  const elapsed=this.n/count/this.rate;
  const width=Math.sqrt(Math.min(1,this.side/Math.max(.0000001,2*this.sum[0])));
  this.side=0;
  let flux=0,attackLow=0,attackMid=0,attackHigh=0;
  for(let j=0;j<4;j++){
   const v=Math.sqrt(this.sum[j]/this.n);this.sum[j]=0;
   const peak=this.ref[j]=Math.max(.003,v,this.ref[j]*Math.exp(-elapsed/2));
   const env=this.env[j]=Math.max(v,this.env[j]*Math.exp(-elapsed/.035));
   const dep=Math.max(0,env-this.prev[j])/peak;
   if(j===1)attackLow=dep;if(j===2)attackMid=dep;if(j===3)attackHigh=dep;
   flux+=dep*[.3,.32,.18,.2][j];
   this.prev[j]=env;
   this.level[j]=Math.min(1,Math.max(0,env-.00035)/peak);
  }
  this.n=0;
  // Compare absolute spectral shares as well as each band's relative rise.
  // Normalizing every band alone would turn a single sine into three hits.
  const [,lo,mid,hi]=this.env,total=lo+mid+hi+.0003;
  const smooth=(value,target,tau)=>value+(target-value)*(1-Math.exp(-elapsed/tau));
  this.tone=smooth(this.tone,(mid*.46+hi)/total,.045);
  this.fast=smooth(this.fast,this.level[0],.035);
  this.slow=smooth(this.slow,this.level[0],.62);
  this.width=smooth(this.width,width,.065);
  this.background=smooth(this.background,this.level[0],3.2);
  if(this.fast<Math.max(.06,this.background*.58))this.quiet+=elapsed;
  else if(this.quiet>.24&&this.fast>Math.max(.22,this.background*1.35)&&this.t-this.drop>1.5){
   this.drop=this.t;this.quiet=0;
  }else this.quiet=Math.max(0,this.quiet-3*elapsed);
  const event=(i,on,gap)=>{if(on&&this.env[0]>.0008&&this.t-this.events[i]>gap)this.events[i]=this.t;};
  event(0,attackLow>.13&&lo/total>.38,.15);
  event(1,attackMid>.15&&mid/total>.42&&lo/total<.32,.115);
  event(2,attackHigh>.14&&hi/total>.47,.065);
  // Save the strongest attack between display frames, before BPM smoothing.
  const attack=Math.max(attackLow*.9,attackMid*.84,attackHigh*.62,flux);
  const energy=Math.min(1,this.env[0]/Math.max(.018,this.ref[0]*.63));
  const strength=Math.min(1,Math.sqrt(Math.max(0,attack-.038)*3.3)*energy);
  const gap=this.t-(this.strike?.time??-1);
  if(strength>.11&&this.env[0]>.0018&&(gap>.075||gap<.024&&strength>this.strike.power)){
   const previous=gap<.024?this.strike.previous:gap<.38?{...this.strike,previous:null}:null;
   this.strike={time:gap<.024?this.strike.time:this.t,previous,power:strength,bass:lo/total,air:hi/total,
    direction:gap<.024?this.strike.direction:Math.sin(this.t*39.13+mid/total*4)};
  }
  const hit=flux>Math.max(.095,this.floor*3.1)&&this.t-this.last>.155&&this.env[0]>.0008;
  this.floor+=(flux-this.floor)*.045;
  if(hit){
   this.last=this.t;this.times.push(this.t);
   if(this.times.length>22)this.times.shift();
   if(this.times.length>=4)this.tempo();
  }
  if(this.t-this.last>1.8){this.bpm=this.confidence=0;this.times.length=0;}
  if(this.t>=(this.nextLearn||0)){
   this.nextLearn=this.t+.02;
   this.memory.feed(this.t,this.confidence>.53?this.bpm:0,this.env[0]>.0008?this.slow:0,this.patch.raw,hi/total);
  }
  return {articulation:this.articulation.sample(this,elapsed,attackLow,attackMid,attackHigh),liquid:this.liquid.step(this,elapsed,lo,mid,hi,total),strike:this.strike,parts:{...this.patch.parts,barLift:this.memory.lift,barRest:this.memory.rest,anticipation:this.memory.level,releaseCue:this.memory.direction<0?this.memory.level:0},patch:this.patch.take(),bass:lo/total,treble:hi/total,space:this.width,rise:Math.max(0,Math.min(1,(this.slow-this.background)*3)),drop:this.drop,levels:this.level,kick:this.events[0],snare:this.events[1],hat:this.events[2],tone:this.tone,density:this.slow,accent:Math.min(1,Math.max(0,this.fast-this.slow)*1.8),t:this.t,last:this.last,bpm:this.bpm,anchor:this.anchor,confidence:this.confidence,hit};
 }
 tempo(){
  // Compare recent onset pairs on several grids. Prefer adjacent beats,
  // but allow syncopation and missing kicks. Require a consistent phase.
  const a=this.times;let best=0,bpm=0;
  for(let b=70;b<=260;b++){
   let score=0;
   for(let i=a.length-1;i>0;i--)for(let j=i-1;j>=0&&i-j<5;j--){
    const d=(a[i]-a[j])*b/60,periods=Math.round(d);
    const err=Math.abs(d-periods);
    if(periods&&err<.085)score+=(1-err/.085)*(periods===1?1:.45)*Math.exp((a[i]-this.t)*.32);
   }
   const weighted=score*(b>200 ? .88 : 1)*(Math.abs(b-this.bpm)<3?1.07:1);
   if(weighted>best){best=weighted;bpm=b;}
  }
  if(!bpm||best<1.6){this.confidence=0;return;}
  const phase=(this.t-this.anchor)*bpm/60;
  if(!this.bpm||Math.abs(this.bpm-bpm)>3)this.anchor=this.t;
  else if(Math.abs(phase-Math.round(phase))<.14)this.anchor+=(phase-Math.round(phase))*60/bpm*.3;
  this.bpm=bpm;this.confidence=Math.min(1,best/3.2);
 }
}
if(typeof AudioWorkletProcessor!=='undefined'){
 registerProcessor('prisma-pulse',class extends AudioWorkletProcessor{
  constructor(){
   super();this.meter=new PulseMeter(sampleRate);this.generation=0;
   this.port.onmessage=e=>{
    if(!Number.isInteger(e.data?.reset))return;
    this.generation=e.data.reset;this.meter=new PulseMeter(sampleRate);
   };
  }
  process(inputs){
   const packet=this.meter.block(inputs[0]);
   if(packet){
    packet.generation=this.generation;packet.contextTime=currentTime;
    this.port.postMessage(packet);
   }
   return true; // Output remains silent. Never route captured audio back to speakers.
  }
 });
}
