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
  this.factor=16000/hz;this.fraction=0;this.area=0;this.n=0;this.row=0;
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
  for(let k=5;k<240;k++){
   const m=bins[k],n=Math.floor(m),f=m-n,p=Math.sqrt(re[k]*re[k]+im[k]*im[k]);
   if(n>0)data[pos+n-1]+=p*(1-f);
   if(n<64)data[pos+n]+=p*f;
  }
  for(let i=pos;i<pos+64;i++)data[i]=Math.log(.001+data[i]);
  if(++this.row===96){this.ready=data;this.data=new Float32Array(96*64);this.row=0;}
  ring.copyWithin(0,160);this.n=240;
 }
 take(){const patch=this.ready;this.ready=null;return patch;}
}
