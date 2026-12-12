// A display preference shared by Studio and the two live monitors on this origin.
const storageKey='prisma-still-refinement';
let enabled=true;
try{enabled=globalThis.localStorage?.getItem(storageKey)!=='off';}catch{}
export const stillRefinementEnabled=()=>enabled;
function apply(value){
 if(enabled===value)return;
 enabled=value;
 window.dispatchEvent(new CustomEvent('prisma-still-refinement',{detail:value}));
}
globalThis.addEventListener?.('storage',e=>{if(e.key===storageKey||e.key===null)apply(e.newValue!=='off');});
export function bindStillButton(button){
 button.type='button';
 button.classList.add('still-switch');
 button.textContent='Rifinisci';
 button.setAttribute('aria-label','Rifinisci immagini ferme e loop');
 button.title='Aumenta il dettaglio nelle pause e nei loop stabili. Riduce la risoluzione se la GPU rallenta.';
 const sync=()=>button.setAttribute('aria-pressed',String(enabled));
 button.addEventListener('click',()=>{
  apply(!enabled);
  try{localStorage.setItem(storageKey,enabled?'on':'off');}catch{}
 });
 window.addEventListener('prisma-still-refinement',sync);
 sync();
}

// Each stage can be presented independently. Never show a partially drawn tile.
export function stillPlans(liveWidth,liveHeight,targetWidth,targetHeight,maxSamples=4){
 const longest=Math.max(targetWidth,targetHeight);
 if(!Number.isFinite(longest)||Math.min(targetWidth,targetHeight)<1)return [];
 const cap=Math.min(1,4096/longest,Math.sqrt(8388608/(targetWidth*targetHeight)));
 const width=Math.max(1,Math.round(targetWidth*cap)),height=Math.max(1,Math.round(targetHeight*cap));
 const samples=Math.max(1,Math.min(16,Math.round(maxSamples)||1)),plans=[];
 const scale=Math.max(liveWidth/width,liveHeight/height);
 if(scale<.7){
  const mid=Math.max(.5,Math.min(.83,(1+scale)/2));
  plans.push({width:Math.max(1,Math.round(width*mid)),height:Math.max(1,Math.round(height*mid)),samples:1,quality:'balanced'});
 }
 if(samples>1&&scale<.97)plans.push({width,height,samples:1,quality:'balanced'});
 plans.push({width,height,samples,quality:'final'});
 return plans;
}

// Count completed frames, not animation callbacks. A static image has its own
// accumulation path. No frame history is ever blended into a moving loop.
export class LoopResolution{
 constructor(){this.reset();}
 reset(key=null,time=0){
  this.key=key;this.since=time;this.gain=1;this.fast=this.slow=0;this.next=time+210;this.last=time;
 }
 update(key,time,cost,budget,allowRise=true){
  if(key==null||key!==this.key||(allowRise&&time-this.last>500)||time<this.last)this.reset(key,time);
  this.last=time;
  if(key==null||!(cost>0)||!Number.isFinite(cost))return this.gain;
  if(cost>budget){
   this.fast=0;
   if(++this.slow>=3||cost>budget*4){
    this.gain=Math.max(1,this.gain-.25);this.next=time+720;this.slow=0;
   }
  }else{
   this.slow=0;
   if(allowRise&&cost<budget*.68)this.fast++;
   else this.fast=Math.max(0,this.fast-2);
   if(allowRise&&this.fast>=7&&time>=this.next&&this.gain<1.5){
    this.gain+=.25;this.fast=0;this.next=time+260;
   }
  }
  return this.gain;
 }
}
// Subpixel supersampling above display density is useful on fine wires and
// particles. Keep the final render and configured output size independent.
export function refinedPlans(liveWidth,liveHeight,width,height,samples=4,scale=1.5){
 const plans=stillPlans(liveWidth,liveHeight,width,height,samples);
 if(!plans.length||scale<=1)return plans;
 const last=plans.at(-1),factor=Math.min(scale,4096/Math.max(last.width,last.height),Math.sqrt(8388608/(last.width*last.height)));
 if(factor<=1.05)return plans;
 const w=Math.floor(last.width*factor),h=Math.floor(last.height*factor);
 // Give the user a full-resolution image first, including on a slow GPU.
 if(plans.length===1)plans.unshift({...last,samples:1,quality:'balanced'});
 plans[plans.length-1]={...last,width:w,height:h};
 return plans;
}
