import {DEFORM_KINDS,DEFORM_ORDERS} from './deformation-stack.js?v=ba0b5b100d2c';
import {WARP_CHANNELS} from './warp-map.js?v=ba0b5b100d2c';
import {BASE_FORMS} from './base-forms.js?v=ba0b5b100d2c';
import {BOTANICAL_SCALE_KEYS} from './botanical-model.js?v=ba0b5b100d2c';
import {sliderTransfer} from './parameter-scales.js?v=ba0b5b100d2c';

// Renderer units and display units are deliberately separate. For example a
// point radius lives in scene coordinates, while a sprite diameter is measured
// in render pixels and the skin scale is a dimensionless multiplier.
const definitions=new Map();
function register(kind,unit,factor,keys){
 for(const key of keys.trim().split(/\s+/))definitions.set(key,{kind,unit,factor});
}
register('percent','%',100,`
 transparency metal roughness gloss iridescence emission gradientOffset glow motion
 hollow thinShell fullness coat coatRoughness dispersion tintStrength anisotropy surfaceTexture
 translucency scattering thinFilm subsurface vignette grounding groundShadow groundCaustic
 filmIslands filmPattern filmPatternDetail filmChroma filmDuo textureRandomness textureLink texturePatch
 colorLayers colorLayerShift colorLayerMix growthAmount growthVeins growthColor growthCoverage growthRoughness
 growthWarp growthFlow growthExtrusion growthOpening grainDispersal sceneGrains
 veilAmount pVeilMorph pVeilMemory pVeilSpread pVeilCrease pVeilAsymmetry pVeilOpacity
 pVeilEdge pVeilCoreDark pVeilLayerColor pVeilRhythm pCloudHalo pCellAmount pCellVariation
 pCellRelief pSelfShadow pVolumeShadow pShadow pLivingBlend pSurfaceBind pLivingOcclusion
 shellRing shellFlute shellRoll shellBend shellLobe shellRatio shellWave shellCurl shellRays shellPleat shellRibbon shellSweep
 pVolumeSkin pVolumeLattice pVolumeDroplets pVolumePitch pVolumeCohesion pVolumeViscosity pVolumeBounce pVolumeDolly pVolumeContinuity pVolumeTurbulence pVolumeFilaments pVolumePorosity pVolumeGrain pVolumeSmoke pVolumePleat pVolumeRoll pSheetRoll pSheetFray pBundleAmount pSelfContact pVolumeHold
 pFray pThreadOpacity pWeft pElastic pBend pSkin pSkinOpening pPores pSkinFollow pLinkSurface pLinks
 pFilm pFilmVariation pFiberSheen pFiberSpread pLife pSignal pTrailFork pTrailPulseWidth pPropagation
 pNeural pConnect pSizeVar pOpacity pOpening pThickness pFill pClumps pLobeDepth pRough pWarp
 pCohesion pRandom pJitter pBreath pMotionSoftness pFollow pOrbitOval pOrbitSpread pOrbitDrift
 pWander pFlowBalance pTentacle pTentacleWave pSpaceWarp pOuter pRhythm pPause pSpeedSpread
 pTrailLength pTrailOpacity pTrailTaper pTrailScatter pTrailStraighten pTrailPersistence pTrailSoftness
 pTrailCoherence pTrailDensity pColorScatter pLumaVar pDepthFade pLighting
 botGrowth botBranchGrowth botLeafGrowth botFlowerGrowth botAttach botStemVariation botBranching
 botSpread botBranchVariation botLeaves botLeafVariation botBloom botBloomDelay botFlowerVariation
 botPetalColorVariation botPetalTintAmount botPetalOpacity fiberPile fiberGrowth lightWrap lightBounce
 filTintAmount filOpacity filCore filTaper filVariation filScatter filFrizz filClump filBaseCurve
 filBaseBlend filRibbon filBranchAmount filPulseWidth filColor filColorScatter filRootShade
 loopBands loopBandAxis loopAmount loopKnot loopFlat structShell structFibres structWeft
 structWeaveVariation structWeaveNodes structWeaveMembrane structWeaveGrowth structWeaveCup
 structWeaveBranching structWeaveCradle structWeaveFlex structWeaveRelease structWeaveFront
 structWeaveTension structWeaveHierarchy structWeaveAlignment structWeaveFlare structSlices
 structSliceWidth structFan structFanBias structRadial structPetalWidth structLayers structLayerWidth
 structScallop structStagger structTaper structCoreDark cellMorph cellBubbles cellSizeVariation
 cellExposure cellMagnet cellPull cellLean cellStretch cellSpread cellSpines cellSpineTaper cellSpineVariation cellPearl
 cellColorSpread cellClarity fractalAmount petalCollision petalSphereCollision petalContactStiffness
 petalDirectionSpread petalWeave petalFlow
 finishRgbMix finishMosaicMix finishFeedbackMix finishFeedbackMemory finishFeedbackZoom
 finishFeedbackThreshold finishFeedbackInk finishFeedbackLumen finishPrintOverlap finishPrintSoftness
 finishPrintNegative finishBrushRadius finishBrushStrength finishPaletteMap finishPaletteBlur
 finishWarpNeutral finishWarpGainX finishWarpGainY finishWarpMix finishWarpDecay finishWarpImage finishWarpMotion finishGlassMix finishGlassRipple
 finishGlassShine finishGlassMotion finishScanMix finishScanThreshold finishGlitchAttack finishGlitchRelease
 finishGlitchHorizontal finishGlitchDirectionRandom finishGlitchCross finishGlitchSizeRandom finishGlitchRhythm
 finishGlitchScatter finishGlitchRenew finishEdgeThreshold finishEdgeSoftness finishEdgeMix finishGlitchCoverage
 finishGlitchMix finishGlitchDuty finishGlitchSoftness finishGlyphRandom finishGlyphFontRandom
 finishGlyphSizeRandom finishGlyphJitter finishGlyphRhythm finishGlyphScale finishGlyphSoftness
 finishGlyphMix finishGlyphVariation textureDepth textureOrganic textureWrinkles textureFolds textureWear
 textureRipples petalGrowth petalWander petalReentry petalKnots petalRidges petalDisorder petalAmount
 petalOpen petalInflate petalSharp petalCoverage petalBlend petalRandom colorWaveAmount colorWaveWarp
 bgWash bgShade roundness holeShape environmentRefraction focusBlur dynAmount dynStiffness dynDamping
 dynCoupling dynGust dynTurbulence dynPin dynBounce dynFriction
 path.adherence path.softness body.deadzone body.offsetX body.offsetY audio.threshold audio.rhythmSoftness
 motion.hold motion.pace light.softness light.pulse.amplitude playground.mix`);
register('percent','%',100,'bioTree bioFan bioSmoke bioCoral bioLenia bioWater bioSwarm bioTransfer bioTrails bioSupport bioAttach bioFlow bioFlex bioLeaves bioFold bioRepel bioLift bioNet bioCompetition bioIso');
register('count','',1,'bioSites bioBranches bioLevels bioLaminae bioLayers');
register('angle','°',1,'bioTurn bioAngle');
register('distance','u',1,'bioCubes');
register('multiplier','×',1,'bioScale');
register('percent','%',100,'flowWarpAmount flowWarpDetail');
register('percent','%',100,'deform1Gain deform2Gain deform3Gain');
register('percent','%',100,'fieldSoftness fieldGrainSize fieldFiberLength fieldDensity fieldTint fieldShift');
register('distance','u',1,'fieldX fieldY fieldZ fieldRadius');
register('angle','°',1,'fieldAngle fieldTilt fieldTwist');
register('identifier','',1,'fieldSeed');
register('multiplier','×',1,'deform1Width deform2Width deform3Width deform1Center deform2Center deform3Center');
register('multiplier','×',1,'flowWarpScale');
register('cycles','cicli',1,'flowWarpCycles');
register('percent','%',1,'finishFeather audio.rhythmWidth audio.clipSeam path.coverage path.release region.x region.y region.w region.h');
register('angle','°',1,`orbit rotateX rotateY rotateZ gradientAngle textureAngle anisotropyAngle environmentAngle
 lightAngle light2Angle lightHeight light2Height bgAngle petalPhase pOrbitTilt focusTilt
 finishRgbAngle finishGlitchAngle finishScanAngle finishGlassAngle finishFeedbackAngle finishGlyphRotation
 dynWindAngle botStemAzimuth botBranchAzimuth botLeafAzimuth botFlowerAzimuth
 motion.phase motion.pacePhase light.roll light.cone light.orbit.amplitude body.rotation`);
register('angle','°',360,`filPhase loopPhase petalFlowPhase petalOrbitPhase structFlowPhase
 cellBreathPhase cellSpinePhase colorWavePhase path.phase audio.rhythmPhase`);
register('multiplier','×',1,`stretchX stretchY stretchZ speed scale saturation contrast gradientScale
 holeAspect cutAspect iridScale textureScale colorLayerScale growthScale growthContrast growthDiffusion
 finishPaletteScale finishWarpScale finishGlyphDensity filmPatternScale pGrainSpacing pGroupSpacing
 pSkinScale pLinkStretch pFilmScale pSizeRatio pNodeRatio pWanderScale pWarpScale pFrequency
 dynObstacleAspect structWeavePitch structWeaveFinesse structWeaveReach structWeaveCupSize structWeaveSpread
 botPetalWidth filBranchLength filBaseHeight audio.gain audio.onsetSensitivity body.gainX body.gainY
 body.moveAmount body.turnAmount body.sizeAmount audio.mix environmentPower`);
register('multiplier','×',1,[...BOTANICAL_SCALE_KEYS,'pVolumeDensity','pVolumeScale'].join(' '));
register('distance','u',1,`positionX positionY hole holeX holeY cut cutX cutY rimRound wallThickness sssRadius
 stemRadius petalLength petalWidth filLength filWidth loopRadius loopTube structThickness cellCore
 cellSize cellSpineLength cellSpineWidth cellJoin petalContactGap fractalDetail focusDepth
 pSkinThickness pSkinOffset pLinkMinReach pLinkReach pCellSize pRadius pVeilSpacing
 pSelfShadowBias pOpticalExtent pShadowHeight dynExtent dynFloorY dynObstacleX dynObstacleY dynObstacleZ dynObstacleSize dynMargin
 light.x light.y light.z light.size light.length light.range field.x field.y field.z field.radius
 path.z path.radius path.orbitRadius body.z body.radius`);
register('pixels','px',1,`pSize pThreadWidth pTrailWidth pLinkWidth finishRgbR finishRgbG finishRgbB
 finishCellX finishCellY finishGlitchAmount finishGlitchBand finishGlitchSplit finishGlitchWidth
 finishGlyphCell finishGlyphRadius finishWarpAmount finishGlassAmount finishGlassSize finishGlassBlur
 finishGlassDispersion finishScanSpacing finishScanWidth finishScanDepth finishScanSmooth finishEdgeWidth`);
register('seconds','s',1,'duration finishPrintLife audio.recordSeconds audio.attack audio.release audio.onsetHold body.hold body.fade');
register('milliseconds','ms',1,'finishGlitchFlashMs');
register('frequency','Hz',1,'dynFrequency audio.lowCut audio.highCut');
register('tempo','BPM',1,'audio.bpm playground.bpm');
register('length','nm',1,'cellFilm filmThickness');
register('exposure','EV',1,'exposure');
register('turns','giri',1,'filWrap filCurlTurns pLinkTurns pSheetTurns environmentCycles filmCycles path.orbitTurns');
register('cycles','cicli',1,`motion.cycles path.cycles pCycles pWanderCycles pVeilCycles pTentacleCycles pWarpCycles
 pPulse filPulseCycles finishGlitchCycles finishWarpCycles finishGlassCycles finishScanCycles finishGlyphCycles growthCycles`);
register('identifier','',1,'cellSeed growthSeed finishGlyphSeed finishGlitchSeed finishWarpSeed textureSeed pMotionSeed pShadowLight');
register('native','',1,`growthFeed growthKill temperature photoTint gamma refraction fractalPower
 light.power field.strength field.swirl path.strength body.strength body.swirl body.smoothing audio.curve`);
register('percent','%',100,`pVeilFlow pBundleSpread pTrailForkSpread pOrbitPrecession pBundleDelay
 pLinkCurve botPetalSizeVariation botPetalFoldVariation filCurl filSpread filBranchSpread
 cellSpineBend cellBreath cellFlex petalRoot filmFlow filmSwirl grain
 flow.intensity flow.variety flow.grainMix playground.master lfo.depth sequence.amount`);
register('pixels','px',1,'grainSize');
register('percent','%',100,'pVeilDelay structDelay');
register('angle','°',360,'lfo.phase');
register('distance','u',1,`pFoldDepth pVeilRipple structWeave structFold structRuffle structCoreRadius
 edge`);
register('multiplier','×',1,'dynMass dynFields fractalFold flow.speed');
register('seconds','s',1,'playground.duration motionPeriod');
register('tempo','BPM',1,'bpm');
register('turns','giri',1,'loopTurns');
register('count','',1,`light.grid pVeilLayers pVeilFolds pCellDensity pBundles pStrands pFoldCount pPoreCount
 pLinkNodes pLinkNeighbors pNodes pSymmetry pDistributionCells pLargeCount pCount pLobes pDetail
 pTentacleCount pPoles pBranches pTrailCount pTrailQuality botShoots botBranchDepth botPetalCount
 filCount filClumps loopBandCount structDensity structSliceCount structPetalCount structLayerCount
 structFoldCount cellCount cellSpineCount fractalLevels petalContactPasses petalWeaveTurns finishWarpLayers
 finishScanFrequency petalCount petalRows lobes growthAge`);
// These fields are coefficients, exponents, interpolated shapes or relative
// amplitudes. Labelling them as degrees, percent, or physical units would
// imply a linear physical meaning that the underlying shaders do not have.
register('native','',1,`pVeilStyle pVeilTwist pVeilFeather pVeilCoreRadius pVeilBreath
 pCloudCore pCloudRadius pCellAspect pCellLight pSelfShadowSoftness pCausticSoftness pCaustic
 pShadowSoftness pContactClearance pInflate pContract pTrailPulse pSizeSpread pSizeBias pSoftness
 pOrganic pVortex pCounterflow pReentry pTravel pTentacleLength pTentacleTaper pTentacleCurl
 pWarpTwist pAttract pRepel pMagnet pField pReach pTrailFade botStemDirection botBranchDirection
 botBranchBend botLeafDirection botLeafBend botFlowerDirection botFlowerBend botPetalTip
 fiberLength filBend filComb filBaseWidth filPulse filWind loopTwist loopWave structThreadWidth
 structWeaveSlope structWeaveArch structWeaveRootBend structWeaveTipBend structWeaveRearX structWeaveRearY
 structWeaveCupLight structGrowth structCurl structBreath structFlap structSpiral finishPaletteOffset
 finishScanWave finishGlyphGlow petalCoil petalCurl stemAmount stemBend colorWaveHeight colorWaveRadius
 colorWaveSwirl colorWaveBands bgHeight bgSoftness taper bendX bendY lobeAmount pinch fresnel iridShift
 absorption scatterDirection brightness blacks highlights lensDistortion filmPatternWarp textureWarp growthDepth
 volume deform asymmetry twist waves waveScale thickness colorSoftness lightPower lightSize light2Power
 light2Size dynGravity dynWind`);

const sequence=names=>names.map((label,value)=>({value,label}));
const yesNo=sequence(['Spento','Acceso']);
const choices={
 ...Object.fromEntries([1,2,3].flatMap(slot=>[
  ['deform'+slot+'Kind',sequence(DEFORM_KINDS)],['deform'+slot+'Axis',sequence(['X','Y','Z'])]
 ])),
 deformOrder:sequence(DEFORM_ORDERS.map(row=>row.map(i=>'ABC'[i-1]).join(' → '))),
 fieldPattern:sequence(['Sfera','Gradiente','Rumore 3D']),
 pVolumeSource:sequence(['Scena attuale','Corpo','Granelli','Struttura']),
 baseForm:sequence(BASE_FORMS),pSprite:sequence(['Granello','Disco','Anello','Scintilla']),
 pLiving:sequence(['Spenta','Fibre','Tessuto','Membrana','Veli']),
 pVeilSourceKind:sequence(['Superficie','Fibre','Tessuto','Membrana','Granelli']),
 pVeilFromForm:yesNo,dynFloor:yesNo,
 'motion.enabled':yesNo,'light.enabled':yesNo,'light.visible':yesNo,
 'motion.direction':[{value:-1,label:'Inverso'},{value:1,label:'Normale'}],
 pDirection:[{value:-1,label:'Inverso'},{value:1,label:'Normale'}],
 fractalKind:sequence(['Mandelbulb','Menger','Mandelbox','Mandelbulb classico']),
 pColorMode:sequence(['Solidale alla forma iniziale','Identità della particella','Fasci e filamenti','Campo nello spazio']),
 dynObstacle:sequence(['Nessuno','Sfera','Scatola','Capsula']),
 finishWarpChannelX:sequence(WARP_CHANNELS),finishWarpChannelY:sequence(WARP_CHANNELS),
 finishGlassShape:sequence(['Scanalature','Lenti','Prisma']),
 finishGlyphStyle:sequence(['ASCII','Ricamo','Punti']),
 finishGlyphFont:sequence(['Monospazio','Serif','Sans serif','Monospazio leggero']),
 finishGlyphSet:sequence(['ASCII','Binario','Numeri','Lettere','Personalizzato']),
 finishGlitchShape:sequence(['Bande orizzontali','Blocchi','Bande verticali','Orizzontali + verticali'])
};
const namespace={lights:'light',forcePoints:'field',forcePaths:'path',force:'field',guide:'path',
 bodyTracking:'body',audioReactive:'audio',finishRegions:'region'};
function semanticKey(key){
 const parts=String(key).split('.'),first=namespace[parts[0]]||parts[0],last=parts.at(-1);
 if(parts.length===1)return first;
 if(first==='motions'||first==='motion'){
  if(last==='amplitude'&&parts.length>2)return parts[1];
  return 'motion.'+last;
 }
 if(first==='light'&&parts.length>2&&(parts.at(-2)==='orbit'||parts.at(-2)==='pulse')){
  return last==='amplitude'?'light.'+parts.at(-2)+'.amplitude':'motion.'+last;
 }
 return first+'.'+last;
}

const formatters=new Map();
export function italianNumber(value,digits=3){
 const precision=Math.min(14,Math.max(0,Math.round(digits)));
 if(!formatters.has(precision))formatters.set(precision,new Intl.NumberFormat('it-IT',{maximumFractionDigits:precision,useGrouping:'always'}));
 return formatters.get(precision).format(Math.abs(value)<1e-12?0:value);
}
const clean=n=>Number(n.toPrecision(15));
const decimals=n=>Math.min(12,((String(n).split('e')[0].split('.')[1]||'').length)-Math.min(Number(String(n).split('e')[1]||0),0));
const native={kind:'native',unit:'',factor:1},count={kind:'count',unit:'',factor:1};
const namedUnit=/[·(]\s*(°|px|nm|s|ms|EV|×|Hz|BPM|%|secondi)\s*\)?$/i;
const kinds={secondi:'seconds',s:'seconds',ms:'milliseconds',Hz:'frequency',BPM:'tempo',px:'pixels',nm:'length','°':'angle','×':'multiplier','%':'percent',EV:'exposure'};
const unitNames={u:'Unità di scena',pp:'Punti percentuali','×':'Moltiplicatore',EV:'Stop di esposizione',
 Hz:'Hertz (cicli al secondo)',BPM:'Battiti al minuto',px:'Pixel',nm:'Nanometri',s:'Secondi',ms:'Millisecondi',
 '°':'Gradi','%':'Percentuale'};

export function parameterUnits(key,range){
 const [label,lo,hi,step]=range;
 const amplitude=String(key).endsWith('.amplitude');
 const id=semanticKey(key),enumeration=amplitude?null:choices[id]||null;
 let def=definitions.get(id);
 if(!def){
  const suffix=String(label).match(namedUnit)?.[1];
  def=suffix?{kind:kinds[suffix]||'native',unit:suffix==='secondi'?'s':suffix,factor:1}:step>=1?count:native;
 }
 const {factor:multiplier}=def;
 const unit=def.kind==='percent'&&amplitude?'pp':def.unit;
 const kind=enumeration?'choice':def.kind;
 const transfer=sliderTransfer(id,lo,hi,step,kind);
 const number=raw=>clean(raw*multiplier),raw=value=>clean(value/multiplier);
 const displayMin=number(lo),displayMax=number(hi),displayStep=number(step);
 const precision=Math.max(decimals(displayStep),decimals(displayMin),decimals(displayMax));
 // Keep useful sub-step values from imported projects readable. This is a
 // display decision only; raw(), number() and the scene retain full precision.
 function placesFor(value){
  if(kind==='count'||kind==='identifier'||kind==='choice')return precision;
  return value===lo||value===hi?precision:Math.min(12,decimals(displayStep)+2);
 }
 const inputNumber=value=>Number(number(value).toFixed(placesFor(value)));
 const axisUnit=offset=>offset&&kind==='percent'?'pp':unit;
 function format(value,{offset=false,digits}={}){
  if(!Number.isFinite(value))return '—';
  if(!offset&&!amplitude){
   const option=enumeration?.find(item=>item.value===value);
   if(option)return option.label;
   if(id==='botPetalCount'&&value===0)return 'Automatico';
   if(id==='pNodeRatio'&&value===0)return 'Come i granelli';
   if(id==='pShadowLight')return value<0?'Automatica':'Luce '+italianNumber(value,0);
  }
  const scaled=number(value),suffix=axisUnit(offset),places=digits??placesFor(value);
  const shown=Number(scaled.toFixed(Math.min(14,Math.max(0,places))));
  const sign=(offset||transfer.bipolar)&&shown>0?'+':'';
  return sign+italianNumber(shown,places)+(suffix?(['°','%','×'].includes(suffix)?'':' ')+suffix:'');
 }
 return {...transfer,kind,unit,unitName:unitNames[unit]||unit,multiplier,choices:enumeration,
  classified:definitions.has(id)||!!enumeration,
  displayMin,displayMax,displayStep,precision,number,inputNumber,raw,format,
  numberStep:Math.abs(displayMin/displayStep-Math.round(displayMin/displayStep))>1e-8?'any':displayStep,
  field:(name,offset=false)=>name+(axisUnit(offset)?' ('+axisUnit(offset)+')':'')
 };
}
