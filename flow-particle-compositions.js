import {newForcePath} from './particle-paths.js?v=b1846682a65b';

// Each subject has a different way of occupying space. All distances, paths,
// fields and material settings below remain ordinary, editable scene controls.
function web(s,{r,n},side){
 Object.assign(s,{
  pCount:n(540,980),pSize:r(1.05,1.7),pOpacity:.22,pClumps:.48,pLobes:3,
  pThickness:r(.32,.54),pOpening:r(.13,.25),pFill:.1,pLobeDepth:.4,pWarp:.13,
  pLinks:.12,pLinkWidth:.41,pLinkNodes:n(110,245),pLinkReach:.37,
  structDensity:n(21,31),structThreadWidth:.41,structWeaveCradle:1,
  structWeaveNodes:.24,structWeaveMembrane:r(.48,.62),structWeaveFinesse:r(1.38,1.82),
  structWeaveVariation:.76,structWeaveHierarchy:.92,structWeaveAlignment:.83,
  structWeaveGrowth:.11,structWeaveCup:.015,structWeaveCupSize:r(.4,.48),structWeaveCupLight:.06,
  structWeavePitch:r(.88,1.37),structWeaveSpread:1.24,structWeaveArch:side*.41,
  structWeaveFlex:.64,structWeaveTipBend:side*.18,structWeaveFront:.71,
  fiberTarget:'nodes',fiberGrowth:0,fiberPile:r(.34,.52),fiberLength:.32,
  roughness:.74,pFiberSheen:.91,pFiberSpread:.46,gloss:.29,emission:.11,
  pLighting:.91,pDepthFade:.53,lightWrap:.7,scattering:.24,
  stretchX:r(1.47,1.7),stretchY:r(.6,.81),stretchZ:1.18,
  scale:r(2.75,3.55),rotateX:r(9,28),rotateY:side*r(16,39),rotateZ:side*r(21,37),
  positionX:side*r(.49,.86),positionY:r(-.19,.15),exposure:.27
 });
}

function silk(s,{r,n,mood},side){
 // The near fold reverses across the far hem. Points stay free to wander
 // between the two paths so the fabric can shear and expose its underside.
 const rise=r(.85,1.34),crest=r(-.48,.42);
 const knots=[[-5,-.87],[-3.1,-.38],[-1.28,1.06],[crest,1.23],[1.68,.22],
  [.55,-.56],[-.68,-.52],[.26,.19],[2.62,.31],[4.97,-.83]];
 const points=knots.map(([x,y])=>({x:x*side,y:y*rise}));
 const hem=newForcePath(s,points,'follow');
 Object.assign(hem,{coverage:86,strength:r(2.1,2.65),radius:3.85,adherence:.79,
  orbitRadius:r(.12,.27),orbitTurns:2,phase:r(.05,.4),z:r(-.36,.1)});
 Object.assign(s,{
  forcePaths:[hem],pCount:n(2200,4300),pSize:.76,pOpacity:.24,pFill:.2,
  pTrailCount:n(1520,2160),pTrailWidth:r(.27,.56),pTrailTaper:.67,pTrailFade:1.58,
  pTrailOpacity:.57,pTrailLength:r(.33,.51),pTrailCoherence:.72,pTrailQuality:64,
  pTrailScatter:.06,pTrailPersistence:.39,pTrailSoftness:.64,pTrailDensity:.92,
  pTrailPulse:mood==='electric'?.65:.28,pTrailPulseWidth:.09,pPropagation:.67,
  pSpeedSpread:.28,pFollow:.63,pTravel:.65,pVortex:.39,pOrbitTilt:side*32,
  pFilm:.26,pFilmScale:1.67,pFilmVariation:.16,pFiberSheen:.94,pFiberSpread:.27,
  pColorMode:3,pColorScatter:.035,pDepthFade:.46,colorSoftness:.73,
  gradientAngle:side*19,gradientScale:r(.85,1.24),colorLayers:.27,colorLayerScale:1.6,
  emission:.14,glow:.018,pLighting:.86,roughness:.39,scattering:0,gloss:.84,
  scale:r(1.65,2.18),rotateZ:side*r(13,25),positionX:side*.22,positionY:-.10
 });
}

function tide(s,{r,n},side){
 // At reentry > 1, the renderer transports a surface normal with the
 // returning grains. A narrow, grazing reflection can follow that fold.
 Object.assign(s,{
  pCount:n(34000,39800),pSize:r(2.35,2.85),pOpacity:.86,pSoftness:1.74,
  pSizeVar:.35,pSizeSpread:.49,pSizeBias:-.17,pOpening:r(.14,.28),
  pFill:.43,pThickness:r(.51,.68),pOrganic:.74,pWarp:.85,pFrequency:r(2.8,4.35),
  pRough:.79,pDetail:5,pReentry:r(1.75,1.96),pCounterflow:.14,pTravel:.15,
  pVortex:r(.66,.93),pMotionSoftness:.92,pCohesion:.87,pCloudHalo:.086,
  pCloudRadius:.83,pLife:0,pRhythm:.54,pPause:.07,pSpeedSpread:.04,
  pTrailCount:n(220,540),pTrailLength:.025,pTrailOpacity:.035,pTrailWidth:.3,
  pTrailPersistence:.29,pTrailQuality:32,pTrailSoftness:.81,
  pFilm:r(.31,.44),pFilmScale:r(1.68,2.34),pFilmVariation:.125,
  thinFilm:.36,filmThickness:r(348,485),pFiberSheen:.58,pFiberSpread:.34,
  pColorMode:0,pColorScatter:.009,pDepthFade:.85,pLumaVar:.2,pLighting:1,
  colorLayers:.37,colorLayerScale:1.22,colorLayerMix:.7,gradientScale:1.06,
  gradientAngle:side*r(25,62),colorSoftness:.84,roughness:.46,gloss:.83,
  metal:.1,coat:.47,coatRoughness:.16,anisotropy:r(.12,.18),emission:.08,
  absorption:r(1.4,1.85),scattering:r(.4,.52),thickness:1.86,
  transparency:r(.35,.49),dispersion:r(.09,.15),refraction:1.39,exposure:.24,saturation:1.16,
  stretchX:r(1.04,1.28),stretchY:r(.79,.99),stretchZ:r(.86,1.14),
  scale:r(2.15,2.76),positionX:side*r(.28,.65),positionY:r(-.3,.03),
  rotateX:r(-49,-29),rotateY:side*r(34,66),rotateZ:side*r(34,54)
 });
}

function nebula(s,{r,n},side){
 // Separate the suspended grains with two repellers. The underlying volume
 // uses its own density distribution and is lit from behind.
 const mouth=side*r(.38,.66),y=r(-.2,.25);
 Object.assign(s,{
  forcePoints:[
   {id:1,enabled:true,x:mouth,y,z:.78,strength:-2.42,radius:r(1.55,2.14),swirl:side*.51},
   {id:2,enabled:true,x:mouth-side*.6,y:y-.82,z:-.65,strength:-1.55,radius:1.61,swirl:-side*.22}
  ],
  pCount:n(29500,39500),pSize:r(.82,1.15),pSizeVar:.71,pOpacity:.49,
  pLargeCount:n(36,89),pSizeRatio:r(2.35,3.65),pSizeSpread:1.16,pSizeBias:.38,
  pOpening:r(.08,.26),pThickness:.67,pFill:.86,pClumps:.41,pOrganic:.62,
  pFrequency:r(1.3,1.96),pLobes:4,pLobeDepth:.24,pDetail:4,pWarp:.53,
  pVolumeContinuity:.93,pVolumeTurbulence:.8,pVolumeFilaments:.83,
  pCloudRadius:1.18,pCloudHalo:.26,pCloudCore:.14,pSelfShadow:.64,pVolumeShadow:.85,
  pSelfShadowSoftness:1.95,pOpticalExtent:5.8,pWander:.23,pWanderScale:.94,
  pWanderCycles:2,pTravel:.27,pBreath:.09,pRhythm:.22,
  pColorMode:3,pColorScatter:.035,pLumaVar:.64,pDepthFade:.62,pLighting:.98,
  gradientAngle:side*32,gradientScale:1.28,colorSoftness:.83,colorLayers:.38,
  colorLayerScale:1.07,scattering:.82,scatterDirection:-.43,translucency:.32,
  absorption:.43,emission:.21,exposure:.44,glow:.045,roughness:.83,
  stretchX:r(1.45,1.7),stretchY:r(.79,1.05),stretchZ:1.28,
  scale:r(2.06,2.54),positionX:-side*r(.44,.77),positionY:r(.03,.28),
  rotateX:r(18,38),rotateY:r(16,32),rotateZ:side*r(11,28)
 });
}

function drift(s,{r,n},side){
 // The bundles rise from a common stem, diverge at the fork, then subdivide
 // into individual trails. The three centre lines are editable scene paths.
 const rise=r(.78,1.25),fork=r(-.25,.25),depth=r(.15,.43);
 const trunk=[[3.9,-1.5],[2.65,-1.11],[1.55,-.55],[.76,-.06],[fork,.12]];
 const limbs=[
  [[-.92,.74],[-1.42,1.29],[-1.99,1.47],[-3.63,1.82]],
  [[-1.11,.1],[-1.93,-.04],[-2.81,.27],[-4.25,.43]],
  [[-.82,-.33],[-1.13,-.72],[-1.8,-1.04],[-3.2,-1.23]]
 ];
 const guides=[];
 for(const [index,limb] of limbs.entries()){
  const points=[...trunk,...limb].map(([x,y])=>({x:x*side,y:y*rise}));
  const guide=newForcePath({forcePaths:guides},points,'follow');
  Object.assign(guide,{strength:3,coverage:[34,51,89][index],radius:3.3,adherence:.84,
   orbitRadius:r(.09,.18),orbitTurns:2,phase:r(.06,.31),z:(index-1)*depth});
  guides.push(guide);
 }
 Object.assign(s,{
  forcePaths:guides,pCount:n(8200,14600),pSize:r(.49,.78),pOpacity:.31,pSoftness:.65,
  pSizeSpread:.58,pSizeBias:.32,pLargeCount:n(25,65),pSizeRatio:1.85,
  pOpening:0,pFill:.31,pThickness:.42,pTentacle:.81,pTentacleCount:n(3,5),
  pTentacleLength:r(1.28,2.17),pTentacleTaper:2.53,pTentacleCurl:side*.56,pTentacleWave:.64,
  pOuter:.72,pReach:r(2.28,3.27),pBranches:n(5,9),pVortex:side*.64,pCounterflow:-side*.18,
  pTravel:.66,pWander:.17,pFlowBalance:.43,pSpaceWarp:.12,pWarpScale:1.45,
  pTrailCount:n(1120,1640),pTrailLength:r(.24,.39),pTrailWidth:.5,pTrailOpacity:.61,
  pTrailScatter:.11,pTrailFade:1.74,pTrailStraighten:.38,pTrailQuality:64,
  pTrailFork:.79,pTrailForkSpread:.76,pTrailPulse:1.06,pTrailPulseWidth:.066,
  pPropagation:.87,pSignal:.71,pLife:.22,pPulse:n(2,4),pRhythm:.43,
  pFilm:.17,pFiberSheen:.66,pFiberSpread:.27,pColorMode:3,pColorScatter:.041,
  pLumaVar:.39,pDepthFade:.54,pLighting:.86,scattering:0,translucency:0,subsurface:0,
  colorLayers:.38,colorLayerScale:1.7,emission:.19,glow:.045,
  stretchX:r(1.2,1.49),stretchY:r(.75,.98),stretchZ:r(.82,1.08),
  scale:r(1.39,1.68),rotateX:r(15,27),rotateZ:side*r(10,22),
  positionX:side*r(.18,.33),positionY:r(-.15,.06)
 });
}

function lattice(s,{r,n},side){
 // Cell grouping precedes neighbour lookup. A shell of small contacts forms
 // around each junction, with longer conductors bridging neighbouring cells.
 Object.assign(s,{
  pCount:n(2450,3900),pSize:r(1.62,2.28),pSprite:1,pOpacity:.87,pSizeVar:.52,
  pSizeSpread:.84,pSizeBias:.29,pLinkNodes:n(490,740),pNodeRatio:r(2.1,3.65),
  pLargeCount:n(810,1030),pSizeRatio:r(2.9,4.3),pLinks:.91,
  pLinkNeighbors:n(2,3),pLinkMinReach:r(.24,.35),pLinkReach:r(.75,1.14),
  pLinkWidth:r(1.1,1.55),pLinkCurve:r(.13,.21),pLinkStretch:10,pLinkSurface:.18,pLinkTurns:0,
  pCellAmount:r(.57,.74),pCellDensity:n(3,5),pCellSize:r(.15,.26),pCellAspect:.58,
  pCellVariation:.84,pCellRelief:.62,pCellLight:side*.52,
  pFill:.34,pThickness:.68,pOpening:r(.15,.29),pVortex:.44,pTravel:.36,
  pSignal:.67,pNeural:.51,pPulse:n(2,4),pPropagation:.71,pColorMode:3,
  gradientScale:1.23,gradientAngle:side*34,pColorScatter:.09,pDepthFade:.58,
  pLighting:1,pSelfShadow:.47,pVolumeShadow:.19,pOpticalExtent:4.7,
  scattering:.025,pFilm:.19,pFilmScale:1.34,pFilmVariation:.16,metal:.64,
  gloss:.92,coat:.49,roughness:.24,emission:.12,exposure:.22,glow:.03,
  stretchX:r(1.05,1.41),stretchY:r(.65,.89),stretchZ:r(.93,1.26),
  scale:r(1.87,2.46),rotateX:r(-52,-25),rotateZ:side*r(21,46),
  positionX:side*r(.31,.67),positionY:r(-.26,.13)
 });
}

const compositions={web,current:silk,tide,nebula,drift,lattice};
export function composeParticleStudy(state,id,options){
 const compose=compositions[id];
 if(compose)compose(state,options,options.r(-1,1)<0?-1:1);
 return state;
}
