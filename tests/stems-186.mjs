// Offline ablation test. With no arguments this runs the deterministic
// timing checks only. To evaluate real songs, pass a directory containing
// zero or more .raw files, 16 kHz interleaved little-endian float32.
// Five mono channels: full mix, drums, bass, accompaniment, voice.
// Only aggregate metrics are printed. No devices or network are needed.
import assert from 'node:assert/strict';
import {readFileSync as read,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {AudioPatch} from '../music-mel.js?v=efbe35b14b66';
import {PhraseMemory} from '../music-structure.js?v=efbe35b14b66';
const rhythm=new PhraseMemory();
for(let i=0;i<13;i++){
 rhythm.feed(i*.5,120,i%2?.15:.85,{},0);
 if(i>=8)assert(rhythm.level>.35&&rhythm.direction===(i%2?1:-1));
}
for(const kind of ['rise','steady','fall']){
 const memory=new PhraseMemory();
 for(let i=0;i<80;i++){
  const y=kind==='steady'?.45:kind==='rise'?.1+i*.01:.95-i*.01;
  memory.feed(i*.5,120,y,{},0);assert(memory.level<.02);
 }
}
rhythm.feed(7,0,0,{},0);assert.equal(rhythm.level,0);
console.log('Beat, ramp, hold and silence OK');
const root=process.argv[2];
if(!root)process.exit(0);
const files=readdirSync(root).filter(n=>n.endsWith('.raw'));
assert(files.length,'No interleaved audio files');
const keys=['bassLine','drums','harmonic','voiced','cymbals'];
const sum=x=>x.reduce((n,v)=>n+v,0),avg=x=>sum(x)/x.length;
const pearson=(a,b)=>{
 const x=avg(a),y=avg(b);let p=0,q=0,r=0;
 for(let i=0;i<a.length;i++){p+=(a[i]-x)**2;q+=(b[i]-y)**2;r+=(a[i]-x)*(b[i]-y)}
 return r/Math.sqrt(1e-14+p*q)
}
const all=[],start=performance.now();
for(let j=0;j<files.length;j++){

 const buffer=read(join(root,files[j]));
 assert(buffer.length>=16000&&buffer.length%20===0);
 const data=new Float32Array(buffer.buffer,buffer.byteOffset,buffer.length/4);
 const parts=[2,1,3,4],n=Math.floor(data.length/5/160);
 const channels=Array.from({length:5},(_,k)=>Float32Array.from({length:n*160},(_,i)=>data[5*i+k]));
 const meanPower=channels.map(c=>Math.sqrt(c.reduce((s,v)=>s+v*v,0)/c.length));
 const readMix=(remove=0)=>{
  const patch=new AudioPatch(16000),out=[];
  for(let i=0;i<n;i++){
   const input=channels[0].slice(i*160,(i+1)*160);
   if(remove)for(let k=0;k<160;k++)input[k]-=channels[remove][i*160+k];
   patch.push([input]);
   out.push(keys.map(k=>patch.parts[k]||0))
  }
  return out;
 };
 const mix=readMix();
 const ranges=keys.map((k,i)=>avg(mix.map(t=>t[i])));
 const response=[],correlation=[],dynamic=[];
 for(const [idx,stem] of parts.entries()){
  const ratio=meanPower[stem]/meanPower[0];
  const minus=readMix(stem);
  const a=[],b=[],others=[];
  for(let k=25;k<n;k+=5){
   const section=channels[stem].subarray((k-10)*160,k*160);
   const v=Math.sqrt(section.reduce((s,x)=>s+x*x,0)/section.length);
   b.push(v);a.push(avg(mix.slice(k-4,k+1).map(t=>t[idx])));
  }
  const impact=keys.map((_,i)=>ranges[i]-avg(minus.map(t=>t[i])));
  response.push(ratio<.18?null:impact);correlation.push(ratio<.18?null:pearson(a,b));
  dynamic.push(ratio<.18?null:Math.max(...a)-Math.min(...a));
 }
 all.push({j,ranges,response,correlation,dynamic})
}
const report={tracks:all.length,ms:Math.round(performance.now()-start)};
for(let i=0;i<4;i++){
 const valid=all.filter(x=>x.response[i]);
 const matrix=keys.map((k,j)=>avg(valid.map(x=>x.response[i][j])));
 const positive=valid.filter(x=>x.response[i][i]>.05).length;
 report[keys[i]]={n:valid.length,level:avg(valid.map(x=>x.ranges[i])),avgChange:matrix,positive,correlation:avg(valid.map(x=>x.correlation[i])),span:avg(valid.map(x=>x.dynamic[i]))}
}
console.log(JSON.stringify(report,(_,x)=>typeof x==='number'?+x.toFixed(3):x));