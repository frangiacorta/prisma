// The audio processor supplies a 100 Hz Mel sequence. Correlate flux
// over four beats, but also check the fundamental in the lower bands.
// Evenly spaced hats on the offbeats are not evidence of twice the tempo.
const limit=x=>Math.max(0,Math.min(1,x));
const tau=2*Math.PI;
function component(data,bpm){
 const k=tau*bpm/6000,c=Math.cos(k),s=Math.sin(k);
 let a=1,b=0,x=0,y=0;
 for(let i=0;i<data.length;i++){
  const t=a*c-b*s;
  x+=a*data[i];y+=b*data[i];b=b*c+a*s;a=t;
 }
 return {amp:Math.hypot(x,y)*Math.SQRT2/data.length,angle:Math.atan2(y,x)};
}
function normalized(a){
 const m=a.reduce((s,x)=>s+x,0)/a.length;
 let sq=0;
 const r=Float32Array.from(a,x=>{const z=x-m;sq+=z*z;return z;});
 const std=Math.sqrt(sq/a.length);
 for(let i=0;i<r.length;i++)r[i]/=Math.max(.06,std);
 return {r,std};
}
export function beatGrid(flux,body,treble){
 const low=normalized(body),hi=normalized(treble);
 const ac=new Float32Array(356);
 for(const band of flux){
  const n=band.length,mean=band.reduce((s,x)=>s+x,0)/n;
  const data=Float32Array.from(band,x=>Math.min(mean*5,x)-mean);
  for(let lag=11;lag<Math.min(n/2,ac.length);lag++){
   let v=0,p=0,q=0;
   for(let i=lag;i<n;i++){
    const x=data[i],y=data[i-lag];v+=x*y;p+=x*x;q+=y*y;
   }
   ac[lag]+=v/Math.sqrt(.0001+p*q)/flux.length;
  }
 }
 const at=d=>Math.max(0,ac[Math.round(d)]||0,.9*(ac[Math.floor(d)]||0),.9*(ac[Math.ceil(d)]||0));
 let tempo=0,strength=0,even=0,sub=0,winning=0;
 for(let bpm=69;bpm<=260;bpm++){
  const d=6000/bpm,quarter=at(d),half=at(d*2),off=at(d*3),whole=at(d*4);
  const c=(quarter+.82*half+.56*off+whole+.28*at(d/2))/3.66;
  const bass=component(low.r,bpm).amp,hat=component(hi.r,bpm).amp;
  const score=(c+.27*bass+.09*hat)*(bpm>200 ? .90 : 1);
  if(score>winning){
   winning=score;strength=c;tempo=bpm;even=(quarter+off)/(half+whole+.01);sub=at(d/2)/(c+.02);
  }
 }
 const k=component(low.r,tempo),h=component(hi.r,tempo);
 const parts=component(low.r,tempo*4).amp;
 return {tempo,strength,even,sub,kick:k.amp,hats:h.amp,sixteenths:parts,
  backbeat:-Math.cos(k.angle-h.angle),depth:low.std,airSpread:hi.std,
  half:component(low.r,tempo/2).amp,double:component(low.r,tempo*2).amp};
}

// Sustained moving resonances, as distinct from repeated, broad transients.
// Compute the local peak over the adjacent critical bands in log amplitude.
export function texture(patch){
 const low=[],hi=[];let prominence=0,motion=0,prev=-1,rough=0;
 for(let i=0;i<patch.length;i+=64){
  let bass=0,treble=0,peak=0,index=0;
  for(let j=0;j<5;j++)bass+=patch[i+j];
  for(let j=37;j<64;j++)treble+=patch[i+j];
  for(let j=7;j<39;j++){
   const k=i+j,v=patch[k]-(patch[k-4]+patch[k+4])*.5;
   if(v>peak){peak=v;index=j;}
   rough+=Math.abs(patch[k]-patch[k-1]);
  }
  if(prev>=0)motion+=limit(Math.abs(index-prev)/6)*peak;
  prev=index;prominence+=peak;
  low.push(bass/5);hi.push(treble/27);
 }
 return {low,hi,resonance:prominence/96,sweep:motion/96,rough:rough/(32*96)};
}

// Seconds since the latest rise on the bass grid, referenced to the
// final sample of this patch. Reject weak phases rather than resetting
// to the beginning of a video frame when an estimate arrives.
export function beatAge(onsets,bpm){
 if(!(bpm>0))return;
 const {r}=normalized(onsets);
 const beat=component(r,bpm);
 if(beat.amp<.085)return;
 const elapsed=(onsets.length-1)*bpm/6000-beat.angle/tau;
 return (elapsed-Math.floor(elapsed))*60/bpm;
}
const up=(x,a,b)=>limit((x-a)/(b-a));
const near=(x,center,width)=>limit(1-Math.abs(x-center)/width);
const scopes={
 autoTechno:new Set(['techno','minimal','melodic','acid','hardtechno','hardtek','hardcore']),
 autoFast:new Set(['hardtechno','hardtek','hardcore','psytrance','trance','jungle'])
};
export function inStyleScope(scope,id){
 return !Object.hasOwn(scopes,scope)||scopes[scope].has(id);
}
export function classifyElectronic(f,base,scope='auto'){
 const limited=Object.hasOwn(scopes,scope);
 const {strength,even,kick,hats,half,double,sixteenths,house,tech,trance,breaks,dub,air,flat,
  dynamics,resonance,sweep,synth,kit,machine,hop,depth,sub,voice,rough}=f;
 let tempo=f.tempo;
 const steady=up(strength,.16,.50),four=up(even,.47,.87)*steady;
 const fastBass=up(double,.10,.39)*up(double-kick,-.02,.16);
 const packed=up(flat,.45,.16)*up(dynamics,.80,.30);
 const techLead=tech-Math.max(house,breaks),broken=breaks-Math.max(tech,trance,house);
 const oscillating=dub-Math.max(tech,breaks,house);
 const sync=up(kick,.33,.13)*up(half+double,.18,.45);
 const square=up(techLead,-.25,.78)*four;
 const weight=up(machine,-2.68,-1.47);
 const club=base.family==='club',bass=base.family==='jungle';
 const lead=Math.max(house,tech,breaks,trance,dub);
 // A bridge or a drum solo in an acoustic piece should not activate a club look.
 if(!limited&&!club&&!bass&&!(lead>-1.78&&machine>-1.74&&hop<lead-.25&&
   (steady>.33||dub>-1.65||breaks>-1.65)&&base.family!=='brazil'&&base.family!=='classical'))return null;
 const rolling=breaks>-2.22&&broken>-.21;
 // Double only with corroboration: a recurring bass harmonic, a break
 // pattern, or a very compressed kick train. Never double from BPM alone.
 if(tempo>=69&&tempo<=103&&strength>.18&&(
  rolling&&tempo>=78&&tempo<97||
  tempo<=74&&techLead>.15&&steady>.55&&tech>-2.25||
  square>.22&&(fastBass>.22||packed>.39||double>.17)||
  techLead>.32&&fastBass>.45))tempo*=2;
 else if(tempo>194&&(half>kick+.18&&even<.68&&techLead<.4||house>tech-.46&&half>kick*.4))tempo/=2;
 if(scope==='autoFast'&&tempo>=72&&tempo<=129&&strength>.16&&
  (double>.085||sixteenths>.13||even>.68&&strength>.42))tempo*=2;
 const choices=[];
 const add=(id,score)=>{if(inStyleScope(scope,id))choices.push({id,score});};
 const fast=up(tempo,141,163),straight=Math.max(four,.68*steady*up(kick,.13,.42));
 const airy=up(air,-.85,.19),melody=up(trance-tech,-.8,.13);
 const driving=up(techLead,-.3,.5),houseLead=up(house-tech,-.6,.38);
 const regular=up(strength,.27,.68),sustain=up(depth,.68,1.22);
 const stabs=up(sixteenths,.15,.4);
 const bright=up(rough,.43,.54);
 // Broad matches remain reachable even if the fine-grained evidence is weak.
 add('techno',.39+.12*driving+.10*straight+.10*near(tempo,133,19)+.05*weight);
 add('house',.33+.21*houseLead+.19*near(tempo,126,13)+.11*up(house,-2.33,-1.45)+.06*bright);
 if(tempo>=134&&strength>.16&&(tempo<195||techLead>.32||packed>.44)){
  const punch=.19*fast+.14*straight+.13*driving+.12*weight;
  const stomp=up(tech,-1.34,-.6)*up(tech-breaks,.88,2.13)*regular;
  const bounce=up(flat,.21,.53)*regular;
  const roll=up(double,.15,.44)*up(strength,.29,.67);
  const rave=up(tempo,149,162);
  add('hardtechno',punch+.24*near(tempo,152,23)+.09*packed+.07*airy+.18*stomp+.07*up(tempo,133,145));
  add('hardtek',punch+.17*up(tempo,154,177)+rave*(.10*regular+.22*bounce+.11*roll+.08*stabs)+.13*up(tempo,184,212)+.05*up(f.backbeat,-.5,.4));
  add('hardcore',punch+.24*packed+.17*up(tempo,155,174)+.10*up(dub,-2.6,-1.68)+.09*rave*up(tempo,215,180));
 }
 if(tempo>106&&tempo<151&&strength>.22){
  const mid=near(tempo,125,14);
  add('minimal',.21*mid+.21*up(air,.07,-.73)+.16*up(dynamics,.68,1.16)+.14*up(rough,.49,.39)+.11*straight+.12*up(resonance,1.58,1.25)+.07*driving+.06*up(sixteenths,.27,.11));
  add('melodic',.20*mid+.16*up(hats,.12,.43)+.13*up(tech,-1.73,-.91)+.13*regular+.12*up(dynamics,.76,1.17)+.1*up(trance,-2.45,-1.38)+.11*driving+.08*up(hats,.28,.45)*regular);
  add('deep',.27*near(tempo,121,11)+.16*sustain+.13*houseLead+.08*up(house,-2.39,-1.61)+.14*up(kit,-2.15,-3.14)+.13*straight+.07*up(air,.25,-.6));
  add('techhouse',.18*mid+.18*up(house,-2.17,-1.33)+.14*stabs+.14*airy+.1*up(dynamics,.77,1.14)+.08*up(kit,-3.23,-2.24)+.07*up(tech,-2.24,-1.44));
 }
 // A sliding narrow peak with a prominent synth voice. Suppress broad,
 // noisy cymbal peaks and passages dominated by a sung line.
 if(synth>-2.25&&tech>-2.04&&voice<-2.25&&strength>.24&&tempo<166){
  const filter=up(synth,-2.28,-1.29);
  add('acid',.33*filter+.17*up(rough,.51,.36)+.12*up(f.bass,.35,1.5)+.12*up(resonance-sweep,.55,.88)+.13*steady+.11*driving+.08*near(tempo,137,26));
 }
 if(trance>-2.58&&tempo>=112&&tempo<164){
  const flight=.17*up(trance,-2.55,-1.22)+.17*melody+.09*straight+.08*up(house,-1.5,-2.25);
  add('trance',flight+.20*near(tempo,136,18)+.09*bright+.12*up(trance-tech,-.47,.26)+.12*up(sixteenths,.31,.10)*up(tempo,128,134)*melody+.08*up(kit,-2,-3));
  add('psytrance',flight+.22*near(tempo,145,14)+.13*stabs+.08*driving+.07*regular+.09*up(flat,.22,.59));
 }
 if(scope==='autoFast'||bass||broken>-.90||oscillating>-.55||sync>.26||kick<.20){
  if(scope!=='autoFast'||tempo>136||rolling)add('jungle',.29*up(broken,-.58,.65)+.16*near(tempo,173,17)*up(kick,.41,.13)+.16*up(breaks,-2.86,-1.4)+.19*near(tempo,173,19)+.14*Number(bass)+.10*up(kit,-3.2,-1.68)+.10*sync+.11*Number(rolling));
  add('breakbeat',.17*up(broken,-1.01,.22)+.28*sync+.14*up(kick,.27,.14)*up(house,-1.63,-2.5)+.17*near(tempo,127,31)+.12*up(even,.94,.46)+.15*up(kit,-3.1,-1.8)+.11*up(tech,-1.25,-2.34)+.10*up(sub,.5,1.05));
  add('dubstep',.31*up(oscillating,-.44,.65)+.23*up(dub,-2.65,-1.17)+.12*Math.max(near(tempo,73,18),near(tempo,141,17))+.13*up(strength,.58,.18)+.09*weight+.08*sync);
 }
 if(!choices.length)return null;
 choices.sort((a,b)=>b.score-a.score);
 const [{id,score},second]=choices;
 const family=['jungle','breakbeat','dubstep'].includes(id)?'jungle':'club';
 const margin=score-(second?.score??score);
 const confidence=.48+.20*up(score,.49,.93)+.19*up(margin,0,.19)+.05*steady;
 return {id,family,confidence,tempo};
}
