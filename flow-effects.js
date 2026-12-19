import {FINISH_FILTERS} from './finishing.js?v=3946676ab150';
import {flowMood,mistWeight} from './flow-mood.js?v=3946676ab150';

// Prefer treatments that follow the structure of the incoming image.
const treatments={
 nacre:['glass','clean','rgb'], mineral:['edge','glass','scan'], knot:['rgb','feedback','clean'],
 quills:['scan','feedback','clean'], veil:['warp','clean','feedback'], petals:['glass','clean','edge'],
 reaction:['warp','edge','mosaic'], plates:['scan','mosaic','glass'], blossom:['clean','feedback','glass'],
 web:['edge','clean','feedback'], current:['warp','rgb','feedback'], tide:['feedback','glass','warp'],
 nebula:['feedback','clean','glyph'], drift:['feedback','glyph','edge'], lattice:['scan','glitch','mosaic']
};
export function scoreFlowEffect(state,study,flow,random){
 const {intensity,variety}=flow,mono=flow.colors==='mono',{x,y}=flowMood(flow);
 const choices=random(109)<mistWeight(x,y)?['clean','clean','clean','feedback','clean','warp']:study.material?['clean',...(study.medium==='cloud'?['feedback','warp']:['edge','glass']),
  ...(['ribs','lamellae'].includes(study.structure)?['scan','mosaic']:['rgb','warp']),
  ...(['phosphor','metal'].includes(study.material)?['glyph','glitch']:['feedback','clean'])]:
  [...(treatments[study.id]||['clean','glass','edge'])];
 if(random(110)<y*y&&variety>.48)choices.push('glitch','glyph');
 if(random(111)<(1-y)**2)choices.push('clean','clean');
 let id=choices[Math.floor(random(101)*choices.length)];
 if(mono&&id==='rgb')id='glass';
 if(id==='clean'||!(variety>.2||random(102)>.62))return null;
 const a=random(103),b=random(104),axis=Math.round(random(105)*3)*45;
 const filter=FINISH_FILTERS[id],accent=state.palette.at(-1);
 const settings={
  glass:{finishGlassAmount:12+Math.round(a*46),finishGlassSize:35+Math.round(b*135),finishGlassAngle:axis,finishGlassRipple:.12+.5*a,finishGlassDispersion:mono?0:1+4*b,finishGlassShine:.16,finishGlassMotion:.18+.4*b},
  rgb:{finishRgbR:4+Math.round(13*a),finishRgbB:-5-Math.round(9*b),finishRgbAngle:axis+15},
  feedback:{finishFeedbackMemory:.56+.19*a,finishFeedbackThreshold:.02+.12*b,finishFeedbackZoom:(a-.32)*.055,finishFeedbackAngle:(b-.5)*5,finishFeedbackInk:0},
  scan:{finishScanSource:true,finishScanOnly:false,finishScanSpacing:7+Math.round(14*a),finishScanDepth:16+80*b,finishScanWidth:1.5,finishScanAngle:axis,finishScanAnimate:true,finishScanWave:.08+.3*a,finishScanCycles:1+Math.round(2*b),finishScanThreshold:.025},
  edge:{finishEdgeOnly:false,finishEdgeSource:false,finishEdgeColor:accent,finishEdgeThreshold:.035+.13*b,finishEdgeWidth:1+2.5*a,finishEdgeSoftness:.11},
  glitch:{finishGlitchAmount:18+Math.round(92*a),finishGlitchMix:.65,finishGlitchCoverage:.22+.4*b,finishGlitchBand:7+Math.round(a*42),finishGlitchWidth:46+Math.round(b*148),finishGlitchSplit:mono?0:4,finishGlitchAnimate:true,finishGlitchCycles:4+Math.round(4*a),finishGlitchDuty:.10+.14*b,finishGlitchAttack:.07,finishGlitchRelease:.42,finishGlitchHorizontal:a>.36?1:0,finishGlitchCross:a<.64?1:0,finishGlitchRenew:.85,finishGlitchRhythm:.68,finishGlitchSeed:1+Math.floor(b*9998)},
  glyph:{finishGlyphSource:true,finishGlyphStyle:0,finishGlyphCell:7+Math.round(8*b),finishGlyphFontRandom:.18,finishGlyphScale:.85,finishGlyphSoftness:.65,finishGlyphDensity:1.3,finishGlyphVariation:.42,finishGlyphGlow:.12},
  mosaic:{finishCellX:3+Math.round(12*a),finishCellY:3+Math.round(7*b)},
  warp:{
   finishWarpAmount:14+Math.round(38*a),finishWarpScale:1.2+2.4*b,finishWarpLayers:2,finishWarpDecay:.58,
   finishWarpImage:.58+.3*variety,finishWarpMotion:.34+.42*a,finishWarpSeed:1+Math.floor(b*9998),
   finishWarpChannelX:mono?5:1+Math.floor(a*3),finishWarpChannelY:mono?0:1+(Math.floor(a*3)+1)%3,
   finishWarpNeutral:.34+.22*b,finishWarpGainX:.65+.5*a,finishWarpGainY:(b<.5?-1:1)*(.5+.5*variety)
  }
 };
 Object.assign(state,settings[id],{finishEnabled:true,[filter.enabled]:true});
 const peak=.36+.49*y;
 state[filter.mix]=peak*.28*intensity;
 return {key:filter.mix,peak,offset:random(106),cycles:random(112)<y*y?2:1,accent:.32+.38*y};
}

export function effectLevel(cue,phase,intensity){
 const wave=.5-.5*Math.cos(phase*cue.cycles+cue.offset*Math.PI*2);
 return Math.min(1,cue.peak*(.12+.88*Math.pow(wave,1+3*cue.accent))*intensity);
}
