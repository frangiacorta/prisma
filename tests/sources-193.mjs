// Run the actual worklet class in memory, without a sound device.
import assert from 'node:assert/strict';
import {SourceLevels} from '../source-levels.js?v=da6261ca9925';
let Processor;
globalThis.AudioWorkletProcessor=class {
 port={postMessage:p=>this.frames.push(structuredClone(p))};
 frames=[];
};
globalThis.registerProcessor=(name,ctor)=>{
 assert.equal(name,'prisma-pulse'); Processor=ctor;
};
await import('../music-meter.js?v=da6261ca9925');
const bands=['bassLine','drums','harmonic','voiced'];
const mag=new Float32Array(257),test=new SourceLevels();
mag[2]=1;mag[14]=1;
test.sample(mag);assert.equal(test.confidence,0);
mag[40]=.01;test.sample(mag);assert(test.confidence>0&&test.confidence<1);
mag[40]=1;test.sample(mag);assert.equal(test.confidence,1);
for(const rate of [16000,44100,48000]){
 globalThis.sampleRate=rate;
 const proc=new Processor(),buf=new Float32Array(128);
 for(let pass=0;pass<2;pass++){
  for(let n=0;n<rate;n+=128){
   globalThis.currentTime=n/rate+pass;
   for(let i=0;i<128;i++){
    const t=(n+i)/rate;
    buf[i]=pass?0:.15*Math.sin(2*Math.PI*86*t)+.18*Math.cos(2*Math.PI*435*t)+.12*Math.sin(2*Math.PI*890*t)+.12*Math.cos(1.63*(n+i)**2);
   }
   assert(proc.process([[buf]]));
  }
  assert(proc.frames.length>20);
  for(const p of proc.frames){
   assert.equal(p.generation,pass);
   for(const k of bands){
    assert(p.parts[k]>=0&&p.parts[k]<=1);
    if(pass)assert.equal(p.parts[k],0);
   }
  }
  if(!pass){
   const model=proc.meter.patch.instruments;
   assert.equal(model.confidence,1);
   assert(model.tail.some(x=>x>.1));
   assert(bands.some(k=>Math.abs(proc.meter.patch.raw[k]-proc.frames.at(-1).parts[k])>.07));
   proc.frames.length=0;proc.port.onmessage({data:{reset:1}});
  }
 }
}
console.log('Spectral fallback, timbre envelopes, silent reset, three sample rates OK');
