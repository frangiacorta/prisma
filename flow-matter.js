import {rng} from './particle-model.js?v=bef24080a737';
import {pointTrack} from './flow-motion.js?v=bef24080a737';
import {mixSwatches} from './material-color.js?v=bef24080a737';

export function composeFlowMatter(state,recipe,palette,{fixedGround=false}={}){
 const {matter,seed,movement,intensity}=recipe;
 if(!matter)return;
 const random=rng(seed^0x571ec713),range=(lo,hi)=>lo+(hi-lo)*random();
 const side=random()<.5?-1:1;
 const animate=(key,amplitude)=>{
  const depth=amplitude*(.55+.45*intensity);
  state.motions[key]=pointTrack(state.motions[key],movement,depth,depth,range(0,1),side<0,range(-.28,.28));
 };
 if(matter==='winding'){
  Object.assign(state,{pSheetRoll:range(.57,.84),pSheetTurns:range(.72,2.14),pSheetFray:range(.24,.74),
   pSize:range(2.4,4.35),pOpacity:range(.70,.93),pSoftness:range(1.38,1.96),pLargeCount:0,
   pCount:Math.round(range(46000,92000)),pDepthFade:range(.12,.34)});
  state.pTrailLength=Math.min(state.pTrailLength,range(.016,.064));
  state.pLinks*=.07;state.pTrailOpacity*=.30;
  animate('pSheetRoll',.12);animate('pSheetFray',.16);
  return;
 }
 const folds=matter==='pleats',cloud=recipe.medium==='cloud';
 // Select the actual shape field for a sculpted body. Allow grain-built banks
 // to keep their guides except during a flight through the continuous body.
 const body=!cloud||recipe.passage==='smoke'||recipe.mood==='atmosphere'&&random()<.58;
 Object.assign(state,{pVolumeSource:body?1:2,pVolumeContinuity:range(.88,1),
  pVolumePleat:folds?range(.58,.87):range(0,.15),pVolumeRoll:side*(folds?range(.04,.37):range(.57,.84)),
  pVolumeDensity:folds?range(1.05,2.6):range(1.9,3.8),pVolumeGrain:folds?range(.04,.22):range(.57,.93),
  pVolumePorosity:folds?range(.33,.75):range(.28,.48),pVolumeFilaments:folds?range(.33,.73):range(.015,.13),
  pVolumeTurbulence:range(.33,.74),pVolumeScale:range(.89,1.65),pVolumeSmoke:folds?range(.49,.85):range(.43,.58),
  scattering:range(.62,.95),pVolumeShadow:range(.68,.94),emission:range(.005,.045),
  environmentPower:range(.08,.27),glow:range(.006,.026)});
 if(cloud){
  if(body)state.pCount=Math.min(state.pCount,4800);
  state.pOpacity=Math.min(state.pOpacity,body?.12:.32);
  state.pLinks*=.06;state.pTrailOpacity*=.14;
 }
 if(recipe.passage!=='smoke'){
  const key=state.lights[0],rim=state.lights[2];
  Object.assign(key,{x:side*range(.70,1.80),y:range(.76,1.65),z:range(-.92,-.38),power:range(1.24,2.48)});
  Object.assign(rim,{x:-side*range(.49,1.24),y:range(-.26,.68),z:range(.32,.89),size:range(.34,.78)});
  if(!fixedGround&&!folds){
   state.bgMode='gradient';state.bgAngle=range(-18,18);
   state.background=mixSwatches('#26303a',palette[0],.25);
   state.background2=mixSwatches('#809099',palette.at(-1),.31);
  }
 }
 animate(folds?'pVolumePleat':'pVolumeRoll',.12);
}
