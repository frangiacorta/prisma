// Live preview only. Output size, manual playback and export remain independent.
export class FlowPacing {
 constructor(){
  this.next=0;this.samples=0;this.cost=0;this.slow=0;this.quick=0;
  this.reserveUntil=0;this.waitUntil=0;this.lastPressure=-Infinity;this.nextRise=0;
 }
 // Both music callbacks and RAF can request the same image. Never queue
 // duplicate passes at 120+ Hz. At 60 Hz one entire refresh remains available.
 admit(t,blocked=false,nativeSolo=false){
  if(t<this.next)return false;
  if(blocked){this.lastPressure=t;return false;}
  this.next=t+(nativeSolo?8:10.5);
  return true;
 }
 // Native solo has one render in flight. If a fence misses a 60 Hz
 // refresh by a millisecond, waiting until the next RAF halves delivery.
 // Wake near the last measured cost and retry at most three times.
 // A false result means "still pending"; stale and published frames stop.
 watchCompletion(start,ms,poll,nativeSolo=false){
  this.cancelCompletion();
  const cost=Number.isFinite(ms)?Math.min(140,Math.max(0,ms)):0;
  const target=start+Math.max(nativeSolo?8:10.5,cost*.90);
  let retries=3;
  const check=()=>{
   this.wake=null;
   const now=performance.now();
   if(poll(now)||this.wake!=null||!retries--)return;
   this.wake=setTimeout(check,Math.max(2,Math.round(cost*.06)));
  };
  this.wake=setTimeout(check,Math.max(0,Math.ceil(target-performance.now())));
 }
 cancelCompletion(){
  if(this.wake!=null)clearTimeout(this.wake);
  this.wake=null;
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
 // A 60 Hz compositor can display an old scene on most ticks. Measure
 // completed dominant-deck uploads independently of mixer submissions.
 delivery(t,deck,active,published){
  if(!active||deck!==this.tracked){
   this.tracked=active?deck:null;
   this.previousFrame=this.windowStart=t;
   this.count=this.gaps=this.starved=this.healthy=0;
   return;
  }
  if(published){
   this.count++;
   if(t-this.previousFrame>42)this.gaps++;
   this.previousFrame=t;
  }
  const span=t-this.windowStart;
  if(span<620)return;
  const hz=1000*this.count/span;
  // A single missed refresh, a quiet still or a shader being linked must
  // not trigger a resize. Require a sustained shortage of source frames.
  this.starved=this.count>=3&&hz<34&&(this.gaps>=3||hz<26)?this.starved+1:0;
  // Source uploads on mixed 60/120 Hz clocks may alternate 16 and
  // 33 ms indefinitely. Allow recovery on sustained measured throughput.
  this.healthy=hz>=42&&this.gaps<2?this.healthy+1:0;
  if(this.starved)this.nextRise=Math.max(this.nextRise,t+1300);
  if(this.starved>=2&&t>=this.waitUntil){
   this.slow=Math.max(this.slow,hz<18?7:3);
   this.starved=0;
  }
  this.count=this.gaps=0;this.windowStart=t;
 }
 // Measure time until the actual scene is ready, not just JS submission time.
 // A deck may require a second pass for filters. Its two polls are expected.
 sample(t,dt,cpu,deckMs,passes,pressure){
  // A display stall can interrupt a fast sequence more than once.
  // Ignore only isolated gaps separated by actual fast frames. If frames
  // are consecutively slow or the GPU stays saturated, fall back as usual.
  // Two missed presentations in a row can happen while GPU queues drain.
  // Leave the output at full size and avoid resizing both decks immediately.
  if(dt>.092||cpu>86){
   const burst=t-this.lastDelay<2400;
   this.lastDelay=t;
   this.reserveUntil=t+(burst?3800:1250);
   this.nextRise=Math.max(this.nextRise,this.reserveUntil);
   this.quick=0;
  }
  const interrupted=dt>.12&&this.cost<28&&this.samples>8&&this.slow===0&&
   (this.lastGap==null||this.quick>=3||t-this.lastGap>1900);
  // A queued deck may complete one tick *after* the long interruption.
  // Its age and the blocked fence both describe the same lost interval.
  const draining=t-this.lastGap<65&&dt<.035&&cpu<26;
  const age=Math.max(cpu,draining?0:deckMs/passes,dt*1000);
  if(interrupted){
   this.lastGap=t;
   this.quick=0;this.nextRise=Math.max(this.nextRise,t+600);
   this.slow=1;this.samples++;return;
  }
  this.cost=this.samples?this.cost*.78+Math.min(age,150)*.22:Math.min(age,150);
  this.samples++;
  if(age>48||!draining&&(pressure||t-this.lastPressure<60)){
   this.slow+=age>85?2:1;this.quick=0;
  }else if(age<27&&this.cost<26){
   this.slow=Math.max(0,this.slow-1);this.quick++;
  }else{
   this.quick=0;this.slow=Math.max(0,this.slow-1);
  }
 }
 cue(e,d,t){
  // Price the incoming scene before it becomes visible. Require two
  // separate GPU measurements so that a first-use shader hitch does
  // not lower the quality of the current composition.
  const r=d.renderer;
  if(t-this.lastGap<65){d.cueMs=0;d.cueQuery=r.gpuSample;return false;}
  if(!r.gpuSample||r.gpuSample===d.cueQuery||!r.gpuMilliseconds)return false;
  d.cueQuery=r.gpuSample;
  const ms=Math.min(d.cueMs||0,r.gpuMilliseconds);
  d.cueMs=r.gpuMilliseconds;
  if(ms<31||e.scale<=.38)return false;
  const budget=e.scale*Math.sqrt(21/ms);
  e.scale=[.8,.65,.5,.38].find(s=>s<=budget+.04)??.38;
  d.cueMs=0;
  this.waitUntil=t+360;
  this.nextRise=t+1100;
  this.quick=this.slow=e.pressure=0;
  for(const deck of Object.values(e.decks))if(deck)deck.dirty=true;
  return true;
 }
 // Compare the cost of the pixels actually submitted to that of a
 // proposed resolution. Ignore idle decks and old queries after a swap.
 estimate(e,scale){
  const d=e.decks[e.outputMix<.5?'A':'B'];
  const ms=d?.renderer?.gpuMilliseconds,h=d?.presentedImage?.h;
  if(!(ms>0&&h>0&&e.config?.resolution>0&&e.clock-d.lastDraw<.25))return 0;
  const target=Math.min(scale*e.config.resolution,2048/Math.max(1,d.ratio||1));
  return ms*(target/h)**2;
 }
 adjust(e,t,completed){
  // Do not resize a pair of render targets just as the fader starts.
  // Stable dimensions also keep the registration field from breathing.
  if(t-this.lastGap<65&&this.slow<=1){
   e.pressure=0;
   return;
  }
  const hot=this.slow>=3||e.pressure>=3;
  const mix=e.mixMoving,preRoll=e.flow.phase==='ready'&&e.flow.progress>=.62;
  if(t<this.waitUntil)return;
  if(hot){
   const severe=this.cost>68||this.slow>=7||e.scale<=.5;
   const scale=severe?Math.max(.38,e.scale>.8?.65:e.scale>.6?.5:.38):
    e.scale>.8?.8:e.scale>.65?.65:Math.min(e.scale,.5);
   const detail=Math.max(.42,Math.round(e.workload*(severe ? .68 : .84)*100)/100);
   this.slow=this.quick=e.pressure=0;
   this.waitUntil=t+(mix?850:480);this.nextRise=t+1150;
   if(scale===e.scale&&detail===e.workload)return;
   e.scale=scale;e.workload=detail;
  }else if(!mix&&!preRoll&&completed&&t>=this.nextRise&&
    (this.quick>=14&&this.cost<26||this.healthy>=2&&this.cost<31&&this.slow===0)&&
    (e.scale<1||e.workload<1)){
   const next=e.scale<.49?.5:e.scale<.64?.65:e.scale<.79?.8:1;
   // Do not pay for a larger set of HDR targets that will immediately
   // be discarded. Keep sampling until the current motion is cheaper.
   if(this.estimate(e,next)>21)return;
   this.healthy=this.quick=0;this.waitUntil=t+400;
   e.scale=next;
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
