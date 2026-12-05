import {rng} from './particle-model.js?v=99a93da0f5ef';

// Each score describes a different construction in the scene editor. The seed
// varies anatomical proportions, distributions and the framing independently.
const scores=[
 ['nacre','Spicole di madreperla','cells','solid',['organic','calm'],'glaze','15364f 39aaa1 fbd9a8 ff87a4','45294f a88fdb e6f0e2 f2a76e',
  ({r,n})=>({cellMorph:1,cellCore:r(.38,.57),cellBubbles:1,cellCount:n(9,24),cellSize:r(.4,.68),cellSizeVariation:r(.5,.86),cellExposure:r(.6,.95),cellSpines:r(.65,1),cellSpineCount:n(3,8),cellSpineLength:r(.43,1.05),cellSpineWidth:r(.09,.22),cellSpineBend:r(.15,.55),cellSpineVariation:.78,cellSeed:n(1,9999),cellBreath:.38,cellFlex:.34,cellPearl:.94,cellFilm:r(290,660),cellColorSpread:.79,cellClarity:.32,scale:r(.82,1.08)})],
 ['mineral','Cristallo a cavità','polyhedron','solid',['calm','electric'],'metal','12283a 34798d db9977 f4dfb0','211c39 6358b5 a8e5de f2ae68',
  ({r,n})=>({fractalAmount:1,fractalKind:n(2,3),fractalLevels:n(5,7),fractalFold:r(.82,1.16),fractalPower:r(5,9),fractalDetail:.009,rotateX:r(15,35),rotateY:r(23,49),rotateZ:r(-23,23),stretchZ:r(.7,1),scale:r(.84,1.12),coat:.48,anisotropy:.45,roughness:r(.22,.38)})],
 ['knot','Nastro smaltato','ring','solid',['electric','organic'],'lacquer','280b59 ff285d ffad0b 2ae4b2','0c245d 265bff ff3abb ffc349',
  ({r,n})=>({loopAmount:1,loopKnot:1,loopTurns:n(3,7),loopRadius:r(.62,.95),loopTube:r(.12,.25),loopFlat:r(.18,.8),loopTwist:r(-1.3,1.3),loopWave:r(.035,.12),loopBands:1,loopBandCount:n(2,7),loopBandAxis:r(0,1),rotateX:r(26,65),rotateZ:r(-35,35),scale:r(.96,1.2)})],
 ['quills','Spine pettinate','fibres','solid',['organic','electric'],'satin','082b22 5f9419 f5da4e ff7933','12245b 1c79bd 92eff0 e73e89',
  ({r,n})=>({volume:.72,filLength:r(.46,.93),filCore:.7,filCount:n(2200,4200),filWidth:r(.005,.012),filTaper:.96,filVariation:.59,filScatter:.68,filBend:r(.24,.56),filComb:r(.15,.63),filCurl:r(.08,.38),filFrizz:.08,filClump:r(.28,.65),filClumps:n(48,180),filSpread:.75,filBaseWidth:.62,filWind:r(.08,.26),filColor:.86,filColorScatter:.22,filRootShade:.7,stretchY:r(.73,1.18),scale:r(.85,1.03)})],
 ['veil','Veli sovrapposti','layers','solid',['calm','organic'],'glass','203a64 6aaac3 e6d6ef f6aa81','29283d 7a6593 eac6b2 9aefcd',
  ({r,n})=>({volume:.55,veilAmount:1,pVeilFromForm:1,pVeilMorph:1,pVeilMemory:.03,pVeilStyle:n(1,2),pVeilLayers:n(5,9),pVeilSpread:r(.72,.93),pVeilSpacing:r(.045,.15),pVeilTwist:r(-1.15,1.15),pVeilRipple:r(.12,.3),pVeilCrease:r(.06,.32),pVeilFolds:n(3,8),pVeilAsymmetry:r(.42,.85),pVeilOpacity:r(.21,.36),pVeilEdge:.76,pVeilFeather:.025,pVeilCoreDark:.8,pVeilLayerColor:.66,pVeilBreath:.23,pVeilFlow:.58,pVeilDelay:.36,stretchY:r(.82,1.18),rotateX:r(13,40),scale:r(1.05,1.32)})],
 ['petals','Rosetta di lamelle','shell','solid',['organic','calm'],'porcelain','52213d c95c76 ffc998 eae5ba','183a3e 48aa93 c5efb9 d886bd',
  ({r,n})=>({volume:.7,stretchY:r(.6,.9),petalAmount:.29,petalCount:n(5,8),petalRows:2,petalOpen:.72,petalLength:.43,petalWidth:.24,petalCurl:.36,structShell:r(.65,.94),structThickness:r(.035,.09),structRadial:1,structPetalCount:n(5,12),structPetalWidth:r(.42,.64),structLayers:r(.44,.8),structLayerCount:n(2,4),structLayerWidth:.42,structCurl:r(.28,.69),structFold:r(.08,.24),structFoldCount:n(3,6),structScallop:.6,structSpiral:r(-.65,.65),structStagger:.62,structTaper:.47,structCoreDark:.72,structCoreRadius:.22,rotateX:r(22,52),scale:r(1.02,1.32)})],
 ['reaction','Corallo inciso','volume','solid',['organic','electric'],'oxide','22312e 80ab70 e6c779 f6946e','192542 5a8aad f0a57b f2e7b6',
  ({r,n})=>({baseForm:n(0,1),stretchX:r(.9,1.4),stretchY:r(.7,1.2),lobeAmount:r(.23,.39),lobes:n(3,6),asymmetry:.18,growthAmount:1,growthVeins:.82,growthScale:r(1.5,3.8),growthDepth:r(.6,.92),growthExtrusion:r(.24,.5),growthOpening:r(.12,.32),growthContrast:1.75,growthColor:.93,growthCoverage:.55,growthWarp:r(.18,.48),growthFlow:.48,growthAge:n(270,460),growthSeed:n(1,9999),scale:r(.94,1.16)})],
 ['plates','Dischi sezionati','disc','solid',['electric','calm'],'metal','112842 455baf 65dedd f3c275','352b3e dc7061 ebab76 c1dbbb',
  ({r,n})=>({baseForm:n(0,2),stretchX:r(.95,1.29),stretchY:r(.76,1.18),stretchZ:r(.55,.95),structSlices:1,structSliceCount:n(4,8),structSliceWidth:r(.18,.47),structLayers:.75,structLayerCount:n(2,4),structLayerWidth:r(.18,.39),structCurl:r(-.3,.3),structShell:.65,structThickness:.095,structSpiral:r(-.55,.55),rotateX:r(22,46),rotateZ:r(-44,44),scale:r(.98,1.25)})],
 ['blossom','Infiorescenza','branches','particles',['organic','calm'],'petal','174947 58b083 f073bd fbf098','153967 7899ff fc78a2 ffeac3',
  ({r,n,p})=>({pCount:1800,pOpacity:0,botAttach:0,botStemLength:r(.68,.89),botStemWidth:r(1.05,1.48),botGrowth:1,botBranchGrowth:1,botLeafGrowth:.86,botFlowerGrowth:1,botShoots:n(1,3),botBranching:r(.76,1),botBranchDepth:n(0,1),botBranchLength:r(.95,1.38),botBranchVariation:.79,botSpread:r(.55,.9),botLeaves:r(.31,.59),botLeafVariation:.68,botBloom:.9,botBloomDelay:.2,botFlowerSize:r(1.25,2.1),botFlowerVariation:.66,botPetalCount:n(4,8),botPetalTip:r(-.67,.67),botPetalWidth:r(.9,1.55),botPetalFoldVariation:.65,botPetalSizeVariation:.58,botPetalColorVariation:.86,botPetalTintColor:p.at(-1),botPetalTintAmount:.34,filWind:.2,stemBend:r(-.38,.38),rotateX:r(-4,12),rotateY:r(-57,57),positionY:r(-.44,-.25),scale:r(1.42,1.74)})],
 ['web','Tela in tensione','fibres','particles',['organic','calm'],'satin','24324b 879fba d5c2d5 ebedca','272533 967387 efaf8d e9e4ce',
  ({r,n})=>({pCount:n(470,850),pSize:r(1.3,2.4),pSizeVar:.49,pFill:.12,pOpening:r(.1,.45),pThickness:.55,pOrganic:.26,pWarp:.13,pTravel:.23,pVortex:.15,pDepthFade:.17,pOpacity:.36,pLinks:.86,pLinkNodes:n(190,340),pLinkReach:r(.33,.51),pLinkWidth:r(.91,1.63),pLinkNeighbors:2,pLinkCurve:.24,pLinkStretch:7,pColorMode:3,structDensity:n(4,9),structThreadWidth:.55,structWeaveFinesse:.78,structWeaveGrowth:.28,structWeaveHierarchy:.62,structWeaveCradle:r(.68,.95),structWeaveNodes:r(.4,.69),structWeaveMembrane:r(.37,.68),structWeaveBranching:.8,structWeaveTension:.79,structWeaveVariation:.64,structWeaveCupSize:.73,structWeaveCupLight:.55,fiberTarget:'nodes',fiberPile:.22,fiberLength:.22,pFiberSheen:.71,stretchX:r(1.03,1.38),stretchY:r(.62,1.08),scale:r(1.38,1.73)})],
 ['current','Correnti di seta','ribbon','particles',['calm','organic'],'satin','201957 4b47de ff5d86 ffc33d','005552 00b8a7 d1ec45 ff862f',
  ({r,n})=>({pCount:n(220,620),pOpacity:.28,pOpening:r(.36,.8),pFill:.1,pThickness:r(.13,.39),pOrganic:.35,pTrailCount:n(1000,2200),pTrailLength:r(.27,.65),pTrailWidth:r(.52,1.34),pTrailOpacity:.79,pTrailTaper:.35,pTrailPersistence:.54,pColorMode:2,pColorScatter:.027,pTrailCoherence:.76,pTrailSoftness:.4,pTrailQuality:48,pFiberSheen:.62,pFiberSpread:.28,pTravel:.57,pVortex:.65,pFollow:.4,pTentacle:r(.08,.36),pMotionSoftness:.86,stretchX:r(1,1.4),stretchY:r(.58,1),scale:r(1.3,1.64)})],
 ['tide','Membrana in ricircolo','ring','particles',['organic','electric'],'glass','0b1765 163fd9 ff438f ffbd42','053e44 00a3ad b0f24e e3588a',
  ({r,n})=>({pCount:n(27000,40000),pSize:r(1.12,2.1),pOpacity:.84,pOpening:r(.18,.52),pThickness:r(.31,.67),pFill:.46,pOrganic:r(.49,.74),pDetail:4,pRough:.75,pWarp:.73,pCohesion:.87,pVortex:r(.66,.95),pReentry:r(1.2,1.9),pCounterflow:.16,pRandom:.018,pJitter:0,pTravel:.17,pMotionSoftness:.86,pFilm:.44,pFilmScale:1.87,pLumaVar:.26,pDepthFade:.63,pColorScatter:.018,pLighting:.91,pCloudHalo:.08,rotateX:r(-53,-24),rotateZ:r(-42,30),stretchZ:r(.7,1.08),scale:r(1.6,1.95)})],
 ['nebula','Polvere in controluce','volume','particles',['calm','electric'],'dust','0c1363 154bbf e24b92 f9b34d','113b2a 3a9d53 ddca2c ff7448',
  ({r,n})=>({pCount:n(20500,36000),pSize:r(1.18,2.1),pOpacity:.67,pSizeVar:.71,pOrganic:r(.43,.88),pFrequency:r(2,4.4),pWarp:r(.46,.94),pFill:1,pClumps:r(.24,.65),pLobes:n(3,7),pLobeDepth:.45,pWander:.23,pWanderScale:.9,pTravel:.21,pLighting:.97,pColorScatter:.14,pColorMode:2,pCloudHalo:.12,pVolumeContinuity:r(.3,.67),pVolumeTurbulence:.63,pVolumeFilaments:.4,pVolumeShadow:.63,pDepthFade:.69,stretchX:r(1.15,1.59),stretchY:r(.64,.92),scale:r(1.25,1.64)})],
 ['drift','Flussi ramificati','branches','particles',['organic','electric'],'ember','122f3d 228e8e eda647 faddab','302449 8f4dc1 f59ac2 f0d8be',
  ({r,n})=>({pCount:n(10500,23000),pSize:r(.85,1.9),pFill:.16,pOrganic:r(.38,.74),pTentacle:1,pTentacleCount:n(3,7),pTentacleLength:r(1.63,3.3),pTentacleTaper:r(1.2,3.5),pTentacleCurl:r(-1.13,1.13),pTentacleWave:.59,pTrailCount:n(320,680),pTrailLength:r(.08,.24),pTrailWidth:r(.4,1),pTrailOpacity:.58,pTrailFork:.49,pTrailForkSpread:.53,pTrailQuality:36,pColorMode:1,pTravel:.49,pWander:.18,pOrbitPrecession:.28,scale:r(.98,1.32)})],
 ['lattice','Reticolo orbitale','polyhedron','particles',['electric','calm'],'ember','042942 00a9cd aaf72d ffe972','330d59 e52e9d ff8379 e7f775',
  ({r,n})=>({pCount:n(580,1100),pSize:r(2.4,4.2),pSizeVar:.64,pNodeRatio:r(2.85,4.65),pFill:.11,pOpening:r(.19,.62),pThickness:r(.24,.54),pOrganic:.24,pLinks:1,pLinkNodes:n(420,820),pLinkReach:r(.22,.42),pLinkNeighbors:n(2,4),pLinkWidth:r(.78,1.49),pLinkCurve:r(.07,.31),pSignal:.47,pNeural:.56,pTravel:.31,pVortex:.39,pLobes:n(3,6),pClumps:.19,stretchX:r(.84,1.31),stretchY:r(.74,1.09),scale:r(1.4,1.8)})]
];

export const FLOW_STUDIES=scores.map(([id,name,family,engine,moods])=>({id,name,family,engine,moods}));
const byId=new Map(scores.map(row=>[row[0],row]));
// Crop distance and lateral framing are part of the subject. A silk current can
// travel through both sides of the frame; a cut crystal needs its entire outline.
const framing={
 nacre:[1.3,1.63,.37],mineral:[.92,1.07,.2],knot:[1,1.18,.27],quills:[1.15,1.8,.46],
 veil:[1.04,1.25,.25],petals:[.94,1.23,.16],reaction:[1.28,1.78,.5],plates:[1.06,1.37,.32],
 blossom:[1.28,1.55,.38],web:[1.55,2,.56],current:[1.8,2.32,.56],tide:[1.62,1.92,.47],
 nebula:[1.35,1.83,.46],drift:[.88,1.12,.32],lattice:[1.28,1.6,.4]
};
const optics={
 glaze:{metal:.15,roughness:.27,coat:.78,gloss:.91,scattering:.24,subsurface:.13,iridescence:.57,thinFilm:.41},
 glass:{metal:.08,roughness:.25,gloss:.91,coat:.55,transparency:.28,refraction:1.32,tintStrength:.24,dispersion:.09,iridescence:.31},
 metal:{metal:.84,roughness:.24,gloss:.78,coat:.45,anisotropy:.53,filmChroma:.32},
 lacquer:{metal:.12,emission:.11,gloss:.96,roughness:.25,coat:.72,coatRoughness:.05,colorSoftness:.31},
 satin:{metal:.17,roughness:.49,gloss:.63,lightWrap:.31,anisotropy:.48,scattering:.22},
 porcelain:{metal:.035,roughness:.46,gloss:.62,coat:.42,scattering:.43,subsurface:.34,sssRadius:.45},
 oxide:{metal:.36,roughness:.59,gloss:.56,coat:.22,anisotropy:.23},
 petal:{emission:.24,exposure:.61,metal:.02,roughness:.77,gloss:.28,pLighting:.97,scattering:.22,subsurface:.19,lightWrap:.26},
 dust:{metal:.05,roughness:.6,gloss:.46,scattering:.55,emission:.16},
 ember:{metal:.15,roughness:.39,gloss:.66,emission:.29,glow:.075}
};

function blend(a,b,t){
 return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
}
export function flowStudyPalette(studyId,seed=0,mood='organic'){
 const row=byId.get(studyId);
 if(!row)return [];
 const random=rng(seed^0x916427c3),offset={calm:.05,organic:.22,electric:.44}[mood]??.22;
 const t=random()<.5?offset*random():1-offset*random();
 const a=row[6].split(' '),b=row[7].split(' ');
 return a.map((color,i)=>blend('#'+color,'#'+b[i],t));
}

export function applyFlowStudy(state,studyId,{seed=state.seed??417,mood='organic',intensity=.55,variety=.65,palette}={}){
 const row=byId.get(studyId);
 if(!row)throw new RangeError('Studio Flow sconosciuto: '+studyId);
 const [,name,,engine,,finish,,,shape]=row;
 const random=rng(seed^0x742f81be),spread=.45+.55*variety;
 const r=(low,high)=>(low+high)/2+(random()-.5)*(high-low)*spread;
 const n=(low,high)=>Math.max(low,Math.min(high,Math.floor(r(low,high+1))));
 const p=Array.isArray(palette)&&palette.length?[...palette]:flowStudyPalette(studyId,seed,mood);
 const dark=p[0],light=p.at(-1),middle=p[Math.min(1,p.length-1)];
 const particles=engine==='particles';
 // Neutralise the inherited particle example. In particular a single visible
 // grain or trail would change the host of the independent botanical shoots.
 Object.assign(state,{engine,seed:seed>>>0,materialName:name,grainSource:particles?'cloud':'body',grainDispersal:particles?1:0,sceneGrains:particles?1:0,
  pLiving:0,pCount:particles?10000:0,pSize:1.35,pOpacity:.75,pFill:.3,pLargeCount:0,pLinks:0,pTrailCount:0,pTrailLength:0,pTrailOpacity:0,
  pLife:.08,pTravel:.25,pAttract:0,pMagnet:0,pRepel:0,pTentacle:0,pRandom:.09,pJitter:.02,pVortex:.27,pMotionSoftness:.73,pLighting:.8,
  palette:p,internalColor:middle,sssColor:light,pColorScatter:.075,colorLayers:0,bgMode:'gradient',background:blend('#030409',dark,.23),background2:blend('#050608',middle,.068),
  bgAngle:r(-145,145),bgWash:.04,bgShade:.09,positionX:r(-.2,.2),positionY:r(-.08,.08),rotateX:r(-28,37),rotateY:r(-65,65),
  rotateZ:r(-28,28),gradientAngle:r(-134,145),gradientScale:r(.85,1.95),gradientOffset:r(.03,.85),colorSoftness:r(.57,.96),
  environmentPower:r(.72,1.23),environmentAngle:r(-155,155),environmentRotate:true,emission:particles?.1:.035,glow:.025,
  thinFilm:0,iridescence:0,transparency:0,metal:.15,coat:.2,gloss:.7,roughness:.35,filmThickness:r(320,630),
  colorWaveAmount:r(.26,.64),colorWaveSwirl:r(-.6,.6),colorWaveBands:r(.6,2.3),exposure:r(-.07,.15),saturation:1+.16*intensity
 },optics[finish],shape({r,n,p}));
 const [near,far,offset]=framing[studyId],side=random()<.5?-1:1;
 state.scale*=r(near,far);
 state.positionX+=side*r(offset*.32,offset);
 if(finish==='porcelain'||finish==='lacquer'){
  state.bgMode='studio';state.background=blend('#14141c',dark,.64);state.background2=blend('#17121c',middle,.22);
 }
 // Alternate a lit cyclorama, a saturated colour field and deep backlight.
 // The ground is derived from the chosen palette, including custom colours.
 if(studyId==='mineral'||studyId==='plates'){
  state.bgMode='gradient';state.background=blend('#fff6de',light,.27);state.background2=blend('#9c9b9d',middle,.48);
  state.colorSoftness=.48;state.environmentPower=.88;
 }else if(studyId==='knot'){
  state.background=blend(dark,middle,.72);state.background2=blend('#e9b868',light,.65);
  state.colorLayers=.35;state.saturation=1.27;state.exposure=.22;
 }else if(studyId==='veil'){
  state.background=blend('#020c1f',dark,.61);state.background2=blend('#42223e',middle,.42);
 }else if(studyId==='current'||studyId==='web'){
  state.emission=.29;state.pLighting=.65;state.exposure=.39;state.saturation=1.48;state.colorSoftness=.57;
  state.background=blend('#020316',dark,.36);
 }else if(studyId==='nebula'||studyId==='tide'||studyId==='drift'){
  state.emission=.28;state.saturation=1.45;state.exposure=.32;
 }
 if(state.lights?.[0])Object.assign(state.lights[0],{enabled:true,color:blend('#fffdfa',light,.22),power:r(1.45,2.12),size:r(1.15,2.25),x:r(-2.75,-1.15),y:r(1.25,2.65),z:r(1.8,3.25)});
 if(state.lights?.[1])Object.assign(state.lights[1],{enabled:true,color:blend('#faf4ff',middle,.83),power:r(.95,1.65),size:r(.55,1.38),x:r(1.57,2.95),y:r(-1.65,1.2),z:r(-2.75,-.9)});
 return state;
}
