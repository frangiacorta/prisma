import assert from 'node:assert/strict';
import {MUSIC_STYLES,MusicStyle,musicStyleProfile} from '../music-style.js?v=4b97e201d915';
import {rhythmFrame} from '../music-audition.js?v=4b97e201d915';

// Only numeric envelopes. No microphone, AudioContext, network or samples.
function vector(kind,t){
 const slow=.5-.5*Math.cos(t*2.7),d=Math.sin(t*7.7);
 const hit=(q)=>Math.exp(-((q+1)%1)*13);
 const q=t*2.4,beat=hit(q),snare=hit(q/2+.5);
 const base={active:true,signal:true,epoch:1,all:.5+.24*d,bpm:144,low:.2+.66*beat,mid:.4+.25*d,high:.35+.26*snare,kick:beat,onset:Math.max(beat,snare),snare,hat:0,space:.08,tone:.25+.012*d,width:.12,bassShare:.60,trebleShare:.12,density:.50,accent:.13};
 if(kind==='techno')return base;
 if(kind==='hardtek'){const k=hit(t*172/60);return {...base,bpm:172,low:.1+.84*k,kick:k,onset:k}}
 if(kind==='metal')return {...base,bpm:144,width:.22,density:.78,kick:0,snare:snare,onset:hit(t*3.1),all:.75+.105*d,tone:.51,bassShare:.21,trebleShare:.26};
 if(kind==='classical')return {...base,width:.44,low:.25+.46*slow,high:.36+.17*slow,kick:0,snare:0,onset:hit(t*1.97+slow*.12),density:.72,bassShare:.3,tone:.33+d*.06,trebleShare:.095+d*.027};
 if(kind==='rap')return {...base,bpm:92,kick:hit(t*1.7+.3*slow),snare:hit(t*1.24),low:.25+.46*slow,high:.58+.31*d,density:.42,bassShare:.47,tone:.29+d*.13,trebleShare:.15+d*.12,all:.5+.33*d};
 if(kind==='samba')return {...base,bpm:104,kick:hit(t*3.38+.3*slow),snare:hit(t*2.21),density:.49,bassShare:.34,tone:.4+d*.07,trebleShare:.21+d*.098,width:.4};
}

function play(m,pattern,fps=60,duration=10){
 let x;
 for(let i=0;i<duration*fps;i++)x=m.update(pattern(i/fps),1/fps);
 return x;
}

const modes=MUSIC_STYLES.map(([id])=>id);
assert.equal(new Set(modes).size,modes.length);
const manual=new MusicStyle();
for(const [id,label] of MUSIC_STYLES){
 assert.ok(label);
 const p=musicStyleProfile(id);
 if(id==='auto'||id==='off'){assert.equal(p,null);continue;}
 assert.equal(p.id,id);
 assert.equal(p.label,label);
 assert.deepEqual(manual.update({},1/60,id),{id,label,profile:p,confidence:1,source:'manual',features:null});
 assert.ok(p.palette.length===3&&p.palette.every(x=>/^#[0-9a-f]{6}$/.test(x)));
 for(const key of ['speed','intensity','attack','release','travel','fold','detail','light','swirl','impact','groove']){
  assert.ok(p[key]>=.48&&p[key]<=1.65,key);
 }
}
assert.equal(manual.update({},1/60,'off').profile,null);
assert.equal(manual.update({},1/60,'constructor').id,'auto');
assert.equal(musicStyleProfile('__proto__'),null);

// The first, third and fourth envelopes share a tempo but demand
// different choices. Changing frame cadence must preserve that distinction.
for(const fps of [20,30,60,120]){
 for(const id of ['techno','hardtek','metal','classical','rap','samba']){
  const x=play(new MusicStyle(),t=>vector(id,t),fps);
  assert.equal(x.id,id,id+' @ '+fps);
  assert.equal(x.source,'auto');assert.ok(x.confidence>.45&&x.confidence<1);
 }
}
// PulseMeter carries event timestamps rather than per-frame hit strength.
// Each stamp must count just once even when received for multiple frames.
for(const id of ['techno','hardtek','metal','classical','rap','samba']){
 const events={kick:-2,snare:-2,hat:-2,onset:-2};
 const x=play(new MusicStyle(),t=>{
  const p=vector(id,t);
  for(const name in events)if(p[name]>.685&&t-events[name]>.12)events[name]=t;
  return {levels:[p.all,p.low,p.mid,p.high],bpm:p.bpm,kick:events.kick,snare:events.snare,
   hat:events.hat,last:events.onset,space:p.width,confidence:1,tone:p.tone,accent:p.accent,
   bass:p.bassShare,treble:p.trebleShare,t,density:p.density};
 },100);
 assert.equal(x.id,id,'meter packets '+id);
 assert.ok(x.features.kick<5);
}
const m=new MusicStyle();
assert.equal(play(m,t=>vector('techno',t),60,1).profile,null);
assert.equal(play(m,t=>vector('techno',t)).id,'techno');
assert.equal(play(m,t=>vector('metal',t),60,.5).id,'techno','ignore short fills');
assert.equal(play(m,t=>vector('metal',t+.5),60,2).id,'techno','do not jump at a short bridge');
assert.equal(play(m,t=>vector('metal',t),60,14).id,'metal','adapt without disconnect');
assert.equal(play(m,()=>({active:true,signal:true,epoch:1,all:.5,low:.2,mid:.7,high:.3,bpm:140}),60,19).profile,null,'release stale evidence');
play(m,t=>vector('techno',t),60,17);
assert.equal(play(m,()=>({active:false,signal:false,epoch:1}),60,1).profile,null,'silence');
play(m,t=>vector('techno',t));
assert.equal(m.update({...vector('techno',0),epoch:2},1/60).profile,null,'changed source');
assert.equal(m.update(null,1/60).profile,null);
assert.equal(play(m,()=>({all:.55,low:.3,mid:.4,high:.35,bpm:140,active:true})).profile,null,'a tempo alone is not evidence');
for(const [i,id] of ['house','trap','ambient'].entries()){
 assert.equal(play(new MusicStyle(),t=>rhythmFrame(i,t)).id,id);
}
console.log('music-style-163 OK',modes.length-2,'profiles, 4 cadences, musical phrases, silence, reset and manual selection');
