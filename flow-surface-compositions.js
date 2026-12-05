// Set the anatomy and its optical scale together. Each pair of variations
// uses the same editable controls, so the score can keep moving the material.
import {mixSwatches as flowColorMix} from './material-color.js?v=06c03fe6b716';

function ground(s, base, stop, amount, upper=base) {
 const pigment=s.palette[stop % s.palette.length];
 s.bgMode='gradient';
 s.background=flowColorMix(base,pigment,amount);
 s.background2=flowColorMix(upper,pigment,amount*.46);
}

function nacre(s,{r,n},shell,side) {
 Object.assign(s,{
  cellCore:shell?.36:.39,cellCount:shell?n(27,32):n(22,28),cellSize:shell?r(.63,.82):r(.72,.93),
  cellExposure:shell?r(.74,.95):r(.66,.88),cellStretch:shell?.40:.72,cellSpread:shell?.81:.61,
  cellSizeVariation:r(.88,.99),cellJoin:r(.054,.096),cellSpineCount:shell?n(8,12):n(6,10),
  cellSpineLength:shell?r(.87,1.26):r(1.19,1.71),cellSpineWidth:shell?.14:.18,cellSpineBend:shell?.40:.60,
  cellSpineVariation:.90,cellBreath:.39,cellFlex:.49,cellPearl:.70,cellClarity:r(.40,.58),
  cellColorSpread:.89,cellFilm:shell?r(370,470):r(530,655),metal:.19,roughness:.27,coat:.47,
  thinFilm:.28,filmPattern:.38,filmPatternScale:2.4,filmPatternWarp:.36,filmChroma:.43,
  stretchX:shell?1.46:.84,stretchY:shell?.70:1.40,stretchZ:1.04,volume:.85,
  rotateX:r(7,33),rotateY:r(24,72),rotateZ:side*r(17,34),positionX:side*r(.34,.61),positionY:r(-.12,.14),
  scale:shell?r(1.75,2.1):r(1.57,1.83),environment:'studio',environmentPower:.76,emission:.015,
  colorWaveAmount:.22,colorLayers:.51,colorLayerScale:1.65,colorLayerMix:.34
 });
 ground(s,shell?'#161921':'#16101d',0,.32,'#050813');
}

function mineral(s,{r,n},strata,side) {
 // The classic bulb's orbit trap is what gives the exposed terraces distinct
 // colours. Layer scale sets their spacing independently of the fold geometry.
 Object.assign(s,{
  fractalKind:strata?3:2,fractalPower:strata?r(6.6,8.7):8,fractalFold:strata?1:r(.74,.97),
  fractalDetail:r(.003,.008),fractalLevels:n(6,8),volume:strata?.89:.78,
  stretchX:strata?1.15:1.33,stretchY:strata?.88:1,stretchZ:strata?.95:.85,
  rotateX:strata?r(69,91):r(14,32),rotateY:r(16,39),rotateZ:side*r(6,26),
  scale:strata?r(2.06,2.46):r(1.73,2.14),positionX:side*r(.48,.75),positionY:side*r(.09,.22),
  roughness:.34,metal:.54,gloss:.83,coat:.34,anisotropy:.31,environment:'studio',environmentPower:.71,
  colorLayers:1,colorLayerScale:strata?r(.65,1.07):r(1.4,2.05),colorLayerMix:.04,colorLayerShift:r(.04,.32),
  gradientScale:1.16,colorWaveAmount:.07,colorSoftness:.42,saturation:1.18,exposure:.26
 });
 ground(s,'#071311',0,.17,'#171422');
}

function knot(s,{r,n},folded,side) {
 Object.assign(s,{
  loopTurns:folded?5:3,loopRadius:folded?r(.42,.58):r(.61,.79),loopTube:folded?r(.24,.33):r(.26,.35),
  loopFlat:folded?r(.59,.79):r(.21,.41),loopTwist:side*(folded?r(.87,1.49):r(.43,1.04)),
  loopWave:folded?.14:.093,loopBands:1,loopBandCount:folded?n(3,5):n(2,4),loopBandAxis:folded?.94:.29,
  colorWaveAmount:.13,colorLayers:0,colorSoftness:r(.036,.105),gradientScale:1.15,
  textureDepth:.19,textureScale:2.28,textureOrganic:.27,textureAngle:folded?34:-67,
  textureWrinkles:.21,textureRipples:.22,textureLink:.68,
  anisotropy:.72,anisotropyAngle:folded?38:14,roughness:folded?.26:.19,coat:.78,coatRoughness:.11,
  environment:'studio',environmentPower:.61,exposure:.17,emission:.018,
  stretchX:folded?1.2:.88,stretchY:folded?.83:1.13,rotateX:folded?r(45,67):r(37,54),
  rotateY:side*r(14,39),rotateZ:side*r(14,35),scale:folded?r(1.58,1.92):r(1.6,1.98),
  positionX:side*r(.28,.62),positionY:r(-.21,.20)
 });
 ground(s,folded?'#1e2133':'#d6cec3',1,folded?.36:.18,folded?'#06080e':'#86889d');
}

function quills(s,{r,n},silk,side) {
 // Fine parallel ribbons and stiff radial needles need different root spacing,
 // taper and base flares. Both retain an analytical host in the live renderer.
 Object.assign(s,{
  filLength:silk?r(.81,1.14):r(.48,.78),filCore:silk?.28:.65,filCount:silk?n(1700,2650):n(2250,3400),
  filWidth:silk?r(.0045,.008):r(.009,.015),filTaper:silk?.38:.93,filVariation:silk?.30:.67,
  filBaseWidth:silk?.16:1.35,filBaseHeight:silk?1:2.55,filBaseCurve:.62,filScatter:.78,
  filClump:silk?.83:.64,filClumps:silk?n(32,59):n(78,133),filSpread:silk?.64:.84,
  filBend:silk?.76:.19,filComb:side*(silk?.84:.26),filCurl:silk?.35:.10,filCurlTurns:silk?1.32:.67,
  filRibbon:silk?.78:.09,filFrizz:silk?.024:.036,filWind:silk?.18:.10,
  filColor:.88,filRootShade:.82,filColorScatter:silk?.41:.25,filTintAmount:.15,filTintColor:s.palette.at(-1),
  metal:silk?.48:.29,roughness:silk?.31:.44,anisotropy:silk?.82:.61,gloss:.86,
  lightWrap:.19,emission:.105,environment:'studio',environmentPower:.73,colorSoftness:.57,
  stretchX:1.43,stretchY:.64,stretchZ:1.04,volume:.77,rotateX:r(28,51),
  rotateY:side*r(20,54),rotateZ:side*r(17,31),scale:silk?r(2.48,2.91):r(2.08,2.58),
  positionX:side*r(.64,.94),positionY:-r(.33,.51)
 });
 ground(s,'#070d14',0,.22,'#171523');
}

function veil(s,{r,n},fan,side) {
 Object.assign(s,{
  pVeilStyle:fan?r(.03,.24):r(.72,.96),pVeilLayers:fan?n(4,7):n(7,11),
  pVeilSpread:fan?r(.32,.54):r(.66,.83),pVeilSpacing:fan?r(.11,.18):r(.060,.105),
  pVeilTwist:side*(fan?r(1.09,1.57):r(.67,1.05)),pVeilRipple:r(.23,.33),
  pVeilCrease:fan?.91:.71,pVeilFolds:fan?n(3,6):n(4,7),pVeilAsymmetry:fan?.96:.81,
  pVeilOpacity:fan?r(.16,.23):r(.11,.17),pVeilFeather:r(.005,.013),
  pVeilEdge:1,pVeilCoreDark:fan?.22:.64,pVeilCoreRadius:fan?.055:.12,
  pVeilLayerColor:.76,pVeilDelay:.48,pVeilRhythm:.39,pVeilFlow:.64,pVeilBreath:.19,
  pLighting:.83,pFilm:.48,thinFilm:.62,iridescence:.63,roughness:.49,colorWaveAmount:.17,
  colorWaveSwirl:side*.41,gradientAngle:r(-24,17),gradientScale:r(.85,1.35),
  stretchX:fan?1.48:1.13,stretchY:fan?.73:.97,stretchZ:fan?1.60:1.35,volume:.91,
  rotateX:fan?r(17,39):r(-9,16),rotateY:side*r(15,35),rotateZ:side*r(21,46),
  scale:fan?r(1.87,2.32):r(1.67,1.94),positionX:side*r(.31,.67),positionY:r(-.18,.13),
  glow:.017,emission:.045
 });
 ground(s,fan?'#0c1820':'#dedbdc',0,fan?.27:.14,fan?'#201a28':'#a9a7af');
}

function petals(s,{r,n},closed,side) {
 // Independently curved, transmitting leaves expose an iris at the centre.
 // Removing the original shell avoids filling those gaps with a second body.
 Object.assign(s,{
  petalAmount:0,structShell:0,structRadial:0,structLayers:0,structFan:1,structFanBias:closed?.13:.54,
  structThickness:closed?.022:.015,structPetalCount:closed?n(9,12):n(6,9),structPetalWidth:closed?.84:.94,
  structScallop:closed?.24:.12,structCurl:closed?.76:.56,structFold:closed?.34:.24,
  structFoldCount:closed?3:2,structGrowth:closed?.049:.096,structFlap:closed?.12:.19,
  structFlowPhase:r(.24,.67),structSpiral:side*r(.095,.22),structStagger:r(.22,.47),
  structTaper:r(.65,.85),structRuffle:r(.042,.088),structCoreDark:closed?.58:.40,structCoreRadius:closed?.106:.072,
  transparency:closed?.82:.86,thinShell:1,refraction:1.24,thickness:.31,translucency:.17,scattering:.08,
  subsurface:0,thinFilm:.12,coat:.24,roughness:closed?.43:.37,metal:.02,gloss:.51,
  tintStrength:.68,absorption:.11,emission:.012,environment:'studio',environmentPower:.27,
  gradientAngle:side*24,colorWaveAmount:.36,colorWaveSwirl:.59,colorSoftness:.49,
  volume:closed?.60:.68,stretchX:closed?1.05:1.31,stretchY:closed?1.08:.84,
  rotateX:closed?r(13,29):r(29,48),rotateY:side*r(8,24),rotateZ:side*r(21,45),
  scale:closed?r(1.53,1.83):r(1.78,2.04),positionX:side*r(.26,.45),positionY:r(-.14,.11)
 });
 ground(s,'#eee4d8',1,.15,'#bebdc5');
}

function reaction(s,{r,n},reef,side) {
 Object.assign(s,{
  baseForm:0,volume:reef?.82:.68,asymmetry:reef?.12:.08,lobes:reef?3:4,lobeAmount:reef?.14:.085,
  growthVeins:1,growthScale:reef?r(3.1,4.2):r(2.1,3.0),growthDepth:reef?.20:.32,
  growthExtrusion:reef?.19:.105,growthOpening:reef?.79:.39,growthContrast:reef?1.30:1.66,
  growthColor:.95,growthCoverage:reef?.74:.62,growthRoughness:.45,growthWarp:reef?.20:.39,
  growthFeed:.028,growthKill:reef?.056:.059,growthAge:n(390,535),growthFlow:.17,
  roughness:.47,metal:reef?.45:.31,gloss:.71,coat:.285,coatRoughness:.19,
  colorLayers:.58,colorLayerScale:2.2,colorLayerMix:.30,colorWaveAmount:.24,
  environment:'studio',environmentPower:.53,colorSoftness:.36,saturation:1.2,
  stretchX:reef?1.20:1.42,stretchY:reef?.92:.72,stretchZ:reef?.69:1.07,
  rotateX:r(27,52),rotateY:side*r(22,53),rotateZ:side*r(28,48),
  scale:reef?r(1.95,2.28):r(1.73,2.02),positionX:side*r(.59,.82),positionY:r(-.14,.27)
 });
 ground(s,'#101715',0,.19,'#231d24');
}

function plates(s,{r,n},folded,side) {
 Object.assign(s,{
  baseForm:folded?6:1,roundness:folded?.16:.11,structShell:0,
  structThickness:.12,structSlices:folded?.73:.83,structSliceCount:folded?n(4,6):n(6,8),structSliceWidth:folded?.64:.70,
  structLayers:0,structCurl:side*(folded?.17:.12),structFold:folded?.15:.06,structFoldCount:2,
  structSpiral:side*r(.11,.24),structStagger:.16,structScallop:folded?.07:.02,
  stretchX:folded?1.1:1.48,stretchY:folded?.83:.84,stretchZ:folded?1.25:1.12,
  volume:folded?.96:1.12,rotateX:folded?r(45,67):r(57,73),rotateY:side*r(16,36),rotateZ:side*r(25,48),
  scale:folded?r(1.46,1.92):r(1.59,2.05),positionX:side*r(.36,.62),positionY:r(-.21,.15),
  metal:.72,roughness:.31,coat:.39,gloss:.86,anisotropy:.67,anisotropyAngle:side*52,
  colorLayers:.83,colorLayerScale:3.1,colorLayerMix:.21,colorWaveAmount:.28,
  textureDepth:.13,textureScale:2.9,textureAngle:side*79,textureRipples:.28,environmentPower:.79
 });
 ground(s,'#bfc9cc',1,.23,'#62797b');
}

function blossom(s,{r,n},spray,side) {
 Object.assign(s,{
  botShoots:spray?2:1,botStemLength:spray?.86:1.04,botStemWidth:spray?.92:1.09,
  botStemDirection:side*r(.14,.37),botStemAzimuth:r(-96,72),botStemVariation:.67,
  botBranchDepth:0,botBranching:spray?.94:.79,botSpread:spray?.84:.57,
  botBranchLength:spray?1.20:1.04,botBranchWidth:1.02,botBranchBend:spray?.19:.43,botBranchVariation:.79,
  botLeaves:spray?.13:.26,botLeafSize:spray?.70:.86,botLeafWidth:.72,botLeafBend:-.26,
  botBloom:spray?.91:.75,botBloomDelay:.30,botFlowerSize:spray?r(1.0,1.40):r(1.75,2.38),
  botFlowerVariation:.88,botFlowerDepth:spray?.79:1.18,botFlowerBend:spray?.20:.36,
  botPetalCount:spray?n(4,6):n(5,8),botPetalWidth:spray?1.05:1.36,
  botPetalTip:spray?.28:-.44,botPetalFoldVariation:.81,botPetalSizeVariation:.75,
  botPetalColorVariation:.41,botPetalTintAmount:.12,botPetalTintColor:s.palette.at(-1),botPetalOpacity:.95,
  pSelfShadow:.31,pSelfShadowSoftness:1.7,scattering:.21,gloss:.37,roughness:.68,
  lightWrap:.28,exposure:.63,emission:.22,environmentPower:.54,colorWaveAmount:.16,saturation:1.25,
  rotateX:r(-4,12),rotateY:r(23,65),rotateZ:side*(spray?r(20,35):r(8,20)),
  scale:spray?r(2.43,2.80):r(2.61,3.10),positionX:side*r(.31,.52),positionY:r(-.89,-.59)
 });
 ground(s,'#11101d',0,.26,'#05090c');
}

const compositions={nacre,mineral,knot,quills,veil,petals,reaction,plates,blossom};
export function composeSurfaceStudy(s,id,options) {
 const build=compositions[id];
 if(!build)return s;
 const {seed,mood}=options;
 const family=(Math.imul(seed^0x9186add1,0x45d9f3b)>>>16)/65536;
 const variant=family<(mood==='calm'?.64:mood==='electric'?.33:.50);
 const side=(seed&1)?1:-1;
 build(s,options,variant,side);
 return s;
}
