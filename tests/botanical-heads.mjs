import assert from 'node:assert/strict';
import {botanicalGraph} from '../botanical-renderer.js';

const specimen=botanicalGraph(1717);
const terminal=(a,i)=>[a[i],a[i+1],a[i+2],a[i+3]].join(',');
const ends=new Set();
for(let i=0;i<specimen.stems.length;i+=16){
 const s=specimen.stems;
 assert(s[i+7]>s[i+3],'a capillary extends after its origin appears');
 ends.add(terminal(s,i+4));
}
const heads=Array.from({length:specimen.centers.length/3},()=>[]);
const arrivals=heads.map(()=>[]);
let pigmentLow=0,pigmentHigh=0,low=0,high=0,flowers=0,fringe=0,buds=0,loose=0;
for(let i=0;i<specimen.organs.length;i+=16){
 const a=specimen.organs,parent=a[i+7]-1;
 if(a[i+12]>1.2&&a[i+12]<1.4)buds++;
 if(parent<0&&a[i+12]<1.5)loose++;
 if(parent<0||a[i+12]!==1)continue;
 assert(ends.has(terminal(a,i)),'an individual flower begins at the time and 3D position of a terminal');
 assert(a[i+3]<1,'the terminal appears before the end of growth');
 heads[parent].push(a.subarray(i,i+3));
 arrivals[parent].push(a[i+3]);
 flowers++;
 if(Math.hypot(a[i+4],a[i+5],a[i+6])>1.3)fringe++;
 if(a[i+1]<1.55){pigmentLow+=a[i+13];low++;}
 if(a[i+1]>2.5){pigmentHigh+=a[i+13];high++;}
}
function spreadAlongAxes(points){
 const mean=[0,0,0],var3=[0,0,0],cross=[0,0,0];
 for(const p of points)for(let k=0;k<3;k++)mean[k]+=p[k]/points.length;
 for(const p of points){
  const d=[p[0]-mean[0],p[1]-mean[1],p[2]-mean[2]];
  for(let k=0;k<3;k++){
   var3[k]+=d[k]*d[k];
   cross[k]+=d[k]*d[(k+1)%3];
  }
 }
 const [u,v,w]=cross.map((n,k)=>n/Math.sqrt(var3[k]*var3[(k+1)%3]));
 // A sheet in any orientation has zero correlation determinant.
 return {volume:1+2*u*v*w-u*u-v*v-w*w,aspect:Math.sqrt(Math.min(...var3)/Math.max(...var3))};
}
for(const head of heads){
 assert(head.length>100,'each scaffold carries a population of separate florets');
 const {volume,aspect}=spreadAlongAxes(head);
 assert(volume>.025&&aspect>.16,'florets must occupy depth as well as the silhouette');
}
assert(flowers>50000,'dense panicles retain fine individual flowers');
assert(buds>1500&&loose>150,'open flowers grow beside immature calyces and sparse peripheral sprays');
assert(heads.length>=8&&heads.length<=12,'multiple fertile racemes emerge from the primary forks');
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length*.5)];
const times=arrivals.map(median);
assert(times[0]-times[1]>.08,'the first flowers open below the apex while the upper forks grow');
assert(times.slice(2).every(t=>t>times[1]+.025),'the lateral flowers follow the first flowering knot');
assert(Math.max(...times)-times[1]>.18,'the head ages retain a sequence of flowering');
assert(fringe>100&&fringe<flowers*.15,'a sparse fringe extends beyond the dense part of the tufts');
assert(pigmentHigh/high-pigmentLow/low>.38,'basal flowers and the apex use distinct parts of the editable palette');
assert.deepEqual(specimen.organs,botanicalGraph(1717).organs,'a saved seed reproduces the flowers');
assert.notDeepEqual(specimen.centers,botanicalGraph(3511).centers,'changing the seed produces a new crown');
console.log(heads.length+' volumetric panicles verified, '+flowers+' flowers on growing capillaries');
