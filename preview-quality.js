export const PREVIEW_MODES={
 auto:{moving:Infinity,max:Infinity,initial:480,min:160,budget:25,samples:2,still:Infinity},
 fluid:{moving:300,max:420,initial:300,min:144,budget:17,samples:2,still:640},
 detail:{moving:Infinity,max:Infinity,initial:800,min:224,budget:33,samples:4,still:Infinity}
};
const fit=(width,height,dpr,cap)=>{const scale=Math.min(Math.max(1,dpr||1),2,Math.min(cap,4096)/Math.max(1,width,height));return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))];};
// Only interactive draws use the frame-rate budget. A paused image gets one
// separate, cancellable tiled pass: slow animation must not leave it at 144 px.
export class PreviewQuality{
 constructor(mode='auto'){this.setMode(mode);}
 setMode(mode){this.mode=Object.hasOwn(PREVIEW_MODES,mode)?mode:'auto';this.profile=PREVIEW_MODES[this.mode];this.limit=this.profile.initial;this.workload=1;this.resetMeasurements();}
 resetMeasurements(){this.slow=0;this.fast=0;this.severe=0;this.lastCost=0;this.lastCpuCost=0;this.lastGpuCost=0;this.gpuKnown=false;this.gpuWarmed=false;this.lastChange=0;}
 size(width,height,dpr=1,interactive=false,gain=1){
  this.displayCap=Math.min(4096,Math.ceil(Math.max(width,height)*Math.min(2,Math.max(1,dpr))));
  const [w,h]=fit(width,height,dpr,Math.min(this.limit,interactive?this.profile.moving:this.profile.max));
  if(gain<=1||this.mode==='fluid'||this.workload<1||Math.max(w,h)<Math.max(width,height)*Math.min(2,dpr)-1)return [w,h];
  const k=Math.max(1,Math.min(gain,4096/Math.max(w,h),Math.sqrt(8388608/(w*h))));
  return [Math.floor(w*k),Math.floor(h*k)];
 }
 // Use the last actually completed still as a starting point for the
 // next edit. A known expensive shader remains bounded by its measured rate.
 inheritStill(width,height){
  if(this.mode==='fluid'||this.workload<1||this.lastCost>this.profile.budget)return;
  const max=this.displayCap||Math.max(width,height);
  const ceiling=this.lastCost>0?this.limit*Math.max(1,Math.sqrt(this.profile.budget/this.lastCost)):max;
  this.limit=Math.max(this.limit,Math.min(ceiling,max,Math.max(width,height)));
 }
 idlePlan(width,height,dpr=1){const [w,h]=fit(width,height,dpr,this.profile.still);return {width:w,height:h,samples:this.profile.samples,quality:'balanced',forceTiled:false,tileSize:128,trackTiming:false};}
 observe(ms,time=0,{gpu=false,interactive=true,settled=false,warmup=false,preparing=false,refining=false}={}){
  // Shader compilation, an initial field bake and idle tiles are not recurring
  // per-frame costs. Never feed them back into the live resolution controller.
  if(!interactive||settled||warmup||preparing||refining||!Number.isFinite(ms)||ms<=0)return false;
  ms=Math.min(ms,30000);
  if(gpu){if(!this.gpuWarmed){this.gpuWarmed=true;return false;}this.gpuKnown=true;this.lastGpuCost=ms;}
  else{this.lastCpuCost=ms;if(this.gpuKnown)return false;}
  const target=this.profile.budget,previous=this.limit,previousWorkload=this.workload;
  // One isolated driver/JIT/OS stall is not evidence that all later frames are
  // expensive. Repeated slow frames still reduce the next submitted workload.
  if(ms>target*3){if(++this.severe<2)return false;this.severe=0;this.lastCost=ms;if(this.workload>.5){this.workload*=.6;this.lastChange=time;return true;}this.workload=Math.max(1/16,this.workload*.75);this.limit=Math.max(this.profile.min,this.limit*Math.max(.4,Math.min(.75,Math.sqrt(target/ms))));this.slow=0;this.fast=0;this.lastChange=time;return this.limit!==previous||this.workload!==previousWorkload;}
  this.severe=0;
  if(this.lastCost>target*3&&ms<this.lastCost*.25)this.lastCost=ms;
  this.lastCost=this.lastCost?this.lastCost*.65+ms*.35:ms;
  if(this.lastCost>target*1.2){this.slow++;this.fast=0;}else if(this.lastCost<target*.75){this.fast++;this.slow=0;}else{this.slow=0;this.fast=0;}
  if(time-this.lastChange<120)return false;
  if(this.slow>=3){if(this.workload>.55){this.workload*=.75;this.slow=0;this.lastChange=time;return true;}if(this.limit<=this.profile.min*2)this.workload=Math.max(1/16,this.workload*.8);this.limit=Math.max(this.profile.min,this.limit*Math.max(.68,Math.min(.92,Math.sqrt(target/this.lastCost))));this.slow=0;this.lastChange=time;}
  else if(this.fast>=6){
   // Grow according to the measured spare pixel budget. Never keep
   // accumulating an invisible limit beyond the current viewport.
   const boost=Math.max(1.09,Math.min(1.56,Math.sqrt(.88*target/this.lastCost)));
   if(this.workload<1)this.workload=Math.min(1,this.workload*boost);
   else this.limit=Math.min(this.profile.max,this.displayCap||4096,this.limit*boost);
   this.fast=0;this.lastChange=time;}
  return this.limit!==previous||this.workload!==previousWorkload;
 }
 refinementSamples(){return this.profile.samples;}
 recover(){this.limit=Math.min(this.limit,192);this.resetMeasurements();}
}
