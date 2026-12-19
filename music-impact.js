import {hasBotanicalGrowth} from './botanical-model.js?v=6b251bbf4cf8';
import {sculptTargets} from './music-sculpt.js?v=6b251bbf4cf8';
import {mediumSource} from './particle-medium.js?v=6b251bbf4cf8';
import {cloudBody} from './body-layers.js?v=6b251bbf4cf8';
import {routeTarget,routeValue} from './parameter-routing.js?v=6b251bbf4cf8';
import {ultraParameters} from './ultra.js?v=6b251bbf4cf8';
import {META} from './model.js?v=6b251bbf4cf8';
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
// Simultaneous gestures, driven by measured transients, pressure and recoil.
// Every destination is an existing editor control, in its own units. Keep
// topology, allocation sizes, seeds and the user's effect switches fixed.
// The same travel in world space fills more of the frame on a macro shot.
export function hasMusicWeb(s){
 return s.structWeaveNodes>0||s.structWeaveCradle>0||s.structWeaveMembrane>0||s.structWeaveBranching>0;
}
export function musicTravel(s,key){
 if(hasMusicWeb(s)){
  const framing=1/Math.max(1,s.scale||1);
  if(key==='structWeaveGrowth')return .49*framing*framing;
  if(/^structWeave(Tension|Reach|Arch|Spread|TipBend|RootBend|Slope|Alignment|Release)$/.test(key))return .74*framing;
  if(/^(stretch|twist|bend|lobe|pinch|waves|taper|deform)/.test(key))return .25*framing*framing;
 }
 if(cloudBody(s)&&!s.pLinks&&!s.pLiving&&/^(pOrganic|pWarp|pTravel|pOpening|pThickness|pReentry|stretch)/.test(key))return .61;
 return 1;
}
// Both the continuous conductor and the transient analyser address the
// same editor fields. No presets or deck-specific copies of the controls.
export function instrument(s,pose,put){
 const {bass,body,air,bloom,tail}=pose.articulation;
 const {reach,open,curl,fold,split,drift}=pose;
 const pressure=Math.tanh(1.16*bass+.65*reach-.32*body-.21*tail);
 const recoil=Math.tanh(.94*body+.69*open-.47*bass-.12*tail);
 const flick=Math.tanh(1.26*air+.54*fold-.34*body-.17*tail);
 const swell=Math.tanh(1.12*bloom+.41*body-.34*tail);
 const arc=Math.tanh(.8*curl+.53*drift+.4*(body-bass));
 const spread=Math.tanh(.84*split+.42*air+.41*recoil-.24*tail);
 const active=k=>s[k]>0||s.motions?.[k]?.enabled;
 // Retain a layer even at the trough of a strong beat.
 const mod=(k,amount,lo,hi)=>put(k,amount,lo,hi,true);
 const scale=(k,amount,floor=.001)=>{if(active(k))mod(k,s[k]*amount,Math.min(floor,s[k]));};
 scale('bioCubes',.79*pressure+.41*swell-.36*recoil);
 scale('bioTrails',.58*swell+.37*flick-.32*recoil);
 if(active('bioTrails')){
  scale('pTrailLength',.86*pressure+.39*recoil);
  scale('pTrailWidth',.61*swell+.27*flick,.015);
  mod('pTrailStraighten',.52*pressure-.26*recoil);
 }
 if(active('bioTree')||active('bioFan')||active('bioSmoke')||active('bioCoral')||active('bioLenia')||active('bioWater')||active('bioSwarm')){
  // The field, not the mesh recipe, moves during performance.
  // Full-grown shoots have no positive travel left. Contract on the
  // attack and unfold on release rather than clipping the whole gesture.
  const sprout=(k,x)=>scale(k,s[k]>.8?-x:x);
  sprout('bioTree',.64*pressure+.29*recoil);
  sprout('bioFan',.63*swell+.34*flick);
  sprout('bioSmoke',.49*pressure+.33*swell);
  sprout('bioCoral',.49*recoil+.32*swell);
  sprout('bioLenia',.52*spread+.38*flick);
  sprout('bioWater',.72*arc+.23*recoil);
  sprout('bioSwarm',.66*flick+.43*pressure);
  scale('bioScale',.41*pressure-.26*recoil+.24*swell,.04);
  mod('bioTurn',40*arc+24*spread);
  mod('bioFlex',.73*arc-.31*pressure);
  if(s.bioFan)mod('bioFold',.66*spread-.27*pressure);
  if(s.bioTree)mod('bioLeaves',.49*swell-.31*pressure);
  if(s.bioSmoke){mod('bioLift',.52*pressure+.25*arc);mod('bioNet',.38*flick-.21*recoil);}
 }
 const cloud=cloudBody(s),volume=s.pVolumeContinuity>0;
 if((s.sceneGrains>0||s.engine==='particles')&&s.pOpacity>0&&!volume){
  scale('pSize',.42*pressure+.24*flick-.16*recoil,.03);
  if(s.pFilm>0)mod('pFilmScale',.37*swell+.29*flick);
  if(s.pCellAmount>0)mod('pCellRelief',.48*pressure+.32*spread);
 }
 const web=active('structWeaveCradle')||active('structWeaveMembrane')||active('structWeaveNodes')||s.structWeaveBranching>0;
 if(web){
  // The anchors can live on a volume, a cloud, a plant or a solid.
  const tension=s.structWeaveTension;
  mod('structWeaveTension',.59*pressure-.34*recoil-.18*swell,
    !cloud&&tension>=.5 ? .5 : .005,!cloud&&tension<.5 ? .499 : 1);
  mod('structWeaveArch',.46*arc-.31*pressure+.19*recoil);
  mod('structWeaveSlope',.38*arc+.13*spread);
  mod('structWeaveRelease',.42*recoil-.23*pressure);
  mod('structWeaveFinesse',.67*flick+.29*swell);
  mod('structWeaveAlignment',.37*swell-.28*flick);
  mod('structThreadWidth',.13*pressure+.069*flick,.018);
  scale('structWeaveCradle',.48*recoil+.39*flick,.008);
  scale('structWeaveMembrane',.56*swell-.32*pressure,.005);
  if(active('structWeaveNodes')||active('structWeaveGrowth')){
   mod('structWeaveCupSize',.20*pressure+.14*swell-.09*flick);
   mod('structWeaveCup',.57*recoil+.32*swell);
   mod('structWeaveCupLight',.68*flick+.44*swell);
   mod('structWeaveReach',.63*pressure+.26*swell);
   mod('structWeaveSpread',.36*spread-.19*pressure);
   mod('structWeaveTipBend',.34*arc+.18*flick);
   mod('structWeaveRootBend',-.21*arc);
   if(active('structWeaveGrowth'))mod('structWeaveGrowth',.38*pressure+.24*swell-.21*recoil,.002);
  }
 }
 if(s.filLength>0||s.motions?.filLength?.enabled){
  scale('filLength',.72*pressure+.21*swell-.22*recoil);
  scale('filWidth',.48*pressure+.26*flick,.0001);
  mod('filBend',.55*arc-.32*recoil);
  mod('filCurl',.61*spread+.36*flick);
  mod('filComb',.62*arc+.22*pressure);
  mod('filClump',.44*swell-.36*flick);
  mod('filSpread',.51*recoil-.27*pressure);
  mod('filRootShade',.22*pressure-.23*flick);
  if(s.filBranchAmount>0){
   scale('filBranchLength',.57*swell+.37*recoil);
   mod('filBranchSpread',.55*spread-.21*pressure);
  }
 }
 if(cloud&&!s.pLiving&&!s.pLinks&&!volume){
  // Inward pressure, a lateral roll, then the return current.
  mod('pCohesion',.48*pressure-.52*recoil);
  mod('pOpening',.39*recoil+.21*spread-.22*pressure);
  mod('pThickness',.38*pressure-.27*flick,.02);
  mod('pWarp',.44*spread+.2*recoil);
  if(s.grainMotion!==false){
   mod('pVortex',.92*arc+.65*pressure);
   mod('pCounterflow',.48*recoil-.27*pressure);
   mod('pReentry',.84*pressure-.58*swell-.29*flick);
   mod('pTravel',.37*recoil+.24*spread);
  }
  if(s.pSheetRoll){
   mod('pSheetRoll',.56*arc+.32*swell,.025);
   mod('pSheetTurns',1.08*recoil+.44*pressure);
   mod('pSheetFray',.55*flick-.17*swell);
  }
 }
 if(s.pSkin>0||s.pLiving===3){
  mod('pContract',.54*pressure-.41*recoil);
  mod('pInflate',.31*swell-.23*pressure);
  mod('pFoldDepth',.24*flick+.19*recoil);
  mod('pSkinOffset',.18*arc);
  mod('pSkinScale',.19*swell-.16*pressure,.12);
 }
 if(s.pLiving===1||s.pLiving===2||s.pBundleAmount>0){
  mod('pElastic',.59*pressure-.33*recoil);
  mod('pBundleSpread',.33*spread-.33*pressure);
  mod('pBend',.53*arc+.28*recoil);
  scale('pThreadWidth',.71*pressure+.16*flick);
  scale('pThreadOpacity',.55*swell+.34*flick);
 }
 if(s.pLiving===4||active('veilAmount')){
  mod('pVeilSpread',.52*recoil+.27*swell);
  mod('pVeilTwist',1.32*arc+.44*pressure);
  mod('pVeilRipple',.18*flick+.06*recoil);
  mod('pVeilSpacing',.14*spread-.09*pressure);
  mod('pVeilCrease',.49*pressure-.38*recoil);
  mod('pVeilEdge',.35*flick+.29*swell);
 }
 if(s.pLinks>0){
  mod('pLinkCurve',.49*arc+.22*swell);
  scale('pLinkWidth',.65*pressure+.36*flick);
  scale('pNodeRatio',.61*swell+.33*pressure);
 }
 if(s.pTrailCount&&s.pTrailOpacity>0&&s.pTrailLength>0){
  scale('pTrailLength',.78*pressure+.44*spread,.002);
  scale('pTrailWidth',.51*swell+.28*flick);
  mod('pTrailStraighten',.57*pressure-.38*recoil);
 }
 if(volume){
  // Density is the pressure control. Keep the existing volume source and
  // grid resolution. Motion, scattering and light follow different bands.
  mod('pVolumeTurbulence',.57*recoil-.33*pressure+.24*flick);
  if(mediumSource(s)!=='legacy'){
   scale('pVolumeDensity',1.31*pressure+.59*swell-.46*recoil,.055);
   mod('pVolumeScale',s.pVolumeScale*(.42*swell-.44*pressure));
   scale('pVolumeSmoke',.64*recoil+.37*arc);
   scale('pVolumeShadow',.39*pressure-.46*flick,.01);
   scale('pVolumeBounce',.76*swell+.41*flick,.005);
   scale('pVolumeCohesion',.57*pressure-.41*spread);
   if(s.pVolumeLattice||s.pVolumeDroplets)mod('pVolumePitch',.46*arc+.21*swell);
  }
  scale('thickness',.44*pressure-.35*recoil,.05);
  scale('scattering',.59*swell+.29*flick);
  scale('emission',.95*flick+.53*pressure);
  scale('glow',.7*flick+.32*swell);
 }
 if(s.structRadial||s.structFan||s.structLayers||s.structSlices||s.structFold){
  mod('structCurl',.59*arc+.31*swell);
  mod('structSpiral',.54*spread-.28*pressure);
  mod('structScallop',.48*flick);
  scale('structFold',.64*recoil-.42*pressure);
  scale('structLayerWidth',.52*swell-.45*pressure);
 }
 if(s.petalAmount&&!s.petalCollision){
  mod('petalOpen',.65*recoil+.36*swell);
  mod('petalCurl',.68*arc+.35*flick);
  scale('petalLength',.58*pressure+.23*swell);
  mod('petalInflate',.51*pressure-.45*spread);
 }
 if(s.dynAmount>0){
  mod('dynWind',.58*arc+.44*pressure);
  mod('dynGust',.38*recoil+.48*flick);
  mod('dynTurbulence',.31*spread+.18*recoil);
 }
 if(s.cellMagnet>=1&&s.cellMorph>=1)return;
 // Work with the material already on the object. No new passes on a hit.
 scale('iridescence',.69*flick+.36*swell);
 scale('thinFilm',.51*recoil+.45*pressure);
 scale('filmThickness',s.thinFilm>0 ? .16*arc : 0,1);
 scale('coat',.47*pressure+.36*flick);
 scale('metal',.34*swell-.27*recoil);
 if(s.roughness>0)mod('roughness',-.23*pressure+.15*flick,.018);
 if(s.transparency>0)mod('transparency',-.23*pressure+.18*swell,.005);
 if(s.palette?.length>1)mod('gradientOffset',.17*arc+.12*swell);
 if(!volume&&s.emission>0)scale('emission',.66*flick+.44*pressure);
}
// Only live forces and the display transform can move without restarting a
// colony. A frozen colony keeps its saved simulation and remains poseable.
// The slow Flow gesture also sways the other live controls. A sway is a
// fraction of the distance from the authored value to its nearer limit, so a
// control left on a limit (zero, for most of them) or beyond one stays put.
export function conductColony(out,s,pose,gain,fixed,slow=false){
 if(!(gain>0)||!s.ultra?.enabled||!s.ultra.mix||s.ultra.freeze!=null)return;
 let u=null,physics;
 const change=(key,delta,sway)=>{
  const path='ultra.'+key;
  // Manual routes and recorded envelopes own their destinations.
  if(fixed.has('ultra')||fixed.has(path)||s.ultra.motions?.[key.split('.').at(-1)]?.enabled||!Number.isFinite(delta)||!delta)return;
  const entry=routeTarget(path);
  if(!entry)return;
  const base=routeValue(s,entry);
  if(!Number.isFinite(base))return;
  if(sway)delta*=Math.max(0,Math.min(base-entry.min,entry.max-base));
  const room=delta>0?entry.max-base:base-entry.min;
  if(!delta||!(room>0))return;
  const value=base+room*Math.tanh(gain*delta/room);
  if(!u)out.ultra=u={...s.ultra};
  if(entry.ultra.length===1)u[key]=value;
  else{
   if(!physics)u.config={...u.config,physics:physics={...u.config?.physics}};
   physics[entry.ultra.at(-1)]=value;
  }
 };
 const fibre=!!(s.filLength||s.pTrailOpacity&&s.pTrailLength||hasMusicWeb(s));
 const gas=Math.min(1,Math.max(0,s.pVolumeContinuity||0,s.bioSmoke||0));
 const sprout=Math.max(0,s.botGrowth||0,s.botFlowerGrowth||0,s.bioTree||0);
 const kick=pose.reach||0,wake=pose.fold||0,spread=pose.open||0,drift=pose.drift||0;
 change('turn',(fibre?1.12:1.75)*pose.curl+(.71+.5*gas)*drift);

 // Pressure compresses a surface, separates a canopy and disperses smoke.
 // Display and physics changes all use the same normalised score.
 change('contain',.27*kick-.18*spread+.15*sprout*wake-.22*gas*drift);
 if(!slow){
  change('bind',.25*wake-.28*spread);
  change('shutter',.14*Math.max(0,pose.split));
  change('config.physics.global_force_mult',.42*kick+.23*spread);
  change('config.physics.sensor_distance',.33*spread-.23*wake+.18*sprout*kick);
  change('config.physics.trail_persistence',.13*gas*drift-.12*spread);
  if(fibre&&ultraParameters(s.ultra,s).some(e=>e.path==='ultra.length')){
   change('length',s.ultra.length*(.54*kick-.24*wake));
   change('bend',.44*pose.curl+.18*spread);
  }
 }
 if(slow){
  // Sustained movement between transients.
  change('bind',.11*wake-.19*spread);
  change('shutter',.15*drift);
  // The fibre controls exist only where the routing catalogue offers them.
  if(ultraParameters(s.ultra,s).some(e=>e.path==='ultra.length')){
   change('length',.18*pose.reach,true);
   change('bend',.07*pose.curl,true);
  }
 }
 change('config.physics.axial_force',.24*pose.reach-.11*pose.open);
 change('config.physics.lateral_force',.25*pose.split+.13*pose.drift);
 change('config.physics.trail_diffusion',.18*pose.fold-.08*pose.reach);
 change('config.physics.sensor_angle',.19*pose.open);
 if(!slow)return;
 // Regeneration re-seeds agents, and the depth of the links to Prisma
 // (follow, mod) lands on forces moved here anyway: all three stay put.
 change('config.physics.global_force_mult',.2*pose.open,true);
 change('config.physics.sensor_gain',.12*pose.split,true);
 change('config.physics.sensor_distance',.18*pose.reach,true);
 change('config.physics.strafe_power',.22*pose.drift,true);
 change('config.physics.drag',.1*pose.curl,true);
 change('config.physics.trail_persistence',.2*pose.fold,true);
 change('config.physics.mutation_scale',.2*pose.split,true);
}
export function impactScene(s,pose,gain,id,links=[],settings={},depths={}){
 if(!(gain>0))return s;
 const out={...s},fixed=new Set(s.controlLocks);
 for(const l of links)if(l.enabled!==false&&(!id||!l.deck||l.deck===id||l.deck==='both'))fixed.add(l.target);
 for(const r of s.parameterRoutes||[])if(r.enabled!==false)fixed.add(r.target);
 const played=new Set();
 if(s._musicOffsets)delete out._musicOffsets;
 const put=(key,delta,min=META[key]?.[1],max=META[key]?.[2],overlay=false)=>{
  if(fixed.has(key)||played.has(key)||!Number.isFinite(s[key]+delta+min+max))return;
  const depth=key==='gradientOffset'?depths.colorDepth:
   /^(emission|glow|structWeaveCupLight|pVolumeBounce)/.test(key)?depths.lightDepth:
   /^(roughness|transparency|iridescence|film|pFilm|thinFilm|coat|metal|scattering|thickness|filRootShade|pSoftness)/.test(key)?depths.finishDepth:1;
  const amount=delta*gain*(depth??1)*musicTravel(s,key);
  if(overlay)played.add(key);
  if(!amount)return;
  if(s.motions?.[key]?.enabled){
   // Apply physical deltas on top of the evaluated curve, never to its keys.
   if(overlay)(out._musicOffsets??={})[key]={amount,min,max};
   return;
  }
  out[key]=Math.max(Math.min(min,s[key]),Math.min(Math.max(max,s[key]),s[key]+amount));
 };
 instrument(s,pose,put);
 conductColony(out,s,pose,gain,fixed);
 if(out.structWeaveTension!==s.structWeaveTension)out._musicRestTension=s.structWeaveTension;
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
 for(const {key,span,axis,min,max} of sculptTargets(s,{},s.seed,Infinity)){
  if(magnet&&key.startsWith('cell')||plant&&key.startsWith('bot')||key==='pCohesion'&&out.pCohesion!==s.pCohesion)continue;
  if(key.startsWith('stretch')||key==='volume'||key.includes('.'))continue;
  const delta=span*pose[axis]*1.12;
  put(key,delta,min,max,true);
 }
 if(!s.pLinks&&(!plant||s.botAttach>0)){
  // Stretch and compress across opposing axes. The reciprocal Z term
  // compensates projected area rather than pulsing camera magnification.
  // Use the crest, return and lateral slip of the same liquid that
  // drives cell magnets. Opposing axes keep a kick from scaling the frame.
  const fluid=pose.liquid;
  const jet=fluid?Math.tanh(fluid.pull-.55*fluid.width):0;
  const x=.48*open-.21*reach-.15*jet,y=.56*reach-.21*open+.21*jet;
  for(const [k,v] of [['stretchX',x],['stretchY',y],['stretchZ',-(x+y)*.81]])
   put(k,s[k]*Math.expm1(Math.tanh(v*gain)*.96)/gain);
 }
 if(s._musicShell||s._flowProfile&&!hasMusicWeb(s)||s.shellFlute||s.shellRing){
  const fluid=pose.liquid;
  const jet=fluid?Math.tanh(fluid.pull):0,roll=fluid?Math.tanh(fluid.lean):0;
  const impact=[.46*split-.16*jet,.76*fold+.32*jet,.78*curl+.21*roll,.7*drift+.31*roll];
  out._musicShell=(s._musicShell||[s.shellRing,s.shellFlute,s.shellRoll,s.shellBend]).map((v,i)=>{
   const key=['shellRing','shellFlute','shellRoll','shellBend'][i];
   return fixed.has(key)||s.motions?.[key]?.enabled?v:Math.max(i?-1:0,Math.min(1,v+gain*impact[i]));
  });
 }
 return out;
}
