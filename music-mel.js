import {SourceLevels} from './source-levels.js?v=37b179e67bde';
import {InstrumentMasks} from './music-structure.js?v=37b179e67bde';
// 16 kHz, periodic Hann 25 ms, 10 ms hop, 512 point magnitude FFT.
// Keep the original samples in the analyser. Only spectrogram patches
// are consumed by the local worker, independently of the beat clock.
const TAU=2*Math.PI;
const table=(n,f)=>Float32Array.from({length:n},(_,i)=>f(i));
const hann=table(400,i=>.5-.5*Math.cos(TAU*i/400));
const cos=table(256,i=>Math.cos(TAU*i/512)),sin=table(256,i=>-Math.sin(TAU*i/512));
const reverse=table(512,i=>{let k=0;for(let n=0;n<9;n++){k=2*k+(i&1);i>>=1;}return k;});
const mel=hz=>Math.log1p(hz/700);
const bins=table(241,i=>65*(mel(i*16000/512)-mel(125))/(mel(7500)-mel(125)));
export class AudioPatch{
 constructor(hz){
  this.instruments=new SourceLevels();this.raw={bassLine:0,drums:0,harmonic:0,harmony:0};
  this.factor=16000/hz;this.fraction=0;this.area=0;this.n=0;this.row=0;
  this.separation=new InstrumentMasks();this.magnitude=new Float32Array(241);this.floor=new Float32Array(241);
  this.hue=new Float32Array(12);this.key=new Float32Array(12);
  this.parts={bassLine:0,drums:0,harmonic:0,cymbals:0,percussion:0,melody:0,voiced:0,harmony:0,ambience:0};this.tail=0;this.voiceBed=0;
  this.re=new Float32Array(512);this.im=new Float32Array(512);
  this.ring=new Float32Array(400);this.data=new Float32Array(96*64);
 }
 push(channels){
  const a=channels[0],b=channels[1]||a;
  if(!a?.length)return;
  for(let i=0;i<a.length;i++){
   let step=this.factor;
   const v=(a[i]+b[i])*.5;
   while(this.fraction+step>=1){
    const len=1-this.fraction;
    this.ring[this.n++]=this.area+v*len;
    step-=len;this.fraction=this.area=0;
    if(this.n===400)this.spectrum();
   }
   this.fraction+=step;this.area+=v*step;
  }
 }
 spectrum(){
  const {re,im,ring,data}=this;
  re.fill(0);im.fill(0);
  for(let i=0;i<400;i++)re[reverse[i]]=ring[i]*hann[i];
  for(let size=1;size<512;size*=2){
   const jump=256/size;
   for(let i=0;i<512;i+=2*size)for(let k=0;k<size;k++){
    const a=i+k,b=a+size,t=k*jump;
    const r=cos[t]*re[b]-sin[t]*im[b],s=cos[t]*im[b]+sin[t]*re[b];
    re[b]=re[a]-r;im[b]=im[a]-s;re[a]+=r;im[a]+=s;
   }
  }
  const pos=this.row*64;
  // Use the existing FFT, including the low registers omitted by Mel.
  const mag=this.magnitude,avg=this.floor,notes=this.hue,ref=this.key;
  notes.fill(0);
  let peaks=0,energy=0,flux=0,wide=0,lead=0,weighted=0;
  for(let k=1;k<=240;k++)mag[k]=Math.sqrt(re[k]*re[k]+im[k]*im[k]);
  for(let k=3;k<192;k++){
   const v=mag[k],prev=avg[k];
   energy+=v;flux+=Math.max(0,v-prev*1.14);
   avg[k]+= (v-prev)*(v>prev?.15:.06);
   if(k<6||k>70)continue;
   const body=Math.min(v,prev);
   wide+=body;
   if(v<=mag[k-1]||v<mag[k+1]||v<.005)continue;
   const peak=body*Math.max(0,1-(mag[k-2]+mag[k+2])/(2*v));
   const bin=k+.5*(mag[k-1]-mag[k+1])/Math.min(-.0001,mag[k-1]-2*v+mag[k+1]);
   const note=69+12*Math.log2(bin*31.25/440),n=Math.floor(note);
   notes[n%12]+=peak*(1+n-note);notes[(n+1)%12]+=peak*(note-n);
   peaks+=peak;
   if(k<27){lead+=peak;weighted+=peak*(bin-6)/21;}
  }
  this.separation.split(mag,this.raw);
  const estimated=this.instruments.sample(mag,re,im);
  // The transient mask reacts on the first hop. Use more of that
  // attack for drums and more of the spectral estimate for sustained
  // notes. The clock still receives the unmodified spectral flux.
  const parts=this.parts,confidence=this.instruments.confidence;
  parts.bassLine=this.raw.bassLine+confidence*.68*(estimated[0]-this.raw.bassLine);
  // The broad mask rolls off at 156 Hz. Track a stable pitched peak
  // through the upper bass register, but reject noisy kick transients.
  let register=0;
  const phase=this.instruments.phase,partials=this.separation.peaks;
  for(let k=5;k<=7;k++){
   const coherent=Math.max(0,phase[5*k-1]);
   const isolated=Math.max(0,mag[k]-.32*(mag[k-2]+mag[k+2]));
   register=Math.max(register,Math.min(isolated,partials[k]*2.5)*coherent);
  }
  const upper=register*register/(register*register+65);
  parts.bassLine+=confidence*Math.min(.31,1-parts.bassLine)*upper;
  // Increase the travel of sustained mid-strength notes in a dense
  // mix. Smoothstep preserves the end points and never clips a peak.
  const bass=parts.bassLine;
  parts.bassLine+=confidence*(bass*bass*(3-2*bass)-bass);
  parts.drums=this.raw.drums+confidence*.79*(estimated[1]-this.raw.drums);
  parts.harmonic=this.raw.harmonic+confidence*.85*(estimated[2]-this.raw.harmonic);
  parts.voiced=this.raw.voiced+confidence*.86*(estimated[3]-this.raw.voiced);
  // When a singer sustains a note, some of the accompanying
  // spectrum belongs to that voice. Correct the bed over a few
  // syllables, without delaying a chord or ducking it on each attack.
  this.voiceBed+=.025*(parts.voiced-this.voiceBed);
  const chord=parts.harmonic;
  const backing=chord-.4*confidence*chord*(1-chord)*(this.voiceBed-.5);
  parts.harmonic=backing+.32*confidence*backing*(1-backing)*(backing-.5);
  parts.cymbals=this.raw.cymbals;
  let dot=0,xx=0,yy=0;
  for(let i=0;i<12;i++){
   const v=notes[i]/(peaks+.001);
   dot+=v*ref[i];xx+=v*v;yy+=ref[i]*ref[i];ref[i]+=.02*(v-ref[i]);
  }
  const tone=Math.min(1,3.8*peaks/(wide+.02));
  const novelty=yy<.001?0:1-dot/Math.sqrt(xx*yy+1.e-9);
  const attack=Math.min(1,1.9*flux/(energy+.001));
  this.tail=Math.max(energy,this.tail*.987);
  const smooth=(key,x,t)=>{this.parts[key]+=t*((energy>.02?Math.min(1,Math.max(0,x)):0)-this.parts[key]);};
  smooth('percussion',attack,.58);
  smooth('melody',tone*weighted/(lead+.001),.13);
  smooth('harmony',tone*novelty*1.7,.095);
  // Compare phrases using unsmoothed attacks, independently of timbre.
  this.raw.harmony=parts.harmony;
  smooth('ambience',Math.sqrt(Math.max(0,energy/(this.tail+.001)))*(1-attack)*(1-.6*tone),.035);
  for(let k=5;k<240;k++){
   const m=bins[k],n=Math.floor(m),f=m-n,p=mag[k];
   if(n>0)data[pos+n-1]+=p*(1-f);
   if(n<64)data[pos+n]+=p*f;
  }
  for(let i=pos;i<pos+64;i++)data[i]=Math.log(.001+data[i]);
  if(++this.row===96){this.ready=data;this.data=new Float32Array(96*64);this.row=0;}
  ring.copyWithin(0,160);this.n=240;
 }
 take(){const patch=this.ready;this.ready=null;return patch;}
}
