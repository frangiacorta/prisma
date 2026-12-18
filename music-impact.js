import {hasBotanicalGrowth} from './botanical-model.js?v=644596c3a683';
import {sculptTargets} from './music-sculpt.js?v=644596c3a683';
import {META} from './model.js?v=644596c3a683';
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
  const before=impactPose({...p,liquid:null,strike:hit.previous,strikeAge:t+hit.time-hit.previous.time},release);
  for(const k of Object.keys(pose))pose[k]+=(before[k]-(k==='reach'?pressure*.79:k==='open'?.23*mid*loud:0))*Math.exp(-t/.013);
 }
 if(p.liquid){
  const q=p.liquid,lag=unit(release/450);
  const height=q.jet*(.52-.58*lag)+q.column*(.48+.58*lag),spread=.77*q.drain+.48*q.ripple;
  const rebound=q.slip,cross=q.cross*unit(q.anchor*1.6+q.pressure*.25);
  const force=unit(height)*cross;
  const blend=(a,b)=>a*.28+b*.72;
  pose.reach=blend(pose.reach,height-.46*spread);
  pose.open=blend(pose.open,spread-height*.42+.52*force);
  pose.fold=blend(pose.fold,q.ripple+.84*q.velocity);
  pose.split=blend(pose.split,spread+q.velocity*.44);
  pose.curl=blend(pose.curl,q.side+.37*q.velocity+.51*q.arc);
  pose.drift=blend(pose.drift,q.side-.37*q.velocity);
  pose.liquid={
   pull:Math.tanh(1.56*(height-.12*q.ripple+lag*(q.tip-q.jet)*.68))-.49*rebound-(1.24+.32*q.side)*force,
   lean:(.89+.5*cross)*q.side+.24*q.velocity+.24*q.ripple+.4*q.arc,
   phase:.26*q.velocity+.34*q.side-.29*q.ripple-.08*q.tip+.26*q.drain,
   join:.03*q.jet-.045*q.ripple-.026*q.drain-.03*q.anchor-.078*cross,
   stretch:.24*q.tip-.23*q.ripple+.11*q.velocity,
   rise:.12*q.pressure+.81*q.anchor-.72*unit(height)*q.anchor+.43*rebound+.08*q.drain-.12*unit(q.jet)+.72*force+.2*cross+.095*q.arc,
   width:.15*q.drain+.22*q.ripple+.31*unit(height)-.65*q.anchor+.19*rebound+.21*force,
   travel:unit(height)*(.6*q.anchor-.62)+.14*q.drain
  };
 }
 pose.articulation=p.articulation||{
  bass:low+.51*snap-.39*mid,body:mid+.62*unit(p.snare)-.34*low,
  air:high+.5*unit(p.hat)-.27*mid,bloom:.62*mid+.45*high+.24*snap-.3*low,tail:loud
 };
 return pose;
}
export function impactScene(s,pose,gain,id,links=[],settings={}){
 if(!(gain>0))return s;
 const out={...s},fixed=new Set(s.controlLocks);
 for(const l of links)if(l.enabled!==false&&(!id||!l.deck||l.deck===id||l.deck==='both'))fixed.add(l.target);
 for(const r of s.parameterRoutes||[])if(r.enabled!==false)fixed.add(r.target);
 const put=(key,delta,min=META[key]?.[1],max=META[key]?.[2])=>{
  if(fixed.has(key)||s.motions?.[key]?.enabled||!Number.isFinite(s[key]+delta+min+max))return;
  out[key]=Math.max(min,Math.min(max,s[key]+delta*gain));
 };
 const {reach,open,curl,fold,split,drift}=pose;
 // Fast responses use existing dimensions. They never rebuild the plant,
 // change its seed or resample the cloud on every note.
 const plant=hasBotanicalGrowth(s);
 const {bass,body,air,bloom,tail}=pose.articulation;
 if(plant){
  const level=name=>(settings[name+'Impact']??100)*.01;
  const stem=level('stem'),branch=level('branch'),leaf=level('leaf'),flower=level('flower');
  // Growth is sampled after the timeline, including older projects whose
  // four age tracks come from the same curve. Locks and manual links win.
  const ages={},develops=k=>s[k]>0||s.motions?.[k]?.enabled;
  function grow(k,x){
   if(!fixed.has(k)&&develops(k))
    ages[k]=Math.max(-.82,Math.min(.94,gain*x));
  }
  const sprout=.69*bass+.19*body+.12*reach-.27*tail;
  const fork=.72*body+.24*bass+.16*open-.29*tail;
  const blade=.87*air+.21*body+.13*fold-.22*tail;
  const petal=1.14*bloom+.12*split+.15*body-.42*tail;
  if(stem&&develops('botGrowth')){
   grow('botGrowth',stem*(.28*sprout+.04*tail));
   put('botStemLength',s.botStemLength*stem*(.235*sprout-.03*tail));
   put('botStemWidth',s.botStemWidth*stem*(.59*bass+.13*reach));
   put('botStemDirection',stem*(.052*drift+.019*body));
  }
  if(branch&&s.botBranching>0&&develops('botBranchGrowth')){
   grow('botBranchGrowth',branch*(.32*fork+.05*tail));
   put('botBranchLength',s.botBranchLength*branch*(.48*fork+.061*reach));
   put('botBranchWidth',s.botBranchWidth*branch*(.46*bass+.33*body));
   put('botSpread',branch*(.13*fork+.047*open));
   put('botBranchBend',branch*(.125*curl-.113*body));
  }
  if(leaf&&s.botLeaves>0&&develops('botLeafGrowth')){
   grow('botLeafGrowth',leaf*(.61*blade+.08*tail));
   put('botLeafSize',s.botLeafSize*leaf*(.95*blade+.23*tail));
   put('botLeafWidth',s.botLeafWidth*leaf*(.62*body+.39*air));
   put('botLeafBend',leaf*(.78*air-.46*curl));
  }
  if(flower&&s.botBloom>0&&develops('botFlowerGrowth')){
   grow('botFlowerGrowth',flower*(.58*petal+.16*tail));
   put('botFlowerSize',s.botFlowerSize*flower*(1.12*petal+.29*tail));
   put('botFlowerDepth',s.botFlowerDepth*flower*(.55*body-.47*air));
   put('botPetalWidth',flower*(.61*bloom+.25*air));
   put('botFlowerBend',flower*(-.63*bloom+.21*fold));
  }
  if(Object.keys(ages).length)out._musicGrowth=ages;
 }
 if((s.sceneGrains>0||s.engine==='particles')&&s.pOpacity>0){
  // Remain in the current sprite range. Live count and link topology stay fixed.
  put('pSoftness',-.34*air);
  put('pOpacity',.3*body+.18*air);
  if(!s.pLinks&&!s.pLiving&&!s.pVolumeContinuity){
   put('pLobeDepth',.39*body+.22*air);
   put('pCohesion',-.51*bass+.29*air);
  }
 }
 const magnet=unit(s.cellMagnet)*unit(s.cellMorph);
 if(magnet){
  gain*=magnet;
  const q=pose.liquid;
  put('cellPull',q?q.pull:1.22*reach-.66*open);
  put('cellLean',q?q.lean:.61*curl);
  put('cellBreathPhase',q?q.phase:.34*curl);
  if(q){put('cellSpread',q.width);put('cellExposure',q.travel);}
  put('cellCore',-.113*Math.abs(reach)-.082*Math.max(0,open));
  put('cellJoin',q?q.join:-.068*Math.max(0,split));
  put('cellStretch',q?q.stretch:.21*fold);
  put('positionY',q?q.rise:.094*Math.max(0,reach));
  if(magnet===1)return out;
  gain*= (1-magnet)/magnet;
 }
 // Only use continuous degrees of freedom on the current geometry.
 // Counts and program selectors stay fixed through a hit.
 for(const {key,span,axis,min,max} of sculptTargets(s,{},s.seed)){
  if(magnet&&key.startsWith('cell')||plant&&key.startsWith('bot')||key==='pCohesion'&&out.pCohesion!==s.pCohesion)continue;
  if(key.startsWith('stretch')||key==='volume'||key.includes('.'))continue;
  const delta=span*pose[axis]*.82;
  put(key,delta,min,max);
 }
 if(!s.pLinks&&(!plant||s.botAttach>0)){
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
