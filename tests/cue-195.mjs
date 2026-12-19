import assert from 'node:assert/strict';
import {anticipate} from '../cue-contour.js?v=df8263e987bb';
import {SourceLevels} from '../source-levels.js?v=df8263e987bb';

const row=x=>[x,.2,.3,.21,.33,.06];
const held=Array.from({length:32},()=>row(.55));
assert.deepEqual(anticipate(held,.9,-.9),[0,0]);
assert.deepEqual(anticipate(held.slice(0,7),.12,-.14),[.12,-.14]);
for(const dir of [1,-1]){
 const ramp=held.map((_,i)=>row(.5+dir*(i-16)*.02));
 assert.deepEqual(anticipate(ramp,.44,-.38),[0,0]);
}
const swing=held.map((_,i)=>row(i%8<4?.9:.2));
const cue=anticipate(swing,-.75,.78);
assert(cue[0]<-.34&&cue[1]>.34);
const h=[];
for(let i=0;i<256;i++){
 h.push(row(.5+.32*Math.sin(i*.27)+.14*Math.sin(i*.44)));
 const v=anticipate(h,0,0);
 assert(v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
 assert.deepEqual(anticipate(structuredClone(h),0,0),v);
}
// A steady partial advances by the same angle each hop. A changing
// angle at identical magnitude should lose confidence without any delay.
function phase(curvature){
 const s=new SourceLevels(),mag=new Float32Array(241),re=mag.slice(),im=mag.slice();
 mag[6]=4;
 for(let i=0;i<40;i++){
  const theta=i*.7+curvature*i*i;
  re[6]=4*Math.cos(theta);im[6]=4*Math.sin(theta);
  s.sample(mag,re,im);
 }
 return s.phase[29];
}
assert(phase(0)>.99);
assert(phase(Math.PI/4)<.02);
console.log('PASS causal beat estimates, rests, ramps, periodic motifs and pitch stability');
