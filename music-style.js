import {inStyleScope} from './music-electronic.js?v=7094b6ca2acc';
// These are directions for the picture. The classifier estimates rhythmic and
// timbral affinities, not a track's identity. Manual choices need no analysis.
const profiles={};
function style(id,label,mood,phrase,coating,topology,ink,
               speed,intensity,attack,release,travel,fold,detail,light,swirl,impact,groove){
 const palette=Object.freeze(ink.split(' ').map(c=>'#'+c));
 profiles[id]=Object.freeze({id,label,mood,phrase,coating,topology,palette,
  speed,intensity,attack,release,travel,fold,detail,light,swirl,impact,groove});
}
// Multipliers are relative to the performer's controls. Attack and release
// multiply *durations* while speed controls the lengths of visual phrases.
//                                                 speed  gain   A    R   path fold detail light curl hit sway
style('techno','Techno','electric','steps','metal','loop',
 '172e42 5bffd5 ebf1ff',                         1.17,1.10,.66,.82,1.10,1.18,.92,1.16,.85,1.26,.78);
style('hardtek','Hardtek','electric','surge','phosphor','network',
 '391069 fc4322 efffb5',                         1.44,1.28,.48,.56,1.24,1.33,1.29,1.14,1.16,1.52,.68);
style('house','House','organic','sweep','lacquer','braid',
 '4c2b97 f87665 ffea96',                         1.08,.97,.86,1.01,1.03,.86,.92,1.04,1.25,1.10,1.24);
style('metal','Metal','electric','pull','metal','polyhedron',
 '211e2c a12c1d c3dfe2',                         1.10,1.20,.69,.97,1.05,1.43,1.24,.89,.76,1.34,.68);
style('metalcore','Metalcore','electric','surge','metal','fractal',
 '151a19 68a995 f0dbaa',                         1.34,1.30,.53,.74,1.16,1.56,1.42,1.03,.70,1.48,.65);
style('rap','Rap','organic','pull','satin','lobed',
 '2c1833 f5943d fce4c5',                         .88,1.04,.81,1.18,.79,1.08,.75,.91,1.05,1.18,1.31);
style('trap','Trap','electric','ripple','glass','orbit',
 '141433 b36cf8 93f7ff',                         .84,1.13,.53,1.27,.85,1.06,1.46,1.04,1.16,1.31,1.16);
style('samba','Samba','organic','ripple','pearl','fan',
 '0b6863 f77745 fddc84',                         1.13,1.01,.70,.94,1.21,.89,1.16,1.06,1.39,1.04,1.52);
style('baile','Funk carioca','electric','steps','lacquer','disc',
 '44173e cf3b85 d2fe4d',                         1.25,1.18,.60,.78,1.05,1.24,1.10,1.12,1.21,1.42,1.43);
style('bossa','Bossa nova','calm','drift','satin','sheet',
 '195662 63c0b4 f7d6a5',                         .77,.79,1.22,1.34,.87,.82,1.04,.92,1.30,.74,1.37);
style('classical','Classica','calm','unfold','pearl','shell',
 '30334f bdb2d7 fbf2db',                         .72,.86,1.46,1.52,1.04,.93,1.04,.98,1.13,.65,.76);
style('orchestral','Sinfonica','atmosphere','sweep','glass','plume',
 '13234e 87a8d7 f4b069',                         .87,1.09,1.19,1.37,1.38,1.11,1.13,1.13,1.21,.87,.82);
style('ambient','Ambient','atmosphere','breath','glass','sheet',
 '162148 567194 d4f2dc',                         .59,.74,1.65,1.62,1.13,.78,.85,.82,1.16,.53,.67);
style('jungle','Jungle · drum & bass','electric','sweep','phosphor','braid',
 '14262a 5fd464 df88de',                         1.36,1.17,.54,.73,1.38,1.07,1.36,1.10,1.32,1.22,1.35);

// Project files store profile IDs, independently of display groups in the panel.
style('minimal','Minimal techno','calm','steps','satin','disc',
 '091421 74a796 e4f4d0', .87,.83,.68,1.30,.78,.70,.87,.79,.62,.86,1.08);
style('acid','Acid techno','electric','ripple','lacquer','braid',
 '371359 b2fa26 f9e296', 1.21,1.04,.63,.94,1.11,1.22,1.34,.93,1.63,1.08,1.34);
style('melodic','Melodic / progressive techno','atmosphere','unfold','glass','loop',
 '190f3e 5472fb ffb581', .96,1.04,1.15,1.39,1.26,.95,1.01,1.23,1.31,.88,.90);
style('hardtechno','Hard techno','electric','pull','metal','polyhedron',
 '170e16 e7462e c1cfda', 1.30,1.22,.49,.79,1.04,1.52,1.12,.92,.62,1.56,.70);
style('hardcore','Hardcore · gabber','electric','steps','metal','fractal',
 '07111a ff152f fff5de', 1.46,1.27,.48,.65,1.11,1.54,1.40,.89,.82,1.62,.59);
style('deep','Deep house','calm','breath','glass','shell',
 '12233c 1bc1ce fcb672', .87,.95,1.11,1.38,1.10,.82,.78,1.08,1.19,.88,1.43);
style('techhouse','Tech house','organic','steps','lacquer','lobed',
 '49264e fc8246 fbe38b', 1.12,1.07,.71,.95,.94,1.21,1.10,.94,1.10,1.16,1.53);
style('trance','Trance','atmosphere','sweep','glass','fan',
 '1f1981 86e2ef f1c1fa', 1.09,1.01,1.18,1.41,1.46,.92,1.12,1.25,1.25,.84,.91);
style('psytrance','Psytrance','organic','ripple','pearl','fractal',
 '211359 25efd2 f77896', 1.26,1.13,.61,.90,1.23,1.17,1.60,1.03,1.48,1.25,1.27);
style('breakbeat','Breakbeat','electric','pull','phosphor','network',
 '202039 62dbdf ff956e', 1.14,1.13,.53,.85,1.28,1.17,1.23,1.09,1.10,1.33,1.48);
style('dubstep','Dubstep','electric','surge','lacquer','sheet',
 '231d56 38bcb2 c1ff4c', .86,1.26,.75,1.13,1.19,1.42,1.18,1.05,1.39,1.54,1.12);
export const MUSIC_STYLES=[['auto','Automatico'],...Object.values(profiles).map(p=>[p.id,p.label]),['off','Disattivato']];
// These are constraints for the listener, never a fixed visual style.
export const MUSIC_MODES=[...MUSIC_STYLES,['autoTechno','Auto · Techno e tekno'],['autoFast','Auto · BPM alti']];
export const autoStyle=key=>key==='auto'||key==='autoTechno'||key==='autoFast';
export function musicStyleProfile(id){return Object.hasOwn(profiles,id)?profiles[id]:null;}
const unit=x=>Number.isFinite(x)?Math.max(0,Math.min(x,1)):0;
const up=(x,a,b)=>unit((x-a)/(b-a));
const near=(x,center,width)=>unit(1-Math.abs(x-center)/width);
const mean=(rows,f)=>rows.reduce((n,r)=>n+f(r),0)/Math.max(1,rows.length);
const deviation=(rows,f)=>Math.sqrt(Math.max(0,mean(rows,r=>f(r)**2)-mean(rows,f)**2));
const events=['kick','snare','hat','onset'];
const noStyle=(id='auto',features=null)=>({id,label:id==='off'?'Disattivato':'In ascolto',confidence:0,source:id,profile:null,features});
const seconds=7;

// Find a recurring period in the bass attacks, independently of the beat
// tracker. A double-time hi-hat can otherwise turn a slow verse into hardtek.
function beatPattern(kicks,bpm){
 let best=0,tempo=0;
 if(kicks.length>=4){
  for(let trial=80;trial<=260;trial++){
   let score=0;
   for(let i=1;i<kicks.length;i++){
    const gap=(kicks[i]-kicks[i-1])*trial/60;
    score+=near(gap,1,.155)+.41*near(gap,2,.19)+.86*near(gap,.5,.064);
   }
   score/=kicks.length-1;
   if(score>best){best=score;tempo=trial;}
  }
 }
 // Count off-grid accents relative to the prevailing kick subdivision.
 const pulse=best>.59?tempo:bpm||tempo;
 let sync=0;
 if(pulse&&kicks.length>=3){
  for(let i=1;i<kicks.length;i++){
   const gap=(kicks[i]-kicks[i-1])*pulse/60;
   sync+=up(Math.abs(gap-Math.round(gap)),.12,.28);
  }
  sync/=kicks.length-1;
 }
 return {pulse,regular:best,sync};
}

// Phase coherence of bass, air and spectral balance. Estimate the fundamental
// and its octave together. Times are in seconds, so dropped video frames do
// not detune this analysis. No spectrum or PCM leaves the audio worklet.
function periodicity(rows){
 const n=rows.length;
 const centred=k=>{
  const m=mean(rows,r=>r[k]),sd=Math.max(.017,deviation(rows,r=>r[k]));
  return rows.map(r=>(r[k]-m)/sd);
 };
 const lo=centred('low'),hi=centred('high'),tone=centred('tone');
 let best={rate:0,lock:0};
 for(let rate=72;rate<=260;rate+=2){
  let x=0,y=0,u=0,v=0,a=0,b=0,h=0,k=0;
  for(let i=0;i<n;i++){
   const phase=rows[i].time*rate*(Math.PI/30),c=Math.cos(phase),s=Math.sin(phase);
   x+=lo[i]*c;y+=lo[i]*s;u+=hi[i]*c;v+=hi[i]*s;
   a+=tone[i]*c;b+=tone[i]*s;h+=lo[i]*(c*c-s*s);k+=lo[i]*(2*c*s);
  }
  const fundamental=(Math.hypot(x,y)+Math.hypot(u,v)+Math.hypot(a,b))/3;
  const lock=(fundamental+.43*Math.hypot(h,k))*Math.SQRT2/n;
  if(lock>best.lock)best={rate,lock};
 }
 return best;
}

function describe(rows,times,span){
 const rates=times.map(a=>a.length/span),[kick,snare,hat,onset]=rates;
 const votes=new Map();
 let bpm=0,most=0;
 for(const r of rows)if(r.bpm){
  const bucket=Math.round(r.bpm/3)*3,n=(votes.get(bucket)||0)+1;
  votes.set(bucket,n);
  if(n>most){most=n;bpm=bucket;}
 }
 const steady=mean(rows,r=>r.bpm&&Math.abs(r.bpm-bpm)<5?1:0);
 const wave=periodicity(rows);
 const beat=beatPattern(times[0],steady>.55||wave.lock<.23?bpm:wave.rate);
 return {bpm:beat.pulse,steady,kick,snare,hat,onset,...beat,...wave,
  density:mean(rows,r=>r.density),accent:mean(rows,r=>r.accent),
  bass:mean(rows,r=>r.bass),treble:mean(rows,r=>r.treble),
  width:mean(rows,r=>r.width),tone:mean(rows,r=>r.tone),
  colorChange:deviation(rows,r=>r.tone),dynamic:deviation(rows,r=>r.all),
  airChange:deviation(rows,r=>r.treble),midChange:deviation(rows,r=>r.mid)};
}

// Overlapping soft rules. No BPM-only lookup. A style needs a match in
// several independent features, and a lead over the closest different family.
function interpret(f){
 const {bpm,steady,kick,snare,hat,onset,regular,sync,density,accent,bass,treble,width,tone,colorChange,dynamic,airChange,midChange,lock,rate}=f;
 const pulse=up(onset+kick*.35,.7,2.4),drums=up(kick,.65,1.85);
 const grid=up(regular,.28,.8),swing=up(sync,.18,.7),locked=Math.max(grid,steady);
 const airy=up(treble,.087,.19),bright=up(tone,.34,.48),sub=up(bass,.32,.56);
 const wide=up(width,.26,.56),dry=1-wide,dense=up(density,.48,.72);
 const cymbal=Math.max(up(hat,.2,2),up(airChange,.039,.096));
 const phrase=Math.max(up(dynamic,.10,.26),up(colorChange,.023,.09),up(midChange,.12,.28));
 const strum=up(snare,.26,1.5),snaps=up(accent,.04,.16);
 const click=up(lock,.2,.4),slow=near(bpm,91,36);
 const all=[];
 const score=(id,group,n)=>all.push({id,group,n:unit(n)});
 // Pumping bass: a wide colour swing with fairly constant loudness,
 // common in heavily compressed club music. Check the half-time grid.
 const pump=bass>.39&&kick>2.65&&density>.68&&dynamic<.15&&colorChange>.052&&lock>.29;
 const machine=pump||lock>.28&&rate>=112&&colorChange<.056&&density>.32&&density<.68&&width<.505&&
  (density>.47||width>.34||regular>.39);
 const square=drums>.45&&regular>.55&&bpm>=108&&(colorChange<.09||regular>.7&&sync<.25);
 if(pulse>.28&&(square||machine)){
  const drive=machine?.54+.20*click+.10*(1-up(colorChange,.023,.064))+.11*locked:
    .36*grid+.17*locked+.14*drums+.12*pulse+.12*sub+.09*dry;
  const tempo=pump&&rate<92?rate*2:square&&Math.abs(rate-bpm)<6?rate:machine&&regular<.42?rate:bpm;
  score(tempo>=154&&drums>.2?'hardtek':tempo<127?'house':'techno','club',drive);
 }
 // Separate a stack of short percussion strokes from dense sustained guitars.
 const drumStack=snare>2.45&&swing>.33&&lock>.34&&airChange>.035&&density<.78&&dynamic>.12&&colorChange>.037;
 if(onset>1.3&&density>.54&&treble>.136&&tone>.29&&regular<.54&&!pump&&!drumStack){
  const wall=.27*dense+.1*bright+.22*airy+.11*up(snare+kick,1.5,4.2)+.1*up(onset,1.6,4.2)+.08*(1-click)+.12*(1-up(dynamic,.11,.21));
  score((bpm>148||kick>3.7)&&onset>=3.1?'metalcore':'metal','metal',wall);
 }
 if(drumStack&&kick>.85)score('samba','br',.52+.15*swing+.13*click+.12*strum);
 if(hat>1.8&&snare>.32&&kick>.39&&kick<1.6&&bpm>60&&bpm<=110&&steady>.55){
  score('trap','verse',.48+.2*slow+.19*cymbal+.1*steady);
 }
 if(regular<.68&&pulse>.52&&kick>.32&&bpm&&density<.67&&width<.49){
  const accents=.22*sub+.16*dry+.12*swing+.13*strum+.13*(1-grid)+.13*locked+.11*snaps;
  const halfTime=Math.max(slow,near(bpm,145,38),near(rate/2,93,26));
  const vocal=width<.36&&airChange>.041&&density<.55&&dynamic>.185&&colorChange>.047&&bass>.31&&treble<.19;
  if(vocal||(bass>.39||colorChange>.064)&&dry>.48){
   score('rap','verse',.68*accents+.16*halfTime+.16*up(colorChange,.04,.109)+(vocal?.12:0));
   if(hat>1.2)score('trap','verse',.58*accents+.16*halfTime+.26*cymbal);
  }
  if(bpm>=145&&kick>=1.8)score('jungle','break',.15*up(bpm,145,166)+.21*up(onset,2.8,4.9)+.18*locked+.14*cymbal+.16*swing+.16*sub);
  if(swing>.29&&colorChange<.096&&strum>.14&&!vocal&&density<.6){
   const dance=.14*Math.max(click,locked)+.21*swing+.13*strum+.12*(1-grid)+.10*snaps;
   if(bpm>=116&&bpm<154&&sub>.3&&airChange>.047)score('baile','br',dance+.12*sub+.18*near(bpm,131,25));
   const layered=strum>.86&&cymbal>.43&&bpm<=134;
   if(layered||(bpm>=76&&bpm<116)||(rate>=80&&rate<116&&lock>.17)){
    const rhythm=Math.max(near(rate,103,30),near(bpm,103,30),layered?.85:0);
    if(cymbal>.34||kick>2.9)score('samba','br',dance+.11*Math.max(cymbal,drums)+.19*rhythm);
    else if(regular<.32&&density<.56)score('bossa','br',dance+.12*phrase+.1*(1-dense)+.08*rhythm);
   }
  }
 }
 // A mono source has no useful stereo evidence either for or against
 // acoustic music. Lean on timbre and dynamic spread in this case.
 const mono=width<.01&&airChange<.044&&colorChange>.03&&dynamic>.12&&(density>.55||treble<.12);
 if(regular<.54&&hat<.7&&treble<.158&&phrase>.16&&airChange<.065&&(width>.28||mono)){
  const strings=(mono?.19:.17*wide)+.16*(1-cymbal)+.08*(1-airy)+.15*phrase+.15*(1-grid)+.09*(1-steady)+.1*(1-click)+.10*up(colorChange,.015,.05)+.08*dense;
  if(onset>.55)score(width>.46||mono&&tone<.3?'orchestral':'classical','acoustic',strings);
 }
 if(kick<.65&&snare<.75&&onset<.9&&dynamic+colorChange>.037){
  score('ambient','atmosphere',.47*(1-pulse)+.21*wide+.17*phrase+.15*(1-cymbal));
 }
 all.sort((a,b)=>b.n-a.n);
 const top=all[0];
 if(!top||top.n<.64)return null;
 const gap=top.n-(all.find(v=>v.group!==top.group)?.n||0);
 if(gap<.038)return null;
 return {id:top.id,group:top.group,confidence:Math.min(.94,top.n*(.76+.24*up(gap,0,.2)))};
}

// Keep a slower vote across analysis windows. A song can drop its bass or
// change instrumentation for a few bars. A sustained change should win, a
// lone bridge should not turn into a rapid chain of unrelated suggestions.
function settle(m,candidate,f){
 const t=m.time,fade=Math.exp(-(t-m.votedAt)/5);
 m.votedAt=t;
 m.total=m.total*fade+1;
 for(const row of m.votes.values())row.mass*=fade;
 if(candidate){
  const {id,group,confidence}=candidate;
  const row=m.votes.get(id)||{id,group,mass:0};
  row.mass+=confidence;m.votes.set(id,row);
 }
 const groups=new Map();
 for(const row of m.votes.values()){
  const g=groups.get(row.group)||{mass:0,best:row};
  g.mass+=row.mass;
  if(row.mass>g.best.mass)g.best=row;
  groups.set(row.group,g);
 }
 const [leader,runner]=[...groups.values()].sort((a,b)=>b.mass-a.mass);
 const previous=m.votes.get(m.result.id);
 const supported=leader&&candidate?.group===leader.best.group;
 const confidence=leader?leader.mass/m.total:0;
 // Confidence is the share of recent weighted evidence, not a probability.
 // Require a margin over the next family and sustained evidence for a new
 // subgenre. Uncertain frames keep reducing the total support.
 if(supported&&m.total>1.8&&confidence>=(previous ? .47 : .53)&&
    leader.mass-(runner?.mass||0)>.19*m.total){
  const chosen=previous&&leader.best.group===previous.group&&previous.mass*1.65>leader.best.mass
   ?previous:leader.best;
  const profile=musicStyleProfile(chosen.id);
  m.support=t;
  return {id:profile.id,label:profile.label,confidence,source:'auto',profile,features:f};
 }
 if(!previous||t-m.support>6)return noStyle('auto',f);
 return {...m.result,confidence:groups.get(previous.group).mass/m.total,features:f};
}

const finerTags={
 techno:new Set(['acid','minimal','melodic','hardtechno']),
 house:new Set(['deep','techhouse']),
 trance:new Set(['psytrance'])
};
export class MusicStyle{
 constructor(){this.reset();}
 reset(){
  this.epoch=undefined;this.time=0;this.quiet=0;this.next=2.65;
  this.rows=[];this.times=events.map(()=>[]);this.stamps=[];this.last=[];
  this.votes=new Map();this.total=0;this.votedAt=0;this.support=0;
  this.mode='auto';this.result=noStyle();this.changeAt=0;this.establishedAt=0;this.steadyClock=0;this.nextId=null;this.transition=false;
  return this.result;
 }
 update(frame,dt,selection='auto'){
  const choice=musicStyleProfile(selection);
  if(selection==='off'||choice){
   if(this.mode!==selection){
    this.reset();this.mode=selection;
    this.result=choice?{id:choice.id,label:choice.label,confidence:1,profile:choice,source:'manual',features:null}:noStyle('off');
   }
   return this.result;
  }
  const listen=autoStyle(selection)?selection:'auto';
  if(!frame)return this.mode===listen&&!this.time?this.result:this.reset();
  if(this.mode!==listen||frame.epoch!==this.epoch||dt>1)this.reset();
  this.mode=listen;
  this.epoch=frame.epoch;
  if(!Number.isFinite(dt)||dt<=0)return this.result;
  const p=frame,raw=!!p.levels,all=unit(raw?p.levels[0]:p.all);
  this.time+=dt;
  if(p.signal===false||p.active===false||all<.002){
   this.quiet+=dt;
   if(this.quiet>.85)this.reset();
   return this.result;
  }
  this.quiet=0;
  const t=this.time;
  const constrained=listen!=='auto';
  const genre=musicStyleProfile(p.genreTag);
  const voice=(p.timbre?.scope||'auto')===listen?p.timbre:null,identified=musicStyleProfile(voice?.id);
  if(genre&&(!constrained||inStyleScope(listen,genre.id))){
   // A precise tag wins. A broad tag can be refined within its own family
   // once the sound has supported that reading for several seconds.
   const refine=identified&&finerTags[genre.id]?.has(voice.id)&&voice.energy>-1.6&&voice.confidence>=.66;
   const candidate=refine?voice.id:genre.id;
   if(candidate!==this.nextId){this.nextId=candidate;this.changeAt=t;}
   const prior=this.result;
   if(prior.features?.tag===genre.id&&prior.id!==candidate&&t-this.changeAt<4)return prior;
   if(refine&&t-this.changeAt>=2.6){
    this.result={id:voice.id,label:identified.label,profile:identified,source:'timbre',
     confidence:voice.confidence,features:{...voice,tag:genre.id}};
    return this.result;
   }
   if(this.result.id!==genre.id||this.result.source!=='file')
    this.result={id:genre.id,label:genre.label,source:'file',profile:genre,confidence:1,features:null};
   return this.result;
  }
  if(identified&&voice.energy> -1.6){
   if(voice.id!==this.nextId){this.nextId=voice.id;this.changeAt=t;this.transition=!!voice.transition;}
   const prior=this.result;
   // Do not change the visual vocabulary on an isolated drum fill.
   let wait=this.transition?1.15:prior.features?.family===voice.family?3.5:voice.confidence>.78?1.6:2.8;
   // When a stable dance pulse loses its kick during a breakdown, keep
   // the established phrasing. A newly locked grid still cuts through.
   if(!this.transition&&this.steadyClock&&this.changeAt-this.establishedAt>20){
    const shift=Math.log2((voice.clock||this.steadyClock)/this.steadyClock);
    const sameGrid=Math.abs(shift-Math.round(shift))<.035;
    if(sameGrid)wait=voice.clock?11:15;
   }
   const hold=prior.source==='timbre'&&prior.id!==voice.id&&t-this.changeAt<wait;
   if(!hold){
    if(prior.id!==voice.id||prior.source!=='timbre'){this.establishedAt=t;this.steadyClock=0;}
    if(voice.clock)this.steadyClock=voice.clock;
    this.result={id:voice.id,label:identified.label,profile:identified,source:'timbre',
     confidence:voice.confidence,features:{...voice}};
   }
   return this.result;
  }
  if(this.result.source==='timbre'||this.result.source==='file'){
   this.reset();this.epoch=p.epoch;
   return this.result;
  }
  for(let i=0;i<events.length;i++){
   const name=events[i],stamp=raw?(i===3?p.last:p[name]):(i===3?p.hit:p[name+'Time']);
   const level=unit(p[name]),q=this.times[i];
   const hit=Number.isFinite(stamp)?stamp>=0&&stamp!==this.stamps[i]:level>.31&&level>(this.last[i]||0)+.07;
   if(hit&&(!q.length||t-q.at(-1)>.055))q.push(t);
   this.stamps[i]=stamp;this.last[i]=level;
  }
  if(!this.rows.length||t-this.rows.at(-1).time>=.023){
   const tone=unit(p.tone??p.brightness/all),width=unit(p.width??(raw?p.space:p.space/all));
   const lo=raw?p.levels[1]:p.low,mid=raw?p.levels[2]:p.mid,hi=raw?p.levels[3]:p.high;
   const k=1/Math.max(.001,lo+mid+hi);
   this.rows.push({time:t,all,tone,width,low:unit(lo),mid:unit(mid),high:unit(hi),density:unit(p.density??all),accent:unit(p.accent),
    bpm:p.bpm>=50&&p.bpm<=260&&(!raw||p.confidence>.53)?p.bpm:0,
    bass:unit(p.bassShare??p.bass??(.56*lo*k+.44*(.73-tone))),
    treble:unit(p.trebleShare??p.treble??(.25*hi*k+.4*Math.max(0,tone-.23)))});
  }
  if(t<this.next)return this.result;
  this.next=t+.4;
  for(const q of this.times)while(q.length&&q[0]<t-seconds)q.shift();
  while(this.rows.length&&this.rows[0].time<t-seconds)this.rows.shift();
  const f=describe(this.rows,this.times,Math.min(t,seconds));
  const candidate=interpret(f);
  this.result=settle(this,constrained&&!inStyleScope(listen,candidate?.id)?null:candidate,f);
  return this.result;
 }
}
