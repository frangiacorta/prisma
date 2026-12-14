import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeMusicNet} from '../music-net.js?v=5f241e16739a';
import {TimbreWindow} from '../music-timbre.js?v=5f241e16739a';
import {MusicStyle} from '../music-style.js?v=5f241e16739a';
import {PulseMeter} from '../music-meter.js?v=5f241e16739a';
import {fileGenre,genreTag} from '../music-genre.js?v=5f241e16739a';
import {listenForStyle,analyzeTimbre,styleAt,forgetStyle} from '../music-listener.js?v=5f241e16739a';

const dir=new URL('../vendor/yamnet/',import.meta.url);
const params=await readFile(new URL('music-v1.bin',dir));
const infer=await makeMusicNet(await readFile(new URL('kernel-v1.wasm',dir)),
 params.buffer.slice(params.byteOffset,params.byteOffset+params.byteLength));
for(const rate of [44100,48000,16000]){
 const meter=new PulseMeter(rate),win=new TimbreWindow();
 const audio=new Float32Array(128);
 let count=0,result;
 for(let n=0;n<3.1*rate;n+=128){
  for(let i=0;i<128;i++)audio[i]=.11*Math.sin(2*Math.PI*440*(n+i)/rate);
  const pkt=meter.block([audio]);
  if(pkt?.patch){
   const s=infer(pkt.patch);
   assert.equal(s.length,264);
   assert(s.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
   assert(s.some(x=>x>.001));
   result=win.push(s,pkt.patch);count++;
  }
 }
 assert.equal(count,3);assert(result.id&&Number.isFinite(result.confidence));
}
for(const [input,want] of [['Metalcore','metalcore'],['Techno','techno'],['Funk carioca','baile'],['Samba','samba'],
 ['Bossa nova','bossa'],['Rap','rap'],['Trap','trap'],['Drum & Bass','jungle'],['Orchestral','orchestral'],
 ['Acid House','house'],['Post-metal','metal'],['(32)','classical'],['Ambient','ambient'],['Hardtek','hardtek'],['Funk',null]]){
 assert.equal(genreTag(input),want);
}
const tag=new Blob(['ID3',new Uint8Array([3,0,0,0,0,0,15]),'TCON',new Uint8Array([0,0,0,5,0,0,3]),'Trap']);
assert.equal(await fileGenre(tag),'trap');
assert.equal(await fileGenre(new Blob(['ID3',new Uint8Array([3,0,0,127,127,127,127])])) ,null);
assert.equal(await fileGenre(new Blob(['OggS\x00GENRE=Metalcore\x00'])),'metalcore');
assert.equal(await fileGenre(new Blob(['TAG',new Uint8Array(124),new Uint8Array([35])])),'house');
const p={all:.5,signal:true,active:true,epoch:1,timbre:{id:'techno',family:'club',energy:-.01,confidence:.9}};
const style=new MusicStyle();
assert.equal(style.update(p,.1).id,'techno');
const metal={...p,timbre:{...p.timbre,id:'metal',family:'metal'}};
for(let i=0;i<9;i++)assert.equal(style.update(metal,.1).id,'techno');
for(let i=0;i<12;i++)style.update(metal,.1);
assert.equal(style.result.id,'metal');
assert.equal(style.update({...p,genreTag:'house'},.1).id,'house');
assert.equal(style.update(p,.1,'rap').id,'rap');
assert.equal(style.update(null,.1).profile,null);
assert.equal(style.update(p,.1,'off').profile,null);
// A late worker result cannot leak from one stream into the next.
let worker;
globalThis.Worker=class{constructor(){worker=this;}postMessage(p){this.packet=p;}terminate(){this.closed=true;}};
const a={},b={},emit=()=>({t:2,levels:[.6],patch:new Float32Array(6144)});
listenForStyle(true);analyzeTimbre(a,emit());
const old=worker,received=w=>w.onmessage({data:{revision:w.packet.revision,t:2,voice:p.timbre}});
received(worker);assert.equal(styleAt(a,emit()).id,'techno');
analyzeTimbre(b,emit());received(old);assert(!styleAt(b,emit()));
received(worker);assert(!styleAt(b,{t:5}));
forgetStyle(b);assert(worker.closed&&!styleAt(b,emit()));
listenForStyle(false);
console.log('Audio model, three sample rates, file tags, stability, reset and source isolation OK');
