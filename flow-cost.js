// Steer optional, procedurally invented gestures away from a combination
// that repeatedly missed the live deadline on this bank. This is separate
// from adaptive quality: it cannot change the render plan, resolution,
// samples, or a scene, and it has no input to stills or offline rendering.
const layers=[
 ['sceneGrains'],['pVolumeContinuity'],['filLength'],['structWeaveCradle','structWeaveNodes'],
 ['botGrowth'],['cellMorph'],['veilAmount'],['bioTree','bioFan','bioSmoke','bioCoral'],['bioCubes']
];
const limit=1000/60;
export class FlowCost{
 preference=new Float32Array(layers.length);
 debt=new Float32Array(layers.length);
 last=0;
 window=0;
 frames=0;
 reset(){this.last=this.window=this.frames=0;this.departing=null;}
 // Don't start an entirely new material pipeline on the outgoing deck
 // during an automatic crossfade. Existing layers, project animations,
 // explicit assignments and incoming gestures keep their full envelope.
 continueLayers(peaks,source){
  if(!this.departing)return;
  for(let i=0;i<peaks.length;i++){
   if(peaks[i]&&!layers[i].some(k=>this.departing[k]>0||source[k]>0||source.motions?.[k]?.enabled||
    source.controlLocks?.includes(k)))peaks[i]=0;
  }
 }
 sample(now,source,scene){
  const gap=now-this.last;this.last=now;
  if(gap<=0||gap>130||!source||!scene){this.reset();this.last=now;return;}
  this.window+=gap;this.frames++;
  // Individual clock ticks and shader hitches are not sustained pressure.
  if(this.window<185||this.frames<4)return;
  const step=this.window/1000,mean=this.window/this.frames;
  this.frames=this.window=0;
  const pressure=Math.min(1,Math.max(0,(mean-limit-1)/8));
  for(let i=0;i<layers.length;i++){
   const keys=layers[i];
   // A bank can already own this family in its source, a live knob,
   // mapping, or timeline. Never schedule those away.
   const own=keys.some(k=>source[k]>0||source.motions?.[k]?.enabled||source.controlLocks?.includes(k));
   const added=!own&&keys.some(k=>scene[k]>.005);
   if(added&&pressure>0)this.debt[i]=Math.min(1,this.debt[i]+pressure*step*1.72);
   else this.debt[i]=Math.max(0,this.debt[i]-step/(added?28:85));
  }
 }
 advance(dt){
  const k=1-Math.exp(-Math.min(.06,Math.max(0,dt))*2.4);
  for(let i=0;i<this.preference.length;i++)this.preference[i]+=(this.debt[i]-this.preference[i])*k;
 }
 // Only the competition for a new automatic gesture changes. Its full
 // range, fineness of the geometry and all renderer settings stay intact.
 weigh(scores,source){
  for(let i=0;i<scores.length;i++){
   if(!this.preference[i]||layers[i].some(k=>source[k]>0||source.motions?.[k]?.enabled||
    source.controlLocks?.includes(k)))continue;
   scores[i]-=.62*this.preference[i];
  }
 }
}
