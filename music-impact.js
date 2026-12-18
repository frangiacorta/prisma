import {sculptTargets} from './music-sculpt.js?v=90919c9b7dae';
import {META} from './model.js?v=90919c9b7dae';
const unit=x=>Math.max(0,Math.min(1,x||0));

// Analytic damped response sampled against the sound clock. Its first crest
// stays sharp even at low frame rates. Neither bank advances a shared spring.
export function impactPose(p,release=160){
 const hit=p.strike,age=hit?p.strikeAge:0;
 const tail=Math.max(.04,release*.001);
 const t=Math.max(0,age||0);
 const push=hit?unit(hit.power)*Math.exp(-t/(tail*.8))*(1-Math.exp(-t/.014))*1.41:0;
 const rebound=push*Math.cos(Math.max(0,t-.039)*Math.PI/(tail*.81));
 const slap=push*Math.sin(t*21);
 const bass=unit(hit?.bass??p.bassShare??p.low),air=unit(hit?.air??p.high);
 const side=hit?.direction??((p.snare||0)-(p.hat||0));
 const low=unit(p.low),high=unit(p.high),mid=unit(p.mid),loud=unit(p.all);
 const snap=hit?0:Math.max(unit(p.kick),unit(p.snare),unit(p.onset),unit(p.hat)*.7);
 const lift=unit(.64*bass+.47*low+.2*unit(p.kick));
 const outward=hit?unit((.49-bass)*2.1+air*.83+unit((-side-.25)*2)*.98):unit(p.snare);
 const drive=rebound+snap;
 const pressure=.33*low*loud+.17*unit(p.rise)+.14*unit(p.bassLine);
 const reach=drive*(.34+.84*lift-1.64*outward)+pressure*.79;
 const open=drive*(1.44*outward-.49*lift)+.23*mid*loud;
 const curl=side*(slap*.94+.62*snap+.28*mid*loud);
 const pose={reach,open,curl,fold:.65*drive+.49*high*loud-.41*slap,
  split:open+.67*slap+.28*high*loud,drift:.77*curl+.15*(mid-low),lift:pressure};
 // Carry the previous displacement into the attack without a jump to rest.
 if(hit?.previous&&t<.06){
  const before=impactPose({...p,strike:hit.previous,strikeAge:t+hit.time-hit.previous.time},release);
  for(const k of Object.keys(pose))pose[k]+=(before[k]-(k==='reach'?pressure*.79:k==='open'?.23*mid*loud:0))*Math.exp(-t/.013);
 }
 return pose;
}
export function impactScene(s,pose,gain,id,links=[]){
 if(!(gain>0))return s;
 const out={...s},fixed=new Set(s.controlLocks);
 for(const l of links)if(l.enabled!==false&&(!id||!l.deck||l.deck===id||l.deck==='both'))fixed.add(l.target);
 for(const r of s.parameterRoutes||[])if(r.enabled!==false)fixed.add(r.target);
 const put=(key,delta,min=META[key]?.[1],max=META[key]?.[2])=>{
  if(fixed.has(key)||s.motions?.[key]?.enabled||!Number.isFinite(s[key]+delta+min+max))return;
  out[key]=Math.max(min,Math.min(max,s[key]+delta*gain));
 };
 const {reach,open,curl,fold,split,drift}=pose;
 const magnet=unit(s.cellMagnet)*unit(s.cellMorph);
 if(magnet){
  gain*=magnet;
  put('cellPull',1.22*reach-.66*open);
  put('cellBreathPhase',.34*curl);
  put('cellCore',-.113*Math.abs(reach)-.082*Math.max(0,open));
  put('cellJoin',-.068*Math.max(0,split));
  put('cellStretch',.21*fold);
  put('positionY',.094*Math.max(0,reach));
  if(magnet===1)return out;
  gain*= (1-magnet)/magnet;
 }
 // Only use continuous degrees of freedom on the current geometry.
 // Counts and program selectors stay fixed through a hit.
 for(const {key,span,axis,min,max} of sculptTargets(s,{},s.seed)){
  if(magnet&&key.startsWith('cell'))continue;
  if(key.startsWith('stretch')||key==='volume'||key.includes('.'))continue;
  const delta=span*pose[axis]*.82;
  put(key,delta,min,max);
 }
 if(!s.pLinks){
  // Stretch and compress across opposing axes. The reciprocal Z term
  // compensates projected area rather than pulsing camera magnification.
  const x=.39*open-.15*reach,y=.42*reach-.16*open;
  for(const [k,v] of [['stretchX',x],['stretchY',y],['stretchZ',-(x+y)*.81]])
   put(k,s[k]*Math.expm1(Math.tanh(v*gain)*.96)/gain);
 }
 if(s._musicShell||s._flowProfile||s.shellFlute||s.shellRing){
  out._musicShell=(s._musicShell||[s.shellRing,s.shellFlute,s.shellRoll,s.shellBend]).map((v,i)=>{
   const key=['shellRing','shellFlute','shellRoll','shellBend'][i];
   return fixed.has(key)||s.motions?.[key]?.enabled?v:Math.max(i?-1:0,Math.min(1,v+gain*[.46*split,.76*fold,.78*curl,.7*drift][i]));
  });
 }
 return out;
}
