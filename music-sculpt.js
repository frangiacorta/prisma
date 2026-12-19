import {cloudBody,grainMix} from './body-layers.js?v=0ed022db8ea9';
import {routeTarget} from './parameter-routing.js?v=0ed022db8ea9';
import {hasStructure} from './structure-model.js?v=0ed022db8ea9';
import {growthGeometryEnabled} from './growth-material.js?v=0ed022db8ea9';
import {mediumSource} from './particle-medium.js?v=0ed022db8ea9';
import {deformationActive} from './deformation-stack.js?v=0ed022db8ea9';
import {spatialDeformationActive} from './spatial-deformation.js?v=0ed022db8ea9';

const relief=['deform','asymmetry','twist','waves','hole','cut','roundness','taper','bendX','bendY','lobeAmount','pinch','petalAmount','stemAmount'];
// The untouched analytic ellipsoid has no distance-field atlas. Do not build
// one at every zero crossing. Keep the reciprocal stretch available to it.
import {growing,sources as growthSources} from './growth-model.js?v=0ed022db8ea9';
export function isPlainBody(s){
 if(growing(s))return false;
 return !cloudBody(s)&&grainMix(s)===0&&!s.botGrowth&&!s.filLength&&!s.pLiving&&!s.veilAmount&&
  !s.motions?.veilAmount?.enabled&&!s.pVolumeContinuity&&!deformationActive(s)&&!spatialDeformationActive(s)&&
  !s.baseForm&&!s.cellMorph&&!s.fractalAmount&&!growthGeometryEnabled(s)&&!hasStructure(s)&&
  !relief.some(k=>Math.abs(s[k]||0)>1e-6||s.motions?.[k]?.enabled);
}

// Each axis is a gesture, not a frequency band. An opening makes a flower
// uncurl while its stems separate; the *same* gesture thins a torus at the
// neck as the loop widens. Spans are in native units, relative to the project.
// Construct this list once per score, never from the previous audio frame.
export function sculptTargets(s,recipe={},seed=0,limit=12){
 const result=[],used=new Set(s.controlLocks||[]);
 const d=recipe.act?.direction===-1?-1:recipe.act?.direction===1?1:(seed&1?-1:1);
 const cloud=cloudBody(s),links=s.pLinks>0,volume=s.pVolumeContinuity>.001;
 const plant=s.botGrowth>0,veil=s.pLiving===4||s.veilAmount>0;
 // Rest graph rebuilds synchronously read positions back from the GPU.
 if(links)for(const k of ['stretchX','stretchY','stretchZ','volume','pOpening','pThickness','pClumps','pLobeDepth'])used.add(k);
 function add(axis,key,span,lo,hi){
  if(used.has(key)||!span||!Number.isFinite(span))return;
  const t=routeTarget(key);
  if(!t)return;
  const v=t.collection?s[t.collection]?.find(x=>x.id===t.id)?.[t.key]:s[key];
  if(!Number.isFinite(v))return;
  const min=Math.max(t.min,lo??t.min),max=Math.min(t.max,hi??t.max);
  if(v<min||v>max||max-min<1e-6)return;
  result.push({key,span,axis,min,max});used.add(key);
 }
 if(growing(s)){
  add('reach','bioScale',.5);add('curl','bioTurn',55*d);add('open','bioFlex',.54);
  for(const [i,k] of growthSources.entries())if(s[k]>0)add(['reach','open','reach','fold','split','open','curl'][i],k,.48);
  if(s.bioFan)add('curl','bioFold',.82*d);
  if(s.bioTree)add('open','bioLeaves',.52);
  if(s.bioSmoke){add('reach','bioLift',.52);add('open','bioNet',.56);}
  if(s.bioLenia||s.bioSwarm)add('reach','bioFlow',.41);
 }
 function aspect(amount){
  add('open','stretchX',amount);
  add('reach','stretchY',amount*1.1);
  add('open','stretchZ',-amount*.78);
  add('reach','volume',-amount*.66,.23);
 }
 if(veil){
  add('open','pVeilSpread',.61);
  add('open','pVeilSpacing',.13);
  add('curl','pVeilTwist',1.45*d);
  add('fold','pVeilCrease',.78);
  add('split','pVeilRipple',.23);
  add('drift','pVeilAsymmetry',.59*d);
 }
 // Stretch a single crown in stages. Leave organ counts, branch order,
 // growth thresholds and instance budgets fixed during the performance.
 if(plant){
  add('drift','botStemDirection',.43*d);
  add('reach','botStemLength',s.botStemLength*.38);
  if(s.botBranchGrowth>0&&s.botBranching>0){
   add('open','botSpread',.55);
   add('split','botBranchDirection',.67);
   add('curl','botBranchBend',.82*d);
   add('open','botBranchLength',s.botBranchLength*.57);
  }else add('curl','botStemAzimuth',83*d);
  if(s.botFlowerGrowth>0&&s.botBloom>0){
   add('fold','botFlowerBend',-.84*d);
   add('reach','botFlowerSize',s.botFlowerSize*.72);
   add('split','botPetalWidth',.68);
  }
  if(s.botLeafGrowth>0&&s.botLeaves>0)add('fold','botLeafBend',.89*d);
 }
 if(volume){
  // Pleating, grain and porosity set the atlas size. Move the density
  // coordinates instead so the smoke rolls without reallocating targets.
  add('fold','pVolumeTurbulence',.57);
  if(mediumSource(s)!=='legacy'){
   add('split','pVolumeScale',Math.max(.88,s.pVolumeScale*.72));
   add('open','pVolumeDensity',Math.max(.84,s.pVolumeDensity*.62),.06);
  }
  add('curl','pVortex',1.37*d);
  add('drift','pTravel',.82*d);
  add('reach','pFrequency',2.7);
 }
 if(s.pLiving>0&&s.pLiving<4){
  if(s.pLiving===3||s.pSkin>0){
   add('reach','pSkinOffset',.31);
   add('open','pSkinScale',.47);
   if(s.pSkinOpening>0)add('split','pSkinOpening',.58,.01);
   add('fold','pFoldDepth',.34);
   add('curl','pContract',.49);
   add('drift','pInflate',.27);
  }
  if(s.pLiving!==3){
   add('open','pBundleSpread',.54);
   add('curl','pBend',.75);
   add('reach','pElastic',.59);
   add('fold','pVortex',1.34*d);
   add('drift','pTravel',.76*d);
  }
 }
 if(cloud&&!s.pLiving&&!plant){
  const guides=(s.forcePaths||[]).filter(p=>p.enabled!==false&&p.mode==='follow'&&p.points?.length>=2);
  // Move adjacent streamlines in counterphase. Their original points and
  // crossing order are kept intact; no resampling or new buffers are needed.
  for(const [i,p] of guides.entries()){
   const k='forcePaths.'+p.id+'.',side=i%2?-1:1;
   add('split',k+'z',side*.93*d);
   add(i%2?'fold':'open',k+'orbitRadius',.42);
  }
  if(guides.length)add('drift','forcePaths.'+guides[0].id+'.adherence',-.42,.21);
  if(s.pSheetRoll){
   add('curl','pSheetRoll',.64,.025);
   add('fold','pSheetTurns',1.17);
   add('split','pSheetFray',.55);
  }
  if(s.pTentacle>0){
   add('reach','pTentacleLength',Math.max(1.34,s.pTentacleLength*.72));
   add('curl','pTentacleCurl',1.43*d);
   add('fold','pTentacleWave',.58);
  }
  if(s.pTrailCount&&s.pTrailOpacity>0&&s.pTrailLength>0){
   add('reach','pTrailLength',Math.min(.46,s.pTrailLength*.88),.002);
   add('drift','pTrailStraighten',.77);
   if(s.pTrailFork>0)add('split','pTrailForkSpread',.63);
  }
  if(links)add('fold','pLinkCurve',.49);
  if(!volume){
   add('curl','pVortex',1.32*d);
   add('reach','pOrbitOval',.68);
   add('drift','pOrbitTilt',57*d);
   add('open','pOpening',.56);
   add('open','pThickness',-.53);
   add('fold','pWarp',.66);
   add('split','pOrganic',1.08);
   add('split','pCohesion',-.51);
  }
 }
 if(!cloud&&(!plant||s.botAttach)){
  if(s.loopAmount>0){
   add('open','loopRadius',.38);
   // The renderer has an exact path for thin ribbons. A breathing loop
   // must stay on the same side of that threshold throughout the gesture.
   const threshold=.025/(1-.86*(s.loopFlat||0));
   if(!s.motions?.loopTube?.enabled&&!s.motions?.loopFlat?.enabled&&s.loopTube>threshold+.015)
    add('open','loopTube',-s.loopTube*.58,threshold+.003);
   add('curl','loopTwist',1.52*d);
   add('reach','loopKnot',.69);
   add('fold','loopWave',.23);
   add('drift','loopPhase',.38*d);
  }
  if(s.fractalAmount>0){
   if([1,2].includes(s.fractalKind))add('fold','fractalFold',.27);
   else add('fold','fractalPower',2.15);
   add('split','fractalAmount',.47,.08);
  }
  if(s.cellMorph>0){
   add('open','cellExposure',.57);
   add('open','cellSpread',.58);
   add('reach','cellStretch',.69);
   add('fold','cellSize',s.cellSize*.56);
   add('split','cellJoin',-.14);
   if(s.cellSpines){
    add('curl','cellSpineBend',.71);
    add('drift','cellSpineLength',s.cellSpineLength*.71);
   }
  }
  if(s.petalAmount>0&&!s.petalCollision){
   add('open','petalOpen',.72);
   add('reach','petalLength',.72);
   add('curl','petalCurl',.93*d);
   add('fold','petalInflate',.65);
   add('split','petalWidth',-.21);
   add('drift','petalSharp',.74);
  }
 }
 if(s.filLength>0){
  add('reach','filLength',s.filLength*.78,.001);
  // The wrapped groom is a separate shader. Unwrapped strands curl
  // around their own axis instead, with no switch at the first note.
  if(s.filWrap>0)add('curl','filWrap',1.17*d,.001);
  else if(s.filWrap<0)add('curl','filWrap',1.17*d,undefined,-.001);
  else add('curl','filCurl',.52);
  add('fold','filBend',.88);
  add('split','filClump',-.68);
  add('drift','filComb',.89*d);
  if(s.filWrap)add('open','filCurl',-.62);
  else add('open','filSpread',.64);
 }
 if(s.structWeaveNodes>0||s.structWeaveMembrane>0||s.structWeaveBranching>0){
  add('open','structWeaveCupSize',.64);
  add('reach','structWeaveReach',.92);
  add('curl','structWeaveArch',.79*d);
  add('split','structWeaveSpread',.54);
  add('drift','structWeaveSlope',-.79*d);
  if(s.structWeaveGrowth>0)add('fold','structWeaveGrowth',.51,.01);
 }
 if(!cloud&&(!plant||s.botAttach)){
  if(s.structRadial||s.structFan||s.structSlices||s.structLayers||s.structFold){
   if(s.structRadial||s.structFan)add('open','structPetalWidth',.46);
   if(s.structSlices)add('split','structSliceWidth',-.41);
   if(s.structLayers)add('reach','structLayerWidth',.43);
   add('curl','structSpiral',.75*d);
   add('fold','structCurl',.72*d);
   add('drift','structScallop',.57);
   if(s.structFold)add('reach','structFold',.24,.006);
  }
  if(s.growthAmount>0){
   add('fold','growthWarp',.68);
   add('split','growthScale',.87);
  }
  // Stay on the same base program for analytic bodies, compact rings and
  // fans. Existing solids with relief can express asymmetric silhouettes.
  if(!s.loopAmount&&!s.structFan&&(s.baseForm>0||s.cellMorph||s.fractalAmount||hasStructure(s)||relief.some(k=>s[k]))){
   if(s.hole>0)add('open','hole',.44,.02,.89);
   if(s.cut>0)add('split','cut',.41,.016);
   add('drift','bendX',.54*d);
   add('curl','twist',1.72*d);
   add('fold','waves',.17);
   add('reach','taper',.58*d);
   add('split','lobeAmount',.34);
   add('open','pinch',-.51);
  }
 }
 if(links)add('fold','pLinkCurve',.51);
 if(result.length<7)aspect(result.length<3?.69:.36);
 // Reserve at least one move per axis before filling in fine detail.
 const lead=new Set(),first=[],others=[];
 for(const move of result){
  (lead.has(move.axis)?others:first).push(move);lead.add(move.axis);
 }
 return [...first,...others].slice(0,limit);
}
