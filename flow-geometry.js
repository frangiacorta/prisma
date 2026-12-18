import {rng} from './particle-model.js?v=56856eb9f2f4';
import {LAST_BASE_FORM} from './base-forms.js?v=56856eb9f2f4';

// Each operation has its own random stream. Changing the surface treatment of
// a seed preserves the underlying anatomy, even if it needs more random draws.
const lerp=(a,b,t)=>a+(b-a)*t;
function samples(recipe,salt){
 const random=rng(recipe.seed^salt),width=.58+.42*(recipe.variety??.65);
 const r=(low,high)=>lerp(low,high,.5+(random()-.5)*width);
 const n=(low,high)=>Math.floor(low+random()*(high-low+1));
 return {r,n,side:random()<.5?-1:1,energy:recipe.intensity??.55};
}

function body(s,kind,{r,n,side,energy}){
 const aspect=r(.72,1.53);
 Object.assign(s,{volume:r(.72,1.14),stretchX:aspect,stretchY:r(.78,1.12)/Math.sqrt(aspect),
  stretchZ:r(.77,1.24),asymmetry:side*r(.025,.19),bendX:r(-.16,.19),
  rotateX:r(19,54),rotateY:side*r(9,43),rotateZ:side*r(12,40),
  scale:r(1.48,2.32),positionX:side*r(.09,.52),positionY:r(-.18,.18)});
 switch(kind){
 case 'loop':
  Object.assign(s,{loopAmount:1,loopKnot:r(.23,1),loopTurns:2*n(1,4)+1,
   loopRadius:r(.61,.99),loopTube:r(.15,.34),loopFlat:r(.13,.74),
   loopTwist:side*r(.38,1.71),loopWave:r(.056,.23),loopPhase:r(0,1)});
  break;
 case 'polyhedron':
  Object.assign(s,{baseForm:n(2,LAST_BASE_FORM),roundness:r(.02,.23),taper:r(-.49,.47),
   twist:side*r(.09,.52),cut:r(.18,.50),cutX:side*r(.27,.65),cutY:r(-.42,.51),cutAspect:r(.73,1.61)});
  break;
 case 'fractal':
  // The number of recursive evaluations stays fixed while the scene plays.
  Object.assign(s,{fractalAmount:r(.87,1),fractalKind:n(0,3),fractalLevels:n(5,7),
   fractalPower:r(3.4,10.8),fractalFold:r(.68,1.27),fractalDetail:r(.003,.013)});
  break;
 case 'lobed':
  Object.assign(s,{lobes:n(3,10),lobeAmount:r(.22,.39),pinch:r(.07,.55),
   twist:side*r(.43,1.54),bendY:r(-.26,.26),taper:r(-.4,.4),deform:r(.08,.22)});
  break;
 case 'disc':
  Object.assign(s,{baseForm:1,stretchZ:r(1.1,1.65),structCurl:side*r(.17,.48),
   structScallop:r(.22,.61),structPetalCount:n(3,9),hole:r(.14,.43),
   holeX:side*r(.03,.24),holeY:r(-.18,.18),rotateX:r(23,61)});
  break;
 case 'shell':
  Object.assign(s,{structShell:1,structThickness:r(.048,.15),hole:r(.46,.79),
   holeAspect:r(.64,1.36),holeX:side*r(.09,.34),holeY:r(-.25,.25),
   rimRound:r(.025,.095),lobeAmount:r(.06,.19),lobes:n(3,7),twist:side*r(.16,.68)});
  break;
 }
 s.scale*=1+.09*energy;
}

function plant(s,kind,{r,n,side}){
 const crown=kind==='fan',spire=kind==='spire';
 Object.assign(s,{pCount:600,pOpacity:0,botAttach:0,botShoots:spire?n(1,2):n(1,3),
  botGrowth:r(.88,1),botBranchGrowth:r(.78,1),botLeafGrowth:r(.71,1),botFlowerGrowth:r(.78,1),
  botStemLength:spire?r(.9,1.29):r(.57,.91),botStemWidth:r(.68,1.48),
  botStemDirection:spire?r(.16,.44):r(-.12,.32),botStemAzimuth:r(-145,145),
  botBranching:r(.65,.97),botBranchDepth:0,botBranchLength:spire?r(.43,.75):r(.98,1.55),
  botBranchWidth:r(.82,1.38),botSpread:spire?r(.22,.46):r(.72,.99),
  botBranchAzimuth:r(-100,100),botBranchDirection:spire?r(.43,.7):r(-.36,.18),
  botBranchBend:side*r(.12,.48),botStemVariation:r(.17,.43),botBranchVariation:r(.42,.88),
  botLeaves:r(.25,.68),botLeafSize:r(.68,1.52),botLeafWidth:r(.52,1.32),botLeafBend:side*r(.18,.63),
  botBloom:r(.50,.93),botBloomDelay:r(.16,.35),botFlowerSize:r(.96,2.22),
  botFlowerDepth:r(.62,1.54),botFlowerVariation:r(.49,.91),botFlowerBend:r(-.33,.58),
  botPetalCount:n(3,9),botPetalWidth:r(.71,1.58),botPetalTip:r(-.73,.67),
  botPetalSizeVariation:r(.33,.86),botPetalFoldVariation:r(.36,.86),botPetalColorVariation:r(.36,.75),
  filWind:r(.11,.29),stretchX:crown?r(1.28,1.64):r(.79,1.10),stretchY:spire?r(1.06,1.24):r(.77,1),
  stretchZ:crown?r(.57,.83):r(.85,1.22),rotateX:r(-8,18),rotateY:side*r(9,49),
  rotateZ:side*(spire?r(3,17):r(19,44)),scale:spire?r(1.54,2.09):r(1.57,2.18),
  positionX:side*r(.03,.23)});
 // Free shoots start 1.38 units below the pivot. Frame the height of the
 // crown after stem scaling, so a short or leaning raceme stays in view.
 s.positionY=s.scale*s.stretchY*(1.38-1.82*s.botStemLength)+r(-.11,.11);
}

function structure(s,recipe,{r,n,side}){
 const plant=recipe.medium==='botanical',ring=recipe.topology==='loop';
 switch(recipe.structure){
 case 'ribs':
  if(plant){
   // The radial section operator would also cut the stem. Grow parallel
   // leaf blades around the intact fork to make the ridges local to it.
   Object.assign(s,{botLeaves:r(.74,.97),botLeafSize:r(1.66,2.61),botLeafWidth:r(.42,.71),
    botLeafDirection:side*r(.52,.81),botLeafAzimuth:r(-60,60),botLeafVariation:r(.09,.28),
    botFlowerSize:r(1.55,2.37),botPetalCount:n(5,9),botPetalWidth:r(.51,.79),botPetalTip:r(.41,.70)});
  }else{
   Object.assign(s,{structFibres:r(.39,.66),structDensity:n(7,22),structThreadWidth:r(.57,.85),
    structWeft:r(.20,.47),structWeave:r(.045,.15),structSpiral:side*r(.09,.38)});
  }
  break;
 case 'lamellae':
  // A wafer-thin disc has too little depth for axial cuts. Fan them from its
  // centre instead. Parallel cuts remain visible on thick, closed hosts.
  if(plant){
   Object.assign(s,{botLeaves:r(.60,.90),botLeafSize:r(1.05,1.96),botLeafWidth:r(1.36,2.24),
    botLeafBend:side*r(.51,.81),botLeafDirection:side*r(.30,.60),botLeafAzimuth:r(-100,100),
    botPetalCount:n(7,11),botPetalWidth:r(.58,.93),botFlowerDepth:r(1.46,2.05),
    botFlowerBend:r(-.65,-.33),botPetalFoldVariation:r(.31,.67),structStagger:r(.05,.16)});
  }else if(recipe.topology==='disc'){
   Object.assign(s,{structRadial:r(.79,.99),structPetalCount:n(7,15),structPetalWidth:r(.53,.81),
    structStagger:r(.14,.42),structRuffle:r(.036,.086)});
  }else{
   Object.assign(s,{structSlices:r(.59,.87),structSliceCount:n(4,10),structSliceWidth:r(.51,.78),
    structCurl:side*r(.10,.31),structFold:r(.063,.22),structFoldCount:n(2,5)});
  }
  break;
 case 'cells':
  if(plant||ring||recipe.topology==='disc'||recipe.topology==='fractal'){
   // Put nodules on samples of the actual non-radial host. Placing these on
   // an independent radial field would fill a ring's hole or a plant's gaps.
   Object.assign(s,{structWeaveNodes:r(.63,.98),structWeaveCupSize:r(.82,1.47),
    structWeaveGrowth:r(.20,.51),structDensity:n(9,22),structWeavePitch:r(.72,1.34)});
   if(plant)Object.assign(s,{botFlowerBend:r(.56,.88),botFlowerSize:r(1.60,2.81),botPetalWidth:r(1.24,1.74)});
  }else{
   Object.assign(s,{cellMorph:r(.63,.90),cellCore:r(.53,.82),cellBubbles:1,cellSpines:0,
    cellCount:n(10,26),cellSize:r(.48,.92),cellExposure:r(.65,.93),cellStretch:r(.18,.59),
    cellSizeVariation:r(.62,.95),cellSpread:r(.61,.97),cellJoin:r(.045,.14),cellSeed:n(1,9999)});
  }
  break;
 case 'folds':
  Object.assign(s,{structFold:r(.23,.39),structFoldCount:n(3,8),structCurl:side*r(.22,.58),
   structStagger:r(.09,.32),structSpiral:side*r(.16,.46),structRuffle:r(.034,.091),
   structFlowPhase:r(0,1),structDelay:r(.28,.75)});
  if(plant)Object.assign(s,{botLeafBend:side*r(.61,.9),botPetalFoldVariation:r(.74,.97),botFlowerBend:side*r(.45,.78)});
  break;
 case 'branches':
  if(plant){
   Object.assign(s,{botBranchDepth:1,botBranching:r(.82,.98),botBranchLength:s.botBranchLength*r(1.06,1.28),
    botBranchVariation:r(.76,.98),botBranchBend:side*r(.38,.72)});
  }else{
   // The renderer samples anchors on the current solid, including holes and
   // folds. Short shoots reveal the host silhouette between the insertions.
   Object.assign(s,{botAttach:1,botShoots:n(3,5),botGrowth:r(.81,.98),botBranchGrowth:r(.71,.93),
    botLeafGrowth:r(.45,.82),botFlowerGrowth:r(.39,.72),botStemLength:r(.26,.55),
    botStemWidth:r(.73,1.25),botBranchLength:r(.34,.63),botBranchWidth:r(.66,1.06),
    botBranching:r(.46,.73),botSpread:r(.58,.87),botBranchVariation:r(.53,.88),
    botBranchBend:side*r(.18,.54),botLeaves:r(.28,.61),botBloom:r(.25,.54),
    botFlowerSize:r(.77,1.38),botBloomDelay:.16,filWind:r(.06,.19),structWeaveReach:r(.38,.66)});
  }
  break;
 }
}

function detail(s,recipe,{r,n,side,energy}){
 const plant=recipe.medium==='botanical',fine=recipe.detail==='fibres';
 switch(recipe.detail){
 case 'spines':
 case 'fibres':
  Object.assign(s,{filLength:fine?r(.18,.52):r(.21,.60),filWidth:fine?r(.004,.011):r(.015,.035),
   filCount:100*(fine?n(10,26):n(4,12)),filCore:r(.83,1),filBaseWidth:fine?r(.2,.72):r(1,2.32),
   filBaseHeight:r(1.3,3.8),filTaper:fine?r(.37,.73):r(.89,.99),filVariation:r(.47,.89),
   filScatter:r(.51,.88),filClump:fine?r(.50,.84):r(.16,.62),filClumps:n(29,114),
   filBend:side*(fine?r(.29,.83):r(.08,.36)),filComb:side*r(.22,.71),filCurl:fine?r(.15,.48):r(.01,.13),
   filRibbon:fine?r(.18,.69):r(.02,.16),filRootShade:r(.52,.81),filColor:r(.43,.81),filColorScatter:r(.13,.46),
   filWind:r(.07,.20)+.055*energy});
  break;
 case 'etch':
  if(plant){
   Object.assign(s,{filCore:1,filLength:r(.038,.088),filWidth:r(.002,.005),filCount:100*n(7,15),
    filComb:side*r(.67,.89),filBend:side*r(.48,.72),filRibbon:r(.49,.81),filTaper:r(.66,.93),
    filColor:r(.43,.69),filClump:r(.28,.50),filClumps:n(48,85),
    botPetalTip:r(.50,.83),botPetalSizeVariation:r(-.54,-.27)});
  }else{
   Object.assign(s,{textureDepth:r(.36,.73),textureWrinkles:r(.47,.76),textureRipples:r(.28,.66),
    textureAngle:side*r(16,85),textureScale:r(1.7,4.2),textureWarp:r(.22,.60),
    textureRandomness:r(.25,.61),textureLink:r(.42,.84),textureSeed:n(1,9999)});
  }
  break;
 case 'veins':
 case 'pores':{
  const veins=recipe.detail==='veins';
  if(plant){
   Object.assign(s,veins?{structWeaveCradle:r(.51,.83),structWeaveBranching:r(.34,.70),
    structWeaveHierarchy:r(.47,.82),structWeaveTension:r(.48,.81),structWeaveFinesse:r(.7,1.42)}:
    {structShell:r(.66,.93),structThickness:r(.021,.069),structTaper:r(.38,.68),
     botFlowerSize:r(1.53,2.72),botPetalOpacity:r(.63,.90)});
  }else{
   Object.assign(s,{growthAmount:r(.67,1),growthVeins:veins?r(.77,1):r(.02,.22),
    growthScale:r(1.62,3.86),growthDepth:veins?r(.34,.72):r(-.71,-.34),
    growthOpening:veins?r(.03,.16):r(.41,.78),growthExtrusion:veins?r(.05,.16):r(.025,.079),
    growthContrast:r(1.12,1.81),growthCoverage:veins?r(.53,.76):r(.50,.65),growthColor:r(.61,.94),
    growthFeed:veins?.028:.0367,growthKill:veins?.056:.0649,growthAge:20*n(17,25),
    growthWarp:r(.15,.42),growthSeed:n(1,9999)});
  }
  break;
 }
 }
}

// The chapter repeats a handedness and a ratio, not a model. Echo them in
// the void, the fold spacing and the direction in which the tips lean. Only
// shape features already present in the construction are articulated here.
function contour(s,recipe,{r,n,side}){
 const {direction=side,energy=.55,motif=.5,progress=.5}=recipe.act||{};
 const rhythm=3+Math.floor(5*motif),tension=.47+.53*energy;
 if(recipe.medium==='botanical'){
  // Offset the corollas and leaf planes around the branch, like two whorls.
  const heading=direction*(32+102*motif);
  Object.assign(s,{botFlowerDirection:recipe.topology==='spire'?r(.29,.69):r(-.38,.35),
   botFlowerAzimuth:heading,botLeafAzimuth:-heading*.8,botBranchAzimuth:heading*.48,
   botPetalTip:direction*r(.32,.84),botPetalSizeVariation:r(.3,.9)*tension,
   botLeafVariation:r(.14,.46),botPetalOpacity:r(.64,.96)});
 }else switch(recipe.topology){
  case 'loop':
   // Keep air between adjacent windings as the turn count rises.
   s.loopTurns=2*n(1,2+Math.round(3*energy))+1;
   s.loopTube=Math.min(s.loopTube,.38-.018*s.loopTurns);
   s.loopTwist=direction*r(.53,1.52);
   s.loopWave=r(.095,.29)*tension;
   s.loopPhase=(motif+.28*progress)%1;
   s.loopFlat=1-.78*tension;
   break;
  case 'shell':
   s.holeAspect=.56+1.12*motif;s.holeShape=r(.09,.58);
   s.holeY=direction*r(.11,.29);s.lobes=rhythm;
   s.twist=direction*r(.46,1.08)*tension;
   s.structThickness=r(.043,.124);
   break;
  case 'disc':
   s.holeAspect=.52+.84*motif;
   s.structSpiral=direction*r(.21,.76)*tension;
   s.structStagger=r(.18,.49);
   s.structScallop=r(.44,.91);
   s.structPetalCount=s.structRadial>0?rhythm*2:rhythm;
   break;
  case 'polyhedron':
   s.cutAspect=motif>.5?r(1.37,2.1):r(.43,.75);
   s.cutY=-direction*r(.12,.38);
   s.rimRound=r(.006,.061);
   s.twist=direction*r(.32,.83)*tension;
   break;
  case 'lobed':
   s.lobes=rhythm;
   s.twist=direction*r(.71,1.96)*tension;
   s.bendY=direction*r(.1,.36);
   s.pinch=.15+.36*motif;
   break;
  case 'fractal':
   // Lean against the direction of twist without increasing iteration depth.
   s.bendY=-direction*r(.04,.21);
   s.twist=direction*r(.07,.53)*tension;
   break;
 }
 if(s.structFold>0){
  s.structFoldCount=rhythm+(recipe.topology==='lobed'?1:0);
  s.structFlowPhase=(motif+.36*progress)%1;
  s.structFlap=direction*r(.09,.29)*tension;
  s.structBreath=r(.045,.126);
 }
 if(s.structFibres>0){
  s.structDensity=rhythm*n(2,4);
  s.structSpiral=direction*r(.23,.63);
  s.structWeaveVariation=r(.15,.43);
 }
 if(s.filLength>0){
  const down=recipe.detail==='fibres';
  Object.assign(s,{filWrap:-direction*(down?r(.3,1.16):r(.06,.32)),filCurlTurns:r(.55,2.54),
   filClumps:rhythm*n(6,19),filFrizz:down?r(.08,.27):r(.018,.087),
   filBaseCurve:r(.36,.88),filWind:r(.08,.32)*tension});
 }
}

export function composeFlowGeometry(state,recipe){
 if(recipe.medium==='cloud')return state;
 const plantMedium=recipe.medium==='botanical';
 (plantMedium?plant:body)(state,recipe.topology,samples(recipe,0x82aa7057));
 structure(state,recipe,samples(recipe,0x123023b9));
 detail(state,recipe,samples(recipe,0x4ab718ed));
 contour(state,recipe,samples(recipe,0x793f5d01));
 return state;
}
