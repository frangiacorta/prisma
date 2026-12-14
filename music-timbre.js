import {beatGrid,texture,classifyElectronic,beatAge} from './music-electronic.js?v=d1ddca73f1d7';
const clamp=x=>Math.min(1,Math.max(0,x));
const ramp=(x,lo,hi)=>clamp((x-lo)/(hi-lo));
function spectrum(p){
 const flux=[[],[],[]];
 let air=0,body=0,low=0,sum=0,square=0,flat=0,change=0;
 for(let i=64;i<p.length;i+=64){
  let bass=0,mid=0,hi=0;
  let amplitude=0,level=0;
  for(let j=0;j<64;j++){
   const k=i+j,v=Math.max(0,p[k]-p[k-64]);
   amplitude+=Math.exp(p[k]);level+=p[k];change+=v;
   if(j<7){bass+=v;low+=p[k];}
   else if(j<34){mid+=v;body+=p[k];}
   else{hi+=v;air+=p[k];}
  }
  level/=64;sum+=level;square+=level*level;flat+=Math.log(amplitude/64)-level;
  flux[0].push(bass/7);flux[1].push(mid/27);flux[2].push(hi/30);
 }
 return {flux,change:change/(95*32),sum:sum/95,square:square/95,flat:flat/95,air:air/30/95,body:body/27/95,low:low/7/95};
}
function predict(rows,scope){
 const n=rows.length;
 const total=new Float64Array(264);
 // Root mean downweights a single false-positive patch.
 const flux=[[],[],[]];
 let air=0,bass=0,mean=0,square=0,flat=0,change=0;
 for(const r of rows){
  for(let j=0;j<total.length;j++)total[j]+=Math.sqrt(r.s[j])/n;
  for(let b=0;b<3;b++){
   flux[b].push(...r.flux[b]);flux[b].push((r.flux[b][94]+r.flux[b][0])*.5);
  }
  mean+=r.sum/n;square+=r.square/n;flat+=r.flat/n;change+=r.change/n;
  air+=(r.air-r.body)/n;bass+=(r.low-r.body)/n;
 }
 const dynamics=Math.sqrt(Math.max(0,square-mean*mean));
 const beatInfo=beatGrid(flux,rows.flatMap(r=>r.shape.low),rows.flatMap(r=>r.shape.hi));
 const {tempo:t,strength:lock,even}=beatInfo;
 const beat=ramp(lock,.055,.26),four=ramp(even,.47,.86)*beat;
 const fast=ramp(t,146,164),dance=ramp(t,105,117)*(1-fast);
 // Compare acoustic evidence in log units. Each family can be identified
 // by a combination of instruments even if its direct genre score is low.
 const v=(...ids)=>Math.log10(1e-5+Math.max(...ids.map(i=>total[i]**2)));
 const rock=v(214,216,217,218),heavy=v(215),scream=v(6,7,9,11);
 const strings=v(179,184,185,186,188),piano=v(148,155,194);
 const machine=v(234,239,240),bassdrum=v(158,163),house=v(235),tech=v(236,242);
 const latin=v(243,244),swing=v(225,230,245),acoustic=v(138,146);
 const voice=v(24,0),mc=v(31),hop=v(212),breaks=v(238);
 const percussion=v(156),latinPercussion=v(169,171,178);
 const claps=ramp(percussion,-1.7,-.85)*ramp(latinPercussion,-4.2,-3);
 const acousticKit=ramp(bassdrum,-2.5,-3.6),power=ramp(air,-1.45,-.05);
 // A sustained, broad wall of harmonics differs from sparse piano or
 // shimmering synth pads even when the tempo tracker locks to both.
 const wall=ramp(dynamics,.65,.31)*ramp(flat,.54,.24);
 const soft=ramp(air,-.1,-1.45),tuned=ramp(flat,.37,.8);
 const slow=ramp(change,.46,.32),chords=ramp(v(184,179,185,188),-3.85,-2.62);
 const rolling=ramp(breaks-Math.max(tech,house),-.28,.24);
 const latinRhythm=Math.max(claps,ramp(v(169,171),-3.98,-2.62)*ramp(swing,-2.9,-1.7),
  ramp(latin,-3.15,-1.85)*ramp(swing,-3.24,-2.25));
 const pad=ramp(v(241,209),-3.92,-2.3)*ramp(v(241)-v(232),-1.25,.25);
 const flow=ramp(hop,-3,-1.45)*ramp(mc,-3.75,-1.9);
 // Samba and bossa often combine acoustic instruments with piano. A busy
 // percussion section is stronger evidence than the piano on its own.
 const kit=ramp(v(156,157,159),-2.1,-.93);
 const band=Math.max(latin,.55*latin+.45*swing+.17,.52*acoustic+.48*swing);
 const club=.48*machine+.4*Math.max(house,tech)+.07*bassdrum+.23*four+.46*dance*beat
    +.38*ramp(lock,.32,.49)*dance-.85*flow-.34
   -.33*rolling-.34*wall-.32*pad+.33*ramp(tech-breaks,.38,1.08);
 const jungle=.61*breaks+.23*machine+.16*v(156,159,160)+.26+.49*rolling+
  beat*(fast?fast*1.1:t>77&&t<94?.73:-.18)-four*dance*.3-.46*flow-.22*soft-.22*pad;
 const hiphop=Math.max(.56*mc+.32*hop+.12*voice+.38,.8*hop+.20*mc+.42)+
  .28*beat*(t<108?1:-.3)+.84*flow+.35*ramp(hop-machine,-1,-.28)-.15*soft;
 const metal=.54*heavy+.36*rock+.10*v(136,135)+.27+.25*power+
  .4*ramp(scream,-4.3,-2.9)-.28*four*dance+.95*wall-.34*soft+.45*ramp(heavy-rock,-1.25,-.28)*ramp(heavy,-3.68,-2.47)-.38*pad*ramp(heavy,-2.55,-3.8);
 const brazil=band+.18+.18*beat-.24*four+1.6*latinRhythm+.34*kit*ramp(swing,-3,-1.7)-.45*pad+
  .39*ramp(latin,-3.6,-2.25)-.25*ramp(latin,-3.25,-3.95)+.38*ramp(acoustic,-3.0,-2.0)*ramp(voice,-3.1,-2);
 const orchestral=Math.max(strings,.6*strings+.4*v(263));
 const classical=.57*v(232,233,179)+.43*Math.max(piano,orchestral)+.44-.47*beat+
  .27*acousticKit-.33*power-1.09*latinRhythm-.57*kit+.34*chords+.26*soft+.21*tuned+
  .26*ramp(v(232,179)-machine,-.76,.18)-.35*ramp(voice,-2.65,-1.44)-.25-.35*pad;
 const ambient=Math.max(.68*v(241,248)+.32*machine,.75*v(241)+.25*v(209,153))+.64-.72*beat
  +.35*ramp(lock,.35,.13)-.75*ramp(scream,-4,-2.6)
  +.44*ramp(v(241),-3.65,-2.35)+.25*slow-.33*chords-.19*tuned-.21+.52*pad-.57*ramp(heavy,-3.45,-2.48);
 let id=house+.34>tech&&t<131?'house':'techno';
 if(t>=138&&t<186&&four>.57&&bassdrum>-2.32&&tech>house)id='hardtek';
 const baile=ramp(latin,-3.3,-1.89)*ramp(voice,-3.15,-1.74)*ramp(t,110,125)*ramp(hop,-3,-1.83);
 const scores={club,jungle,hiphop:hiphop-.33*baile,metal,brazil:brazil+.93*baile,classical,ambient};
 const ordered=Object.keys(scores).sort((a,b)=>scores[b]-scores[a]);
 const family=ordered[0];
 if(family==='metal')id=v(7,11)>-4.25&&heavy>rock-.28?'metalcore':'metal';
 if(family==='hiphop')id=(machine>-2.12&&v(237,158)>-2.69&&hop>house-.3&&mc<-1.8||
   t>=118&&beat>.75&&air>-.65&&v(158,167,237)>-2.86&&v(231)<-2.8)?'trap':'rap';
 if(family==='jungle'||family==='ambient')id=family;
 if(family==='brazil'){
  id=acoustic>latin-.12&&v(244)<-2.7&&claps<.35?'bossa':'samba';
  if(baile>.48||machine>-2.2&&t>=122&&t<156&&v(158)>-2.95&&latin>-2.4)id='baile';
 }
 if(family==='classical')id=orchestral>piano-.24&&strings>-3.35?'orchestral':'classical';
 const gap=scores[family]-scores[ordered[1]];
 const features={...beatInfo,air,bass,dynamics,flat,machine,house,tech:v(236),
  trance:v(242),breaks,dub:v(237),voice,hop,synth:v(153),kit:v(156)};
 for(const name of ['resonance','sweep','rough'])features[name]=rows.reduce((s,r)=>s+r.shape[name]/n,0);
 const base={id,family,confidence:.57+.38*ramp(gap,0,1.25),tempo:t};
 const result=classifyElectronic(features,base,scope);
 if(!result&&scope!=='auto')return null;
 const age=result&&lock>.2?beatAge(flux[0],result.tempo):undefined;
 return {...(result||base),age,lock,even,air,bass,scores,energy:v(132),
  // Estimate singing, speech and rap separately from harmonic energy.
  // Recent evidence sets the gate so a previous singer cannot hold it open.
  vocal:ramp(Math.log10(1e-5+Math.max(...rows.slice(-2).flatMap(({s})=>[s[0],s[24],s[31]]))),-2.28,-.87)};
}
export class TimbreWindow{
 constructor(scope='auto'){this.scope=scope;this.rows=[];this.recent=[];}
 push(s,patch,time){
  // Never stitch together windows across missing chunks or a seek.
  if(Number.isFinite(time)&&Number.isFinite(this.time)&&Math.abs(time-this.time-.96)>.18){
   this.rows.length=this.recent.length=0;
   this.steady=this.pivot=undefined;
  }
  this.time=time;
  this.rows.push({s,...spectrum(patch),shape:texture(patch)});
  if(this.rows.length>13)this.rows.shift();
  if(this.rows.length<3)return null;
  let transition=false,pivot;
  // A slow vote is good for a bridge, poor at a DJ cut. Compare the last
  // four windows with a recent sustained grid. A tempo octave, a mere
  // fill or a new sound over the same kick must not reset the listener.
  const old=this.steady;
  if(this.rows.length===13&&old&&old.age<6){
   const fresh=predict(this.rows.slice(-4),this.scope);
   if(fresh&&['club','jungle'].includes(fresh.family)&&fresh.lock>.29&&fresh.energy>-1.6){
    const shift=Math.log2(fresh.tempo/old.clock);
    if(fresh.id!==old.id&&Math.abs(shift-Math.round(shift))>.04){
     pivot=fresh;
     if(this.pivot&&Math.abs(this.pivot.tempo-fresh.tempo)<=2){
      const tail=this.rows.slice(-3),check=predict(tail,this.scope);
      if(check&&Math.abs(check.tempo-fresh.tempo)<=2&&check.lock>.22&&check.id!==old.id){
       this.rows=tail;this.recent=[fresh];this.steady=pivot=undefined;transition=true;
      }
     }
    }
   }
  }
  this.pivot=pivot;
  const current=predict(this.rows,this.scope);
  if(this.steady)this.steady.age++;
  if(!current){this.recent.length=0;return null;}
  current.transition=transition;
  const recent=this.recent;
  recent.push(current);if(recent.length>5)recent.shift();
  const matches=recent.filter(v=>v.lock>.19&&Math.abs(v.tempo-current.tempo)<=2);
  if(matches.length>=2&&current.lock>.21&&['club','jungle'].includes(current.family)){
   current.clock=matches.map(v=>v.tempo).sort((a,b)=>a-b)[Math.floor(matches.length*.5)];
   if(matches.length>=4)this.steady={id:current.id,clock:current.clock,age:0};
  }
  return current;
 }
}
