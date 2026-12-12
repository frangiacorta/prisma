import {newCreation} from './creative-model.js?v=1b0293013a77';
import {flowTiming,flowChoice,normalizeFlow,flowPalette,flowProfile,flowTransition,flowRandom,flowColorMix} from './flow-model.js?v=1b0293013a77';
import {composeFlowGeometry} from './flow-geometry.js?v=1b0293013a77';
import {composeFlowCloud} from './flow-cloud-geometry.js?v=1b0293013a77';
import {composeFlowLook} from './flow-look.js?v=1b0293013a77';
import {flowLampColors} from './flow-lighting.js?v=1b0293013a77';
import {applyFlowMotion,captureFlowMotion,scaleFlowMotion} from './flow-motion.js?v=1b0293013a77';
import {scoreFlowEffect,effectLevel} from './flow-effects.js?v=1b0293013a77';
import {composeFlowImageGraph} from './flow-image-graph.js?v=1b0293013a77';
import {composeFlowSpatialField} from './flow-spatial-field.js?v=1b0293013a77';
import {planFlowMix} from './flow-mix-style.js?v=1b0293013a77';
import {FlowCamera,passageLens} from './flow-camera.js?v=1b0293013a77';
import {composeFlowPassage} from './flow-passages.js?v=1b0293013a77';
import {composeFlowMatter} from './flow-matter.js?v=1b0293013a77';

// A uniform ink ground keeps the same horizon at both rendering endpoints.
const grainGround=palette=>flowColorMix('#070a11',palette[0],.19);

export function flowScene(flow,ratio=16/9){
 const study=flowChoice(flow),seed=study.seed,random=offset=>flowRandom(seed,offset);
 const autoPalette=flowPalette({...flow,colors:'auto'}),chosen=flowPalette(flow);
 const palette=chosen.length?chosen:autoPalette;
 const s=newCreation();
 const cloud=study.medium!=='body';
 Object.assign(s,{seed,engine:study.engine,sceneGrains:cloud?1:0,grainSource:cloud?'cloud':'body',grainDispersal:cloud?1:0,
  palette:[...palette],pCount:0,pLargeCount:0,pLinks:0,pTrailCount:0,pTrailLength:0,pTrailOpacity:0,
  pOpacity:0,pLife:.08,pTravel:.25,pAttract:0,pMagnet:0,pRepel:0,pTentacle:0,pRandom:.06,pJitter:.01});
 if(study.medium==='cloud')composeFlowCloud(s,study);
 else composeFlowGeometry(s,study);
 composeFlowLook(s,study,palette);
 const grading={saturation:s.saturation,photoAll:s.photoAll};
 if(flow.colors==='mono'){s.photoAll=true;s.saturation=0;}
 applyFlowMotion(s,{...study,recipe:study});
 const effect=scoreFlowEffect(s,study,flow,random);
 const locked=Number.isFinite(flow.grainMix);
 const granular=study.medium==='body'&&flow.variety>.3&&random(117)>.85-flow.variety*.15;
 const fixedGround=locked&&study.engine==='solid';
 if(locked){
  s.sceneGrains=flow.grainMix;
  if(fixedGround){s.bgMode='solid';s.background=s.background2=grainGround(palette);}
 }
 else if(granular){
  s.sceneGrains=.18+.24*random(118);
  const depth=.07+.07*flow.intensity;
  s.motions.sceneGrains={...s.motions.sceneGrains,enabled:true,mode:'points',clock:'loop',
   points:[{at:0,offset:-depth},{at:.26,offset:-depth*.72},{at:.62,offset:depth},{at:.81,offset:depth*.55}]};
 }
 // Keep a grain endpoint ready even when the take opens on the solid.
 // Rendering at mix zero still uses the surface alone.
 if(study.engine==='solid'&&s.pCount===0){
  s.pCount=Math.round(4600+6600*random(119));s.pSize=1.6+1.25*random(120);
  s.pSizeVar=.54;s.pOpacity=.86;s.pFill=.04;s.grainDispersal=0;
  if(fixedGround){s.pSize*=1.45;s.pOpacity=.98;}
 }
 if(locked&&s.motions.sceneGrains)s.motions.sceneGrains.enabled=false;
 composeFlowPassage(s,study,palette);
 composeFlowMatter(s,study,palette,{fixedGround});
 // A volume already warps its field. Avoid a second inverse stack per sample.
 if(!s.pVolumeContinuity&&flow.variety>.4&&random(521)<.65*flow.variety){
  const first=1+Math.floor(random(522)*3),axis=Math.floor(random(523)*3);
  const direction=random(524)<.5?-1:1;
  s.deform1Kind=first;s.deform1Axis=axis;s.deform1Gain=direction*(.25+.4*flow.intensity);
  s.deform1Width=.66+1.35*random(525);s.deform1Center=(random(526)-.5)*.8;
  s.motions.deform1Gain={...s.motions.deform1Gain,enabled:true,mode:'wave',clock:'loop',
   amplitude:.08+.22*flow.intensity,cycles:flow.mood==='electric'?2:1,phase:Math.round(360*random(527))};
  if(flow.variety>.65){
   s.deform2Kind=1+first%3;s.deform2Axis=(axis+1)%3;s.deform2Gain=(random(528)-.5)*.94;
   s.deform2Width=.65+1.1*random(529);s.deform2Center=(random(530)-.5)*.65;
   s.deformOrder=random(531)<.5?0:2;
  }
 }
 composeFlowImageGraph(s,study,flow,random);
 composeFlowSpatialField(s,study,flow,random);
 return {name:'Flow · '+study.name,state:s,ratio,phase:random(19)*Math.PI*2,playing:true,
  score:{recipe:study,autoPalette,effect,grading,fixedGround,intensity:flow.intensity}};
}

const scenePlan=f=>[f.seed,f.step,f.grainMix,f.mood,f.variety,f.cameraMode].join('/');

// Bake the director's stage gestures into ordinary editable controls so a
// manual deck and its exported project play the same pose as the cue monitor.
export function manualFlowScene(settings,ratio){
 const {score,...scene}=flowScene(settings,ratio),s=scene.state,lens=passageLens(score.recipe);
 if(lens){
  s.pVolumeDolly=lens.entry;
  s.motions.pVolumeDolly={...s.motions.pVolumeDolly,enabled:true,clock:'loop',mode:'points',
   points:[{at:0,offset:0},{at:.18,offset:0},{at:.68,offset:(lens.limit-lens.entry)*.72},{at:.83,offset:(lens.limit-lens.entry)*.72}]};
 }
 if(score.effect){
  const {key}=score.effect,base=effectLevel(score.effect,0,settings.intensity);
  s[key]=base;
  if(s.motions[key])s.motions[key]={...s.motions[key],enabled:true,clock:'loop',mode:'points',
   points:Array.from({length:16},(_,i)=>({at:i/16,offset:effectLevel(score.effect,i*Math.PI/8,settings.intensity)-base}))};
 }
 return scene;
}

function currentTints(s){
 return {background:s.background,background2:s.background2,lamps:s.lights?.map(l=>l.color)||[],
  edge:s.finishEdgeColor,internal:s.internalColor,scatter:s.sssColor,petal:s.botPetalTintColor,fibre:s.filTintColor};
}
function tintBackdrop(original,pigment,dark){
 if(!original)return dark;
 const channel=i=>parseInt(original.slice(i,i+2),16)/255;
 const light=.2126*channel(1)+.7152*channel(3)+.0722*channel(5);
 // Keep the tonal separation of both stops, including mid-value studio grounds.
 // Otherwise a custom palette can collapse a lit stage to a single dark colour.
 const level=Math.round(light*255).toString(16).padStart(2,'0');
 const neutral='#'+level.repeat(3);
 const target=light<.20?dark:pigment;
 return flowColorMix(neutral,target,.12+.27*Math.sin(light*Math.PI));
}
function paletteTints(state,palette,model){
 const mid=palette[Math.min(1,palette.length-1)],accent=palette.at(-1),first=palette[0];
 const ground=model.score?.fixedGround?grainGround(palette):null;
 return {background:ground??tintBackdrop(model.originalTints.background,accent,flowColorMix('#090b10',first,state.bgMode==='studio'?.57:.28)),
  background2:ground??tintBackdrop(model.originalTints.background2,mid,flowColorMix('#0a0c12',mid,state.bgMode==='studio'?.22:.11)),
  lamps:flowLampColors(palette),edge:accent,internal:mid,scatter:accent,petal:accent,fibre:mid};
}
function syncColors(d,model,flow,dt){
 const auto=flow.colors==='auto',override=auto?null:flowPalette(flow);
 const palette=auto?model.originalAuto:override?.length?override:model.originalAuto;
 if(!palette?.length)return false;
 const colorKey=palette.join();
 if(colorKey!==model.colorKey){
  model.colorKey=colorKey;model.colorTime=0;
  model.from=d.state.palette.slice();
  model.tintFrom=currentTints(d.state);
  model.tintTo=colorKey===model.initialKey?model.originalTints:paletteTints(d.state,palette,model);
 }
 if(model.colorTime>=3.5)return false;
 model.colorTime=Math.min(3.5,model.colorTime+dt);
 const p=model.colorTime/3.5,t=p*p*(3-2*p);
 const blend=(a,b)=>a&&b?flowColorMix(a,b,t):b;
 d.state.palette=palette.map((b,i)=>blend(model.from[i%model.from.length],b));
 const from=model.tintFrom,to=model.tintTo;
 d.state.background=blend(from.background,to.background);
 d.state.background2=blend(from.background2,to.background2);
 d.state.lights?.forEach((lamp,i)=>{if(to.lamps[i])lamp.color=blend(from.lamps[i],to.lamps[i]);});
 if(to.edge)d.state.finishEdgeColor=blend(from.edge,to.edge);
 for(const [key,field] of [['internal','internalColor'],['scatter','sssColor'],['petal','botPetalTintColor'],['fibre','filTintColor']]){
  if(to[key])d.state[field]=blend(from[key],to[key]);
 }
 return true;
}

// Only auto-cue searches alternatives. Imported/manual scenes stay untouched.
export function planAutoScene(f,ratio,recent){
 let best,score=Infinity;
 for(let i=0;i<5;i++){
  const candidate=flowScene(i?{...f,seed:(f.seed+Math.imul(i,0x9e3779b9))>>>0}:f,ratio);
  const a=candidate.score.recipe,s=candidate.state;
  let cost=0;
  if(s.pVolumeContinuity>0&&s.filLength>0)cost+=4;
  if(s.fractalAmount>0&&s.transparency>0)cost+=3;
  for(const [j,b] of recent.entries()){
   const weight=f.variety/(1+j);
   cost+=weight*((a.topology===b.topology?4:0)+(a.movement===b.movement?1:0)+
    (a.material===b.material?1:0)+(a.lighting===b.lighting?1:0)+(a.camera===b.camera?1:0));
  }
  if(cost<score){score=cost;best=candidate;}
  if(score<.8)break;
 }
 return best;
}
export class FlowDirector{
 constructor(engine){this.recent=[];this.engine=engine;engine.config.flow=normalizeFlow(engine.config.flow);this.phase='idle';this.token=0;this.nextRequested=false;this.models=new WeakMap();this.scores=new WeakMap();this.camera=new FlowCamera();this.progress=0;this.cycles=0;this.error='';}
 get settings(){return this.engine.config.flow;}
 cameraDepth(deck){return this.settings.enabled?this.camera.depth(deck):null;}
 recover(previous,replacement){
  if(this.scores.has(previous))this.scores.set(replacement,this.scores.get(previous));
  if(this.camera.routes.has(previous))this.camera.routes.set(replacement,this.camera.routes.get(previous));
 }
 start(){if(this.phase!=='idle'||this.engine.restoring)return;this.engine.captureManual?.();delete this.engine.config.flowMixStyle;this.settings.enabled=true;this.engine.suspendCue?.();this.phase='settle';this.error='';this.progress=0;this.opening=true;const d=this.engine.decks[this.engine.config.mix<.5?'A':'B'];if(!this.settings.sourcePalette.length&&d){this.settings.sourcePalette=[...d.state.palette];if(!this.settings.palette.length)this.settings.palette=[...d.state.palette];}}
 stop(){this.settings.enabled=false;delete this.engine.config.flowMixStyle;this.token++;if(this.loading){this.engine.generation[this.loading]++;this.engine.pending[this.loading]=false;}this.loading=null;this.phase='idle';this.engine.job=null;this.nextRequested=false;this.camera=new FlowCamera();this.engine.restoreManual?.();}
 next(){this.settings.paused=false;this.nextRequested=true;this.error='';if(this.phase==='error')this.phase='hold';}
 async prepare(id){
  const e=this.engine,token=++this.token;this.loading=id;this.phase='loading';this.destination=id;
  this.plan=scenePlan(this.settings);let ok=false;
  try{
   const definition=planAutoScene(this.settings,e.ratio,this.recent);
   const routes=e.decks[id]?.state?.parameterRoutes;
   if(routes?.length)definition.state.parameterRoutes=structuredClone(routes);
   ok=await e.load(id,definition);
   if(ok&&token===this.token&&e.decks[id])this.scores.set(e.decks[id],definition.score);
  }catch{ok=false;}
  if(token!==this.token||!this.settings.enabled||e.closed)return;
  this.loading=null;if(!ok){this.phase='error';this.error='Preparazione interrotta. Premi Prossima scena per riprovare.';this.settings.paused=true;e.notify('flow');return;}
  this.phase='ready';e.notify('flow');
 }
 modulate(dt){
  const f=this.settings,e=this.engine,t=1-Math.exp(-dt/1.1);
  for(const [id,d] of Object.entries(e.decks)){
   if(!d)continue;
   const s=d.state,score=this.scores.get(d);
   let base=this.models.get(d);
   if(!base){
    const originalTints=currentTints(s);
    const initialKey=s.palette.join();
    base={score,baseSpeed:s.speed||1,glow:s.glow||0,motion:score?captureFlowMotion(s):null,factor:1,
     initialKey,colorKey:initialKey,originalTints,originalAuto:score?.autoPalette||s.palette.slice(),colorTime:4};
    this.models.set(d,base);
   }
   let changed=syncColors(d,base,f,dt);
   const onAir=e.job||(id==='A'?e.config.mix<.999:e.config.mix>.001);
   if(score&&onAir){
    const phase=d.phase||0,ratio=(.3+f.intensity)/(.3+score.intensity);
    base.factor+=(ratio-base.factor)*t;
    if(scaleFlowMotion(base.motion,base.factor))changed=true;
    const profile=base.profileMood===f.mood?base.profile:flowProfile(s.seed,f.mood,f.variety);
    base.profileMood=f.mood;base.profile=profile;
    const tempo=(f.mood==='calm'?.76:f.mood==='electric'?1.17:1)*(.78+.3*profile.pace);
    const mono=f.colors==='mono';
    const targets={speed:base.baseSpeed*f.speed*tempo,glow:Math.max(0,base.glow*(.64+.36*base.factor)),
     saturation:mono?0:score.grading.saturation};
    s.photoAll=mono||score.grading.photoAll;
    if(score.effect)targets[score.effect.key]=effectLevel(score.effect,phase,f.intensity);
    for(const [key,value] of Object.entries(targets))if(Math.abs(s[key]-value)>.0005){s[key]+=(value-s[key])*t;changed=true;}
   }
   if(changed){d.dirty=true;d.revision++;}
  }
 }

 tick(dt){
  const e=this.engine,f=this.settings;if(!f.enabled){if(this.phase!=='idle')this.stop();return;}if(this.phase==='idle')this.start();if(e.restoring)return;this.modulate(dt);
  if(f.paused||e.config.freeze&&(f.cameraMode==='forward'||e.config.flowMixStyle?.id==='passage')){if(e.job)e.job.start+=dt;return;}
  const timing=flowTiming(f);
  if(f.cameraMode==='forward'){
   // The scene already on screen also participates when switching modes.
   // A preloaded deck starts at its entry only once its own take begins.
   const visible=e.decks[e.config.mix<.5?'A':'B'];
   this.camera.enter(visible,this.scores.get(visible)?.recipe);
  }
  this.camera.advance(dt,timing);
  if(['loading','ready'].includes(this.phase)&&this.plan!==scenePlan(f)){
   this.token++;
   if(this.loading){e.generation[this.loading]++;e.pending[this.loading]=false;}
   this.loading=null;this.phase='hold';this.waitPlan=scenePlan(f);this.settleTime=.16;
  }
  if(this.phase==='settle'){
   if(e.pending.A||e.pending.B||!e.decks.A||!e.decks.B||e.job)return;
   if(!f.sourcePalette.length){f.sourcePalette=[...e.decks[e.config.mix<.5?'A':'B'].state.palette];if(!f.palette.length)f.palette=[...f.sourcePalette];}
   if(e.config.mix>0&&e.config.mix<1){e.take(e.config.mix<.5?0:1);return;}
   this.phase='hold';this.progress=this.opening?1:0;this.opening=false;
  }
  if(['hold','loading','ready'].includes(this.phase))this.progress+=dt/timing.hold;
  if(this.phase==='hold'){
   if(this.settleTime>0){
    const key=scenePlan(f);
    this.settleTime=key===this.waitPlan?this.settleTime-dt:.16;this.waitPlan=key;
    if(this.settleTime>0)return;
   }
   this.prepare(e.config.mix<.5?'B':'A');return;
  }
  if(this.phase==='ready'&&(this.progress>=1||this.nextRequested)){
   Object.assign(e.config,flowTransition(f));e.config.unit='seconds';e.config.duration=timing.transition;e.config.quantize=false;
   const destination=this.destination,source=destination==='A'?'B':'A';
   const style=planFlowMix(f,{from:e.decks[source]?.state,to:e.decks[destination]?.state,history:f.step?f.mixHistory:[],reverse:destination==='A'});
   const incoming=e.decks[destination],recipe=this.scores.get(incoming)?.recipe;
   const passage=f.cameraMode==='forward'||!!recipe?.passage;
   if(passage){
    style.id='passage';style.label='Traversata';
    style.medium=this.scores.get(e.decks[source])?.recipe?.passage||recipe?.passage||'cavity';
    e.config.curve='smooth';
   }
   if(e.take(destination==='B'?1:0)){
    if(e.musicBpm&&e.job&&!this.nextRequested){
     const beat=60/e.musicBpm;
     e.job.start=e.nextBeat();
     e.job.seconds=Math.max(1,Math.round(timing.transition/beat))*beat;
    }
    if(passage)this.camera.enter(incoming,recipe);
    e.config.flowMixStyle=style;
    this.takeSeed=f.seed;this.takeStep=f.step;
    this.phase='transition';this.nextRequested=false;
   }
  }else if(this.phase==='transition'&&!e.job){
   if(f.seed===this.takeSeed&&f.step===this.takeStep){
    const recipe=this.scores.get(e.decks[this.destination])?.recipe;
    if(recipe)this.recent=[recipe,...this.recent.slice(0,3)];
    f.mixHistory=[...(f.step?f.mixHistory.slice(-3):[]),e.config.flowMixStyle.id];f.step++;
   }
   this.cycles++;this.progress=0;this.phase='hold';e.notify('flow');
  }
 }
 status(){return {phase:this.phase,cycles:this.cycles,progress:Math.min(1,this.progress),distance:this.camera.distance,error:this.error,paused:this.settings.paused};}
}
