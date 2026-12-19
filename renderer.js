import {readyGarden,releaseGarden} from './growth-pass.js?v=3946676ab150';
import {growing,followsStructure} from './growth-model.js?v=3946676ab150';
import {prepareGrowth,prepareGrowthAsync} from './growth-material.js?v=3946676ab150';
import {Colony,flowing} from './colony.js?v=3946676ab150';
import {profileActive} from './phrase-shell.js?v=3946676ab150';
import {CooperativePreview} from './cooperative-preview.js?v=3946676ab150';
import {SceneRadiance} from './scene-radiance.js?v=3946676ab150';
import {stillRasterSize,resolveStillRaster} from './still-antialias.js?v=3946676ab150';
import {deckCanvasIsFloat,enableDeckPrecision,readFloatCanvasBytes} from './playground-deck-buffer.js?v=3946676ab150';
import {applyParameterRoutes,colonyKeys,sceneSignal} from './parameter-routing.js?v=3946676ab150';
import {sampleImageGraph} from './image-graph.js?v=3946676ab150';
import {ImageGraphGPU} from './image-graph-gpu.js?v=3946676ab150';
import {surfaceDecorationActive,surfaceWebStrength,surfaceWebAnchorCount} from './surface-web-model.js?v=3946676ab150';
import {botanicalMotion,hasBotanicalGrowth} from './botanical-model.js?v=3946676ab150';
import {PaletteFinishPass} from './finish-palette.js?v=3946676ab150';
import {Dynamics,disposeDynamics} from './dynamics.js?v=3946676ab150';
import {motionPeriod} from './animation-clock.js?v=3946676ab150';
import {animationPhase} from './animation-clock.js?v=3946676ab150';
import {WARP_TRACK_KEYS} from './warp-map.js?v=3946676ab150';
import {ScanlinePass} from './finish-scanlines.js?v=3946676ab150';
import {FilamentPass} from './filament-renderer.js?v=3946676ab150';
import {VeilTransition} from './veil-transition.js?v=3946676ab150';
import {BodySamples} from './body-samples.js?v=3946676ab150';
import {BodyComposite} from './body-composite.js?v=3946676ab150';
import {cloudBody,grainMix,grainFrame} from './body-layers.js?v=3946676ab150';
import {spatialDeformationVariant} from './spatial-deformation.js?v=3946676ab150';
import {hasOtherSolidForces} from './solid-forces.js?v=3946676ab150';
import {lightRigProfile,analyticShape,sampleFrame,independentFanMode,Renderer as SolidRenderer} from './solid-renderer.js?v=3946676ab150';
import {ParticleRenderer} from './particle-renderer.js?v=3946676ab150';
import {mediumAmount,mediumSource} from './particle-medium.js?v=3946676ab150';
import {prepareFinishPrograms,disposeFinishPrograms,FinishingPass,GlyphPass,DetailPass,OpticalPass,FeedbackPass,FocusPass,FINISH_DEFAULTS,luminousPrintEnabled,normalizeFinishOrder,finishingOff,finishingSource} from './finishing.js?v=3946676ab150';
export {fieldAt,sampleFrame} from './solid-renderer.js?v=3946676ab150';
function printPreviewOptions(s,o){
 return o.preview&&s.bgMode==='transparent'&&!finishingOff(s,o)&&s.finishFeedback&&s.finishFeedbackMix>0&&luminousPrintEnabled(s)?{...o,alphaPreview:true}:o;
}
const solidBody=s=>({...s,engine:'solid',pLiving:0});
const focusOptions={layers:true,focusDepthOnly:true,preview:true,quality:'fast',trackTiming:false,deferCompletion:true,keepCanvas:true};
const depthEffectsEnabled=s=>s.focusBlur>0||s.pSelfShadow>0;
export function routedScene(state,timelinePhase=0){
 // Fluoddity keys are baked first: now for the frame, at the delayed instant
 // for a link that reads the simulation late.
 const keyed=colonyKeys(state,animationPhase(state,timelinePhase));
 return applyParameterRoutes(keyed,lagMs=>{
  const offset=lagMs*(state.speed??1)*Math.PI*2/(1000*Math.max(.001,state.duration||12));
  const phase=animationPhase(state,timelinePhase-offset);
  return grainFrame(lagMs?colonyKeys(state,phase):keyed,phase,sampleFrame);
 });
}
const filamentCoatings=['cellPearl','thinFilm','iridescence','growthAmount','textureWrinkles','textureFolds','textureWear','textureRipples'];
const gardenFrame=(s,p)=>growing(s)&&Object.keys(s.motions||{}).some(k=>k.startsWith('bio')&&s.motions[k]?.enabled)?sampleFrame(s,animationPhase(s,p||0)):s;
const focusFrame=(s,p)=>s.pSelfShadow>0||s.motions?.pSelfShadow?.enabled||s.motions?.focusBlur?.enabled||s.motions?.focusDepth?.enabled||s.motions?.focusTilt?.enabled?sampleFrame(s,p):s;
// A scene owns a clock, a simulation and a shared graphics context.
// Prefer the discrete GPU. Retry a refused context with the browser's GPU
// selection, preserving the alpha and readback contract for every deck.
const contextOptions=Object.freeze({alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
export function studioContext(canvas){
 return canvas.getContext('webgl2',contextOptions)||canvas.getContext('webgl2',{...contextOptions,powerPreference:'default'});
}
export class Renderer{
 constructor(canvas){this.dynamics=new Dynamics(sampleFrame);this.liveDynamics=new Dynamics(sampleFrame,true);this.canvas=canvas;this.context=studioContext(canvas);if(!this.context)throw Error('WebGL 2 non disponibile.');this.frameTimer=this.context.getExtension('EXT_disjoint_timer_query_webgl2');this.frameQueries=[];this.frameGpuSample=0;this.frameGpuMs=null;}
 needsCooperative(s,p,o={}){
  if(growing(s)||flowing(s)||o.cooperative===false)return false;const phase=animationPhase(s,p||0);if(this.veilFrame(s,phase)!==s)return false;const plan=this.layerPlan(s,phase),surface=plan?.surface||(!plan?this.endpoint(s,phase):null);
  return !!surface&&surface.engine!=='particles'&&!(surface.pLiving>0)&&independentFanMode(surface)&&this.select(surface).canUseImplicit(surface,o);
 }
 cooperative(){return this.cooperativePreview??=new CooperativePreview(this,canvas=>{
  const worker=new Renderer(canvas);
  if(deckCanvasIsFloat(this.canvas))enableDeckPrecision(worker.gl);
  return worker;
 });}
 cancelCooperative(){this.cooperativePreview?.cancel();}
 async stopCooperative(){await this.cooperativePreview?.stop();}
 resetLiveDynamics(){this.cancelCooperative();this.cooperativePreview?.worker.resetLiveDynamics();this.feedbackFinishing?.release();this.liveDynamics.reset();this.lastPreviewDynamicsFrame=null;}
 get dynamicsFrame(){return this.lastPreviewDynamicsFrame;}
 get reducedBotanicalDetail(){return this.kind==='particles'&&this.impl.botanicalPreview&&this.impl.surfaceWeb?.botanical?.stride>1;}
 physicalState(s,seconds,o={},async=false){if(o.dynamicsFrame)return async?Promise.resolve({...s,_dynamics:o.dynamicsFrame}):{...s,_dynamics:o.dynamicsFrame};const simulation=o.liveDynamics?this.liveDynamics:this.dynamics;
  if(async)return simulation.stateAsync(s,seconds,o);
  // A missed display interval at high playback speed can exceed 16 ticks.
  // Finish the requested live pose before falling back to an older family.
  // Keep the 1/120 s integration step and bound catch-up work per call.
  return simulation.state(s,seconds,o.liveDynamics&&o.retainFields?48:16);
 }
 veilFrame(s,phase){
  if(s.pLiving===4||(!s.veilAmount&&!s.motions?.veilAmount?.enabled))return s;
  const amount=s.motions?.veilAmount?.enabled?sampleFrame(s,phase).veilAmount:s.veilAmount;
  if(!(amount>0))return s;
  const cloud=cloudBody(s),kind=cloud?s.pLiving||4:0;
  const motions=s.motions?.pVeilMorph?.enabled?{...s.motions,pVeilMorph:{...s.motions.pVeilMorph,enabled:false}}:s.motions;
  return {...s,motions,_veilSource:s,_veilPhase:phase/(Math.PI*2),pFilm:cloud?s.pFilm:s.thinFilm,pLiving:4,pLivingBlend:1,pVeilFromForm:1,pVeilMorph:amount,pVeilSourceKind:kind};
 }
 veilNeedsBody(s,p){
  if(!s._veilSource||s.pVeilSourceKind!==0)return false;
  const frame=sampleFrame(s,p);
  return frame.pVeilMorph<1||frame.pVeilMemory>0;
 }
 veilSourceOptions(s,p,o){
  // Project the same sampled field used by grains. No CPU isosurface extraction
  // is needed on a live transform, even when its source is animated.
  if(s.pLiving!==4)return o;
  const projectBody=this.veilNeedsBody(s,p);
  const volume=mediumAmount(sampleFrame(s,p))>0,fromBody=volume&&s.pVolumeSource===1;
  const fromSeeds=volume&&s.pVolumeSource===2&&s.pVeilSourceKind===0;
  if(!projectBody&&!fromBody&&!fromSeeds)return o;
  const source=solidBody(s._veilSource||s),renderer=this.select(source);
  if(!renderer.prepareBodyField(source,p))return null;
  const field=renderer.bodyField(source,p,o);
  let attachment;
  if(fromSeeds){
   this.bodySamples??=new BodySamples(this.gl);
   if(!this.bodySamples.ready())return null;
   attachment=this.bodySamples.update(field,grainFrame(source,p,sampleFrame),o);
  }
  return {...o,...(projectBody?{veilField:field}:{}),...(volume?{volumeLayer:{field,attachment,ortho:true}}:{})};
 }
 sourceState(s){return s._veilSource||{...s,pLiving:s.pVeilSourceKind===4?0:s.pVeilSourceKind||0,engine:s.pVeilSourceKind>0?'particles':'solid'};}
 endpoint(s,p=0){return s.pLiving===4&&s.pVeilFromForm&&sampleFrame(s,p).pVeilMorph<=0?this.sourceState(s):s;}
 select(s){
  // The veil transition draws its source and its veil each frame. They
  // specialize different programs and must not invalidate each other.
  const kind=(s?.engine==='particles'||s?.pLiving>0)?'particles':'solid';
  const slot=s?.pLiving===4&&s._veilSource?'veil':kind;
  if(this.slot!==slot){this.implementations??={};if(this.impl)this.implementations[this.slot]=this.impl;this.context.bindVertexArray(null);this.context.bindFramebuffer(this.context.FRAMEBUFFER,null);this.context.disable(this.context.BLEND);this.slot=slot;this.impl=this.implementations[slot]||(kind==='particles'?new ParticleRenderer(this.canvas):new SolidRenderer(this.canvas));this.kind=kind;}if(kind==='solid'){const g=this.context;g.bindVertexArray(null);g.bindBuffer(g.ARRAY_BUFFER,this.impl.buffer);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.disableVertexAttribArray(1);g.disableVertexAttribArray(2);g.disableVertexAttribArray(3);g.disable(g.DEPTH_TEST);g.disable(g.BLEND);}return this.impl;}
 get gl(){return this.context;}get maxSize(){return Math.min(4096,this.context.getParameter(this.context.MAX_TEXTURE_SIZE));}
 get recoveryExtension(){return this.context.getExtension('WEBGL_lose_context');}
 get completionSync(){return this.cooperativePreview?.busy||this.impl?.completionSync;}get completedFrames(){return this.impl?.completedFrames||0;}
 get gpuSample(){return this.frameGpuSample;}get gpuMilliseconds(){return this.frameGpuMs;}get timerExtension(){return this.frameTimer;}get bakeUploads(){return this.impl?.bakeUploads||0;}
 // A gallery can borrow the linked programs without rewinding the live field.
 borrowForGallery(){
  const live=this.ultra,stamp=this.canvas.dataset.ultraTick;
  const field=this.galleryField??=new Colony(this);
  this.ultra=field;field.activate();
  return ()=>{
   this.ultra=live;live?.activate();
   if(stamp==null)delete this.canvas.dataset.ultraTick;else this.canvas.dataset.ultraTick=stamp;
  };
 }
 closeGallery(){
  this.galleryField?.dispose();this.galleryField=null;
 }
 prepareColonyField(s,plan){
  if(!flowing(s)||!this.ultra?.frame)return;
  if(growing(s)||hasBotanicalGrowth(s)||plan?.surface?._colonySurface||plan?.grains||s.filLength>0||s.pLiving||s.pVolumeContinuity>0||s.motions?.pVolumeContinuity?.enabled){
   this.ultra.warpTexture();
   if(plan?.surface?._colonySurface){
    const c=this.ultra,d=c.frame;
    plan.surface._colonyRevision=[c.key,c.step,c.tick,d.n,d.mix,d.bind,d.turn,d.fit,d.back].join('/');
   }
  }
 }
 layerPlan(s,p,options){
  const plan=this.basePlan(s,p,options);
  if(plan?.surface&&plan.grains&&(surfaceDecorationActive(plan.frame||s)||botanicalMotion(s))){
   const f=plan.frame||sampleFrame(s,p);
   plan.layerOpacity=(plan.layerOpacity??1-plan.mix)*(f.bioSupport??1);
  }
  // An isolated glass surface can use the same full-resolution depth
  // attachment as a composite. Keep it when the last grains fade rather
  // than linking a second, smaller camera-depth shader in the middle of
  // a performance. Shade filaments after the focused carrier, as in the
  // separate depth pass. Implicit surfaces retain their own depth.
  if(options?.reuseLivePlan&&options.preview&&options.liveDynamics&&
     !plan?.grains&&(!plan||plan.surface)&&s.engine==='solid'&&!s.pLiving&&
     s.renderVersion>=2&&!flowing(s)&&!options.volumePreview){
   const focus=focusFrame(s,p),surface=plan?.surface||s;
   if(depthEffectsEnabled(focus)&&
      !this.select(surface).canUseImplicit(surface,options)){
    return {...plan,surface,focusLayer:focus};
   }
  }
  return plan;
 }
 basePlan(s,p,options){
  this.ultraBody=null;
  if(s.pLiving===4)return null;
  if(!flowing(s)&&s.sceneGrains===undefined&&!s.motions?.sceneGrains?.enabled&&!mediumAmount(s)&&!s.motions?.pVolumeContinuity?.enabled&&!surfaceDecorationActive(s)&&!botanicalMotion(s)&&!['structWeaveNodes','structWeaveMembrane','structWeaveCradle'].some(k=>s.motions?.[k]?.enabled))return null;
  const frame=grainFrame(s,p,sampleFrame),mix=grainMix(frame),cloud=cloudBody(s);
  const volume=mediumAmount(frame),source=volume?mediumSource(frame):null;
  // Grain the exact optical intersections for films thinner than a voxel.
  // Never create a second solid or sample the empty volume between sheets.
  // A sparse point reconstruction loses both sides of an optical sheet.
  // Advect its native field instead; use the existing surface/grain composite.
  const optical=flowing(s)&&!cloud&&!s.pLiving&&!botanicalMotion(s)&&
    (s.sceneGrains==null&&s.engine==='solid'||frame.thinShell>=.999||frame.structWeave>0||frame.structFan>0||frame.pCount===0||
     frame.growthAmount>0||s.motions?.growthAmount?.enabled||frame.filLength>0||frame.transparency>0);
  if(optical)s={...s,_colonySurface:true};
  if(flowing(s)&&!cloud&&!optical){
   const body=solidBody(s),grains={...s,engine:'particles',grainSource:'body',pLiving:s.pLiving||0,pFilm:s.thinFilm||s.pFilm,_sceneMedium:!!volume};
   // Same moving samples for the skin, the points and the participating medium.
   grains._cloudSurfaceMix=1-mix;grains._cloudSurfaceActive=true;
   return {body,grains,attach:true,mix,frame};
  }
  if(!cloud&&!volume&&!frame.grainDispersal&&!s.motions?.grainDispersal?.enabled&&
     (frame.thinShell>=.999||frame.structWeave>0||frame.growthExtrusion>0||frame.growthAmount>0||s.motions?.growthAmount?.enabled||
      frame.pCount===0||frame.finishFeedback&&frame.finishFeedbackMix>0)){
   // No surface coverage kernel when the grain contribution stays zero.
   // Crossing through clear air must not recompile the entire glass pass.
   // Animated grains reserve coverage even on their exact zero frame.
   const surface={...solidBody(s),_grainIntersections:mix>0||!!s.motions?.sceneGrains?.enabled};
   if(!surfaceDecorationActive(frame))return {surface,mix,frame};
   return {surface,grains:{...s,engine:'particles',grainSource:'body',pLiving:0,_surfaceWebOnly:true},attach:true,mix,frame,layerOpacity:1};
  }
  // An explicit body source samples the editable SDF without moving the
  // independent grains to its surface or changing their projection.
  if(cloud&&source==='body')return {body:solidBody(s),grains:{...s,engine:'particles',_cloudSurfaceMix:1-mix,_cloudSurfaceActive:true,_sceneMedium:true},fieldOnly:true,mix,frame};
  if(mix>=1&&cloud&&s.engine==='particles'&&!s.motions?.sceneGrains?.enabled)return null;
  if(cloud)return {grains:{...s,engine:'particles',grainSource:'cloud',_cloudSurfaceMix:1-mix,_cloudSurfaceActive:true},mix};
  const surface=solidBody(s);
  const grains={...s,engine:'particles',grainSource:cloud?'cloud':'body',pLiving:cloud?s.pLiving:0};
  if(volume)grains._sceneMedium=true;
  if(frame.bioTrails||s.motions?.bioTrails?.enabled)grains._siteTrailOpacity=frame.pTrailOpacity;
  if(!cloud)grains.pFilm=s.thinFilm;
  if(!optical&&!cloud&&(frame.grainDispersal>0||s.motions?.grainDispersal?.enabled)){
   return {body:surface,grains:{...grains,grainSource:'body',_cloudSurfaceMix:1-mix,_cloudSurfaceActive:true},attach:true,mix,frame};
  }
  if(mix>=1&&cloud)return {grains,mix};
  if(mix<=0&&!volume&&!surfaceDecorationActive(frame))return {surface,mix};
  if(mix<=0&&!volume)return {surface,grains:{...grains,_surfaceWebOnly:true},attach:true,mix,frame};
  // Scale layer strengths after sampling the animation and before drawing.
  for(const k of ['pOpacity','pTrailOpacity','pLinks','pSkin','pThreadOpacity','pShadow','pCaustic'])
   grains[k]=frame[k]*mix;
  if(mix>=1&&!this.needsFilaments(surface,p)&&!s.motions?.sceneGrains?.enabled)return {body:surface,grains,attach:true,mix,frame};
  const fieldOnly=!!volume&&mix<=0&&source!=='grains'&&!surfaceDecorationActive(frame);
  if(fieldOnly)grains.pCount=0;
  // At the fully volumetric endpoint the body supplies only distance. No
  // colour/depth surface pass (or transparent full-screen layer) is needed.
  if((volume>=1||options?.volumePreview&&options.preview&&fieldOnly&&volume>=.9)&&!this.needsFilaments(surface,p))return {body:surface,grains,attach:true,fieldOnly,mix,frame};
  return {surface,grains,attach:!cloud,fieldOnly,mix,frame,layerOpacity:(1-mix)*(1-volume)};
 }
 layerOptions(plan,o){
  return plan.focusLayer||plan.grains&&plan.surface?{...o,layers:true,bodyField:plan.attach}:o;
 }
 prepareLayers(plan,p,o){
  const so=this.layerOptions(plan,o);
  let surfaceReady=true;
  if(plan.surface){
   surfaceReady=this.select(plan.surface).prepare(plan.surface,p,so);
   surfaceReady=this.prepareFilaments(plan.surface,p)&&surfaceReady;
  }else if(plan.body){
   surfaceReady=this.select(plan.body).prepareBodyField(plan.body,p);
   surfaceReady=this.prepareFilaments(plan.body,p)&&surfaceReady;
  }
  if(plan.attach&&!plan.fieldOnly){this.bodySamples??=new BodySamples(this.gl);surfaceReady=this.bodySamples.ready()&&surfaceReady;
   if(surfaceDecorationActive(plan.frame)){this.webSamples??=new BodySamples(this.gl,this.bodySamples);surfaceReady=this.webSamples.ready()&&surfaceReady;}}
  const grainsReady=!plan.grains||this.select(plan.grains).prepare(plan.grains,p,{...o,plannedAttachment:plan.attach&&!plan.fieldOnly,
   grainPlan:o.reuseLivePlan&&o.preview&&o.liveDynamics?plan:null});
  return surfaceReady&&grainsReady;
 }
 async prepareLayersAsync(plan,p,o){
  if(o.cancelled?.())return false;
  // Submit every independent shader link before waiting on any one of them.
  if(this.prepareLayers(plan,p,o))return true;
  const so=this.layerOptions(plan,o);
  if(plan.surface){
   if(!await this.select(plan.surface).prepareAsync(plan.surface,p,so))return false;
   this.prepareFilaments(plan.surface,p);
   if(this.needsFilaments(plan.surface,p)&&!await this.filamentPass.prepareAsync(o))return false;
  }else if(plan.body){
   this.prepareFilaments(plan.body,p);
   if(this.needsFilaments(plan.body,p)&&!await this.filamentPass.prepareAsync(o))return false;
  }
  if(plan.body&&plan.fieldOnly){
   while(!this.select(plan.body).prepareBodyField(plan.body,p)){
    if(o.cancelled?.()||this.gl.isContextLost())return false;
    await new Promise(resolve=>setTimeout(resolve,12));
   }
  }
  if(plan.attach&&!plan.fieldOnly){
   this.bodySamples??=new BodySamples(this.gl);
   if(surfaceDecorationActive(plan.frame))this.webSamples??=new BodySamples(this.gl,this.bodySamples);
   while(!this.bodySamples.ready()||(this.webSamples&&!this.webSamples.ready())||(plan.body&&!this.select(plan.body).prepareBodyField(plan.body,p))){
    if(o.cancelled?.()||this.gl.isContextLost())return false;
    await new Promise(resolve=>setTimeout(resolve,12));
   }
  }
  return !plan.grains||this.select(plan.grains).prepareAsync(plan.grains,p,{...o,plannedAttachment:plan.attach&&!plan.fieldOnly});
 }
 grainOptions(plan,p,o){
  if(!plan.body)return o;
  const solid=this.select(plan.body);
  return {...o,studioLayer:this.bodyAttachments(solid,plan.body,plan,p,o)};
 }
 bodyAttachments(solid,source,plan,p,o){
  if(plan.fieldOnly)return {field:solid.bodyField(source,p,o),ortho:!cloudBody(plan.grains)};
  const active=this.webSamples&&surfaceDecorationActive(plan.frame),restSource=o.webRest||source;
  const restKey=active?solid.webReferenceKey(restSource):null;
  let webRestAttachment;
  if(restKey){
   if(this.webRestKey!==restKey){
    this.webRestSamples??=new BodySamples(this.gl,this.bodySamples);this.webRestSamples.ready();
    const rest=solid.bodyField(restSource,0,o);
    this.webRestAttachment=this.webRestSamples.update(rest,{pFill:0,pCloudCore:0},o);
    this.webRestKey=restKey;
   }
   webRestAttachment=this.webRestAttachment;
  }
  const field=solid.bodyField(source,p,o),surfaceOnly=plan.grains._surfaceWebOnly||plan.frame.pFill===0;
  // Only bound roots and web anchors read a fixed seed prefix. Keep a
  // complete lattice whenever independent grains, emitters, a colony or
  // a shadow pass could address other IDs.
  const f=plan.frame;
  const boundOnly=active&&o.preview&&!followsStructure(f)&&!f.pLiving&&
   !flowing(f)&&!f.ultra?.enabled&&!plan.grains._cloudSurfaceActive&&plan.grains.grainSource==='body'&&
   !f.pCaustic&&!f.pShadow&&!f.pSelfShadow;
  // Flow may keep a body volume warm at very low continuity. It reads
  // the distance field directly, never the seed texture. A zero mix alone
  // isn't sufficient: per-track automation could still feed every seed.
  const bodyOnly=boundOnly&&plan.grains._sceneMedium&&plan.mix===0&&mediumSource(plan.grains)==='body'&&
   ['pOpacity','pLinks','pTrailOpacity','pSkin','pThreadOpacity','pSelfShadow','pShadow','pCaustic'].every(k=>
    plan.grains[k]===0&&!plan.grains.motions?.[k]?.enabled);
  // SurfaceWeb.botanicalRoots samples only the first 0–12 anchor IDs.
  // Each flower, leaf and branch then reads that small texture. Even with
  // a second root reader (GrowthPass, 24 sites) the union fits in 24.
  const plant=boundOnly&&hasBotanicalGrowth(f);
  const webCount=boundOnly&&!plant&&(plan.grains._surfaceWebOnly||bodyOnly)&&surfaceWebStrength(f)>0?
   (f.motions?.structDensity?.enabled?650:surfaceWebAnchorCount(f)):0;
  const rootsOnly=webCount>0||boundOnly&&!surfaceWebStrength(f)&&(plant?
   plan.grains._surfaceWebOnly||bodyOnly:
   growing(f)&&(plan.grains._surfaceWebOnly||plan.mix===0&&mediumSource(plan.grains)==='body'));
  const webAttachment=active?this.webSamples.update(field,{...plan.frame,pFill:0,pCloudCore:0},o,rootsOnly,webCount):null;
  const attachment=webAttachment&&(surfaceOnly||rootsOnly)?webAttachment:this.bodySamples.update(field,plan.frame,o);
  if(plan.frame.ultra?.enabled&&plan.frame.ultra.bind>0)this.ultraBody=attachment;
  return {field,attachment,webAttachment,webRestAttachment};
 }
 compositeFrame(plan,p,w,h,o){
  const surface=finishingSource(plan.surface,o),solid=this.select(surface);
  const attachments=plan.attach?this.bodyAttachments(solid,surface,plan,p,o):{};
  this.select(surface);
  this.bodyComposite??=new BodyComposite(this.gl);
  const layers=this.bodyComposite.target(w,h);
  return {surface,solid,layers,studioLayer:{color:layers.color,depth:layers.depth,...attachments,grainMix:plan.mix}};
 }
 drawGrains(plan,frame,p,w,h,o,async=false){
  // Let the driver finish the first solid pipeline before any dependent FBO probes.
  o.beforeRead?.(this.gl,'surface');
  const {surface,solid,studioLayer}=frame;
  const focus=focusFrame(surface,p);
  if(o.preview&&focus.focusBlur>0&&!focus.pSelfShadow&&surface.renderVersion>=2&&!solid.canUseImplicit(surface,o)){
   studioLayer.color=this.focusPass.draw(focus,w,h,frame.layers.depth,-1,frame.layers.color);
  }else if(depthEffectsEnabled(focus)){
   const g=this.gl;g.bindFramebuffer(g.READ_FRAMEBUFFER,frame.layers.framebuffer);g.readBuffer(g.COLOR_ATTACHMENT0);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null);g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT,g.NEAREST);g.bindFramebuffer(g.FRAMEBUFFER,null);
   // The layered preview already has packed depth at output resolution.
   // Alpha records geometric coverage even when the surface is translucent.
   if(o.preview&&surface.renderVersion>=2&&!solid.canUseImplicit(surface,o))
    this.focusPass.draw(focusFrame(surface,p),w,h,frame.layers.depth,-1);
   else this.applyFocus(surface,p,w,h,null,{...o,beforeFilaments:true});
   frame.layers.captureColor();
  }
  const ok=this.select(plan.grains).draw(finishingSource(plan.grains,o),p,w,h,{...o,studioLayer});
  if(ok&&this.needsFilaments(surface,p)){
   return this.filamentPass[async?'drawAsync':'draw']({...sampleFrame(surface,p),filCore:(surface.filCore??1)*(1-plan.mix)},p,w,h,solid,o);
  }
  return ok;
 }
 drawLayers(plan,p,w,h,o){
  if(!plan.surface){
   const options=this.grainOptions(plan,p,o);
   const ok=this.select(plan.grains).draw(finishingSource(plan.grains,o),p,w,h,options);
   return ok&&this.drawBodyFilaments(plan,p,w,h,o);
  }
  if(!plan.grains){
   if(plan.focusLayer){
    const surface=finishingSource(plan.surface,o),solid=this.select(surface);
    this.bodyComposite??=new BodyComposite(this.gl);
    const layers=this.bodyComposite.target(w,h);
    const hairs=this.needsFilaments(surface,p);
    if(hairs)this.filamentPass.prepareTargets(w,h,o);
    if(!solid.draw(surface,p,w,h,{...o,layers}))return false;
    this.focusPass.draw(plan.focusLayer,w,h,layers.depth,-1,layers.color,true);
    if(!hairs)return true;
    const pose=sampleFrame(surface,p);
    this.filamentVariant(pose);
    return this.filamentPass.draw(pose,p,w,h,solid,o);
   }
   const surface=finishingSource(plan.surface,o),ok=this.select(surface).draw(surface,p,w,h,o);
   if(ok)this.filaments(surface,p,w,h,o);
   return ok;
  }
  // Validate the particle targets before the solid pass submits its first
  // draw. Checking an FBO after that draw can synchronously wait for a
  // full driver pipeline warm-up on the editor's animation thread.
  const particles=this.select(plan.grains);
  particles.resize(w,h);
  if(mediumAmount(plan.frame)>0&&plan.frame.pVolumeDensity!==0)particles.medium?.prepareTargets(plan.frame,w,h,o);
  if(this.needsFilaments(plan.surface,p))this.filamentPass.prepareTargets(w,h,o);
  const frame=this.compositeFrame(plan,p,w,h,o);
  return frame.solid.draw(frame.surface,p,w,h,{...o,layers:frame.layers,layerOpacity:plan.layerOpacity??1-plan.mix})&&this.drawGrains(plan,frame,p,w,h,o);
 }
 drawBodyFilaments(plan,p,w,h,o,async=false){
  if(!plan.body||!this.needsFilaments(plan.body,p))return true;
  const source=finishingSource(plan.body,o),solid=this.select(plan.body);
  // The axis pass moves the roots with the same organism field. The density
  // surface already provides the core, so do not paint another one.
  return this.filamentPass[async?'drawAsync':'draw']({...sampleFrame(source,p),filCore:0},p,w,h,solid,o);
 }
 async drawLayerExport(plan,method,p,w,h,o){
  if(!(plan.surface&&plan.grains)){
   const frame=finishingSource(plan.surface||plan.grains,o);
   const options=this.grainOptions(plan,p,o);
   const ok=await this.select(frame)[method](frame,p,w,h,options);
   if(plan.body)return ok&&await this.drawBodyFilaments(plan,p,w,h,o,true);
   return ok&&(!plan.surface||await this.filaments(frame,p,w,h,o,true));
  }
  const inner={...o,trackTiming:false,deferCompletion:true};
  const samples=method==='drawAccumulated'?o.samples||16:1;
  const frame=this.compositeFrame(plan,p,w,h,inner),layerOpacity=plan.layerOpacity??(plan.surface?._grainIntersections?1:1-plan.mix);
  if(samples===1||plan.mix>=1||plan.surface.renderVersion<2)
   return await frame.solid.drawTiled(frame.surface,p,w,h,{...inner,layers:frame.layers,layerOpacity})&&await this.drawGrains(plan,frame,p,w,h,inner,true);
  if(!await frame.solid.drawTiled(frame.surface,p,w,h,{...inner,layers:frame.layers,layerOpacity,deferCompletion:false}))return false;
  this.gl.bindFramebuffer(this.gl.FRAMEBUFFER,null);
  if(!await frame.solid.drawAccumulated(frame.surface,p,w,h,{...o,layerOpacity,samples,progress:f=>o.progress?.(f*.92)}))return false;
  frame.layers.captureColor();
  return this.drawGrains(plan,frame,p,w,h,inner,true);
 }
 focusBody(s,p,plan=this.layerPlan(s,p)){
  if(!depthEffectsEnabled(focusFrame(s,p)))return null;
  const source=plan?plan.surface:this.endpoint(s,p);
  if(!source||source.engine==='particles'||source.pLiving>0)return null;
  return {...source,renderVersion:2};
 }
 prepareFocus(s,p,o,async=false,plan=this.layerPlan(s,p)){
  const source=this.focusBody(s,p,plan);
  if(!source)return true;
  this.focusPass??=new FocusPass(this.gl);
  if(plan?.focusLayer||o.preview&&plan?.grains&&plan.surface?.renderVersion>=2||this.select(source).canUseImplicit(source,o))return true;
  return this.select(source)[async?'prepareAsync':'prepare'](source,p,{...focusOptions,cancelled:o?.cancelled});
 }
 applyFocus(s,p,w,h,plan,o={}){
  if(plan?.focusLayer)return;
  const source=this.focusBody(s,p,plan);if(!source)return;
  if(!o.beforeFilaments&&(plan?.grains||this.needsFilaments(source,p)))return;
  const renderer=this.select(source),exact=renderer.exactDepth;
  const frame=focusFrame(s,p);
  if(renderer.canUseImplicit(source,o)&&exact?.width===w&&exact?.height===h){this.focusPass.draw(frame,w,h,exact.texture,true);return true;}
  const solid=this.select(source),scale=Math.min(.6,800/Math.max(w,h)),width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
  this.focusDepthTarget??=new BodyComposite(this.gl);const layers=this.focusDepthTarget.target(width,height);
  solid.draw(source,p,width,height,{...focusOptions,layers});
  this.focusPass.draw(frame,w,h,layers.depth);
  return true;
 }
 prepareImageGraph(s,o){
  const bounce=s.lightBounce>0||s.motions?.lightBounce?.enabled||o.warmRadiance;
  if(bounce)this.radiance??=new SceneRadiance(this.gl,true);
  const graph=!finishingOff(s,o)&&s.imageGraph?.enabled&&s.imageGraph.output!=='scene';
  if(graph)this.imageGraphPass??=new ImageGraphGPU(this.gl,{defer:true});
  return (!bounce||this.radiance.ready())&&(!graph||this.imageGraphPass.ready());
 }
 // Activate the surface pipeline off screen. This keeps the current volume
 // on the canvas until the first material pass actually completes on the GPU.
 primeVolumeSurface(s,p,o){
  if(!o?.preview||o.volumePreview||this.completionSync)return false;
  s=routedScene(s,p);p=animationPhase(s,p);
  const plan=this.layerPlan(s,p);
  if(!plan?.surface||!plan.fieldOnly||!plan.grains||plan.layerOpacity>.101)return false;
  const surface=finishingSource(plan.surface,o),solid=this.select(surface);
  this.bodyComposite??=new BodyComposite(this.gl);
  const layers=this.bodyComposite.target(8,8),g=this.gl;
  try{
   return solid.draw(surface,p,8,8,{...o,keepCanvas:true,trackTiming:false,layers,layerOpacity:plan.layerOpacity});
  }finally{g.bindFramebuffer(g.FRAMEBUFFER,null);}
 }
 prepare(s,p,o={}){
  this.preparedLive=null;
  const source=s,timeline=p;
  s=routedScene(s,p);
  const routed=s;
  // Start independent programs together. Only the draw needs the finished mesh.
  const gardenReady=readyGarden(this.gl,gardenFrame(s,p),false,o.gardenChanged,o.standIn,o.retainFields);
  if(flowing(s))this.ultra??=new Colony(this);
  if(this.needsCooperative(s,p,o))return this.cooperative().prepare(s,p,o);
  p=animationPhase(s,p||0);s=this.physicalState(s,p*motionPeriod(s)/(Math.PI*2),o);
  if(!s)return false;
  s=this.veilFrame(s,p);
  const graphReady=this.prepareImageGraph(s,o),plan=this.layerPlan(s,p,o);
  const focusReady=this.prepareFocus(s,p,o,false,plan)&&graphReady;
  if(plan){
   const ready=this.prepareLayers(plan,p,o)&&focusReady&&gardenReady;
   // A live deck prepares and submits synchronously with a fresh options
   // object each frame. Reuse its exact sampled pose once, including the
   // physical grid and layer plan. Simulations that mutate the scene in
   // draw(), stereo and multi-frame callers retain independent sampling.
   if(ready&&o.reuseLivePlan&&o.preview&&o.liveDynamics&&!o.eye&&!flowing(s)&&printPreviewOptions(s,o)===o){
    this.preparedLive={source,timeline,options:o,routed,pose:s,phase:p,plan};
   }
   return ready;
  }
  if(!gardenReady)return false;
  s=this.endpoint(s,p);
  // A veil in transition draws the entire current source before the veil.
  // A new source family (for example cells) can still be linking while the
  // veil is already hot. Report the wait here so Flow keeps animating the
  // previous family, instead of rejecting each frame inside drawLayers.
  let baseReady=true;
  if(s.pLiving===4&&this.transitionAmount(s,p)<1){
   const base=this.sourceState(s),basePlan=this.layerPlan(base,p,o);
   baseReady=this.prepareFocus(base,p,o,false,basePlan);
   if(basePlan)baseReady=this.prepareLayers(basePlan,p,o)&&baseReady;
   else{
    baseReady=this.select(base).prepare(base,p,o)&&baseReady;
    baseReady=this.prepareFilaments(base,p)&&baseReady;
   }
  }
  if(this.veilNeedsBody(s,p)){
   const body=solidBody(s._veilSource);
   if(!this.select(body).prepareBodyField(body,p))return false;
  }
  if(s.pLiving===4&&s.pVolumeSource&&mediumAmount(s)){
   o=this.veilSourceOptions(s,p,o);if(!o)return false;
  }
  const ready=this.select(s).prepare(s,p,o),fil=this.prepareFilaments(s,p);
  return ready&&fil&&focusReady&&baseReady;
 }
 async prepareAsync(s,p,o={}){
  s=routedScene(s,p);
  // Submit both groups before polling. Shader compilation for the field
  // is independent of the surface, and may overlap its preparation.
  const garden=readyGarden(this.gl,gardenFrame(s,p),true);
  const colony=flowing(s)?(this.ultra??=new Colony(this)):null;
  if(colony&&s.growthAmount>0&&!await prepareGrowthAsync(s,o))return false;
  if(!await this.prepareScenePrograms(s,p,o))return false;
  if(!await garden)return false;
  return !colony||(!o.cancelled?.()&&await colony.prepare(o));
 }
 async prepareScenePrograms(s,p,o){
  if(o.preview&&this.needsCooperative(s,p,o))return this.cooperative().worker.prepareAsync(s,p,{...o,cooperative:false});
  p=animationPhase(s,p||0);s=await this.physicalState(s,p*motionPeriod(s)/(Math.PI*2),o,true);
  if(!s)return false;
  s=this.veilFrame(s,p);
  if(!this.prepareImageGraph(s,o)){
   while(!this.prepareImageGraph(s,o)){
    if(o.cancelled?.()||this.gl.isContextLost())return false;
    await new Promise(resolve=>setTimeout(resolve,8));
   }
  }
  if(!finishingOff(s,o)&&!await prepareFinishPrograms(this,this.activeFilters({...FINISH_DEFAULTS,...s}),o.cancelled))return false;
  if(!await this.prepareFocus(s,p,o,true))return false;
  const plan=this.layerPlan(s,p);if(plan)return this.prepareLayersAsync(plan,p,o);
  s=this.endpoint(s,p);
  if(s.pLiving===4&&this.transitionAmount(s,p)<1){
   const base=this.sourceState(s),basePlan=this.layerPlan(base,p);
   if(!await this.prepareFocus(base,p,o,true))return false;
   if(basePlan){
    if(!await this.prepareLayersAsync(basePlan,p,o))return false;
   }else{
    if(!await this.select(base).prepareAsync(base,p,o))return false;
    this.prepareFilaments(base,p);
    if(this.needsFilaments(base,p)&&!await this.filamentPass.prepareAsync(o))return false;
   }
  }
  if(this.veilNeedsBody(s,p)){
   const body=solidBody(s._veilSource);
   while(!this.select(body).prepareBodyField(body,p)){
    if(o.cancelled?.()||this.gl.isContextLost())return false;
    await new Promise(resolve=>setTimeout(resolve,12));
   }
  }
  if(s.pLiving===4&&s.pVolumeSource&&mediumAmount(s)){
   let options;
   while(!(options=this.veilSourceOptions(s,p,o))){
    if(o.cancelled?.()||this.gl.isContextLost())return false;
    await new Promise(resolve=>setTimeout(resolve,12));
   }
   o=options;
  }
  const ready=await this.select(s).prepareAsync(s,p,o);if(!ready)return false;
  this.prepareFilaments(s,p);return this.needsFilaments(s,p)?this.filamentPass.prepareAsync(o):true;
 }
 needsFilaments(s,p){
  s=this.endpoint(s,p);
  if(s.engine==='particles'||s.pLiving>0)return false;
  // Sampling the complete motion/light graph several times per image
  // is unnecessary when the filament length has no active automation.
  return (s.motions?.filLength?.enabled?sampleFrame(s,p):s).filLength>0;
 }
 // Look ahead only in the explicitly paused rehearsal. Reuse resident
 // contexts and caches. A real prepare() still owns simulation time,
 // framebuffer creation, shader validation and the first complete draw.
 linkJourney(s,p,o){
  if(!o.preview||!o.liveDynamics||!o.reuseLivePlan||o.cancelled?.())return;
  const solid=this.kind==='solid'?this.impl:this.implementations?.solid;
  const particles=this.slot==='particles'?this.impl:this.implementations?.particles;
  if(!solid?.parallelExtension&&!particles?.parallelExtension)return;
  s=routedScene(s,p);p=animationPhase(s,p||0);
  if(o.dynamicsFrame)s={...s,_dynamics:o.dynamicsFrame};
  else if(s.dynAmount>0)return;
  s=this.veilFrame(s,p);
  if(s.pLiving===4){
   if(this.transitionAmount(s,p)>=1)return;
   s=this.sourceState(s);
  }
  if(independentFanMode(s))return; // the cooperative worker owns its own context
  // layerPlan resets the attachment scratch slot and may ask for the
  // depth solver. Keep both local to this dry run, without calling select.
  const planner=Object.create(this);
  planner.select=()=>solid;
  const plan=solid?planner.layerPlan(s,p,o):planner.basePlan(s,p,o);
  const surface=plan?plan.surface||plan.body:s;
  let linked=false;
  if(solid&&surface&&surface.engine!=='particles'&&!surface.pLiving){
   linked=solid.linkJourneySurface(surface,p,plan?this.layerOptions(plan,o):o,!!plan?.body);
   if(this.filamentPass?.parallelExtension&&!this.filamentPass.spare&&this.needsFilaments(surface,p)){
    this.filamentVariant(sampleFrame(surface,p),true);
    linked||=!!this.filamentPass.spare;
   }
  }
  const grains=plan?plan.grains:s.engine==='particles'||s.pLiving>0?s:null;
  if(particles&&grains){
   linked=particles.linkJourneyFields(grains,p,{...o,plannedAttachment:plan?.attach&&!plan?.fieldOnly})||linked;
  }
  if(linked)this.gl.flush();
 }
 // Link the exact implicit and material variants for the focused card.
 // This does not select a new renderer, allocate targets or draw over the
 // editor. The implicit pass is promoted only if that card is opened.
 primeSurface(s,p=0){
  const renderer=this.implementations?.solid??(this.kind==='solid'?this.impl:null);
  const options={preview:true,quality:'fast',liveDynamics:true};
  if(!renderer?.parallelExtension||this.gl.isContextLost()||this.completionSync||
     independentFanMode(s)||s.pLiving===4)return false;
  const plan=this.layerPlan(s,p,options);
  const surface=plan?plan.surface:s;
  if(!surface||surface.engine==='particles'||!renderer.canUseImplicit(surface,options))return false;
  renderer.implicitPrograms(surface,options,true);
  this.gl.flush();
  return true;
 }
 primeBrush(s,phase){
  if(this.kind!=='solid'||this.gl.isContextLost()||spatialDeformationVariant(s))return;
  // Use the same intersection flags as the visible surface. In particular
  // a thin film is drawn with grain intersections even at zero grain mix.
  const plan=this.layerPlan(s,phase);
  const surface=plan?.surface||plan?.body||s;
  // A cooperative preview has its own WebGL context. Warming the previous
  // scene's program cache here would compile the same fan twice.
  if(this.cooperativePreview&&independentFanMode(surface)&&!plan?.body&&
     this.cooperativePreview.worker.impl?.implicitHit)
   return this.cooperativePreview.worker.primeBrush(s,phase);
  this.impl?.primeBrush?.(surface,phase);
  if(s.filLength&&this.filamentPass?.parallelExtension){
   const f=sampleFrame({...s,_spatialMotionRoute:true,fieldPattern:0},phase);
   this.filamentVariant(f,true);
  }
 }
 filamentVariant(s,primeOnly=false){
  const motion=spatialDeformationVariant(s);
  // A local drag alone does not require the path, obstacle and dynamics solvers.
  const rigid=!hasOtherSolidForces(s)&&!s.motions?.dynAmount?.enabled;
  const plain=filamentCoatings.every(key=>!s[key]&&!s.motions?.[key]?.enabled);
  // Identical supports get identical analytic strand roots and shadows in
  // the editor, live decks and exports. A deformed support needs its field.
  const ellipsoid=!profileActive(s)&&!s.loopAmount&&rigid&&!s.dynAmount&&!s.flowWarpAmount&&
   !motion&&analyticShape(s)&&plain;
  const spatial=motion||(!ellipsoid&&rigid?5:0);
  // D3D11 compiles the multi-target strand pass again at the first
  // draw. Keep a single coating-capable program in a prewarmed Flow bank.
  // At zero relief/film/pearl its material branches are gated by uniforms.
  const plainProgram=plain&&(ellipsoid||!this.liveFilamentFinish);
  const features=Number(rigid)+2*Number(plainProgram)+4*Number(!s.fractalAmount&&!s.motions?.fractalAmount?.enabled)+8*lightRigProfile(s);
  this.filamentPass?.switchPose(ellipsoid,spatial,features,primeOnly,!!(s.filWrap||s.motions?.filWrap?.enabled));
  return this.filamentPass??=new FilamentPass(this.gl,ellipsoid,spatial,features);
 }
 prepareFilaments(s,p){
  if(!this.needsFilaments(s,p))return true;
  const frame=sampleFrame(this.endpoint(s,p),p),pass=this.filamentVariant(frame);
  const ready=pass.prepare(!!(s.filWrap||s.motions?.filWrap?.enabled));
  // Match drawFrame's sampled root field, including analytic bodies with
  // a coating. Poll both compilations instead of linking during a live draw.
  const field=pass.ellipsoid||this.select(frame).prepareBodyField(frame,0,true);
  return ready&&field;
 }
 filaments(s,p,w,h,o,async=false){
  if(this.kind!=='solid'||!this.needsFilaments(s,p))return true;
  const pose=sampleFrame(s,p);
  this.applyFocus(s,p,w,h,null,{...o,beforeFilaments:true});
  this.filamentVariant(pose);
  const material=finishingSource(s,o);
  return this.filamentPass[async?'drawAsync':'draw'](material===s?pose:sampleFrame(material,p),p,w,h,this.impl,o);
 }
 activeFilters(values){return {palette:values.finishPalette&&values.finishPaletteMap>0,feedback:values.finishFeedback&&values.finishFeedbackMix>0,scan:values.finishScan&&values.finishScanMix>0,warp:values.finishWarp&&values.finishWarpMix>0,glass:values.finishGlass&&values.finishGlassMix>0,mosaic:values.finishMosaic&&values.finishMosaicMix>0,rgb:values.finishRgb&&values.finishRgbMix>0,edge:values.finishEdge&&values.finishEdgeMix>0,glyph:values.finishGlyph&&values.finishGlyphMix>0,glitch:values.finishGlitch&&values.finishGlitchMix>0&&values.finishGlitchCoverage>0&&(values.finishGlitchAmount>0||values.finishGlitchSplit>0)};}
 prepareFilter(kind){
  const constructors={palette:['paletteFinishing',PaletteFinishPass],mosaic:['finishing',FinishingPass],rgb:['finishing',FinishingPass],warp:['opticalFinishing',OpticalPass],glass:['opticalFinishing',OpticalPass],feedback:['feedbackFinishing',FeedbackPass],scan:['scanFinishing',ScanlinePass],glyph:['glyphFinishing',GlyphPass],edge:['detailFinishing',DetailPass],glitch:['detailFinishing',DetailPass]};
  const descriptor=constructors[kind];
  if(descriptor){const [key,Pass]=descriptor;this[key]??=new Pass(this.gl);}
 }
 finish(s,o={},phase=0,timeline=phase){
  this.lastImageGraphStats=null;

  const lit=s.motions?.lightBounce?.enabled?sampleFrame(s,phase):s;
  const bounce=lit.lightBounce>0;
  if(bounce){
   this.radiance??=new SceneRadiance(this.gl);
   this.radiance.draw(lit,this.canvas.width,this.canvas.height,o.preview&&!o.stillPreview);
  }
  if(finishingOff(s,o)){this.imageGraphPass?.release();this.feedbackFinishing?.release();this.paletteFinishing?.release();return bounce||!!s.ultra?.enabled;}
  const values={...FINISH_DEFAULTS,...s},order=normalizeFinishOrder(s.finishOrder),w=this.canvas.width,h=this.canvas.height;
  let graph;
  if(s.imageGraph?.enabled&&s.imageGraph.output!=='scene'){
   let frame;
   graph=sampleImageGraph(s.imageGraph,timeline,key=>sceneSignal(frame??=grainFrame(s,phase,sampleFrame),key));
   if(graph.output!=='scene'){
    const after=s.imageGraph.after,idx=order.indexOf(after);
    order.splice(after==='scene'?0:idx>=0?idx+1:order.length,0,'imageGraph');
   }
  }
  if(!graph?.nodes.length)this.imageGraphPass?.release();
  const animatedFilters=[...WARP_TRACK_KEYS,'finishRgbMix','finishPrintNegative','finishPaletteMap','finishPaletteScale','finishPaletteOffset','finishPaletteBlur'].filter(key=>s.motions?.[key]?.enabled);
  if(animatedFilters.length){const at=sampleFrame(s,phase);for(const key of animatedFilters)values[key]=at[key];}
  const active=this.activeFilters(values);
  if(!active.feedback)this.feedbackFinishing?.release();
  if(!active.palette)this.paletteFinishing?.release();
  let applied=bounce||!!s.ultra?.enabled;
  for(let i=0;i<order.length;i++){
   const kind=order[i];
   if(kind==='imageGraph'){
    this.imageGraphPass??=new ImageGraphGPU(this.gl);
    this.imageGraphPass.draw(graph,w,h,{phase:timeline,scenePass:true});
    this.lastImageGraphStats=this.imageGraphPass.stats;
    applied=true;continue;
   }
   if(!active[kind])continue;applied=true;this.prepareFilter(kind);
   if(kind==='palette'){this.paletteFinishing.draw(values,w,h);}
   else if(kind==='mosaic'||kind==='rgb'){
    // Preserve the legacy fused pass when the two active filters remain adjacent.
    const fused=kind==='mosaic'&&order[i+1]==='rgb'&&active.rgb;
    this.finishing.draw({...values,finishMosaic:kind==='mosaic',finishRgb:kind==='rgb'||fused},w,h);if(fused)i++;
   }else if(kind==='warp'||kind==='glass'){this.opticalFinishing.draw(values,w,h,phase,kind==='glass'?1:0);}
   else if(kind==='feedback'){this.feedbackFinishing.draw(values,w,h,luminousPrintEnabled(values)?timeline:phase,!o.preview||o.liveDynamics,o.feedbackDeltaSeconds,o.initialEcho);}
   else if(kind==='scan'){this.scanFinishing.draw(values,w,h,phase);}
   else if(kind==='glyph'){this.glyphFinishing.draw(values,w,h,phase);}
   else{this.detailFinishing.draw(values,w,h,phase,kind==='edge'?0:1,o.frameInterval);}
  }
  return applied;
 }

 // A newly prepared deck owns its canvas (preserveDrawingBuffer). Allow
 // its first GPU draw to retire before a filter queries WebGL state.
 finishPreview(s,o,p,timeline){
  if(o.deferDeckFinish&&!finishingOff(s,o)){
   o.deferDeckFinish(()=>this.finish(s,o,p,timeline));
  }else this.finish(s,o,p,timeline);
 }
 transitionAmount(s,p){if(s.pLiving!==4||!s.pVeilFromForm)return 1;const m=s._veilSource?s.pVeilMorph:sampleFrame(s,p).pVeilMorph/.12;return m<=0?0:m>=1?1:m*m*(3-2*m);}
 stereoCapture(eye,w,h){
  const g=this.gl;
  if(!this.pair||this.pair.w!==w||this.pair.h!==h){
   this.freePair();
   const texture=g.createTexture(),fb=g.createFramebuffer();
   g.bindTexture(g.TEXTURE_2D,texture);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA8,w,h);
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,texture,0);
   this.pair={w,h,texture,fb};
  }
  g.disable(g.SCISSOR_TEST);g.bindFramebuffer(g.READ_FRAMEBUFFER,null);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.pair.fb);
  const mid=Math.floor(w/2);
  g.blitFramebuffer(0,0,w,h,eye?mid:0,0,eye?w:mid,h,g.COLOR_BUFFER_BIT,g.LINEAR);
  g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null);
  if(eye){
   g.bindFramebuffer(g.READ_FRAMEBUFFER,this.pair.fb);
   g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT,g.NEAREST);
   g.bindFramebuffer(g.READ_FRAMEBUFFER,null);this.fence();
  }
 }
 freePair(){
  if(!this.pair)return;
  this.gl.deleteTexture(this.pair.texture);this.gl.deleteFramebuffer(this.pair.fb);this.pair=null;
 }
 eyeScene(s,i){
  return {...s,rotateY:(s.rotateY||0)+(s.ultra.stereo==='cross'?-1:1)*(i?1.35:-1.35)};
 }
 draw(s,p,w,h,o={}){
  const prior=this.preparedLive;
  this.preparedLive=null;
  const prepared=prior&&prior.options===o&&prior.source===s&&prior.timeline===p?prior:null;
  if(!o.eye&&flowing(s)&&s.ultra.pad){
   const pad=navigator.getGamepads?.().find(Boolean);
   if(pad){
    const v=i=>Math.abs(pad.axes[i])>.12?pad.axes[i]:0;
    s={...s,rotateX:s.rotateX+v(1)*75,rotateY:s.rotateY+v(0)*180,scale:s.scale*Math.exp(-v(3)),positionX:s.positionX+v(2)};
   }
  }
  if(!o.eye&&flowing(s)&&['cross','parallel'].includes(s.ultra.stereo)){
   for(let i=0;i<2;i++){
    if(!this.draw(this.eyeScene(s,i),p,w,h,{...o,eye:i+1}))return false;
    this.stereoCapture(i,w,h);
   }
   return true;
  }
  if(!o.eye)this.freePair();
  s=prepared?.routed||routedScene(s,p);
  if(!readyGarden(this.gl,gardenFrame(s,p),false,o.gardenChanged,o.standIn,o.retainFields))return false;
  const timeline=p;
  if(prepared){s=prepared.pose;p=prepared.phase;}
  else{
   if(this.needsCooperative(s,p,o))return this.cooperative().submit(s,p,w,h,o);
   p=animationPhase(s,p);s=this.physicalState(s,p*motionPeriod(s)/(Math.PI*2),o);if(!s)return false;s=this.veilFrame(s,p);
  }
  // Mix at zero only hides the colony. Keep it paused, so that a fade back in
  // resumes the same simulation. Switching Fluoddity off still releases it.
  if(flowing(s)){const colony=this.ultra??=new Colony(this);clearTimeout(this.releaseDormant);this.releaseDormant=null;if(!colony.ready())return false;if(o.eye!==2)colony.run({...s,...sampleFrame(s,p)},timeline);}
  else if(this.ultra){if(flowing({ultra:{...s.ultra,mix:1}})){
    const held=this.ultra;held.pending=false;
    // Keep a brief fade reversible. A dormant large volume is evicted earlier.
    this.releaseDormant??=setTimeout(()=>{if(this.ultra===held){held.dispose();this.ultra=null;}this.releaseDormant=null},held.res===256||held.count>1e6?30000:180000);
   }else{clearTimeout(this.releaseDormant);this.releaseDormant=null;this.ultra.dispose();this.ultra=null;}}
  if(s.imageGraph?.enabled&&s.imageGraph.output!=='scene'&&!finishingOff(s,o)){
   this.imageGraphPass??=new ImageGraphGPU(this.gl);
   const pass=this.imageGraphPass;
   if(pass.width!==w||pass.height!==h){
    let frame;
    pass.reserve(sampleImageGraph(s.imageGraph,timeline,key=>sceneSignal(frame??=grainFrame(s,p,sampleFrame),key)),w,h,!!o.deferDeckFinish);
   }
  }
  // Resolve filter programs before submitting the costly first geometry pass.
  // Querying shader status afterwards may serialize all previous GPU work.
  if(o.preview&&o.liveDynamics&&!finishingOff(s,o)){
   const active=this.activeFilters({...FINISH_DEFAULTS,...s});
   for(const kind of Object.keys(active))if(active[kind])this.prepareFilter(kind);
  }
  // Measure the complete composed frame, including filters and transitions.
  // Inner timers must be disabled: WebGL forbids nested elapsed-time queries.
  this.pollGpuTime();const g=this.gl,q=o.preview&&o.trackTiming!==false&&this.frameTimer&&this.frameQueries.length<3?g.createQuery():null;
  if(q)g.beginQuery(this.frameTimer.TIME_ELAPSED_EXT,q);
  const inner={...printPreviewOptions(s,o),trackTiming:false,deferCompletion:true};let completed=false;
  if(prepared?.plan.preparedGrains)inner.preparedGrains=prepared.plan.preparedGrains;
  try{
   const plan=prepared?.plan||this.layerPlan(s,p,o);
   this.prepareColonyField(s,plan);
   if(flowing(s)&&s.growthAmount>0&&!prepareGrowth(s))return false;
   if(!prepared&&!this.prepareFocus(s,p,o,false,plan))return false;
   if(plan){
    if(!prepared&&!this.prepareLayers(plan,p,inner))return false;
    if(!this.drawLayers(plan,p,w,h,inner))return false;
    this.applyFocus(s,p,w,h,plan,o);
    this.finishPreview(s,o,p,timeline);
    if(o.liveDynamics)this.lastPreviewDynamicsFrame=s._dynamics||null;
    completed=true;return true;
   }
   const mix=this.transitionAmount(s,p);if(mix>0&&mix<1){const base=this.sourceState(s);const basePlan=this.layerPlan(base,p,o);
   // The veil needs a tiny radial atlas on the CPU. Project this frame's
   // field before the base draw, or its readback waits for every full-size
   // optical sample. The veil checks the key again at the actual draw.
   if(o.reuseLivePlan&&o.preview&&o.liveDynamics&&!flowing(s)&&this.veilNeedsBody(s,p)){
    const veil=this.select(s).veils;
    if(veil?.fieldProgram?.ready){
     const body=solidBody(s._veilSource);
     veil.stageField(this.select(body).bodyField(body,p,inner),o.preview);
    }
   }
   if(!this.prepareFocus(base,p,inner,false,basePlan))return false;
   if(basePlan){if(!this.prepareLayers(basePlan,p,inner)||!this.drawLayers(basePlan,p,w,h,inner))return false;}
   else if(!this.prepareFilaments(base,p)||!this.select(base).draw(finishingSource(base,o),p,w,h,inner)||!this.filaments(base,p,w,h,inner))return false;
   this.applyFocus(base,p,w,h,basePlan,inner);this.veilTransition??=new VeilTransition(this.gl);this.veilTransition.capture(0,w,h);}s=this.endpoint(s,p);const options=this.veilSourceOptions(s,p,inner);if(!options)return false;const ok=this.select(s).draw(finishingSource(s,o),p,w,h,options);if(ok){if(mix>0&&mix<1)this.veilTransition.draw(w,h,mix);this.filaments(s,p,w,h,o);this.applyFocus(s,p,w,h,null,o);this.finishPreview(s,o,p,timeline);if(o.liveDynamics)this.lastPreviewDynamicsFrame=s._dynamics||null;completed=true;}return ok;}
  finally{if(q){g.endQuery(this.frameTimer.TIME_ELAPSED_EXT);this.frameQueries.push(q);}// In a single live bank the mixer copies the current drawing buffer
   // before the next write. Its output fence then covers both commands.
   if(completed&&!o.fenceAtMixer)this.fence();
   else if(q||o.fenceAtMixer)g.flush();}
 }
 async drawWithTransition(method,s,p,w,h,o){
  if(!o.eye&&flowing(s)&&['cross','parallel'].includes(s.ultra.stereo)){
   for(let i=0;i<2;i++){
    if(!await this.drawWithTransition(method,this.eyeScene(s,i),p,w,h,{...o,eye:i+1}))return false;
    this.stereoCapture(i,w,h);
   }
   return this.waitForGpu(o);
  }
  if(!o.eye)this.freePair();
  const original=s;
  s=routedScene(s,p);
  if(!await readyGarden(this.gl,gardenFrame(s,p),true))return false;
  const timeline=p;p=animationPhase(s,p);
  s=await this.physicalState(s,p*motionPeriod(s)/(Math.PI*2),o,true);if(!s)return false;
  s=this.veilFrame(s,p);if(o.tracedLight)this.ultra.light.skip=true;else if(flowing(s)){
   const field=this.ultra??=new Colony(this);
   if(!await field.prepare(o))return false;
   const state={...s,...sampleFrame(s,p)};
   do{
    await field.run(state,timeline,true);
    if(field.pending&&!await field.drain(o))return false;
   }while(field.pending&&!o.cancelled?.());
   if(o.cancelled?.())return false;
  }else if(this.ultra){this.ultra.dispose();this.ultra=null;}
  o=printPreviewOptions(s,o);if(!await this.prepareFocus(s,p,o,true))return false;
  if(flowing(s)&&s.growthAmount>0&&!await prepareGrowthAsync(s,o))return false;
  const plan=this.layerPlan(s,p);
  this.prepareColonyField(s,plan);
  const outWidth=w,outHeight=h;
  const raster=(o.stillPreview||o.samples>=4&&!o.frameInterval)&&method==='drawAccumulated'&&o.samples>1&&
   (plan?.grains||s.engine==='particles'||s.pLiving>0||this.needsFilaments(s,p))&&stillRasterSize(w,h,o.samples);
  if(raster){
   [w,h]=raster;
   // Spend the remaining sample budget on the base, even in a mixed scene.
   const samples=plan?.surface||s.engine==='solid'?Math.ceil(o.samples*outWidth*outHeight/(w*h)):1;
   o={...o,samples};
  }
  let drawsAfterBase=false;
  if(plan){
   if(!await this.prepareLayersAsync(plan,p,o)||o.cancelled?.())return false;
   if(!await this.drawLayerExport(plan,method,p,w,h,o)||o.cancelled?.())return false;
   drawsAfterBase=!!(plan.surface&&(plan.grains||this.needsFilaments(plan.surface,p))||plan.body&&this.needsFilaments(plan.body,p));
  }else{
   this.prepareFilaments(s,p);
   const filaments=this.needsFilaments(s,p),mix=this.transitionAmount(s,p),transition=mix>0&&mix<1;
   if(filaments&&!await this.filamentPass.prepareAsync(o))return false;
   if(transition){
    const source=this.sourceState(s);
    const basePlan=this.layerPlan(source,p);
    if(!await this.prepareFocus(source,p,o,true))return false;
    if(basePlan){
     if(!await this.prepareLayersAsync(basePlan,p,o)||!await this.drawLayerExport(basePlan,method,p,w,h,o))return false;
    }else{
     this.prepareFilaments(source,p);
     if(!await this.select(source)[method](finishingSource(source,o),p,w,h,o)||!await this.filaments(source,p,w,h,o,true))return false;
    }
    this.applyFocus(source,p,w,h,basePlan,o);
    if(o.cancelled?.())return false;
    this.veilTransition??=new VeilTransition(this.gl);this.veilTransition.capture(0,w,h);
   }
   s=this.endpoint(s,p);
   let options=this.veilSourceOptions(s,p,o);
   while(!options){if(o.cancelled?.()||this.gl.isContextLost())return false;await new Promise(resolve=>setTimeout(resolve,12));options=this.veilSourceOptions(s,p,o);}
   if(!await this.select(s)[method](finishingSource(s,o),p,w,h,options)||o.cancelled?.())return false;
   if(transition)this.veilTransition.draw(w,h,mix);
   if(filaments&&!await this.filaments(s,p,w,h,o,true))return false;
   drawsAfterBase=filaments||transition;
  }
  if(flowing(s)&&s.ultra.rtx&&!o.tracedLight){
   await this.ultra.light.pending;
   if(this.ultra.light.error)throw this.ultra.light.error;
   return this.drawWithTransition(method,original,timeline,outWidth,outHeight,{...o,tracedLight:true});
  }
  const focus=this.applyFocus(s,p,w,h,plan,o);
  if(raster)resolveStillRaster(this.gl,this.canvas,outWidth,outHeight);

  const filters=this.finish(s,o,p,timeline);
  // Base passes already wait for their frame. A second fence is necessary
  // only when a later pass modified the canvas.
  if(drawsAfterBase||focus||filters||raster){this.fence();if(!await this.waitForGpu(o))return false;}
  if(o.liveDynamics&&!o.cancelled?.())this.lastPreviewDynamicsFrame=s._dynamics||null;
  o.progress?.(1);return !o.cancelled?.();
 }
 async drawAccumulated(s,p,w,h,o={}){return this.drawWithTransition('drawAccumulated',s,p,w,h,o);}
 async drawTiled(s,p,w,h,o={}){return this.drawWithTransition('drawTiled',s,p,w,h,o);}
 fence(){if(this.impl?.completionSync)this.gl.deleteSync(this.impl.completionSync);this.impl.completionSync=this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE,0);this.gl.flush();}
 pollGpuTime(){this.impl?.pollGpuTime();const g=this.gl,e=this.frameTimer;if(!e||g.isContextLost())return;const disjoint=g.getParameter(e.GPU_DISJOINT_EXT);while(this.frameQueries.length&&(disjoint||g.getQueryParameter(this.frameQueries[0],g.QUERY_RESULT_AVAILABLE))){const q=this.frameQueries.shift();if(!disjoint){const ms=g.getQueryParameter(q,g.QUERY_RESULT)/1e6;if(Number.isFinite(ms)&&ms>0){this.frameGpuMs=ms;this.frameGpuSample++;}}g.deleteQuery(q);}if(disjoint)this.frameGpuMs=null;}pollCompletion(){this.cooperativePreview?.checkError();return this.impl?.pollCompletion();}async waitForGpu(o){if(this.cooperativePreview?.job)await this.cooperativePreview.job.promise;this.cooperativePreview?.checkError();return this.impl?this.impl.waitForGpu(o):true;}
 hardwareInfo(){if(this.impl)return this.impl.hardwareInfo();const gl=this.gl,e=gl.getExtension('WEBGL_debug_renderer_info'),name=gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER);return {name,software:/swiftshader|llvmpipe/i.test(name)};}
 pixels(){return deckCanvasIsFloat(this.canvas)?readFloatCanvasBytes(this.gl):this.impl.pixels();}releaseSurface(){if(this.cooperativePreview?.busy)return false;this.cooperativePreview?.worker.releaseSurface();const ok=this.impl?.releaseSurface()??true;if(ok){this.focusPass?.release();this.focusDepthTarget?.release();this.bodyComposite?.release();this.filamentPass?.release();this.feedbackFinishing?.release();this.finishing?.release();this.glyphFinishing?.release();this.detailFinishing?.release();this.opticalFinishing?.release();this.scanFinishing?.release();this.paletteFinishing?.release();this.imageGraphPass?.release();}return ok;}
 dispose(o){clearTimeout(this.releaseDormant);releaseGarden(this.gl);this.freePair();this.closeGallery();this.ultra?.dispose();this.ultra=null;this.radiance?.dispose();disposeFinishPrograms(this.gl);this.cooperativePreview?.dispose();this.cooperativePreview=null;disposeDynamics(this.gl);if(!this.gl.isContextLost())for(const q of this.frameQueries)this.gl.deleteQuery(q);this.frameQueries=[];this.focusPass?.dispose();this.focusDepthTarget?.release();this.bodyComposite?.release();this.bodySamples?.dispose();this.bodySamples=null;this.webSamples?.dispose();this.webSamples=null;this.webRestSamples?.dispose();this.webRestSamples=null;this.filamentPass?.dispose();this.filamentPass=null;this.veilTransition?.dispose();this.veilTransition=null;this.scanFinishing?.dispose();this.scanFinishing=null;this.paletteFinishing?.dispose();this.paletteFinishing=null;this.imageGraphPass?.dispose();this.imageGraphPass=null;this.opticalFinishing?.dispose();this.opticalFinishing=null;this.detailFinishing?.dispose();this.detailFinishing=null;this.feedbackFinishing?.dispose();this.feedbackFinishing=null;this.finishing?.dispose();this.finishing=null;this.glyphFinishing?.dispose();this.glyphFinishing=null;const implementations=new Set([...Object.values(this.implementations||{}),this.impl].filter(Boolean));for(const renderer of implementations)renderer.dispose({loseContext:false});if(o?.loseContext!==false)this.recoveryExtension?.loseContext();this.implementations={};this.impl=null;this.slot=null;this.kind=null;}
}
