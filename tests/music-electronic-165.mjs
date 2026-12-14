import assert from 'node:assert/strict';
import {MUSIC_MODES,MusicStyle} from '../music-style.js?v=4005c8c88867';
import {normalizeFlow} from '../flow-model.js?v=4005c8c88867';
import {clubGesture} from '../music-evolution.js?v=4005c8c88867';
import {genreTag,fileGenre} from '../music-genre.js?v=4005c8c88867';
import {beatGrid,beatAge,classifyElectronic,inStyleScope} from '../music-electronic.js?v=4005c8c88867';
import {pulseFromPacket,musicSettings} from '../pc-music.js?v=4005c8c88867';
import {PulseMeter} from '../music-meter.js?v=4005c8c88867';

for(const [id] of MUSIC_MODES)assert.equal(normalizeFlow({style:id}).style,id);
for(const [tag,id] of [
 ['Techno / Acid Techno','acid'],['Acid House','house'],['Industrial Techno','hardtechno'],
 ['techno; minimal techno','minimal'],['Schranz','hardtechno'],['Hard Techno','hardtechno'],
 ['Freetekno','hardtek'],['Hardtek','hardtek'],['Gabber','hardcore'],
 ['Hardcore Punk',null],['Psy-Trance','psytrance'],['Progressive techno','melodic'],
 ['Tech-house','techhouse'],['Deep House','deep'],['Breakbeat','breakbeat'],
 ['Dubstep','dubstep'],['(44)','trance'],['Jungle','jungle'],['Metalcore','metalcore']
])assert.equal(genreTag(tag),id,tag);
assert.equal(await fileGenre(new Blob(['OggS\x00GENRE=Techno\x00GENRE=Hard Techno\x00'])),'hardtechno');
const size=n=>Uint8Array.of(n,0,0,0);
assert.equal(await fileGenre(new Blob(['RIFF',size(34),'WAVELIST',size(22),'INFOIGNR',size(10),'Psytrance\0'])),'psytrance');
assert.equal(await fileGenre(new Blob(['RIFF',size(30),'WAVELIST',size(20),'INFOINAM',size(8),'Hardtek\0'])) ,null);

const measured=[];
for(const bpm of [90,120,145,156,160,180,195,210,235,250,260]){
 const meter=new PulseMeter(48000);
 for(let i=0;i<18;i++){
  meter.t=i*60/bpm;
  meter.times.push(meter.t);
  if(i>=3)meter.tempo();
 }
 assert.equal(meter.bpm,bpm);
 const gen=offset=>Array.from({length:1248},(_,i)=>{
  const phase=(i*bpm/6000+offset)%1;
  return Math.exp(-(Math.min(phase,1-phase)**2)/.004);
 });
 const bass=gen(0),hats=gen(.5),flux=[bass,bass,hats];
 const g=beatGrid(flux,bass,hats);
 measured.push([bpm,g.tempo]);
 assert(Math.abs(g.tempo-bpm)<=1,JSON.stringify(measured));
 const age=beatAge(bass,bpm);
 assert(Number.isFinite(age)&&age>=0&&age<60/bpm);
}
assert.equal(beatAge(Array(120).fill(0),155),undefined);
const p={levels:[.6,.4,.3,.2],t:2.08,bpm:90,confidence:.85,anchor:2};
let prev=pulseFromPacket(p,0,0,16,null,1);
for(let i=1;i<=200;i++){
 const current=pulseFromPacket(p,0,i*16,16,prev,1,true,{clock:180,energy:-.01,anchor:2.04});
 const step=(1+current.phase-prev.phase)%1;
 assert(current.bpm===180&&step>.035&&step<.061);
 prev=current;
}
musicSettings.tempo=false;
assert.equal(pulseFromPacket(p,0,0,16,prev,1,true,{clock:180,energy:0}).bpm,0);
musicSettings.tempo=true;
assert.equal(pulseFromPacket(p,0,0,16,prev,1,false,{clock:180,energy:0}).bpm,0);
const e={strength:.66,even:.94,kick:.35,hats:.25,half:.03,double:.32,sixteenths:.18,
 house:-2.3,tech:-.67,trance:-1.84,breaks:-3,dub:-2.65,air:.26,flat:.25,dynamics:.4,
 resonance:1.28,sweep:.64,synth:-2.66,kit:-2.8,machine:-.65,hop:-3,depth:.76,sub:.9,
 voice:-3.2,rough:.4,tempo:156,backbeat:-.35,bass:.9};
const auto=f=>classifyElectronic({...e,...f},{family:'club'});
assert.equal(auto({}).id,'hardtechno');
assert.equal(auto({tempo:90,kick:.1,double:.5}).tempo,180);
assert.equal(auto({tempo:90,kick:.55,double:0,flat:.7,dynamics:1}).tempo,90);
assert.notEqual(auto({tech:-2.6,breaks:-.64,kit:-1.26,kick:.12}).id,'hardtechno');
assert(!inStyleScope('autoTechno','trance')&&!inStyleScope('autoFast','deep'));
const item={epoch:1,active:true,all:.5,timbre:{...auto({}),confidence:.89,energy:-.2}};
const style=new MusicStyle();
for(let i=0;i<180;i++)style.update({...item,genreTag:'techno'},1/60);
assert.equal(style.result.id,'hardtechno');
assert.equal(style.update({...item,genreTag:'acid'},1/60).id,'acid');
assert.equal(style.update(item,1/60,'autoFast').id,'auto');
assert.equal(style.update({...item,timbre:{...item.timbre,scope:'autoFast'}},1/60,'autoFast').id,'hardtechno');
assert.equal(style.update(item,1/60,'minimal').id,'minimal');
// A brief fill does not replace a settled voice. A verified tempo and
// timbre change only shortens the hold, it cannot force an instant cut.
for(const transition of [true,false]){
 const listener=new MusicStyle();
 listener.update(item,1/60);
 const next={...item,timbre:{...item.timbre,id:'hardtek',transition}};
 for(let i=0;i<60;i++)assert.equal(listener.update(next,1/60).id,'hardtechno');
 next.timbre.transition=false;
 for(let i=0;i<25;i++)listener.update(next,1/60);
 assert.equal(listener.result.id,transition?'hardtek':'hardtechno');
 listener.reset();assert.equal(listener.transition,false);
}
const gestures=['techno','hardtechno','minimal','acid','melodic','hardcore','hardtek','deep','techhouse','trance','psytrance','dubstep','breakbeat']
 .map(id=>clubGesture(id,prev,4.35,.8));
assert(gestures.every(g=>g.length===6&&g.every(Number.isFinite)));
assert.equal(new Set(gestures.map(g=>JSON.stringify(g))).size,gestures.length);
console.log('Electronic styles, genre tags, clocks, reset, manual override and gestures OK',measured);
