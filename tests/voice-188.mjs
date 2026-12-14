// Offline, one analysis row per 10 ms. No audio devices.
import assert from 'node:assert/strict';
import {InstrumentMasks} from '../music-structure.js?v=fd2a8b8520aa';

function envelope(bed=0){
 const m=new InstrumentMasks(),out={},mag=new Float32Array(241),trace=[];
 for(let n=0;n<60;n++){
  mag.fill(0);
  if(n<36)for(let k=6;k<=80;k++)mag[k]=bed;
  if(n>=22&&n<36)for(let k=1;k<=8;k++)mag[k*8]+=5/Math.sqrt(k);
  m.split(mag,out);
  for(const value of Object.values(out))assert(value>=0&&value<=1);
  trace.push(out.voiced);
 }
 return trace;
}
const a=envelope(),b=envelope(.2);
assert.equal(a[24],0,'Do not promote transient noise to a note');
assert(a[26]>.7&&a[35]>.9,'Follow the first syllable');
assert(b[26]>.5&&b[21]<.01,'Identify a lead over a diffuse bed');
assert(a[37]>.45&&a[43]<.21&&a[59]<.01,'Release after the line ends');
assert.deepEqual(a,envelope());
console.log('Lead attack, accompaniment and release OK');
