import {botanicalActive,botanicalMotion} from './botanical-model.js?v=c90d562441ee';
import {proceduralWarpMoves} from './warp-map.js?v=c90d562441ee';
import {flowWarpMoves} from './flow-warp-model.js?v=c90d562441ee';
import {surfaceWebStrength} from './surface-web-model.js?v=c90d562441ee';

// The timeline measures the video. Procedural motion can keep its own period,
// and each parameter track can choose which of the two clocks to follow.
const duration=s=>Math.max(.001,s.duration||12);
const fullTurns=value=>Math.abs(value-Math.round(value))<1e-6;
const cadencePeriod=s=>s.motionPeriod>0?s.motionPeriod:duration(s);
export function motionPeriod(s){return s.keepMotionSpeed!==false?cadencePeriod(s):duration(s);}
export function animationPhase(s,phase){return phase*duration(s)/motionPeriod(s);}
export function usesMotionClock(track){return track?.clock==='motion'||(track?.clock!=='loop'&&track?.mode==='points');}
export function trackPeriod(s,track){return usesMotionClock(track)?cadencePeriod(s):duration(s);}
export function trackCycles(track,s){
 const cycles=Math.max(.1,Number(track?.cycles)||1);
 if(track?.mode==='points')return 1;
 return s?.perfectLoop===false?cycles:Math.max(1,Math.round(cycles));
}
export function trackSeconds(s,track){return trackPeriod(s,track)/(s.speed||1)/trackCycles(track,s);}
const fixedTrackMatches=(s,match)=>Object.values(s.motions||{}).some(t=>t.enabled&&usesMotionClock(t)&&match(t))||
 (s.lights||[]).some(l=>l.enabled!==false&&[l.orbit,l.pulse].some(t=>t?.enabled&&usesMotionClock(t)&&match(t)));
export function setKeepMotionSpeed(s,enabled){
 if(!fixedTrackMatches(s,()=>true))s.motionPeriod=enabled?duration(s):0;
 s.keepMotionSpeed=enabled;
}
export function setDuration(s,value){
 const previous=duration(s);
 if(s.keepMotionSpeed!==false||fixedTrackMatches(s,()=>true)){
  if(!(s.motionPeriod>0))s.motionPeriod=previous;
 }else s.motionPeriod=0;
 s.duration=value;
 return previous/value;
}
function hasProceduralClock(s,turns){
 const grains=s.grainMotion!==false&&(s.sceneGrains??Number(s.engine==='particles'))>0;
 const grainMotion=grains&&(s.grainDispersal>0||s.engine==='particles')||s.pLiving>0;
 const movingFlow=flowWarpMoves(s)&&(turns===undefined||!fullTurns(turns*Math.round(s.flowWarpCycles??1)));
 const structureMotion=movingFlow||s.veilAmount>0&&(s.pVeilFlow>0||s.pVeilBreath>0||s.pVeilRipple>0)||
  (botanicalActive(s)||botanicalMotion(s))&&s.filWind>0||s.filLength>0&&s.filPulse>0||
  s.structWeaveFlex>0&&(s.structWeaveTension>0||surfaceWebStrength(s)>0)||
  s.growthAmount>0&&s.growthFlow>0||s.environmentRotate||s.filmFlow>0||s.filmSwirl>0;
 const finishMotion=s.finishEnabled!==false&&(
  s.finishGlitch&&s.finishGlitchAnimate&&s.finishGlitchMix>0&&s.finishGlitchCoverage>0&&(s.finishGlitchAmount>0||s.finishGlitchSplit>0)||
  proceduralWarpMoves(s)||s.finishGlass&&s.finishGlassMix>0&&s.finishGlassMotion>0||
  s.finishScan&&s.finishScanAnimate&&s.finishScanMix>0||s.finishGlyph&&s.finishGlyphMix>0&&s.finishGlyphVariation>0);
 return grainMotion||structureMotion||finishMotion||!s.motions&&(s.animateRotation||s.animateShape||s.animateColor);
}
export function usesFixedCadence(s){
 return s.keepMotionSpeed!==false&&hasProceduralClock(s)||fixedTrackMatches(s,()=>true);
}
export function loopStatus(s){
 const period=cadencePeriod(s),turns=duration(s)/period;
 const free=s.dynAmount>0||!!(s.ultra?.enabled&&s.ultra.mix>0&&s.ultra.freeze==null);
 // A track may make integer revolutions even when the period of the scene
 // would stop midway. An unused clock must not shorten a valid export.
 const usesPeriod=!fullTurns(turns)&&(s.keepMotionSpeed!==false&&hasProceduralClock(s,turns)||
  fixedTrackMatches(s,t=>!fullTurns(turns*trackCycles(t,s))));
 const fractional=s.perfectLoop===false||usesPeriod;
 const temporal=s.finishEnabled!==false&&s.finishFeedback&&s.finishFeedbackMix>0&&(s.finishFeedbackMemory>0||s.finishFeedbackLumen>0);
 return {period,turns,usesPeriod,free,fractional,temporal,closed:!free&&!fractional&&!temporal};
}
export function exportLoop(s,method='seam'){
 const state={...s};
 if(method==='natural'||method==='fit')state.perfectLoop=true;
 const status=loopStatus(state),turns=Math.max(1,Math.round(status.turns));
 if(status.usesPeriod&&method==='natural')state.duration=status.period*turns;
 if(status.usesPeriod&&method==='fit')state.motionPeriod=duration(state)/turns;
 const result=loopStatus(state);
 return {state,seconds:state.duration/state.speed,repeat:result.closed,smooth:method==='seam'&&!result.closed,status:result};
}
export const smoothUnit=t=>t*t*(3-2*t);
export function loopSeamAmount(index,total,fps){
 const span=Math.min(Math.max(2,Math.round(fps*.42)),Math.floor(total/3));
 if(span<2||index<total-span)return 0;
 const t=(index-(total-span))/(span-1);
 return smoothUnit(t);
}
// The last sample belongs one frame BEFORE the first. A stationary
// crossfade target would repeat frame zero and brake the whole movement.
export function seamFrame(index,total,fps,status){
 const amount=loopSeamAmount(index,total,fps);
 const moving=!(status.temporal||status.free);
 return {amount,moving,phase:moving?(index-total)*Math.PI*2/total:0};
}
export function clockStatus(s){
 const {period,closed,free,fractional,temporal}=loopStatus(s);
 const seconds=(period/(s.speed||1)).toFixed(2);
 const cadence=usesFixedCadence(s)?`Periodo a velocità costante di ${seconds} s. `:'Le ripetizioni seguono la durata del loop. ';
 const issues=[free?'Dinamica libera':null,fractional?'cicli frazionari':null,temporal?'persistenza dei fotogrammi':null].filter(Boolean);
 return cadence+(closed?'Ciclo completo.':issues.join(' · ')+'. Puoi raccordare il video durante l’esportazione.');
}
