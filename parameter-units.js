import {BOTANICAL_GROWTH_KEYS,BOTANICAL_SCALE_KEYS} from './botanical-model.js?v=aacc30c43841';

// The stored value is unchanged. Only controls that express a fraction of a
// whole use the percentage conversion. A small range alone proves nothing.
const percentages=new Set([
 'transparency','hollow','thinShell','fullness','sceneGrains','pOpacity','pTrailOpacity','pThreadOpacity',
 'filOpacity','botPetalOpacity','filTintAmount','botPetalTintAmount','botPetalColorVariation',
 'pTrailLength','pPause','pFill','pTrailFork','petalCoverage',...BOTANICAL_GROWTH_KEYS,'botBranching','botLeaves','botBloom',
 'finishRgbMix','finishMosaicMix','finishGlassMix','finishGlitchMix','finishWarpMix','finishScanMix',
 'finishFeedbackMix','finishEdgeMix','finishGlyphMix','finishPaletteMap'
]);
const degrees=new Set([
 'orbit','rotateX','rotateY','rotateZ','gradientAngle','textureAngle','anisotropyAngle','environmentAngle',
 'lightAngle','light2Angle','lightHeight','light2Height','bgAngle','petalPhase',
 'finishRgbAngle','finishGlitchAngle','finishScanAngle','finishGlassAngle','finishFeedbackAngle',
 'finishGlyphRotation','dynWindAngle','botStemAzimuth','botBranchAzimuth','botLeafAzimuth','botFlowerAzimuth'
]);
const multipliers=new Set(['speed','botPetalWidth',...BOTANICAL_SCALE_KEYS]);
const pixels=new Set([
 'finishRgbR','finishRgbG','finishRgbB','finishCellX','finishCellY','finishGlitchAmount','finishGlitchBand',
 'finishGlitchSplit','finishGlitchWidth','finishGlyphCell','finishGlyphRadius',
 'finishWarpAmount','finishGlassAmount','finishGlassSize','finishGlassBlur','finishGlassDispersion',
 'finishScanSpacing','finishScanWidth','finishScanDepth','finishScanSmooth','finishEdgeWidth'
]);
const namedUnit=/\((°|px|nm|s|ms|EV|×)\)\s*$|·\s*(°|px|nm|s|ms|EV|×)\s*$/;
const formatters=new Map();
const number=(value,digits=3)=>{
 if(!formatters.has(digits))formatters.set(digits,new Intl.NumberFormat('it-IT',{maximumFractionDigits:digits}));
 return formatters.get(digits).format(Math.abs(value)<1e-9?0:value);
};
export const italianNumber=number;

export function parameterUnits(key,range){
 const fraction=percentages.has(key)&&range[1]>=0&&range[2]<=1;
 const suffix=range[0].match(namedUnit);
 const unit=fraction?'%':suffix?.[1]||suffix?.[2]||(degrees.has(key)?'°':pixels.has(key)?'px':
  key==='duration'?'s':multipliers.has(key)?'×':'');
 const multiplier=fraction?100:1;
 const axisUnit=offset=>offset&&fraction?'pp':unit;
 function format(value,{offset=false,digits=4}={}){
  const scaled=value*multiplier;
  const kind=axisUnit(offset);
  const sign=offset&&scaled>1e-9?'+':'';
  return sign+number(scaled,digits)+(kind?(['°','%','×'].includes(kind)?'':' ')+kind:'');
 }
 return {
  unit,multiplier,format,
  field:(label,offset=false)=>label+(axisUnit(offset)?' ('+axisUnit(offset)+')':''),
  number:value=>Number((value*multiplier).toFixed(6)),
  raw:value=>value/multiplier
 };
}
