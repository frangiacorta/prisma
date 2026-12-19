import {rng} from './particle-model.js?v=8ebd98b0900c';
import {newForcePath} from './particle-paths.js?v=8ebd98b0900c';
import {flowMood} from './flow-mood.js?v=8ebd98b0900c';

const tau=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const ramp=(a,b,t)=>Math.max(0,Math.min(1,(t-a)/(b-a)));

// Each lane is a section through the same construction. Project the sections
// into editable world-space guides while retaining their separate depths.
function geometry(recipe){
 const rand=rng((recipe.seed>>>0)^0x3c391f2d);
 const variety=recipe.variety??.65;
 const r=(a,b)=>mix(a,b,.5+(rand()-.5)*(.35+.65*variety));
 const angle=r(-.48,.48),pitch=r(-.64,.64),side=rand()<.5?-1:1;
 return {r,side,ca:Math.cos(angle),sa:Math.sin(angle),cp:Math.cos(pitch),sp:Math.sin(pitch),
  phase:r(-Math.PI,Math.PI),frequency:Math.round(r(2,5)),fold:r(.38,1.02),sweep:r(-.93,.93),
  skew:r(-.48,.48),width:r(2.95,4.35),height:r(1.02,1.76),tilt:r(-.34,.34),
  junction:r(.3,.54),lobes:Math.round(r(3,8)),inset:r(.25,.68),hand:r(.65,1.2)};
}

function centreLine(k,topology,t,lane){
 const u=2*t-1,a=tau*t,b=a+k.phase;
 switch(topology){
  case 'sheet': {
   const sag=1-u*u;
   return [u*k.width+lane*k.skew*sag,
    k.height*(.66*Math.sin(b)+.37*Math.sin(2*a-k.phase)*sag)+lane*(.14+.68*sag),
    (k.fold*Math.cos(b)+lane*.65)*sag];
  }
  case 'braid': {
   const turns=1+.38*k.frequency,theta=tau*t*turns+k.phase+lane*2.35;
   const neck=.19+.7*Math.pow(Math.sin(Math.PI*t),.8);
   return [u*k.width,k.sweep*u+.65*Math.sin(b)+k.height*neck*Math.sin(theta),
    k.hand*neck*Math.cos(theta)];
  }
  case 'orbit': {
   const ridge=1+.19*Math.cos(k.lobes*a+k.phase)+.12*Math.sin(2*a-k.phase);
   const ring=(1+.16*lane)*ridge,lean=k.tilt+lane*.25;
   return [k.width*.76*ring*Math.cos(a)+k.skew*Math.cos(2*a),
    k.height*ring*Math.sin(a)+lean*Math.cos(a),.58*Math.sin(2*a+k.phase)+lane*.48];
  }
  case 'plume': {
   const fan=.12+Math.pow(t,1.5);
   return [u*k.width*.72+k.sweep*Math.sin(Math.PI*t),
    -.98+2.18*t+.55*Math.sin(b)*t+lane*fan*(1.15+k.fold),
    .4*Math.cos(b)+lane*fan*.65];
  }
  case 'network': {
   const bridge=Math.sin(Math.PI*t),island=Math.sin(tau*t);
   return [u*k.width+lane*.57*island+.28*Math.sin(b),
    lane*k.height*bridge+island*(.46+k.fold*.36)+u*k.tilt,
    Math.cos(a)*k.hand+lane*(.17+.54*bridge)];
  }
 }
}

// Apply a displacement to the section itself. Setting a different structure
// changes every sampled path, including the geometry occupied by its grains.
function displace(v,k,structure,t,lane,closed){
 const b=t*tau,window=closed?1:Math.sin(Math.PI*t);
 switch(structure){
  case 'ribs': {
   const ridge=Math.cos(k.frequency*b+k.phase);
   v[1]+=.22*ridge*window;v[2]+=(.2+.22*lane)*ridge*window;break;
  }
  case 'lamellae': {
   v[1]+=lane*(.38+.53*window);v[0]+=lane*.38*Math.cos(b+k.phase);
   v[2]+=lane*(.64+.32*Math.sin(b));break;
  }
  case 'cells': {
   const pocket=(.5-.5*Math.cos(k.frequency*b))**.65;
   v[1]+=lane*(.17+.88*pocket)*window;
   v[2]+=(.23+lane*.34)*pocket;break;
  }
  case 'folds': {
   const buckle=Math.sin(2*b+k.phase)*window;
   v[0]+=(.58+.18*lane)*buckle;v[1]+=.58*Math.cos(2*b+k.phase)*window;
   v[2]+=.64*buckle;break;
  }
  case 'branches': {
   const fork=closed?Math.sin(Math.PI*t)**2:ramp(k.junction,1,t)**.74;
   v[1]+=lane*fork*(1.5+k.inset);
   v[0]-=lane*lane*fork*(.45+.32*k.fold);v[2]+=lane*fork*.67;break;
  }
 }
}

function makeGuides(s,recipe,k){
 const {topology,structure,detail}=recipe;
 const closed=topology==='orbit',count=structure==='lamellae'?4:structure==='branches'||topology==='braid'||structure==='cells'?3:2;
 // On a membrane these are the two hems; its face consists of free grains.
 // A plume only strands the outer wisps. A braid needs its guided fibres.
 const partial={sheet:.27,plume:.22,network:.64,orbit:.83,braid:.94}[topology];
 const {direction=k.side,energy=.55,motif=.5,progress=0}=recipe.act||{};
 const phase=k.r(.04,.77),wave=2+Math.floor(motif*3);
 // One heavier strand carries the gesture and the other lanes describe its
 // edges. On a return passage that weight migrates to the opposite bank.
 const axis=direction*(progress*2-1);
 const weights=Array.from({length:count},(_,i)=>{
  const d=2*i/(count-1)-1-axis;
  return .37+Math.exp(-2.2*d*d);
 });
 const weightSum=weights.reduce((a,b)=>a+b,0);
 let remaining=1;
 for(let i=0;i<count;i++){
  const lane=2*i/(count-1)-1,points=[];
  const steps=closed?32:29;
  let zSum=0;
  for(let j=0;j<steps;j++){
   const t=j/(closed?steps:steps-1);
   // Before a fork the sections approach the same stem.
   const opening=closed?Math.sin(Math.PI*t)**2:ramp(k.junction-.16,.95,t);
   const section=structure==='branches'?lane*(.05+.95*opening):lane;
   const v=centreLine(k,topology,t,section);
   displace(v,k,structure,t,lane,closed);
   // Phase-locked secondary torsion. Preserve periodic seams on rings,
   // common endpoints on open strands and the single stem at a fork.
   const envelope=closed?1:Math.sin(Math.PI*t)**2;
   const theta=tau*(wave*t+motif+.21*section)+k.phase;
   const arc=direction*envelope*(.17+.38*energy)*Math.sin(theta);
   const y0=v[1],z0=v[2],cos=Math.cos(arc),sin=Math.sin(arc);
   v[1]=y0*cos-z0*sin;
   v[2]=y0*sin+z0*cos;
   const lobe=section*envelope*(.13+.2*energy)*Math.cos(theta);
   if(closed){v[0]+=lobe*Math.cos(t*tau);v[1]+=lobe*Math.sin(t*tau);}
   else v[1]+=lobe;
   const x=k.side*v[0],y=v[1]*k.cp-v[2]*k.sp;
   zSum+=v[1]*k.sp+v[2]*k.cp;
   points.push({x:x*k.ca-y*k.sa,y:x*k.sa+y*k.ca});
  }
  const guide=newForcePath(s,points,'follow',closed);
  // Independent coverage is sampled in priority order by the renderer.
  // Correct each conditional probability for the grains already claimed.
  const cohort=partial*weights[i]/weightSum;
  const coverage=Math.round(100*cohort/remaining);
  remaining*=1-coverage/100;
  const tight=detail==='etch'||detail==='spines';
  Object.assign(guide,{strength:3,coverage,radius:2.6,adherence:tight?.94:.66+.16*weights[i],
   orbitRadius:topology==='sheet'?k.r(.15,.43):k.r(.07,.22),orbitTurns:1+i,
   phase:(phase+i*.123)%1,z:zSum/steps+lane*(.22+.25*motif),direction:closed&&i%2?-1:1});
  s.forcePaths.push(guide);
 }
}

function distribute(s,recipe,k){
 const {topology,intensity=.55}=recipe,{x,y}=flowMood(recipe);
 const power=.53+.47*intensity;
 Object.assign(s,{engine:'particles',grainSource:'cloud',sceneGrains:1,grainDispersal:1,
  pLiving:0,forcePoints:[],forcePaths:[],pLargeCount:0,pLinks:0,pNodeRatio:0,
  pAttract:0,pRepel:0,pMagnet:0,pNeural:0,pClumps:.19,pThickness:.48,
  pRandom:.045,pJitter:.012,pSizeVar:.38,pSizeSpread:.43,pSizeBias:.24,pLife:.09,
  pSize:k.r(1.14,1.77),pOpacity:.66,pSoftness:.78,pDepthFade:.49,pLighting:.87,
  pColorMode:3,pColorScatter:.025,pLumaVar:.36,pTrailCount:0,pTrailLength:.15,
  pTrailOpacity:.55,pTrailWidth:.47,pTrailDensity:.91,pTrailQuality:40,
  pTrailFade:1.55,pTrailTaper:.67,pTravel:.32*power,pRhythm:.09+.63*y*y,
  pMotionSoftness:.53+.41*x,pCycles:y>.8?2:1,pDirection:k.side,
  scale:k.r(1.45,1.92),positionX:k.side*k.r(.03,.38),positionY:k.r(-.16,.16),
  rotateX:k.r(-28,28),rotateY:k.side*k.r(12,46),rotateZ:k.r(-21,21)});
 switch(topology){
  case 'sheet':
   Object.assign(s,{pCount:Math.round(27500*power),pOpening:.28,pFill:.25,pThickness:.46,
    pSize:2.24,pReentry:k.r(1.66,1.91),pCloudHalo:.018,pCloudRadius:.24,pSoftness:1.39,
    pVortex:.76,pCohesion:.92,pOrganic:.67,pFrequency:3.26,pWarp:.75,
    stretchX:1.49,stretchY:.71,stretchZ:.83});break;
  case 'braid':
   Object.assign(s,{pCount:Math.round(11300*power),pFill:.15,pFollow:.57,pOrbitOval:.71,
    pOrbitTilt:Math.round(k.side*k.r(22,57)),pTravel:.74*power,pCohesion:.9,
    pTrailCount:760,pTrailLength:.21,pTrailWidth:.61,pTrailCoherence:.74});break;
  case 'orbit':
   Object.assign(s,{pCount:Math.round(19200*power),pOpening:.74,pFill:.2,pThickness:.27,
    pVortex:.8*k.side,pOrbitOval:.77,pOrbitPrecession:.27,pMotionSoftness:.92,pTravel:.54*power,
    pSize:1.55,stretchX:1.2,stretchY:.79,pTrailCount:460,pTrailLength:.15});break;
  case 'plume':
   Object.assign(s,{pCount:Math.round(31400*power),pOpening:.06,pFill:.9,pOrganic:.73,
    pWarp:.68,pDetail:4,pCloudCore:.15,pCloudHalo:.16,
    pVolumeContinuity:k.r(.71,.91),pVolumeTurbulence:.72,pVolumeFilaments:.83,
    pSelfShadow:.41,pVolumeShadow:.63,pOpticalExtent:5.5,pCloudRadius:.83,
    pWander:.23,pWanderScale:.77,pBreath:.21,pTravel:.27*power,
    stretchX:1.49,stretchY:.74,stretchZ:.92,scale:k.r(1.48,1.86)});break;
  case 'network':
   Object.assign(s,{pCount:Math.round(4700*power),pFill:.21,pClumps:.58,
    pOrganic:.31,pCellAmount:.62,pCellDensity:4,pCellSize:.21,pCellVariation:.72,
    pLinks:.94,pLinkWidth:1.3,pLinkNodes:550,pLinkNeighbors:2,pLinkMinReach:.22,
    pLinkReach:.83,pLinkStretch:10,pLinkCurve:.24,pLinkSurface:.17,
    pPulse:2,pSignal:.48,pNeural:.29,stretchX:1.33,stretchY:.93});break;
 }
}

function addStructure(s,{structure},k){
 switch(structure){
  case 'ribs':
   Object.assign(s,{pLinks:.82,pLinkNodes:580,pLinkReach:1.12,pLinkMinReach:.22,
    pLinkCurve:.49,pLinkStretch:9,pLinkWidth:1.14,pLinkNeighbors:2,
    pTrailCount:Math.max(s.pTrailCount,550),pTrailPulse:.36,pTrailPulseWidth:.09});break;
  case 'lamellae':
   Object.assign(s,{pTrailCount:1560,pTrailLength:.24,pTrailCoherence:.89,
    pTrailWidth:.68,pTrailOpacity:.56,pTrailSoftness:.67,pFollow:.62,pGrainSpacing:.71});break;
  case 'cells':
   Object.assign(s,{pCellAmount:.88,pCellDensity:k.lobes,pCellAspect:k.skew,pCellVariation:.81,
    pCellSize:k.r(.14,.28),pCellRelief:.74,pCellLight:k.side*.39,
    pLargeCount:210,pSizeRatio:3.34,pSizeSpread:.74,pGroupSpacing:1.32});break;
  case 'folds':
   Object.assign(s,{pSpaceWarp:.32,pWarpScale:1.34,pWarpTwist:k.side*.69,pTrailCount:940,
    pTrailCoherence:.76,pTrailLength:.28,pTrailSoftness:.71,pCounterflow:-k.side*.31});break;
  case 'branches':
   Object.assign(s,{pTrailCount:1120,pTrailLength:.26,pTrailFork:.79,pTrailForkSpread:.7,
    pTentacle:.74,pTentacleCount:3,pTentacleLength:1.97,pTentacleCurl:k.side*.43,
    pTentacleWave:.54,pOuter:.42,pReach:1.61,pBranches:3});break;
 }
}

function addDetail(s,{detail},k){
 switch(detail){
  case 'fibres':
   Object.assign(s,{pTrailCount:Math.max(1220,s.pTrailCount),pTrailWidth:.38,pTrailOpacity:.59,
    pTrailPersistence:.38,pTrailScatter:.07,pFiberSheen:.88,pFiberSpread:.28});break;
  case 'etch':
   Object.assign(s,{pTrailCount:Math.max(890,s.pTrailCount),pTrailWidth:.69,pTrailOpacity:.66,
    pTrailPulse:1.36,pTrailPulseWidth:.052,pPulse:k.frequency,pTrailStraighten:.38});break;
  case 'spines':
   Object.assign(s,{pTrailCount:Math.max(700,s.pTrailCount),pTrailStraighten:.57,pTrailTaper:.94,
    pTrailLength:.155,pTrailWidth:.93,pTrailFork:.46,pTrailForkSpread:.79,
    pTentacle:.67,pTentacleCount:k.lobes,pTentacleTaper:3.45,pTentacleLength:2.37});break;
  case 'veins':
   Object.assign(s,{pLinks:Math.max(.7,s.pLinks),pLinkNodes:700,pLinkReach:.84,
    pLinkStretch:9,pLinkWidth:1.16,pLinkCurve:.38,pSignal:.79,pPropagation:.72,
    pTrailCount:Math.max(430,s.pTrailCount),pTrailFork:.54,pTrailWidth:.51});break;
  case 'pores':
   Object.assign(s,{pSprite:2,pLargeCount:180,pSizeRatio:k.r(4.5,7.3),pSizeSpread:.54,
    pCellRelief:.8,pGrainSpacing:.61,pSizeBias:.38,pSoftness:.69,pOpacity:.78});break;
 }
}

export function composeFlowCloud(state,recipe){
 const k=geometry(recipe);
 distribute(state,recipe,k);
 state.seed=recipe.seed>>>0;
 addStructure(state,recipe,k);
 addDetail(state,recipe,k);
 if(recipe.topology==='network'||recipe.topology==='plume'){
  // Fast strands stay attached only to their immediate neighbours. Linking a
  // particle on the far bank would fill the dark spaces with long chords.
  state.pLinkStretch=k.r(2.95,4.1);
  state.pLinkNodes=Math.min(state.pLinkNodes,recipe.topology==='plume'?230:380);
  state.pLinkWidth*=.69;state.pLinkReach*=.63;
 }
 const {direction=k.side,energy=.55,motif=.5}=recipe.act||{};
 // Stretch the timing and brightness of individual grains, without buying a
 // larger particle, trail or link budget. Echo the same ratio in the trails.
 state.pSpeedSpread=.12+.48*energy;
 state.pLumaVar=.21+.38*motif;
 state.pSizeSpread*=k.r(.73,1.58);
 // Let the material read as threads, beads or softly scattered wisps.
 // Keep the geometry budgets and the guide construction invariant.
 const {x:organic,y:energyAxis}=flowMood(recipe);
 const textile=recipe.detail==='fibres'||recipe.structure==='lamellae';
 const line=state.pTrailCount>0||state.pLinks>0;
 const silk=line?(textile?.56+.38*motif:.67*motif):0;
 state.pSizeVar=.18+.49*organic+.12*energy;
 state.pSoftness*=.53+.54*organic+.31*motif;
 state.pOpacity*=1-.76*silk;
 state.pDepthFade=.19+.42*organic;
 state.pColorScatter=.015+.12*energyAxis*motif;
 if(state.pTrailCount){
  state.pTrailFade=.86+1.54*motif;
  state.pTrailTaper=recipe.detail==='spines'?.94:.48+.35*energy;
  state.pTrailWidth*=k.r(.79,1.21)*(.85+.56*silk);
  state.pTrailOpacity+=.3*silk;
 }
 if(state.pLinks>0){
  state.pPropagation=.29+.58*motif;
  state.pLinkCurve*=k.r(.69,1.42);
 }
 if(recipe.topology==='sheet'||recipe.topology==='orbit')
  state.pCounterflow=-direction*k.r(.17,.61)*(.4+.6*energy);
 makeGuides(state,recipe,k);
 return state;
}
