// All positions here are fractions of a slider. Stored scene values retain
// their native range. Seeds and IDs are intentionally linear.
const geometric=new Set(`pSize pSizeRatio pThreadWidth pTrailWidth pLinkWidth filWidth
  filCount filClumps pStrands pLinkNodes pSelfShadowBias pTentacleLength pLinkReach
  wallThickness structThickness petalWidth duration audio.lowCut audio.highCut
  finishGlitchFlashMs finishGlitchWidth finishGlyphRadius finishGlassSize`.split(/\s+/));
// A count of zero switches the corresponding layer off. A soft logarithm gives
// the useful lower counts room while keeping zero reachable.
const zeroAnchors={pCount:1900,pLargeCount:1900,pTrailCount:150};
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function sliderTransfer(key,lo,hi,step,kind){
 const span=hi-lo;
 const bipolar=lo<0&&hi>0&&kind!=='choice'&&kind!=='identifier';
 const asymmetric=bipolar&&Math.abs(lo+hi)>1e-10*span;
 const pivot=(key==='pNodeRatio'||key==='pVolumeDensity')&&lo===0&&hi>1;
 const anchor=zeroAnchors[key];
 const curve=asymmetric?'bipolar':pivot?'pivot':anchor&&lo===0?'log1p':geometric.has(key)&&lo>0&&hi/lo>=8?'log':'linear';
 const logRange=curve==='log'?Math.log(hi/lo):curve==='log1p'?Math.log1p(hi/anchor):0;
 // This ratio has a sub-step terminal minimum. Preserve both that endpoint
 // and the exact neutral ratio of 1 in the main editable interval.
 const origin=bipolar||key==='pSizeRatio'&&lo>0&&lo<step?0:lo;
 function snap(value){
  if(value<=lo)return lo;
  if(value>=hi)return hi;
  return clamp(Number((origin+Math.round((value-origin)/step)*step).toPrecision(14)),lo,hi);
 }
 function toFraction(raw){
  if(span<=0)return 0;
  const v=clamp(raw,lo,hi);
  if(v===lo)return 0;
  if(v===hi)return 1;
  if(bipolar)return v<0?.5*(1-v/lo):.5+.5*v/hi;
  if(curve==='log')return Math.log(v/lo)/logRange;
  if(curve==='log1p')return Math.log1p(v/anchor)/logRange;
  if(curve==='pivot')return v<=1?v*.5:.5+.5*Math.log(v)/Math.log(hi);
  return (v-lo)/span;
 }
 function fromFraction(t){
  if(t<=0||span<=0)return lo;
  if(t>=1)return hi;
  if(bipolar)return snap(t<.5?lo*(1-2*t):hi*(2*t-1));
  if(curve==='log')return snap(lo*Math.exp(t*logRange));
  if(curve==='log1p')return snap(anchor*Math.expm1(t*logRange));
  if(curve==='pivot')return snap(t<=.5?2*t:Math.pow(hi,2*t-1));
  return snap(lo+t*span);
 }
 function nudge(raw,direction,fractionStep=bipolar?0:.001){
  const sign=Math.sign(direction);
  if(!sign)return raw;
  if(!fractionStep)return snap(raw+sign*step);
  const next=fromFraction(toFraction(raw)+sign*Math.abs(fractionStep));
  if(sign*(next-raw)>0)return next;
  return snap(raw+sign*step);
 }
 return {curve,bipolar,toFraction,fromFraction,nudge,snap};
}
