import {directGesture,frameSubject,recordVote} from './flow-preferences.js?v=3946676ab150';
import {ArtDirection} from './flow-vision.js?v=3946676ab150';
import {journeyAt,JourneyMusic} from './flow-journey.js?v=3946676ab150';
import {FlowStyle,visualVoice} from './flow-style.js?v=3946676ab150';
import {evolveScene,evolveMatter} from './flow-evolution.js?v=3946676ab150';
import {SetPhrasing} from './flow-set.js?v=3946676ab150';
import {actAt} from './flow-recipe.js?v=3946676ab150';
import {LiveBank,liveVariation} from './flow-ready.js?v=3946676ab150';
import {newCreation} from './creative-model.js?v=3946676ab150';
import {flowTiming,flowChoice,normalizeFlow,flowPalette,flowMood,flowProfile,flowTransition,flowRandom,flowColorMix} from './flow-model.js?v=3946676ab150';
import {composeFlowGeometry} from './flow-geometry.js?v=3946676ab150';
import {composeFlowCloud} from './flow-cloud-geometry.js?v=3946676ab150';
import {composeFlowLook} from './flow-look.js?v=3946676ab150';
import {flowLampColors} from './flow-lighting.js?v=3946676ab150';
import {applyFlowMotion,captureFlowMotion,scaleFlowMotion} from './flow-motion.js?v=3946676ab150';
import {scoreFlowEffect,effectLevel} from './flow-effects.js?v=3946676ab150';
import {composeFlowImageGraph} from './flow-image-graph.js?v=3946676ab150';
import {composeFlowSpatialField} from './flow-spatial-field.js?v=3946676ab150';
import {planFlowMix,FLOW_MIX_STYLES} from './flow-mix-style.js?v=3946676ab150';
import {FlowCamera,passageLens} from './flow-camera.js?v=3946676ab150';
import {composeGrowth} from './growth-model.js?v=3946676ab150';
import {composeFlowPassage} from './flow-passages.js?v=3946676ab150';
import {composeFlowMatter} from './flow-matter.js?v=3946676ab150';
import {FlowMusic} from './flow-music.js?v=3946676ab150';
import {musicSettings} from './pc-music.js?v=3946676ab150';

// A uniform ink ground keeps the same horizon at both rendering endpoints.
const grainGround=palette=>flowColorMix('#070a11',palette[0],.19);

export function flowScene(flow,ratio=16/9){
 const study=flowChoice(flow),seed=study.seed,random=offset=>flowRandom(seed,offset);
 const autoPalette=flow.automaticPalette||flowPalette({...flow,colors:'auto'}),chosen=flow.colors==='auto'?autoPalette:flowPalette(flow);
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
 const granular=study.medium==='body'&&flow.variety>.3&&random(117)>.94-flow.variety*.09;
 const fixedGround=locked&&study.engine==='solid';
 if(locked)s.sceneGrains=flow.grainMix;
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
 composeGrowth(s,flow,random);
 composeFlowPassage(s,study,palette);
 composeFlowMatter(s,study,palette,{fixedGround});
 // A recipe may draw its own sky, but an explicit material endpoint
 // must remain comparable when the same scene is replayed as grains.
 if(locked){
  s.sceneGrains=flow.grainMix;
  if(s.motions.sceneGrains)s.motions.sceneGrains.enabled=false;
  if(fixedGround){s.bgMode='solid';s.background=s.background2=grainGround(palette);}
  else{s.bgMode='gradient';s.background=flowColorMix('#070910',palette[0],.22);}
 }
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

// The editor already linked the analytic distance field. Use its full
// parametric range for an opening sculpture without waiting on the other
// three driver pipelines. Keep it editable when the user saves this deck.
export function openingSculpture(flow,ratio){
 const s=newCreation(),r=i=>flowRandom(flow.seed^((flow.step+1)*127),i);
 const palette=flowPalette(flow),lamps=flowLampColors(palette);
 const recipe={...flowChoice(flow),medium:'body',engine:'solid',topology:'shell',analyticOpening:true,structure:'folds',
   name:'Superficie piegata',passage:null,matter:null,distance:'medium'};
 Object.assign(s,{seed:recipe.seed,palette,metal:.33+r(9)*.58,roughness:.11+r(10)*.24,
  gradientAngle:310*r(3)-155,gradientScale:.68+1.9*r(4),gloss:.31+r(5)*.57,
  shellFlute:.58+.42*r(11),shellRing:.66+.32*r(12),shellRatio:2*r(20)-1,
  shellLobe:r(13),shellWave:r(14)*2-1,shellCurl:2*r(15)-1,shellRoll:r(16)*2-1,
  shellBend:1.75*r(17)-.88,scale:1.13+.48*r(19),rotateX:32+27*r(6),rotateY:-34+39*r(21),
  stretchZ:.74+.56*r(7),rotateZ:r(18)*180-90,animateRotation:false});
 if(flow.growth&&flow.growth!=='auto')composeGrowth(s,flow,r);
 for(const [i,l] of s.lights.entries())if(lamps[i])l.color=lamps[i];
 for(const [key,amplitude] of [['rotateY',54],['rotateZ',22],['gradientOffset',.48],['shellRoll',.56],['shellRing',.24],['shellWave',.63]]){
  s.motions[key]={...s.motions[key],enabled:true,mode:'wave',amplitude,phase:r(key.length*7)*360,cycles:1,curve:'sine',direction:1};
 }
 return {name:'Flow · '+recipe.name,state:s,ratio,phase:0,playing:true,
  score:{recipe,autoPalette:palette,grading:{saturation:s.saturation,photoAll:s.photoAll},intensity:flow.intensity}};
}

const scenePlan=f=>{
 const {x,y}=flowMood({mood:f.mood});
 const direction=f.moodX===x&&f.moodY===y?f.mood:[f.mood,f.moodX,f.moodY].join(':');
 return [f.seed,f.step,f.growth,f.grainMix,direction,f.variety,f.cameraMode].join('/');
};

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
// Compare the visible result of each recipe as well as its generator.
// Retain one colour across cuts, but deliberately change scale and key light.
export function visualSignature(score,state){
 const rgb=(state.background||'#000000').slice(1).match(/../g).map(x=>parseInt(x,16));
 return {...score.recipe,keyTone:rgb[0]*.21+rgb[1]*.72+rgb[2]*.07,pigment:state.palette.at(-2),size:state.scale,
   art:score.effect?.key,azimuth:Math.sign(state.lights?.[0]?.x||0)};
}
export function planAutoScene(...args){
 const choices=rankScenes(...args);
 for(;;){const result=choices.next();if(result.done)return result.value;}
}
async function livePlan(cancelled,...args){
 const choices=rankScenes(...args);
 let deadline=performance.now()+5;
 for(;;){
  if(cancelled())return null;
  const result=choices.next();if(result.done)return result.value;
  if(performance.now()>=deadline){
   await new Promise(resolve=>setTimeout(resolve,8));
   deadline=performance.now()+5;
  }
 }
}
function* rankScenes(f,ratio,recent=[],pressure=0,energy=null,expensive=new Set(),medium=null,vision=null){
 const act=f.act||actAt(f);
 const automaticPalette=flowPalette({...f,colors:'auto'});
 let best,score=Infinity;
 for(let i=0;i<(medium?32:pressure>=3?14:recent.length?7:12);i++){
  const candidate=flowScene({...f,act,automaticPalette,seed:(f.seed+Math.imul(i,0x9e3779b9))>>>0},ratio);
  const s=candidate.state,a=visualSignature(candidate.score,s);
  let cost=(expensive.has(a.topology)?5:0)+(vision?.penalty(a)||0)*f.variety;
  if(f.musicVoice){
   const v=f.musicVoice;
   if(a.topology!==v.topology)cost+=.93;
   if(a.material!==v.coating)cost+=.51;
   if(a.movement!==v.phrase)cost+=.39;
  }
  if(medium){
   // Avoid pairing a full refractive ray path with a second cold shader
   // link at startup. Rank complete scenes, never strip a material.
   if(pressure>=1&&a.medium==='body'&&s.transparency>0&&s.thinShell<.999&&!a.passage)cost+=7;
   if(medium==='contrast'){
    // A fourth fast, independent carrier breaks ABCABC after preflight.
    // Avoid a second botanical crown or a second macro lens.
    if(a.medium==='botanical')cost+=14;
    if(a.passage)cost+=4;
    if(a.medium==='body'&&(s.fractalAmount||s.cellMorph||s.filLength||s.structWeaveCradle))cost+=6;
   }else if(medium!=='any'&&a.medium!==medium)cost+=25;
   if(recent.some(x=>x.topology===a.topology))cost+=9;
   if(recent.some(x=>x.material===a.material))cost+=2;
   if(s.pVolumeContinuity>.01&&a.medium==='body')cost+=2;
   if(pressure>=1&&s.forcePaths?.length){
    // Multi-pass fields/volumes are excellent offline but easily exhaust
    // the preparation deadline during a concurrent GPU link.
    if(s.pLinks>0&&s.pTrailCount&&s.pTrailOpacity>0)cost+=8;
    if(s.pSheetRoll||s.fieldTwist||s.fieldShift)cost+=6;
    if(s.pVolumeContinuity>0)cost+=4;
   }
  }
  // A guided cloud can require several copies of the entire path shader
  // (links, trails and density). Prefer one carrier per fresh live deck.
  // Spatial deformation inside a ray-marched body compiles an inverse field
  // at every distance lookup. Rank whole alternatives on a cold live deck.
  // Particle fields, material fields and manual decks do not incur that cost.
  // A measured grain volume synchronously reads its bounds. Prefer a
  // complete alternative on slow live decks, without reducing particle counts.
  if(pressure>=1&&s.pVolumeSource===2&&s.pVolumeContinuity>0)cost+=9;
  if(pressure>=1&&medium==='cloud'&&a.medium==='cloud'){
   // A cold sheet can link the complete guide, normal and transmission
   // pipelines several times. Warm a lighter full scene first. The sheet
   // remains available outside startup and in explicitly selected projects.
   if(s.pLiving===4||a.topology==='sheet'||s.pSheetRoll)cost+=13;
   if(s.pLinks>0&&s.pTrailCount>0&&s.pTrailOpacity>0)cost+=6;
  }
  if(pressure>=0&&a.medium==='body'&&(s.fieldTwist||s.fieldShift))cost+=pressure>=1?7:4;
  if(pressure>=0&&s.sceneGrains>0&&s.sceneGrains<1&&(s.filLength>0||s.cellMorph>0)){
   // Both renderers plus an anchored pass can compile three complete
   // shader families at once. Keep the mix but avoid stacking this cost.
   cost+=pressure>=1?4:2;
  }
  if(pressure>=0&&s.forcePaths?.length){
   const passes=Number(s.pLinks>0)+Number(s.pTrailCount>0&&s.pTrailOpacity>0)+Number(s.pVolumeContinuity>0);
   if(passes>=2)cost+=4*(passes-1);
  }
  if(!recent.length&&pressure>=0){
   if(s.fractalAmount>0||s.structWeaveCradle>0||s.filLength>0||s.cellMorph>0)cost+=8;
   if(s.pVolumeContinuity>.01||s.forcePaths?.length)cost+=2;
   if(s.sceneGrains>0&&s.sceneGrains<1)cost+=2;
  }
  if(pressure>=3){
   // A bad compile must not pin the live mix indefinitely. Pick another full
   // generated scene whose first image needs fewer distinct GPU passes.
   if(a.medium==='body')cost+=1.75;
   if(recent.slice(0,3).some(b=>b.medium===a.medium))cost+=1.5*f.variety;
   if(s.fractalAmount>0||s.structWeaveCradle>0||s.structWeaveGrowth>0)cost+=9;
   if(s.pVolumeContinuity>.01||s.pLiving===4)cost+=3;
   if(s.sceneGrains>0&&s.sceneGrains<1)cost+=4;
  }
  if(pressure>=1){
   if(s.pCount>75000||s.pVolumeContinuity>.45||s.filCount>12000&&s.filLength>.1)cost+=1.3;
   if(s.imageGraph?.enabled&&s.imageGraph.output!=='scene')cost+=.75;
   if(a.medium==='botanical'&&s.botFlowers>0)cost+=1;
  }
  if(act.energy>.72&&a.distance==='wide')cost+=1.3*f.variety;
  if(act.energy<.29&&a.distance==='close')cost+=1.2*f.variety;
  if(act.accent<-.56&&recent.length>2){
   const motif=recent[1+Math.floor(act.motif*(recent.length-1))];
   if(motif.structure===a.structure||motif.detail===a.detail)cost-=1.1*f.variety;
  }
  if(energy){
   const drive=energy.density*.7+energy.accent*.3;
   if(drive>.52&&['drift','breath'].includes(a.movement))cost+=1;
   if(drive<.23&&['pull','steps','surge'].includes(a.movement))cost+=1;
  }
  if(s.pVolumeContinuity>0&&s.filLength>0)cost+=4;
  if(s.fractalAmount>0&&s.transparency>0)cost+=3;
  for(const [j,b] of recent.entries()){
   const weight=f.variety/(1+j);
   if(j===0){
    if(pressure>=3&&a.medium===b.medium)cost+=4*weight;
    cost+=weight*((a.medium===b.medium?1:0)+(a.distance===b.distance?1.3:0)+(a.azimuth===b.azimuth?.65:0)+
      (Math.abs(a.size-b.size)<.23?.7:0)+(a.art&&a.art===b.art?.75:0));
   }
   if(j<2&&a.keyTone<45&&b.keyTone<45)cost+=weight*(j?.9:.65);
   if(a.matter&&a.matter===b.matter)cost+=weight;
   if(a.structure===b.structure&&a.detail===b.detail)cost+=weight*2;
   cost+=weight*((a.topology===b.topology?4:0)+(a.movement===b.movement?1:0)+
    (a.material===b.material?1:0)+(a.lighting===b.lighting?1:0)+(a.camera===b.camera?1:0));
  }
  if(cost<score){score=cost;best=candidate;}
  if(score<.8)break;
  yield;
 }
 if(f.colors==='auto'&&recent[0]?.pigment&&best.state.palette.length>=3){
  const tone=flowColorMix(best.state.palette[1],recent[0].pigment,.37);
  best.state.palette[1]=tone;
  best.score.autoPalette=best.state.palette.slice();
 }
 return best;
}
// Veli and participating media have a distinct joint draw. Sampling
// independent parameter families misses the brief overlap between them.
// Cover that first use off air, even if a musical accent moves the overlap
// between two sampled times. Neither the source nor the live path is edited.
export function warmVeilVolume(states,limit){
 if(states.length>=limit)return states;
 const veil=s=>s.veilAmount>0&&s.veilAmount<1;
 const fog=s=>s.pVolumeContinuity>0;
 if(states.some(s=>veil(s)&&fog(s)))return states;
 const shape=states.find(veil),volume=states.find(fog);
 if(!shape||!volume)return states;
 const overlap={...shape};
 for(const k of Object.keys(volume))if(k.startsWith('pVolume')||k==='_matrixMotion')overlap[k]=volume[k];
 return [...states,overlap];
}

export class FlowDirector{
 phrasing=new SetPhrasing();
 vision=new ArtDirection();
 journeyMusic=new JourneyMusic();
 music=new FlowMusic();
 bank=new LiveBank();
 style=new FlowStyle();
 get sceneHeld(){return this.settings.enabled&&this.settings.mode==='single';}
 get manualBlending(){return this.sceneHeld&&this.settings.manualBlend;}
 get single(){return this.sceneHeld&&!this.settings.manualBlend;}
 get evolutionHeld(){return this.settings.holdEvolution;}
 get liveSettings(){return this.style.settings(this.settings);}
 // The scene lock only hands the fader from the scheduler to the artist.
 // The two decks, camera routes, music and journey keep their clocks.
 setMode(mode){
  if(mode==='mix'||mode==='single')return this.setSceneHold(mode==='single');
  return false;
 }
 setSceneHold(hold){
  const e=this.engine,f=this.settings;
  if(e.closed||e.restoring)return false;
  const mode=hold?'single':'mix';
  if(mode===f.mode)return true;
  f.mode=mode;f.manualBlend=false;
  if(!f.enabled)return true;
  if(hold&&(this.phase==='ready'||this.phase==='transition')){
   const score=this.scores.get(e.decks[this.destination]);
   if(score)this.claim={id:this.destination,score,step:f.step,seed:f.seed};
   // Cancel an automatic take that is still waiting for its first beat.
   // A transition already visible on screen can continue or be reversed.
   if(this.phase==='transition'&&(e.config.mix===0||e.config.mix===1))e.job=null;
  }
  this.token++;this.requested=false;this.nextRequested=false;this.error='';this.retries=0;
  this.quickOpening=false;this.opening=false;this.destination=null;this.progress=0;
  this.bank.skip();
  if(this.loading){
   e.generation[this.loading]++;e.pending[this.loading]=false;
   this.loading=null;
  }
  for(const d of Object.values(e.decks))if(d?.warming)d.cancelWarm=true;
  if(hold){
   f.singleDeck=e.config.mix>=.5?'B':'A';
   if(e.job||e.config.mix>0&&e.config.mix<1){f.manualBlend=true;this.phase='manual';}
   else this.finishManual();
  }else{
   this.phase='settle';this.unrestricted=false;this.settleTime=0;
   this.resumeSteps=null;
   delete e.config.singleScene;
   const active=e.config.mix===0?'A':e.config.mix===1?'B':null;
   if(active&&!e.job)this.acceptClaim(active);
   // Coming from the editor, the spare bank may not exist yet. Start
   // preparing its actual first take, not a throwaway copy of the input.
   if(active&&e.decks[active]&&!e.job&&!e.pending.A&&!e.pending.B)this.phase='hold';
   else for(const id of ['A','B'])if(!e.decks[id]&&!e.pending[id])void e.load(id,e.config.decks[id]);
  }
  e.notify?.('flow');
  return true;
 }
 setEvolutionHold(hold){
  if(this.engine.closed||this.engine.restoring)return false;
  this.settings.holdEvolution=!!hold;
  this.engine.notify?.('flow');
  return true;
 }
 resumeAuto(){
  if(this.engine.closed||this.engine.restoring)return false;
  this.settings.paused=false;
  this.setEvolutionHold(false);
  // An exhausted cue is already in auto mode. Releasing the scene
  // lock alone would leave the scheduler in 'error' indefinitely.
  if(this.phase==='error')this.next();
  return this.setSceneHold(false);
 }
 manualLoaded(id){
  const d=this.engine.decks[id];
  if(d&&this.single&&id===this.settings.singleDeck)this.settings.originPhase=d.phase;
 }
 finishManual(){
  const e=this.engine,f=this.settings;
  f.singleDeck=e.config.mix>=.5?'B':'A';
  f.manualBlend=false;this.phase='single';
  const deck=e.decks[f.singleDeck];
  if(deck){f.originPhase=deck.phase;deck.dirty=true;}
  this.acceptClaim(f.singleDeck);
  delete e.config.flowMixStyle;
 }
 // Taking a scheduled scene by hand consumes that draw too. Otherwise
 // resuming automatic playback can immediately generate its twin.
 acceptClaim(id){
  const c=this.claim,f=this.settings,e=this.engine;
  if(c?.id!==id||c.seed!==f.seed||c.step!==f.step||c.score!==this.scores.get(e.decks[id]))return;
  this.rememberTake(id);this.claim=null;
 }
 rememberTake(id){
  const f=this.settings,e=this.engine,d=e.decks[id],score=this.scores.get(d),style=e.config.flowMixStyle;
  if(score?.recipe)this.recent=[visualSignature(score,d.state),...this.recent.slice(0,9)];
  this.evolutionSettings(d);
  if(style?.id)f.mixHistory=[...(f.step?f.mixHistory.slice(-8):[]),style.id];
  if(style?.gesture)f.gestureHistory=[...(f.step?f.gestureHistory.slice(-6):[]),style.gesture];
  f.step++;
 }
 // Keep the current passage intact during a mid-mix takeover or reversal.
 // Pick new optics only when leaving a pure endpoint.
 manualStyle(target,restore=false){
  const e=this.engine,c=e.config;
  if(!restore&&c.mix>0&&c.mix<1)return;
  const choice=FLOW_MIX_STYLES.find(s=>s.id===c.transition);
  if(!choice){delete c.flowMixStyle;return;}
  const reverse=target<c.mix;
  c.flowMixStyle={...planFlowMix(this.liveSettings,{
   from:e.decks[reverse?'B':'A']?.state,to:e.decks[reverse?'A':'B']?.state,
   reverse,music:this.autoMusic?e.phrasePulse:null
  }),...choice};
 }
 manualTake(id,cut=false){
  if(id!=='A'&&id!=='B')return false;
  return this.manualMove(id==='B'?1:0,!cut);
 }
 manualMix(value){
  if(!Number.isFinite(value))return false;
  return this.manualMove(Math.max(0,Math.min(1,value)),false);
 }
 manualMove(target,animate){
  const e=this.engine,f=this.settings,c=e.config;
  if(!f.enabled||e.closed||e.restoring)return false;
  const id=target>c.mix?'B':target<c.mix?'A':null;
  const needed=id||(target===1?'B':target===0?'A':null);
  if(needed&&(!e.decks[needed]||e.pending[needed]||e.decks[needed].broken||e.decks[needed].renderer?.lost)){
   e.notify?.('notice',needed,'La scena '+needed+' non è ancora pronta.');
   return false;
  }
  const blending=this.manualBlending;
  if(!this.setSceneHold(true))return false;
  if(id)this.manualStyle(target);
  // Engine.take honours beat quantization and waits for a new frame if
  // the off-air bank is stale. No second transition clock is introduced.
  if(!(animate&&id?e.take(target):e.mix(target)))return false;
  f.paused=false;
  if(e.job||c.mix>0&&c.mix<1){f.manualBlend=true;this.phase='manual';}
  else this.finishManual();
  if(blending!==this.manualBlending||!this.manualBlending)e.notify?.('flow');
  return true;
 }
 manualTick(dt,signal){
  const e=this.engine,f=this.settings;
  if(f.paused||e.config.freeze){if(e.job)e.job.start+=dt;return;}
  this.advanceJourney(dt,signal);
  if(!e.job&&(e.config.mix===0||e.config.mix===1)){
   this.finishManual();e.notify?.('flow');return;
  }
  for(const deck of Object.values(e.decks))if(deck)deck.dirty=true;
 }
 pin(){
  this.resetJourney();
  const e=this.engine,f=this.settings;
  this.token++;this.requested=false;this.nextRequested=false;this.error='';
  if(this.loading){e.generation[this.loading]++;e.pending[this.loading]=false;}
  this.loading=null;this.phase='single';this.destination=null;
  this.bank.close();this.camera=new FlowCamera();this.progress=0;
  e.job=null;delete e.config.flowMixStyle;
  e.config.mix=f.singleDeck==='B'?1:0;
  const deck=e.decks[f.singleDeck];
  if(deck){deck.mutation=null;deck.dirty=true;deck.lastTime=e.clock;f.originPhase=deck.phase;}
  else if(f.originPhase==null)f.originPhase=(e.config.singleScene||e.config.decks[f.singleDeck])?.phase||0;
  if(e.mixer?.variantMix)e.mixer.variantMix[e.config.mix]=1;
 }
 resetJourney(){
  this.vision=new ArtDirection();this.vision.votes=this.settings.votes;
  this.journeyMusic.reset();
  this.phrasing.clear();
  this.journeyVoice=null;
  this.journey=this.settings.enabled?journeyAt(this.settings,this.settings.elapsed):null;
 }
 // Automatic scheduling increments step after each take. Never re-seed
 // the incoming scene's motion just because it has finished fading in.
 evolutionSteps=new WeakMap();
 evolutionSettings(deck,f=this.settings){
  const steps=this.settings.deckSteps;
  if(deck&&!this.evolutionSteps.has(deck)){
   const banks=this.engine.decks;
   const id=deck===banks?.A?'A':deck===banks?.B?'B':null;
   const step=id&&this.resumeSteps?.[id]!=null?this.resumeSteps[id]:f.step;
   this.evolutionSteps.set(deck,step);
   if(id){
    if(steps)steps[id]=step;
    if(this.resumeSteps)delete this.resumeSteps[id];
   }
  }
  const step=this.evolutionSteps.get(deck)??(this.single?steps?.[f.singleDeck]:null)??f.step;
  return f.mode==='single'&&step===f.step?f:{...f,mode:'single',step};
 }
 renderState(s,deck){
  const correction=deck&&this.vision.meters.get(deck)?.ev;
  if(correction&&this.settings.intensity>0&&this.settings.lightDepth!==0&&
     s.finishTone!==false&&s.finishEnabled!==false&&!s.finishCompare&&!s.motions?.exposure?.enabled&&!s.controlLocks?.includes('exposure')){
   const amount=Math.min(1,this.settings.intensity/.38)*(this.settings.lightDepth??1);
   s={...s,exposure:Math.max(-3,Math.min(3,(s.exposure||0)+correction*amount))};
  }
  const f=this.evolutionSettings(deck);
  let assigned=deck&&this.music.decks.get(deck)?.occupied;
  if(deck?.audition?.size)assigned=new Set([...(assigned||[]),...deck.audition.keys()]);
  // One continuous gesture spans both decks, even while the next shader
  // is preparing. Each deck keeps its own geometry and native automation.
  const frame=evolveScene(s,f,f.elapsed,this.journeyVoice,this.journey,assigned);
  const mix=this.engine.config.mix??0;
  const other=this.single?0:!deck?1:deck===this.engine.decks.A?mix:1-mix;
  return evolveMatter(s,frame,f,this.journey,assigned,other,deck?.gestureCost);
 }
 // The matter the single journey will pass through in the next minutes. A moment is kept only when it
 // brings something new: a family of controls (bot…, fil…, struct…, pVolume…) in a pattern not seen
 // before. A control counts as off, in between, or at one and over: shaders specialise at both ends
 // (a layer at zero is left out; the weave at full tension has its own kernel). Every combination of
 // everything would be hundreds of states; this is some dozens. The engine draws them once before air.
 futureStates(s,deck,seconds=1200,step=2,most=128){
  if(!this.single||!s)return [];
  const f=this.evolutionSettings(deck),assigned=new Set([...(this.music.decks.get(deck)?.occupied||[]),...(deck?.audition?.keys()||[])]),seen=new Set(),states=[];
  for(let t=f.elapsed;t<=f.elapsed+seconds&&states.length<most;t+=step){
   const at={...f,elapsed:t},journey=journeyAt(at,t,this.journeyVoice,this.journeyMusic);
   for(const k of ['assist','calm','fillSide','relief'])journey[k]=this.journey?.[k];
   const state=evolveMatter(s,evolveScene(s,at,t,this.journeyVoice,journey,assigned),at,journey,assigned,0);
   const families=new Map();
   for(const k in state){
    const v=state[k];
    if(typeof v!=='number'&&typeof v!=='boolean')continue;
    const family=/^(p[A-Z][a-z]+|[a-z]+)/.exec(k)?.[0]||k;
    families.set(family,(families.get(family)||'')+k+(typeof v==='boolean'?+v:v===0?0:Math.abs(v)>=1?2:1));
   }
   let fresh=false;
   for(const [family,pattern] of families){const key=family+':'+pattern;if(!seen.has(key)){seen.add(key);fresh=true;}}
   if(fresh)states.push(state);
  }
  return warmVeilVolume(states,most);
 }
 vote(sign){
  const f=this.settings,eye=this.vision,e=this.engine;
  if(!sign)f.votes=f.votes.slice(0,-1);
  else{
   const deck=e.decks[(e.outputMix??e.config.mix)<.5?'A':'B'];
   recordVote(f,sign,this.scores.get(deck)?.recipe,this.journey,eye.history.at(-1));
  }
  eye.votes=f.votes;
  eye.label=!sign?'Preferenza rimossa':sign>0?'Direzione favorita':'Cerco altre direzioni';
 }
 observe(){
  const f=this.settings;
  if(!f.enabled||f.holdEvolution||!f.vision||this.journeyMusic.event)return;
  this.journeyMusic.redirect(f,this.vision.intervention(f));
 }
 steer(){
  const f=this.settings;
  if(!f.enabled)return;
  f.holdEvolution=false;
  this.journeyMusic.steer(f,true);
  this.pushTime=.85;
  f.paused=false;
  const e=this.engine,id=this.single?f.singleDeck:e.config.mix<.5?'A':'B',d=e.decks[id];
  if(!d&&this.single&&!e.pending?.[id]){
   const src=e.config.singleScene||e.config.decks?.[id];
   if(src)void e.load(id,{...src,recovering:true});
  }
  if(d){
   d.cancelWarm=true;d.dirty=true;
   if(d.renderer?.lost||d.renderer?.gl?.isContextLost?.()||d.broken){
    d.recoverAt=0;e.recoverBank?.(id,d);
   }
  }
  this.journey=journeyAt(f,f.elapsed,this.journeyVoice,this.journeyMusic);
  e.notify?.('notice',id,e.config.freeze?'Uscita congelata · sblocca per vedere la variazione':!f.intensity?'Alza Intensità per vedere la variazione':'Nuova direzione · '+f.steering.count);
 }
 advanceJourney(dt,signal){
  const e=this.engine,f=this.settings,m=this.journeyMusic;
  if(f.holdEvolution)return;
  const p=this.autoMusic&&musicSettings.strength>0?signal:null;
  this.style.update(p,dt,f);
  const v=this.style.voice;
  const depth=Math.min(1,(musicSettings.strength??75)/75*(musicSettings.evolution??100)/100);
  const sectionsOnly=!this.autoMusic&&musicSettings.followSections;
  m.listen(this.phrasing,sectionsOnly?e.phrasePulse:p,dt,sectionsOnly?0:depth,e.config.externalClock,f);
  this.journeyVoice=visualVoice(this.journeyVoice,v,dt);
  const speed=p?.active&&p.signal!==false?(v?.speed??1):1;
  const eye=this.vision;
  for(const d of Object.values(e.decks))eye.meter(d,dt,f.vision&&f.lightDepth!==0&&f.intensity>0);
  eye.gain=(eye.gain||0)+((f.vision?eye.level:0)-(eye.gain||0))*-Math.expm1(-dt/1.6);
  const pace=1+.32*Math.tanh(1.45*(speed-1)+.67*m.pressure+.91*m.tempo);
  m.pace+=(pace-m.pace)*-Math.expm1(-dt/.81);
  // A manual gesture bends time smoothly even on a quiet bar.
  const push=this.pushTime||0;
  this.pushTime=Math.max(0,push-dt);
  const step=dt*(f.speed*(f.vision?eye.rate:1)*m.pace+push*4);
  m.advance(f,step,push);
  f.elapsed+=step;
  this.journey=journeyAt(f,f.elapsed,this.journeyVoice,m);
  eye.votes=f.vision?f.votes:null;
  directGesture(eye,f,this.journey,dt);
  frameSubject(eye,f,this.journey,dt);
  this.journey.assist=eye.gain;
  eye.calm=(eye.calm||0)+((f.vision?eye.clarify:0)-(eye.calm||0))*-Math.expm1(-dt/1.8);
  this.journey.calm=eye.calm;
  for(const name of ['fillSide','relief']){
   const key=name+'Smooth';
   eye[key]=(eye[key]||0)+((f.vision?eye[name]||0:0)-(eye[key]||0))*-Math.expm1(-dt/2.6);
   this.journey[name]=eye[key];
  }
 }
 singleTick(dt,signal){
  const e=this.engine,f=this.settings,id=f.singleDeck,d=e.decks[id];
  e.job=null;e.config.mix=id==='B'?1:0;
  // load() publishes a replacement only after its first successful draw.
  // Keep the old image alive while its successor is still being prepared.
  if(!d||f.paused||e.config.freeze||d.warming)return;
  this.advanceJourney(dt,signal);
  d.dirty=true;
 }
 // A long driver stall can outlast the entire transition. Keep the hot
 // pipelines for automatic playback and recompose in those while on air.
 recordStall(seconds){
  // If the driver is still servicing delayed first-use work, finish the
  // current automatic hold before admitting two simultaneous live views.
  if(seconds>.084&&this.engine.config.autoQuality&&this.settings.enabled&&this.phase!=='transition')
   this.stableAfter=this.engine.clock+Math.min(.46,seconds*2.7);
  if(seconds>.32&&this.engine.config.autoQuality&&this.settings.enabled){
   this.hitches=(this.hitches||0)+1;
   this.lastHitch=this.engine.clock;
  }
 }
 prepareLive(){
  const e=this.engine,f=this.settings;
  if(!f.enabled||e.closed||this.sceneHeld)return;
  if(this.bank.active||this.requested){
   this.requested=false;this.bank.close();this.hitches=0;this.unrestricted=true;
   this.error='';e.notify('flow');return;
  }
  this.quickOpening=false;this.requested=true;this.unrestricted=false;this.error='';
  if(this.phase==='error')this.phase='hold';
  e.notify('flow');
 }
 // A completed candidate already owns a valid full frame. Put the first
 // on standby while the remaining driver links finish in the background.
 offerOpening(deck,slot){
  const e=this.engine,f=this.settings,id=e.config.mix<.5?'B':'A';
  if(!this.quickOpening||this.phase!=='hold'||this.sceneHeld||e.job||e.pending[id]||e.closed||
     e.manualDecks?.[id]?.state?.parameterRoutes?.length||this.openPlan!==scenePlan(f))return;
  this.quickOpening=false;
  this.destination=id;this.plan=this.openPlan;
  deck.slot=slot;slot.renderer=null;slot.uses=1;slot.stamp=f.step;
  e.still.reset(id);e.installDeck(id,deck);this.scores.set(deck,slot.source.score);
  this.phase='ready';e.notify('ready',id);
 }
 needsWarmMix(){
  const e=this.engine,f=this.settings;
  if(this.sceneHeld||!e.config.autoQuality||!(f.matrix>0&&f.intensity>0&&f.shapeDepth>0)||this.unrestricted)return false;
  const gpu=e.decks.A?.renderer?.hardwareInfo?.();
  return e.startupMs>2000||!!gpu?.software||/Direct3D11|D3D11/i.test(gpu?.name||'');
 }
 canOpenB(){
  const e=this.engine,f=this.settings;
  // A fresh full-resolution set also needs a first take. It otherwise
  // boots a redundant clone of A, then pays for an unrelated cold B.
  return f.enabled&&this.opening&&!this.sceneHeld&&(e.config.autoQuality||e.freshFlow)&&e.config.mix===0&&
   f.cameraMode!=='forward'&&!(f.grainMix>0)&&!e.config.decks.B?.state?.parameterRoutes?.length;
 }
 async initialB(){
  const e=this.engine,f=this.settings;
  if(!this.canOpenB())return false;
  // During a cold launch, B is still a snapshot in captureManual().
  // Let the first prepared live candidate occupy that empty slot. Going
  // back to Manual reloads the untouched B, including its original phase.
  if(this.needsWarmMix()&&!e.decks.B&&e.decks.A&&!f.paused&&!e.config.freeze){
   if(e.pending.B){e.generation.B++;e.pending.B=false;}
   this.quickOpening=true;this.opening=false;this.requested=true;this.phase='hold';
   return true;
  }
  const settings=this.liveSettings,base=openingSculpture(settings,e.ratio);
  const shot=e.freshFlow&&!e.config.autoQuality&&(!f.growth||f.growth==='auto')?
   liveVariation(base,settings,e.phrasePulse):base,ticket=this.token;
  this.loading='B';
  try{
   if(!await e.load('B',shot)||ticket!==this.token||!f.enabled||e.closed||this.sceneHeld)return false;
  }finally{if(ticket===this.token)this.loading=null;}
  const d=e.decks.B;
  this.scores.set(d,shot.score);this.models.delete(d);
  this.destination='B';this.plan=scenePlan(f);this.progress=1;this.opening=false;
  this.phase='ready';
  this.bankKey=[f.cameraMode,f.grainMix,f.growth].join('/');
  d.slot={source:structuredClone(shot),renderer:null,uses:1,stamp:f.step};
  this.bank.slots.push(d.slot);
  return true;
 }
 async prime(){
  const e=this.engine,f=this.settings,defs=[],previous=[...this.recent];
  const vision=f.vision&&f.intensity>0?this.vision:null;
  this.requested=false;this.bankKey=[f.cameraMode,f.grainMix,f.growth].join('/');
  const epoch=this.bank.begin();this.openPlan=scenePlan(f);
  for(let i=0;i<4;i++){
   await new Promise(resolve=>setTimeout(resolve,0));
   if(epoch!==this.bank.epoch||e.closed)return;
   const first=['botanical','cloud','body'];
   const family=f.cameraMode==='forward'?'any':i<3?first[(i+f.seed%3)%3]:'contrast';
   const definition=planAutoScene({...this.liveSettings,step:f.step+i},e.ratio,previous,1,e.phrasePulse,this.expensive,family,vision);
   defs.push(definition);
   previous.unshift(visualSignature(definition.score,definition.state));
  }
  // The driver can serialise the first body draw even after async link.
  // Finish those pipelines before opening the crossfader. The cheaper
  // grain variants can be prepared after the first transition.
  if((this.quickOpening||this.needsWarmMix())&&f.cameraMode!=='forward'){
   if(f.grainMix==null||f.grainMix===0){
    // Retain cloud, plant and a fully independent generated scene.
    const extra=defs.pop(),body=defs.findIndex(d=>d.score.recipe.medium==='body');
    if(body>=0)defs.splice(body,1);
    else defs.pop();
    defs.unshift(openingSculpture(this.liveSettings,e.ratio));
    // Keep contrast without compiling a second cold ray-marched body
    // on ANGLE. Vary the live cloud or plant carrier instead.
    defs.push(this.needsWarmMix()&&extra.score.recipe.medium==='body'?
     planAutoScene({...this.liveSettings,step:f.step+3},e.ratio,previous,1,e.phrasePulse,this.expensive,f.seed%2?'cloud':'botanical',vision):extra);
   }
  }
  await this.bank.warm(e,defs,epoch);
  if(epoch!==this.bank.epoch)return;
  if(this.bank.status==='failed'){
   this.bank.close();this.error='Preparazione parziale. Flow continua con la generazione libera.';
  }
  e.notify('flow');
 }

 get autoMusic(){return !!(this.settings.enabled&&this.settings.musicAuto);}
 audioPulse(deck,id,pulse,dt){
  if(!this.autoMusic){
   if(this.music.last)this.music.clear();
   return pulse;
  }
  return this.music.sample(deck,id,pulse,dt,this.evolutionSettings(deck,this.liveSettings),musicSettings,this.scores.get(deck)?.recipe,this.journey);
 }
 audioAssignments(deck,id){
  if(!deck||!this.autoMusic)return null;
  return this.music.state(deck,id,this.evolutionSettings(deck,this.liveSettings),musicSettings,this.scores.get(deck)?.recipe);
 }
 constructor(engine){this.expensive=new Set();this.recent=[];this.engine=engine;engine.config.flow=normalizeFlow(engine.config.flow);this.vision.votes=this.settings.votes;this.phase='idle';this.token=0;this.nextRequested=false;this.models=new WeakMap();this.scores=new WeakMap();this.camera=new FlowCamera();this.progress=0;this.cycles=0;this.error='';}
 get settings(){return this.engine.config.flow;}
 cameraDepth(deck){return this.settings.enabled?this.camera.depth(deck):null;}
 recover(previous,replacement){
  if(this.scores.has(previous))this.scores.set(replacement,this.scores.get(previous));
  if(this.evolutionSteps.has(previous))this.evolutionSteps.set(replacement,this.evolutionSteps.get(previous));
  if(this.camera.routes.has(previous))this.camera.routes.set(replacement,this.camera.routes.get(previous));
 }
 start(){
  const e=this.engine;
  if(this.phase!=='idle'||e.restoring)return;
  this.hitches=0;this.lastHitch=-Infinity;this.unrestricted=false;
  e.captureManual?.();delete e.config.flowMixStyle;this.settings.enabled=true;e.suspendCue?.();
  this.phase='settle';this.retries=0;this.error='';this.progress=0;this.opening=!this.sceneHeld;
  this.evolutionSteps=new WeakMap();
  this.resumeSteps=this.sceneHeld?{...this.settings.deckSteps}:null;
  if(this.single)this.pin();
  else{
   this.resetJourney();
   if(this.manualBlending){
    this.phase='manual';
    const saved=e.config.recalledMix?.style;
    if(saved&&saved.id===e.config.transition)e.config.flowMixStyle={...saved};
    else this.manualStyle(this.settings.singleDeck==='A'?1:0,true);
   }
  }
  const d=e.decks[e.config.mix<.5?'A':'B'];
  if(!this.settings.sourcePalette.length&&d){
   this.settings.sourcePalette=[...d.state.palette];
   if(!this.settings.palette.length)this.settings.palette=[...d.state.palette];
  }
  if(e.bootB&&e.pending.B&&!e.decks.B&&e.decks.A&&this.canOpenB()){
   // load() replaces the pending B generation. The original state remains
   // available on returning to Manual, including after a failed first draw.
   const ticket=this.token;
   void this.initialB().then(ok=>{
    if(!ok&&ticket===this.token&&!e.closed&&!e.restoring&&!e.pending.B&&!e.decks.B&&this.settings.enabled&&!this.sceneHeld)
     void e.load('B',e.manual?.decks.B||e.config.decks.B);
   });
  }
 }
 stop(){
  const e=this.engine;
  this.style.reset();this.phrasing.clear();this.music.clear();this.bank.close();this.requested=false;
  this.settings.enabled=false;this.settings.manualBlend=false;this.resetJourney();delete e.config.flowMixStyle;
  this.token++;
  if(this.loading){e.generation[this.loading]++;e.pending[this.loading]=false;}
  this.loading=null;this.claim=null;this.phase='idle';e.job=null;this.nextRequested=false;
  this.camera=new FlowCamera();e.restoreManual?.();
 }
 // Anchor the new duration at the current playhead, preserving beat waits.
 retime(seconds){
  const e=this.engine,j=e.job;
  if(!j||!Number.isFinite(seconds)||!j.seconds)return;
  const scale=Math.max(.08,seconds)/j.seconds;
  if(!j.ready&&e.clock>=j.start)j.start=e.clock-(e.clock-j.start)*scale;
  j.seconds*=scale;j.slip=0;
 }
 next(){
  if(this.manualBlending){
   const e=this.engine;
   // Continue toward the requested bank, or finish a fader drag from its origin.
   if(!e.job)this.manualTake(this.settings.singleDeck==='A'?'B':'A');
   if(e.job){
    this.settings.paused=false;
    e.job.immediate=true;e.job.start=Math.min(e.clock,e.job.start);
    this.retime(Math.min(.4,e.job.seconds));
   }
   return;
  }
  if(this.single){
   const f=this.settings,d=this.engine.decks[f.singleDeck];
   if(d?.warming)d.cancelWarm=true;
   f.elapsed=0;f.steering=null;f.paused=false;this.resetJourney();
   if(d){d.phase=f.originPhase||0;d.lastTime=this.engine.clock;d.renderer.resetLiveDynamics();d.dirty=true;}
   return;
  }
  const e=this.engine;
  if(this.phase==='transition'&&e.job){
   this.settings.paused=false;
   e.job.immediate=true;e.job.start=Math.min(e.clock,e.job.start);
   this.retime(Math.min(.4,e.job.seconds));return;
  }
  this.bank.skip();this.requested=false;this.settings.paused=false;this.nextRequested=true;this.error='';if(this.phase==='error')this.phase='hold';}
 async prepare(id){
  if(!this.settings.enabled||this.sceneHeld)return;
  this.claim=null;
  const e=this.engine,token=++this.token;this.loading=id;this.phase='loading';this.destination=id;
  this.plan=scenePlan(this.settings);let ok=false;
  try{
   const settings={...this.liveSettings,act:this.phrasing.act(this.settings,this.journey)};
   if(this.retries)settings.seed=(settings.seed^0x55941b)>>>0;
   const remember=recipe=>{
    this.expensive.add(recipe.topology);
    if(this.expensive.size>4)this.expensive.delete(this.expensive.values().next().value);
   };
   const bank=this.bank;
   // Protect ordinary Flow too. Reuse an idle hot pipeline immediately after
   // a hitch, or when loading another cold deck would exceed the next hold.
   bank.prune(e.decks);
   // Candidate routing and render fidelity are independent. In native
   // mode keep full counts and resolution, and reuse a warm GPU program
   // after a slow take instead of blocking the mix with another cold link.
   const nativeQueue=e.freshFlow&&!e.config.autoQuality&&!this.unrestricted;
   const automatic=!this.unrestricted&&(e.config.autoQuality||nativeQueue)&&bank.status==='off';
   const tight=automatic&&(e.pressure>0||e.clock-this.lastHitch<12||
     this.lastPrepareMs>Math.max(900,flowTiming(settings).hold*620)||this.nextRequested);
   const vision=settings.vision&&settings.intensity>0?this.vision:null;
   const warmed=bank.status==='ready'||tight?bank.pick(settings,this.recent,e.phrasePulse,vision):null;
   if(!warmed&&bank.status==='ready')bank.close();
   const family=automatic&&settings.cameraMode!=='forward'&&bank.slots.length<3?
    ['botanical','cloud','body'].find(x=>!bank.slots.some(slot=>slot.source.score.recipe.medium===x)):null;
   const pressure=this.retries?3:e.config.autoQuality||nativeQueue?Math.max(e.pressure||0,tight||family?1:0):-1;
   const lighterFourth=automatic&&settings.cameraMode!=='forward'&&!(settings.grainMix>0)&&bank.slots.length===3&&this.hitches>0&&bank.slots.some(x=>x.source.score.recipe.analyticOpening);
   const opening=(this.quickOpening&&bank.slots.length===0||lighterFourth)&&automatic&&settings.cameraMode!=='forward'&&!(settings.grainMix>0);
   this.quickOpening=false;
   const definition=warmed||(opening?openingSculpture(settings,e.ratio):null)||await livePlan(()=>e.closed||token!==this.token,settings,e.ratio,this.recent,pressure,e.phrasePulse,this.expensive,family,vision);
   if(!definition||e.closed||token!==this.token)return;
   if(lighterFourth&&opening&&!warmed){
    // When the driver visibly stalled on multiple first-use programs,
    // use a second analytic pipeline. This one starts solid and elongated,
    // with an independent orbit, section and light field.
    const s=definition.state;
    const r=i=>flowRandom(s.seed,i);
    Object.assign(s,{shellRing:.03+r(312)*.1,shellFlute:-.43-.52*r(313),shellLobe:.7+.3*r(314),
     shellWave:.28+.69*r(315),stretchX:1.04+.57*r(316),stretchY:.48+.32*r(317),
     stretchZ:.4+.52*r(318),rotateX:55*r(319)-26,metal:.18+.43*r(320)});
    Object.assign(s.motions.shellRing,{amplitude:.06});
    Object.assign(s.motions.shellRoll,{amplitude:.8,cycles:2});
    definition.name='Flow · Piega assiale';
    definition.score.recipe.name='Piega assiale';
   }
   const started=performance.now();let passStart=started;
   if(e.config.autoQuality||nativeQueue)definition.prepareBudget=Math.max(32000,Math.round(1350*flowTiming(this.settings).hold));
   if(!warmed&&automatic&&bank.slots.length<4){
    this.bankKey=[settings.cameraMode,settings.grainMix,settings.growth].join('/');
    const slot={source:structuredClone(definition),renderer:null,uses:1,stamp:settings.step};
    bank.slots.push(slot);definition.slot=slot;
   }
   const routes=(e.manualDecks?.[id]||e.decks[id])?.state?.parameterRoutes;
   if(routes?.length)definition.state.parameterRoutes=structuredClone(routes);
   ok=await e.load(id,definition);
   if(token!==this.token||e.closed||!this.settings.enabled)return;
   if(!ok&&definition.slot){
    bank.slots=bank.slots.filter(slot=>slot!==definition.slot);delete definition.slot;
    if(bank.status==='ready'&&bank.slots.length<3)bank.close();
   }
   if(ok&&bank.status==='off'&&bank.slots.length>=4){
    if(!this.unrestricted&&(lighterFourth||this.needsWarmMix()||this.hitches>=2||this.lastPrepareMs>2500)){
     bank.status='ready';this.bankKey=[settings.cameraMode,settings.grainMix,settings.growth].join('/');
    }else{
     const index=bank.slots.findIndex(x=>x.renderer);
     if(index>=0){const r=bank.slots.splice(index,1)[0].renderer;if(!e.standby)e.standby=r;else r.dispose();}
    }
   }
   if(!ok&&token===this.token&&this.settings.enabled&&!e.closed){
    // Leave the active deck intact if a generated shader fails. Retry once
    // with an unrelated recipe, without touching either manual scene.
    const avoid=visualSignature(definition.score,definition.state);
    remember(avoid);passStart=performance.now();
    const retry={...settings,seed:(settings.seed^0xb59f61)>>>0};
    const instant=nativeQueue&&settings.cameraMode!=='forward'&&!(settings.grainMix>0)&&(!settings.growth||settings.growth==='auto');
    const alt=instant?(bank.pick(retry,this.recent,e.phrasePulse,vision)||liveVariation(openingSculpture(retry,e.ratio),retry,e.phrasePulse)):
     planAutoScene(retry,e.ratio,[...this.recent,avoid],3,e.phrasePulse,this.expensive,null,vision);
    if(e.config.autoQuality)alt.prepareBudget=32000;
    if(routes?.length)alt.state.parameterRoutes=structuredClone(routes);
    Object.assign(definition,alt);ok=await e.load(id,definition);
   }
   if(ok&&token===this.token){
    if(performance.now()-passStart>6500)remember(definition.score.recipe);
    this.lastPrepareMs=Math.round(performance.now()-started);
   }
   if(ok&&token===this.token&&e.decks[id])this.scores.set(e.decks[id],definition.score);
  }catch{ok=false;}
  if(token!==this.token||!this.settings.enabled||e.closed)return;
  this.loading=null;
  if(!ok&&!this.retries){
   this.retries=1;this.phase='hold';this.waitPlan=scenePlan(this.settings);this.settleTime=.45;return;
  }
  this.retries=0;
  if(!ok){this.phase='error';this.error='Preparazione interrotta. Premi Prossima scena per riprovare.';this.settings.paused=true;e.notify('flow');return;}
  this.phase='ready';e.notify('flow');
 }
 modulate(dt){
  const f=this.liveSettings,e=this.engine,t=1-Math.exp(-dt/1.1);
  if(f.holdEvolution)return;
  const {y}=flowMood(f);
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
   if(onAir&&!f.paused&&!e.config.freeze&&f.intensity>0)d.dirty=true;
   if(score&&onAir){
    const phase=d.phase||0,ratio=(.3+f.intensity)/(.3+score.intensity);
    base.factor+=(ratio-base.factor)*t;
    if(scaleFlowMotion(base.motion,base.factor))changed=true;
    const profile=base.profileMood===f.mood&&base.profileVariety===f.variety?base.profile:flowProfile(s.seed,f.mood,f.variety);
    base.profileMood=f.mood;base.profileVariety=f.variety;base.profile=profile;
    const tempo=(y<.5?.76+.48*y:1+.34*(y-.5))*(.78+.3*profile.pace);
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

 tick(dt,signal=this.engine.phrasePulse){
  const e=this.engine,f=this.settings;if(!f.enabled){if(this.phase!=='idle')this.stop();return;}if(this.phase==='idle')this.start();if(e.restoring)return;
  if(this.sceneHeld){
   if(this.manualBlending)this.manualTick(dt,signal);
   else this.singleTick(dt,signal);
   return;
  }
  if(!f.paused&&!e.config.freeze)this.advanceJourney(dt,signal);
  if((this.bank.active||this.bank.slots.length)&&this.bankKey!==[f.cameraMode,f.grainMix,f.growth].join('/'))this.bank.close();
  if(this.requested&&!e.job&&!e.pending.A&&!e.pending.B&&e.decks.A&&(e.config.mix===0||e.decks.B&&e.config.mix===1)){
   this.phase='hold';this.progress=1;this.prime().catch(()=>{this.bank.close();this.error='Preparazione interrotta. Generazione libera attiva.';});return;
  }
  this.modulate(dt);
  const hold=f.paused||e.config.freeze;
  if(hold&&e.job)e.job.start+=dt;
  if(this.phase==='transition'&&e.job){
   const rate=f.mixLength/f.speed;
   if(this.takeRate&&rate!==this.takeRate)this.retime(e.job.seconds*rate/this.takeRate);
   this.takeRate=rate;
  }
  if(hold)return;
  const timing=flowTiming(this.liveSettings);
  if(f.cameraMode==='forward'&&!f.holdEvolution){
   // The scene already on screen also participates when switching modes.
   // A preloaded deck starts at its entry only once its own take begins.
   const visible=e.decks[e.config.mix<.5?'A':'B'];
   this.camera.enter(visible,this.scores.get(visible)?.recipe);
  }
  if(!f.holdEvolution)this.camera.advance(dt,timing);
  if(this.bank.status==='building'&&this.phase==='hold')return;
  if(['loading','ready'].includes(this.phase)&&this.plan!==scenePlan(f)){
   this.token++;
   if(this.loading){e.generation[this.loading]++;e.pending[this.loading]=false;}
   this.loading=null;this.phase='hold';this.waitPlan=scenePlan(f);this.settleTime=.16;
  }
  if(this.phase==='settle'){
   if(e.pending.A||e.pending.B||!e.decks.A||!e.decks.B||e.job)return;
   if(!f.sourcePalette.length){f.sourcePalette=[...e.decks[e.config.mix<.5?'A':'B'].state.palette];if(!f.palette.length)f.palette=[...f.sourcePalette];}
   if(e.config.mix>0&&e.config.mix<1){
    e.config.quantize=false;e.config.curve='smooth';
    if(e.take(e.config.mix<.5?0:1)&&e.job)e.job.curve='smooth';
    return;
   }
   this.acceptClaim(e.config.mix===0?'A':'B');
   // ANGLE/D3D11 can spend seconds in native pipeline creation on first
   // use even when the editor sphere is cached. Stage before the live mix.
   if(this.opening&&e.config.autoQuality&&!this.nextRequested&&
      !this.unrestricted&&this.bank.status==='off'&&!this.bank.slots.length){
    const gpu=e.decks.A.renderer?.hardwareInfo?.();
    this.requested=e.startupMs>2000||!!gpu?.software||/Direct3D11|D3D11/i.test(gpu?.name||'');
   }
   this.phase='hold';this.progress=this.opening?1:0;this.opening=false;
   // On D3D the first draw may serialize the whole GPU, even with
   // parallel compilation. Do it once before the live sequence.
   if(this.requested&&this.needsWarmMix()){this.quickOpening=f.cameraMode!=='forward'&&!(f.grainMix>0);return;}
   if(this.requested){
    // If both manual decks are already loaded, use the same rolling warm-up
    // as a cold launch. Keep manual preflight and camera passages intact.
    if(e.prepareCandidate&&f.cameraMode!=='forward'&&!(f.grainMix>0)){
     this.requested=false;this.quickOpening=true;
    }else{this.quickOpening=true;return;}
   }
  }
  if(['hold','loading','ready'].includes(this.phase))this.progress+=dt*this.phrasing.pace(f)/timing.hold;
  if(this.phase==='hold'){
   if(this.settleTime>0){
    const key=scenePlan(f);
    this.settleTime=key===this.waitPlan?this.settleTime-dt:.16;this.waitPlan=key;
    if(this.settleTime>0)return;
   }
   this.prepare(e.config.mix<.5?'B':'A');return;
  }
  // A musical return can take a fully prepared scene early. On a
  // sustained passage wait briefly for a strong accent, then keep moving.
  const {due,drop:downbeat}=this.phrasing.cue(this.progress,this.autoMusic?signal:e.phrasePulse,f,this.autoMusic?this.journeyMusic:null);
  if(this.phase==='ready'&&(due||this.nextRequested)){
   const pending=e.decks[this.destination];
   if((this.cycles>0||this.bank.status==='ready')&&pending?.generated&&e.config.autoQuality&&!e.config.freeze&&!this.nextRequested&&
      !(this.destination==='B'&&e.config.previewB)&&(!pending.cued||e.clock<pending.settleUntil||e.clock<this.stableAfter)){
    pending.waitSince??=e.clock;
    // Keep the current material evolving while the hidden deck finishes
    // its first full-resolution frames. Manual Next always wins.
    if(e.clock-pending.waitSince<1.6)return;
   }
   Object.assign(e.config,flowTransition(f));e.config.unit='seconds';e.config.duration=timing.transition;e.config.quantize=false;e.config.curve='smooth';
   const destination=this.destination,source=destination==='A'?'B':'A';
   const incoming=e.decks[destination],recipe=this.scores.get(incoming)?.recipe;
   const act=this.phrasing.act(f,this.journey);
   const style=planFlowMix(this.liveSettings,{from:e.decks[source]?.state,to:incoming?.state,history:f.step?f.mixHistory:[],
    gestures:f.step?f.gestureHistory:[],music:this.autoMusic&&musicSettings.strength>0?signal:null,
    reverse:destination==='A',act});
   const passage=f.cameraMode==='forward'||!!recipe?.passage;
   if(passage){
    style.id='passage';style.label='Traversata';
    style.medium=this.scores.get(e.decks[source])?.recipe?.passage||recipe?.passage||'cavity';
   }
   if(e.take(destination==='B'?1:0)){
    if(e.job)e.job.curve='smooth';
    if(e.job&&(downbeat||this.nextRequested))e.job.immediate=true;
    if(e.job&&!this.nextRequested){
     if(e.musicBpm)e.job.start=downbeat?e.clock:e.nextBeat();
     e.job.seconds=this.phrasing.length(timing.transition,e.musicBpm,downbeat,f);
    }
    if(passage)this.camera.enter(incoming,recipe);
    e.config.flowMixStyle=style;
    this.takeSeed=f.seed;this.takeStep=f.step;this.takeRate=f.mixLength/f.speed;
    this.phase='transition';this.nextRequested=false;
   }
  }else if(this.phase==='transition'&&!e.job){
   if(f.seed===this.takeSeed&&f.step===this.takeStep)this.rememberTake(this.destination);
   this.cycles++;this.progress=0;this.phase='hold';e.notify('flow');
  }
 }
 status(){return {phase:this.phase,style:this.style.result?.id||null,elapsed:this.settings.elapsed,cycles:this.cycles,progress:Math.min(1,this.progress),distance:this.camera.distance,error:this.error,paused:this.settings.paused,sceneHeld:this.sceneHeld,manualBlending:this.manualBlending,evolutionHeld:this.evolutionHeld};}
}
