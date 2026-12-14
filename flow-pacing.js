// Live preview only. Output size, manual playback and export remain independent.
export class FlowPacing {
 constructor(){
  this.next=0;this.samples=0;this.cost=0;this.slow=0;this.quick=0;
  this.waitUntil=0;this.lastPressure=-Infinity;this.nextRise=0;
 }
 // Both music callbacks and RAF can request the same image. Never queue
 // duplicate passes at 120+ Hz. At 60 Hz one entire refresh remains available.
 admit(t,blocked=false){
  if(t<this.next)return false;
  if(blocked){this.lastPressure=t;return false;}
  this.next=t+10.5;
  return true;
 }
 // A blocked driver can suppress several RAFs. Smooth the missed visual
 // travel over the following frames. The beat, cue and recording clocks
 // remain absolute. Do not accumulate an unbounded debt on a slow GPU.
 travel(seconds,locked){
  if(locked){this.debt=0;return seconds;}
  const step=Math.min(seconds,.05),backlog=this.debt||0;
  const repay=Math.min(backlog,step*.14,.05-step);
  this.debt=Math.min(.30,backlog-repay+seconds-step);
  return step+repay;
 }
 // Measure time until the actual scene is ready, not just JS submission time.
 // A deck may require a second pass for filters. Its two polls are expected.
 sample(t,dt,cpu,deckMs,passes,pressure){
  // A single missed vsync is not evidence that the scene itself needs
  // fewer pixels. Keep the current targets until another slow sample.
  const interrupted=dt>.12&&this.cost<28&&this.samples>8&&this.slow===0;
  const age=Math.max(cpu,deckMs/passes,dt*1000);
  if(interrupted){
   this.quick=0;this.nextRise=Math.max(this.nextRise,t+600);
   this.slow=1;this.samples++;return;
  }
  this.cost=this.samples?this.cost*.78+Math.min(age,150)*.22:Math.min(age,150);
  this.samples++;
  if(age>48||pressure||t-this.lastPressure<60){
   this.slow+=age>85?2:1;this.quick=0;
  }else if(age<27&&this.cost<26){
   this.slow=Math.max(0,this.slow-1);this.quick++;
  }else{
   this.quick=0;this.slow=Math.max(0,this.slow-1);
  }
 }
 adjust(e,t,completed){
  // Do not resize a pair of render targets just as the fader starts.
  // Stable dimensions also keep the registration field from breathing.
  const hot=this.slow>=3||e.pressure>=3;
  const mix=e.mixMoving,preRoll=e.flow.phase==='ready'&&e.flow.progress>=.62;
  if(t<this.waitUntil)return;
  if(hot){
   const severe=this.cost>68||this.slow>=7;
   const scale=Math.max(severe ? .38 : Math.min(e.scale,.56),Math.round(e.scale*(severe ? .74 : .88)*100)/100);
   const detail=Math.max(.42,Math.round(e.workload*(severe ? .68 : .84)*100)/100);
   this.slow=this.quick=e.pressure=0;
   this.waitUntil=t+(mix?850:480);this.nextRise=t+1150;
   if(scale===e.scale&&detail===e.workload)return;
   e.scale=scale;e.workload=detail;
  }else if(!mix&&!preRoll&&completed&&t>=this.nextRise&&this.quick>=14&&this.cost<26&&
    (e.scale<1||e.workload<1)){
   this.quick=0;this.waitUntil=t+400;
   e.scale=Math.min(1,Math.round(e.scale*121)/100);
   e.workload=Math.min(1,Math.round(e.workload*121)/100);
  }else return;
  for(const d of Object.values(e.decks))if(d)d.dirty=true;
 }
}
// A delayed compositor frame must not consume the entire take. Limit only
// visible progress. Audio, tempo and the next cue keep their own clocks.
export function paceTake(job,clock,dt){
 if(job.ready||clock<=job.start||job.seconds<=.1)return;
 const elapsed=Math.min(dt,clock-job.start);
 const cap=Math.min(.05,job.seconds*.09);
 if(elapsed>cap){
  const slip=elapsed-cap;
  job.start+=slip;job.slip=(job.slip||0)+slip;
 }else if(job.slip>0){
  const catchup=Math.min(job.slip,dt*.22,cap-elapsed);
  job.start-=catchup;job.slip-=catchup;
 }
}
