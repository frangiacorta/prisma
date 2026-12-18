import {Renderer} from './renderer.js?v=644596c3a683';
import {enableDeckPrecision} from './playground-deck-buffer.js?v=644596c3a683';
import {refinedPlans,stillRefinementEnabled} from './still-preview.js?v=644596c3a683';

// Keep the interactive surfaces alive. Only a completed pass may replace a
// mixer's input texture, so an input event never has to wait for an export.
export class PlaygroundStill{
 constructor(engine){this.engine=engine;this.work=null;this.renderer=null;}
 reset(id,editing=false){
  const e=this.engine,d=e.decks[id];if(!d)return;
  // Resume from the last completed oversample when the deck has headroom.
  // Leave that image on the mixer until the first edited frame is complete.
  const plan=d.stillTicket?.plans[d.stillStage-1];
  if(editing&&plan&&d.loopResolution&&e.config.autoQuality&&stillRefinementEnabled()&&
     e.scale>=1&&e.workload>=1&&!(e.pressure>=2)&&!(d.renderer.gpuMilliseconds>22)){
   const loop=d.loopResolution;
   loop.reset([e.config.resolution,d.ratio].join('/'),performance.now());
   loop.gain=Math.max(1,Math.min(1.5,plan.height/e.config.resolution));
  }else if(d.stillStage&&!e.closed&&!d.renderer.gl.isContextLost()&&!e.mixer.gl.isContextLost()){
   e.mixer.upload(id==='A'?0:1,d.canvas);
   d.presentedImage=d.lastImage;
  }
  d.stillTicket=null;d.stillStage=0;
 }
 observe(id,eligible,width,height){
  const e=this.engine,d=e.decks[id];
  if(!eligible||!stillRefinementEnabled()){if(d.stillTicket)this.reset(id,d.dirty&&!d.submitted);return;}
  const key=[d.revision,width,height,e.config.resolution,d.drawCameraDepth].join('/');
  if(d.stillTicket?.key===key)return;
  this.reset(id);
  const h=e.config.resolution,w=Math.round(h*d.ratio);
  d.stillTicket={key,revision:d.revision,at:e.clock,plans:refinedPlans(width,height,w,h),next:0};
 }
 start(){
  const e=this.engine;if(this.work||e.closed||e.restoring||e.mixMoving||e.pending.A||e.pending.B)return;
  const candidates=['A','B'].filter(id=>{
   const ticket=e.decks[id]?.stillTicket;
   return ticket&&ticket.next<ticket.plans.length&&e.clock-ticket.at>.24;
  });
  candidates.sort((a,b)=>e.decks[a].stillTicket.next-e.decks[b].stillTicket.next);
  if(candidates.length)this.render(candidates[0]);
 }
 async render(id){
  const e=this.engine,d=e.decks[id],ticket=d.stillTicket,index=id==='A'?0:1;
  const plan=ticket.plans[ticket.next],job={id};this.work=job;
  const stale=()=>e.closed||e.restoring||e.mixMoving||e.pending[id]||e.decks[id]!==d||
   d.stillTicket!==ticket||d.revision!==ticket.revision||!stillRefinementEnabled()||
   (d.playing&&!e.config.freeze&&d.timeVarying)||e.mixer.gl.isContextLost()||
   (document.hidden&&e.animationWindow===window);
  try{
   if(stale())return;
   if(!this.renderer||this.renderer.gl.isContextLost()){
    this.renderer?.dispose({loseContext:false});this.renderer=new Renderer(document.createElement('canvas'));
    enableDeckPrecision(this.renderer.gl);
   }
   const scene=structuredClone(d.lastScene),phase=d.lastPhase;
   const r=this.renderer,options={...plan,preview:false,cooperative:false,geometryBudget:1,trackTiming:false,stillPreview:true,dynamicsFrame:d.renderer.dynamicsFrame,cancelled:stale};
   const prepared=await r.prepareAsync(scene,phase,options);
   if(stale())return;
   const ready=prepared&&await r.drawAccumulated(scene,phase,plan.width,plan.height,options);
   if(stale())return;
   if(!ready){ticket.next=ticket.plans.length;return;}
   e.mixer.upload(index,r.canvas);
   if(d.lastImage)d.presentedImage={n:d.lastImage.n,w:plan.width,h:plan.height,
    samples:plan.samples,quality:plan.quality,budget:1};
   d.stillStage=++ticket.next;
   d.refinedFrames=(d.refinedFrames||0)+1;
   e.notify('refined',id,plan);
  }catch(error){
   if(!stale()){ticket.next=ticket.plans.length;console.warn('Rifinitura del banco '+id,error);}
  }finally{
   try{if(this.renderer&&!this.renderer.gl.isContextLost())await this.renderer.waitForGpu();}catch{}
   this.work=null;if(e.closed)this.release();
  }
 }
 release(){if(!this.work){this.renderer?.dispose();this.renderer=null;}}
}
