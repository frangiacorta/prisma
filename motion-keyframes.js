import {motionPeriod,trackPeriod} from './animation-clock.js?v=c5ec6f21111a';

export const MAX_MOTION_POINTS = 128;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const wrap = (value, period) => value - Math.floor((value + period/2)/period)*period;

export const MOTION_SEGMENTS = [
 ['auto','Fluida'],['linear','Retta'],['ease','Curva'],['smooth','Curva a S'],['hold','Mantieni']
];

export function pointCycles(track,state){
 return Math.max(.001,state.duration||12)/trackPeriod(state,track);
}

export function pointTurns(track,state,motionTurns){
 return motionTurns*motionPeriod(state)/trackPeriod(state,track);
}

export const LIGHT_ORBIT_RANGE = ['Angolo dell’orbita',-180,180,1];
export const LIGHT_PULSE_RANGE = ['Intensità della luce',0,6,.01];
export const motionParameterRange = (key,meta) => key==='orbit'?LIGHT_ORBIT_RANGE:key==='pulse'?LIGHT_PULSE_RANGE:meta[key];
export const isBotanicalAzimuth = key => /^bot(Stem|Branch|Leaf|Flower)Azimuth$/.test(key);
export const isMotionAngle = key => ['rotateX','rotateY','rotateZ','orbit','fieldAngle'].includes(key) || isBotanicalAzimuth(key);

export function motionPointValue(key, base, offset, range) {
 const value = base + offset;
 if (isMotionAngle(key) && (value < range[1] || value > range[2])) return wrap(value, 360);
 return clamp(value, range[1], range[2]);
}

export function normalizeMotionPoints(input, range) {
 if (!Array.isArray(input) || !range) return [];
 const span = range[2] - range[1];
 const points = new Map();
 for (const point of input.slice(0, MAX_MOTION_POINTS * 2)) {
  if (!Number.isFinite(point?.at) || point.at < 0 || point.at >= 1 || !Number.isFinite(point.offset)) continue;
  const time = Math.min(.999999, Math.round(point.at * 1e6) / 1e6);
  const value={at:time,offset:clamp(point.offset,-span,span)};
  if(MOTION_SEGMENTS.some(([kind])=>kind===point.shape)&&point.shape!=='auto')value.shape=point.shape;
  if((value.shape==='ease'||value.shape==='smooth')&&Number.isFinite(point.tension))value.tension=clamp(point.tension,-1,1);
  points.set(time,value);
 }
 return [...points.values()].sort((a, b) => a.at - b.at).slice(0, MAX_MOTION_POINTS);
}

export function hasMotionPoints(track) {
 return track?.enabled === true && track.mode === 'points' && Array.isArray(track.points) && track.points.length > 1;
}

// Periodic monotone Hermite interpolation: adjacent segments share a tangent,
// including across the seam. Extrema cannot overshoot their authored values.
function tangent(a, b, leftSpan, rightSpan) {
 if (a * b <= 0) return 0;
 const leftWeight = 2 * rightSpan + leftSpan;
 const rightWeight = rightSpan + 2 * leftSpan;
 return (leftWeight + rightWeight) / (leftWeight / a + rightWeight / b);
}

function segmentProgress(shape,tension,u){
 if(shape==='hold')return 0;
 if(shape==='linear')return u;
 // Ease and S curves share the endpoints. Tension controls where the steep
 // part falls, with no overshoot even when adjacent points coincide in value.
 const strength=tension||0;
 const power=2**(strength*3);
 if(shape==='ease')return u**power;
 const t=u**power/(u**power+(1-u)**(1/power));
 return t*t*(3-2*t);
}

export function motionPointOffset(points, turns, angular = false) {
 const count = points.length;
 let time = turns - Math.floor(turns);
 let last = points.findIndex(point => point.at > time);
 if (last < 0) last = 0;
 const at = index => points[(index + count) % count];
 const before = at(last - 2), a = at(last - 1), b = at(last), after = at(last + 1);
 const gap = (x, y) => y.at > x.at ? y.at - x.at : 1 + y.at - x.at;
 const delta = (x, y) => angular ? wrap(y.offset - x.offset, 360) : y.offset - x.offset;
 if (time < a.at) time += 1;
 const leftSpan = gap(before, a), span = gap(a, b), rightSpan = gap(b, after);
 const change = delta(a, b), rate = change / span;
 const m0 = tangent(delta(before, a) / leftSpan, rate, leftSpan, span);
 const m1 = tangent(rate, delta(b, after) / rightSpan, span, rightSpan);
 const u = clamp((time - a.at) / span, 0, 1), v = 1 - u;
 if(a.shape&&a.shape!=='auto')return a.offset+change*segmentProgress(a.shape,a.tension,u);
 return a.offset + u*u*(1+2*v)*change + u*v*span*(v*m0-u*m1);
}
