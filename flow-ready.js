import {flowPalette,flowRandom,sceneSeed} from './flow-model.js?v=3946676ab150';
import {actAt,contourAffinity,movementFamily} from './flow-recipe.js?v=3946676ab150';
import {flowMood} from './flow-mood.js?v=3946676ab150';
import {composeFlowCloud} from './flow-cloud-geometry.js?v=3946676ab150';
import {composeFlowGeometry} from './flow-geometry.js?v=3946676ab150';
import {mixSwatches} from './material-color.js?v=3946676ab150';
import {pointTrack,rescoreLiveScene} from './flow-motion.js?v=3946676ab150';
import {flowLampColors} from './flow-lighting.js?v=3946676ab150';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// Rebuild the parts of a carrier that are data, not shader switches.
// Never accumulate warps over successive returns or change texture budgets.
// Choose inside the warm shader family. Keep the score, palette and
// musical cue intact. Only vary contours and gestures that have a choice.
export function liveChoice(list,u,key,recipe,memory){
 const at=Math.floor(u*list.length);
 if(!memory||!memory.recent.length||list.length<2)return list[at];
 const {recent,vision,variety}=memory;
 const lastFamily=recent.find(item=>item.medium===recipe.medium);
 let best=list[at],cost=Infinity;
 for(let j=0;j<list.length;j++){
  const value=list[(at+j)%list.length];
  let repeats=0;
  for(let i=0;i<recent.length;i++){
   const prev=recent[i];
   if((prev[key]??(key==='contour'?prev.topology:null))!==value)continue;
   const same=prev.medium===recipe.medium;
   repeats+=(i===0?1.8:.35*Math.pow(.68,i))*(same?1:.65);
   // Detect recurring pairs rather than picking the least recent shape
   // every time (which would turn three alternatives into ABCABC).
   if(i>0&&recent[i+1]?.[key]===recent[0][key])repeats+=.34;
  }
  // A different medium between two takes does not make the same
  // silhouette or lead gesture feel new when this subject returns.
  if(recipe.medium==='body'&&lastFamily?.[key]===value)repeats+=1.55;
  const penalty=(key==='contour'||key==='movement'&&vision?.votes?.length)&&vision?.penalty?vision.penalty({...recipe,[key]:value}):0;
  const draw=j===0?0:.08+.86*flowRandom(Math.floor(u*2147483647),j);
  const rank=draw+variety*(repeats+.6*penalty);
  if(rank<cost){best=value;cost=rank;}
 }
 return best;
}
function stageVariation(s,recipe,act,r,reach,memory){
 const pick=(list,i)=>liveChoice(list,r(i),i===302?'structure':'contour',recipe,memory);
 const put=(key,value)=>{if(!s.controlLocks?.includes(key))s[key]=value;};
 const {energy:e,direction}=act;
 const {x:organic,y:energyAxis}=flowMood(recipe);
 const close=!!recipe.passage||recipe.distance==='close';
 if(recipe.medium==='cloud'&&s.forcePaths?.some(p=>p.mode==='follow')){
  // The actual attachment splines must change too. Jittering the particles
  // alone leaves an unmistakable copy of the same bundle after every cut.
  const contour=recipe.passage||recipe.matter?recipe.topology:pick(['braid','sheet','orbit','network','plume'],301);
  const structure=pick(['lamellae','ribs','branches','cells','folds'],302);
  const shape=composeFlowCloud({},{...recipe,topology:contour,structure});
  const candidates=shape.forcePaths;
  let index=0;
  s.forcePaths=s.forcePaths.map(path=>{
   if(path.mode!=='follow'||!candidates.length)return path;
   const lane=candidates[index++%candidates.length],extra=index>candidates.length;
   const points=lane.points.map(({x,y})=>({x:x*(extra?-.84:1),y:y+(extra?.26:0)}));
   return {...path,points,closed:lane.closed,orbitRadius:lane.orbitRadius,orbitTurns:lane.orbitTurns,
    phase:(lane.phase+index*.081)%1,z:lane.z+(extra?.31:0),direction:lane.direction};
  });
  recipe.contour=contour;recipe.structure=structure;
  if(!recipe.passage&&!recipe.matter){
   // Take the section of the new guide with it. An orbit folded with
   // the old narrow sheet's cross-section collapses to a point end-on.
   // Keep the compiled features and budgets (counts, volume, links).
   for(const key of ['pOpening','pFill','pThickness','pTravel','pMotionSoftness','pCohesion','pOrganic','pWarp','stretchX','stretchY','stretchZ']){
    const v=shape[key];
    if(Number.isFinite(v)&&Number.isFinite(s[key]))put(key,s[key]+(v-s[key])*(.45+.49*reach));
   }
   if(s.scale<shape.scale)put('scale',Math.max(s.scale,shape.scale*.9));
   // Leave one transverse axis open through the full turn.
   const tilt=Math.abs(Math.sin(s.rotateY*Math.PI/180));
   put('stretchZ',Math.max(s.stretchZ??1,.79+.33*tilt));
   put('stretchY',Math.max(s.stretchY??1,.74));
   // Preserve the actual number of grains, links and trails. Cross from
   // bead clusters to a silky mesh by passing the light to the strands.
   const strand=s.pTrailCount&&s.pTrailOpacity>0||s.pLinks>0;
   const width=.31+.55*r(380);
   const silk=strand?reach*r(381):0;
   put('pSoftness',.36+.79*organic+.49*width);
   put('pSizeVar',.14+.59*organic+.16*r(382));
   put('pSizeBias',.84*width-.65*silk-.18);
   put('pLumaVar',.08+.31*energyAxis+.34*r(383));
   put('pOpacity',s.pOpacity*(1-.79*silk));
   if(s.pTrailCount&&s.pTrailOpacity>0){
    put('pTrailOpacity',clamp(s.pTrailOpacity+.37*silk,0,1));
    put('pTrailWidth',s.pTrailWidth*(.83+.56*silk));
    put('pTrailTaper',.06+.88*width);
   }
   if(s.pLinks>0)put('pLinkWidth',s.pLinkWidth*(.65+.74*silk));
  }
  put('pOrbitTilt',Math.round((r(303)-.5)*125*reach));
  put('pOrbitOval',r(304)*.74*reach);
  put('pCounterflow',direction*r(305)*.6*reach);
  if(s.pLinks>0)put('pLinkCurve',.03+.74*r(306));
  if(s.pTrailCount>0)put('pTrailStraighten',.04+.76*r(307));
 }else if(recipe.medium==='botanical'){
  const topology=pick(['fan','spray','spire'],310);
  const shape=composeFlowGeometry({},{...recipe,topology});
  for(const [key,val] of Object.entries(shape)){
   if(!key.startsWith('bot')||!Number.isFinite(val))continue;
   if(/BranchDepth$|Attach|Growth/.test(key))continue;
   put(key,key==='botShoots'?Math.min(3,val):val);
  }
  recipe.contour=topology;
  put('botBranchLength',Math.max(.78,s.botBranchLength));
  put('botSpread',Math.min(1,.46+.46*r(309)+.10*e));
  put('botPetalTintColor',s.palette.at(-2)||s.palette[0]);
  put('botPetalTintAmount',.47+.41*r(308));
  if(!close){
   put('scale',clamp(s.scale*(.97+.39*e),1.35,2.4));
   put('rotateX',shape.rotateX);put('rotateZ',shape.rotateZ);
   put('stretchY',shape.stretchY);put('stretchX',shape.stretchX);
   put('positionY',clamp(s.scale*s.stretchY*(1.38-1.82*s.botStemLength),-.6,.6));
  }
 }else if(recipe.analyticOpening){
  // The analytic slot can change its cross section and outer silhouette
  // independently. Weight one dominant element instead of adding twelve
  // equally loud distortions to the same ring on every return.
  const contour=recipe.contour=liveChoice(['lens','volute','flutes','petals','ribbon'],r(789),'contour',recipe,memory);
  const lens=contour==='lens',spiral=contour==='volute',star=contour==='flutes',sheet=contour==='ribbon';
  const relief=.52+.37*r(790),open=.64+.33*r(791),asym=.28+.64*organic;
  put('shellRing',spiral||sheet?open:lens?.08*r(792):.62*r(792));
  put('shellLobe',lens||star?.16*r(793):relief);
  put('shellFlute',(star?1:lens?.22:.67)*relief*direction);
  put('shellRatio',r(794)*2-1);
  put('shellBend',asym*(2*r(795)-1));
  put('shellCurl',asym*(2*r(796)-1));
  put('shellRoll',(spiral||sheet?1:.27)*relief*direction);
  put('shellWave',asym*(2*r(797)-1));
  put('shellRays',star?direction*relief:(r(798)-.5)*.49);
  put('shellPleat',lens?.06*direction:(.37+.59*energyAxis)*direction*relief);
  put('shellRibbon',sheet?.87+.12*r(799):.25*r(799));
  put('shellSweep',spiral?direction*relief:.31*(r(800)-.5));
  put('stretchY',lens?.44+.26*r(801):sheet?1.27+.32*r(801):.88+.23*r(801));
  put('stretchZ',lens?1.21:sheet?.57:.61+.56*r(802));
  put('metal',.12+.85*r(807));put('roughness',.06+.56*r(808));
 }else if(recipe.medium==='body'){
  const n=(lo,hi,i)=>Math.floor(lo+(hi-lo+1)*r(i));
  if(s.loopAmount>0){
   put('loopTurns',2*n(1,4,311)+1);put('loopTwist',direction*(.28+1.6*r(312)));
   put('loopFlat',.12+.79*r(313));put('loopPhase',r(314));
  }
  if(s.fractalAmount>0)put('fractalPower',3.24+7.13*r(315));
  if(s.lobeAmount>0){put('lobes',n(3,11,316));put('pinch',.05+.6*r(317));}
  if(s.structFibres>0)put('structDensity',n(7,29,318));
  if(s.structFold>0)put('structFoldCount',n(3,12,319));
  if(s.structSlices>0)put('structSliceCount',n(4,12,320));
  if(s.structRadial>0)put('structPetalCount',n(4,16,321));
  if(s.cellMorph>0){put('cellSeed',n(1,9999,322));put('cellStretch',r(323)*.58);}
  if(s.hole>0){put('holeAspect',.46+1.23*r(324));put('holeX',direction*r(325)*.41);}
  if(s.cut>0){put('cutAspect',.6+1.15*r(326));put('cutY',r(327)-.5);}
  if(s.filLength>0){put('filCurl',r(328)*.61);put('filComb',r(329)*.82);}
  // Carry an off-axis silhouette into a later frontal view.
  put('bendX',direction*(.04+r(330)*.32)*reach);
  put('taper',(r(331)-.5)*.8*reach);
  // Negative space, relief and the silhouette speak at different points
  // of a phrase. Stay within the same distance-field pass on returns.
  if(s.cellMorph>0&&reach>.46){
   const cluster=recipe.contour=liveChoice(['cluster','sprout','beads','rosette'],r(366),'contour',recipe,memory);
   const tight=cluster==='cluster',long=cluster==='sprout',few=cluster==='beads';
   put('cellSpread',tight?.24:long?.39:few?.84:1);
   put('cellStretch',long?.94:few?.08:.2+.36*r(367));
   put('cellSize',tight?.96:few?.79:long?.67:.43);
   put('cellSizeVariation',tight?.86:few?.19:.4+.54*r(368));
   put('cellExposure',tight?.51:.85+.14*r(369));
   put('cellCount',Math.min(s.cellCount,few?5:long?9:tight?16:26));
   put('cellCore',long?.46:few?.57:tight?.67:.8);
   put('stretchY',long?1.52:few?.82:tight?1:.56);
   put('stretchX',long?.64:few?1.37:tight?.89:1.28);
  }else if(!close&&reach>.46&&!s.fractalAmount&&!s.loopAmount){
   const profiles=['blade','eye','crown','coil','saddle'];
   const q=act.energy>.72?.41+.18*r(354):act.accent<-.56?.19*r(354):r(354);
   const profile=recipe.contour=liveChoice(profiles,q,'contour',recipe,memory);
   const open=profile==='eye'||profile==='crown',coil=profile==='coil';
   // A negative space, a twisted spine or a stretched sheet. Use only
   // uniforms from the existing surface pass. Preserve the score and locks.
   const pose=(key,target)=>put(key,Number.isFinite(s[key])?s[key]+(target-s[key])*reach:target);
   if(!s.controlLocks?.includes('scale'))put('scale',Math.min(s.scale,(coil?1.17:1.41)/Math.max(.85,s.volume)));
   if(open){
    put('hole',clamp((.36+.2*r(355)+.06*e)*s.volume,.18,.61));
    put('holeX',direction*.14*r(356));put('holeAspect',.72+.54*r(357));
    pose('rotateY',direction*(7+24*r(352)));pose('rotateX',13+21*r(353));
    pose('stretchZ',.64);pose('twist',direction*.32);
    pose('lobeAmount',profile==='eye'?.025:.34);
    put('lobes',n(5,10,358));pose('pinch',profile==='eye'?.06:.51);
    pose('stretchY',profile==='eye'?.71:1.04);
   }else{
    pose('hole',0);
    pose('rotateY',direction*(20+30*r(360)));
    pose('stretchZ',coil?.67:.46);
    pose('stretchY',coil?1.54:profile==='blade'?.53:.82);
    pose('stretchX',coil?.62:1.41);
    pose('twist',direction*(coil?2.36:profile==='blade'?.41:1.46));
    pose('bendY',direction*(profile==='saddle'?.61:.24));
    pose('taper',profile==='blade'?.71:-.21);
    put('lobes',coil?3:n(4,8,358));pose('lobeAmount',coil?.36:.09);
    pose('waves',.025+.055*r(364));put('waveScale',3.2+r(365)*5.8);
   }
  }
 }
 if(s.pVolumeContinuity>.01){
  // A thick scattering coat can completely hide the construction
  // on a returning wide shot, especially when lit from behind.
  // Reserve the opaque interior for a travelling camera.
  if(recipe.medium==='body'&&!close&&s.pVolumeContinuity>.68&&s.pVolumeSmoke>.2){
   put('pVolumeContinuity',.39+.22*r(370));
   put('pVolumeBounce',Math.max(s.pVolumeBounce||0,.25+.33*r(371)));
   put('pVolumeShadow',Math.min(s.pVolumeShadow,.58));
   put('environmentPower',Math.max(.58,s.environmentPower));
   if(!s.controlLocks?.includes('scale'))put('scale',Math.min(s.scale,1.56/Math.max(.86,s.volume)));
  }
  if(s.pVolumePleat)put('pVolumePleat',.05+.81*r(332));
  if(s.pVolumeRoll)put('pVolumeRoll',direction*(.09+.76*r(333)));
  put('pVolumeTurbulence',.29+.58*r(334));
 }
 if(!close&&recipe.medium!=='botanical'){
  put('positionX',direction*(.06+r(341)*.46)*(1-.55*e));
  put('positionY',(r(342)-.5)*.39);
 }
 put('gradientAngle',Math.round((r(343)-.5)*340));
 put('colorWaveSwirl',direction*r(344)*.86);
 put('colorWaveBands',.52+r(345)*3.25);
 put('environmentAngle',Math.round((r(346)-.5)*345));
 if(s.thinFilm>0)put('filmThickness',286+r(347)*423);
 if(!recipe.matter&&recipe.medium==='body')put('metal',clamp(s.metal+(r(348)-.46)*.84*reach,.02,.95));
}
// Keep the compiled passes, not the image. Every return changes geometry,
// motion, light and pigment within the same GPU feature set.
export function liveVariation(source,flow,energy,memory=null){
 const take=structuredClone(source),s=take.state,recipe=take.score.recipe;
 const seed=sceneSeed(flow),r=i=>flowRandom(seed,i),reach=.18+.82*flow.variety;
 const drive=clamp(energy?.density??.5,0,1);
 const act=flow.act||actAt(flow);
 if(flow.cameraMode!=='forward'&&recipe.passage&&act.energy<=.72&&r(360)<.68){
  recipe.passage=null;
  recipe.distance=act.energy<.38?'wide':'medium';
 }
 const {x,y}=flowMood(flow);
 recipe.act=act;recipe.mood=flow.mood;recipe.moodX=x;recipe.moodY=y;recipe.intensity=flow.intensity;recipe.variety=flow.variety;
 s.seed=recipe.seed=seed;take.phase=r(19)*Math.PI*2;
 const palette=flowPalette(flow);
 if(palette.length){
  s.palette=palette.slice();take.score.autoPalette=flowPalette({...flow,colors:'auto'});
  const mid=palette[Math.floor(palette.length/2)],tip=palette.at(-1);
  s.internalColor=mid;s.filTintColor=mid;s.sssColor=tip;s.botPetalTintColor=tip;s.finishEdgeColor=tip;
  if(!take.score.fixedGround){
   // Re-light the cyclorama with the new pigment. Carrying the old
   // horizon forward makes very different objects feel like recolours.
   const body=recipe.medium==='body',key=body&&act.accent>=-.56&&r(3410)<.17+.28*act.energy;
   const rear=palette[Math.min(1,palette.length-1)];
   s.background=mixSwatches(key?'#d9d4cd':'#05060c',palette[0],key?.19:.16);
   s.background2=mixSwatches(key?'#76757d':'#090b11',rear,key?.31:body?.19+.22*act.energy:.064+.09*act.energy);
   s.bgAngle=Math.round(act.direction*(18+r(3411)*146));
  }
  const colors=flowLampColors(palette);
  s.lights?.forEach((lamp,i)=>{
   const a=(r(6+i)-.5)*3*reach,x=lamp.x,z=lamp.z;
   lamp.x=x*Math.cos(a)-z*Math.sin(a);lamp.z=z*Math.cos(a)+x*Math.sin(a);
   if(colors[i])lamp.color=colors[i];
   lamp.power=clamp(lamp.power*(.82+.42*r(80+i)),0,8);
  });
 }
 let i=110;
 for(const [key,lo,hi,amount] of [
  ['scale',.35,3.8,.34],['stretchX',.45,1.7,.42],['stretchY',.45,1.7,.42],['stretchZ',.45,1.7,.35],
  ['pSize',.04,48,.65],['pTrailLength',.02,3,.44],['pRadius',.2,3,.34],['pLobeDepth',.01,1,.6],
  ['twist',-2.5,2.5,.75],['deform',.01,.75,.72],['loopTube',.03,.68,.55],['loopKnot',.05,1,.82],
  ['lobeAmount',.05,.4,.72],['pVortex',-2,2,.56],['pOrganic',.1,2.5,.62],['filLength',.01,2,.52],
  ['cellSize',.08,1.3,.46],['structPetalWidth',.08,1,.4],['roughness',.02,1,.56],
  ['botStemLength',.27,1.65,.42],['botStemWidth',.3,1.7,.54],['botBranchLength',.28,1.7,.44],
  ['botStemDirection',-.72,.84,.83],['botBranchDirection',-.82,.92,.78],['botSpread',.16,1,.62],
  ['botLeaves',.12,1,.52],['botLeafSize',.3,1.9,.45],['botStemAzimuth',-180,180,.62],
  ['loopRadius',.25,1.35,.35],['loopWave',.02,.4,.75],['loopFlat',.02,1,.66],
  ['pCloudRadius',.1,2,.54],['fieldRadius',.12,2.8,.46],['fieldTwist',-120,120,.72]
 ]){
  const u=r(i++);if(!s[key]||s[key]<lo||s[key]>hi||s.controlLocks?.includes(key))continue;
  s[key]=clamp(s[key]*(1+reach*(2*u-1)*amount),lo,hi);
 }
 if(s.bioTree||s.bioSmoke||s.bioFan||s.bioCoral||s.bioLenia||s.bioWater||s.bioSwarm){
  for(const [k,v] of [['bioTurn',r(3910)*320-160],['bioFlex',.12+.78*r(3911)],['bioFlow',.26+.71*drive],['bioFold',r(3912)*1.8-.9]]){
   if(!s.controlLocks?.includes(k)&&!s.motions?.[k]?.enabled)s[k]+=reach*(v-s[k]);
  }
 }
 // Preserve the entrance axis of thin sheets on a macro pass.
 const yaw=recipe.passage==='grains'&&recipe.topology==='sheet'?56:320;
 s.rotateY=((s.rotateY+360+yaw*(r(51)-.5)*reach+180)%360)-180;
 s.rotateZ=clamp(s.rotateZ+(r(52)-.5)*115*reach,-180,180);
 s.speed=clamp(s.speed*(.78+drive*.46+r(53)*.28),.25,2);
 // Scored automations use points, so changing only phase/amplitude does
 // not alter their envelope. Write fresh, bounded notes on the same tracks.
 const phrases=movementFamily(act.energy,x,y,r(608));
 const pick=()=>phrases[Math.floor(r(i++)*phrases.length)];
 const cue=flow.musicVoice?.phrase;
 recipe.movement=cue||liveChoice(phrases,r(i++),'movement',recipe,memory);
 // Keep the phrase requested by the music in a responding layer. When
 // the same cue persists, give the next lead to a related movement.
 if(cue){
  recipe.musicCue=cue;
  if(memory?.recent?.[0]?.musicCue===cue&&memory.variety>0){
   const accents=['steps','pull','surge','ripple'],lines=['unfold','sweep','drift','breath'];
   const group=accents.includes(cue)?accents:lines;
   const reply=group.filter(k=>k!==cue);
   if(r(627)<memory.variety*(memory.recent[0].movement===cue?1.35:.51))recipe.movement=liveChoice(reply,r(628),'movement',recipe,memory);
  }
 }else delete recipe.musicCue;
 for(const [key,m] of Object.entries(s.motions||{}))if(m?.enabled){
  if(m.mode==='points'&&m.points?.length&&key!=='sceneGrains'&&!key.startsWith('finish')&&!s.controlLocks?.includes(key)){
   const offsets=m.points.map(p=>p.offset);
   if(!offsets.every(Number.isFinite))continue;
   const amp=.74+.26*r(i++),phrase=r(i++)>.52?recipe.movement:pick();
   s.motions[key]=pointTrack(m,phrase,amp*Math.max(0,...offsets),-amp*Math.min(0,...offsets),
    r(i++),r(i++)>.5,(r(i++)-.5)*.6,r(i++)<.5*y*y?2:1);
   continue;
  }
  m.phase=Math.floor(r(i++)*360);
  if(r(i++)>.55)m.direction=-(m.direction||1);
  if(m.mode==='wave'&&Number.isFinite(m.amplitude))m.amplitude*=.62+.72*r(i++);
 }
 stageVariation(s,recipe,act,r,reach,memory);
 rescoreLiveScene(s,recipe,act);
 return take;
}

// Each warmed slot owns its context until it is handed to one of the two decks.
// Keeping only the source and the *idle* renderer bounds memory across a long set.
export class LiveBank{
 slots=[];epoch=0;status='off';done=0;started=0;
 get active(){return this.status!=='off';}
 close(){
  this.epoch++;
  for(const slot of this.slots)slot.renderer?.dispose();
  this.slots=[];this.status='off';this.done=0;this.started=0;
 }
 begin(){
  this.close();this.status='building';this.started=performance.now();return this.epoch;
 }
 skip(){
  if(this.status!=='building')return;
  this.epoch++;this.status=this.slots.length>=3?'ready':'off';
 }
 prune(decks){
  this.slots=this.slots.filter(slot=>{
   if(!slot.renderer)return decks.A?.slot===slot||decks.B?.slot===slot;
   if(!slot.renderer.gl.isContextLost())return true;
   slot.renderer.dispose();return false;
  });
 }
 park(d){
  const slot=d.slot;
  if(!slot||!this.slots.includes(slot)||slot.renderer||d.renderer.gl.isContextLost())return false;
  slot.renderer=d.renderer;return true;
 }
 async warm(engine,definitions,epoch=this.begin()){
  const stale=()=>epoch!==this.epoch||engine.closed||!engine.config.flow.enabled;
  const one=async(source,prepare)=>{
   if(stale())return;
   let d;
   try{
    const until=performance.now()+36000;
    d=await prepare(structuredClone(source),()=>stale()||performance.now()>=until);
    if(stale()){d?.renderer.dispose();return;}
    if(d){
     const slot={source,renderer:d.renderer,uses:0,stamp:-1};
     this.slots.push(slot);
     if(this.done>=1||source.score?.recipe?.analyticOpening)engine.flow?.offerOpening?.(d,slot);
     this.slots.sort((a,b)=>definitions.indexOf(a.source)-definitions.indexOf(b.source));
    }
   }catch{if(stale())return;}
   this.done++;engine.notify('flow');
  };
  // Reserve extra parallel work for desktop GPUs with async linking.
  // Never wait on the slowest member of a pair to start another job.
  // One queue ticket owns both lanes, including cancellation and disposal.
  if(engine.scheduleGpu&&!engine.flow.cycles&&!engine.job){
   const prepare=engine.prepareCandidate.bind(engine);
   const firstSolo=definitions[0]?.score?.recipe?.analyticOpening;
   const caps=globalThis.navigator;
   const gl=engine.decks.A?.renderer?.gl;
   const parallel=caps?.hardwareConcurrency>=8&&(caps.deviceMemory??8)>=8&&gl?.getExtension?.('KHR_parallel_shader_compile');
   // Start the high shader-cost passes first. Preserve the opening,
   // the musical order of candidates and all their generated parameters.
   const cost=s=>s.score?.recipe?.medium==='body'?4:s.score?.recipe?.medium==='cloud'?3:1;
   const work=definitions.slice(firstSolo?1:0);
   if(parallel)work.sort((a,b)=>cost(b)-cost(a));
   let next=0;
   if(firstSolo)await engine.scheduleGpu(stale,true,()=>one(definitions[0],prepare));
   const lane=async()=>{
    while(!stale()&&next<work.length){
     while(!stale()&&['ready','transition'].includes(engine.flow.phase))
      await new Promise(resolve=>setTimeout(resolve,48));
     if(stale()||next>=work.length)return;
     await one(work[next++],prepare);
    }
   };
   if(!stale())await engine.scheduleGpu(stale,true,()=>Promise.all(Array.from({length:parallel?3:2},lane)));
  }else for(const source of definitions){
   if(stale())return;
   await one(source,engine.prepareScene.bind(engine));
  }
  if(!stale())this.status=this.slots.length>=3?'ready':'failed';
 }
 pick(flow,recent,energy,vision=null){
  const available=this.slots.filter(s=>s.renderer&&!s.renderer.gl.isContextLost());
  const seed=sceneSeed(flow),{x,y}=flowMood(flow);
  let best,cost=Infinity;
  for(const [i,slot] of available.entries()){
   const r=slot.source.score.recipe;
   const age=flow.step-slot.stamp;
   const act=flow.act||actAt(flow);
   const fit=(r.distance==='close'?.86:r.distance==='wide'?.22:.54);
   const voice=flow.musicVoice;
   const bias=voice?((voice.topology===r.topology?.48:0)+(voice.coating===r.material?.33:0)):0;
   const echo=r.medium==='cloud'&&recent.slice(0,3).some(s=>s.medium==='cloud')?.46:0;
   const rank=echo-.72*contourAffinity(r.topology,x,y)+(vision?.penalty(r)||0)*flow.variety+(slot.uses?3:0)-bias+flowRandom(seed,184+i)+.77*Math.abs(fit-act.energy)-Math.min(2,Math.max(0,age-4)*.42)+(recent[0]?.medium===r.medium?.65:0)+
    (recent[0]?.topology===r.topology?2:0)+(energy?.accent>.5&&r.movement==='drift'?.5:0)+
    (slot.stamp===flow.step-2?1:0)+(recent[2]?.topology===r.topology?.49:0)+
    (recent[3]?.topology===r.topology?.32:0);
   if(rank<cost){best=slot;cost=rank;}
  }
  if(!best)return null;
  const origin=best.source.score.recipe;
  const scene=flow.musicVoice||best.uses||origin.act?.index!==(flow.act||actAt(flow)).index||flow.mood!==origin.mood||x!==origin.moodX||y!==origin.moodY?
   liveVariation(best.source,flow,energy,vision&&flow.variety>0?{vision,recent,variety:flow.variety}:null):structuredClone(best.source);
  scene.score.recipe.act=flow.act||actAt(flow);
  best.stamp=flow.step;best.uses++;
  return {...scene,slot:best};
 }
}
