import {META} from './model.js?v=8ebd98b0900c';
import {flowRandom} from './flow-model.js?v=8ebd98b0900c';
import {flowMood} from './flow-mood.js?v=8ebd98b0900c';

// Each phrase is a single closed envelope. Equal neighbouring heights sustain
// a pose; different time intervals determine acceleration and release.
const PHRASES={
 breath:[[0,-.8],[.13,-.8],[.40,.56],[.57,1],[.72,.54],[.90,-.5]],
 unfold:[[0,-1],[.10,-1],[.25,-.53],[.44,.27],[.62,1],[.77,1],[.89,.16]],
 pull:[[0,-.80],[.14,-.27],[.39,.60],[.52,1],[.62,-.52],[.70,-.11],[.84,-.74]],
 surge:[[0,-.78],[.22,-.72],[.34,-.32],[.42,.97],[.48,.97],[.62,.12],[.75,.34],[.88,-.36]],
 steps:[[0,-1],[.11,-1],[.20,-.26],[.32,-.26],[.43,.47],[.53,.47],[.65,1],[.75,1],[.91,-.80]],
 ripple:[[0,-.22],[.12,.94],[.27,-.76],[.39,.60],[.54,-.48],[.66,.25],[.82,-.12]],
 sweep:[[0,-.90],[.10,-.65],[.38,.42],[.55,1],[.68,.78],[.87,-.18]],
 drift:[[0,-.65],[.18,-.43],[.37,.30],[.53,.78],[.73,.54],[.93,-.61]]
};

// Amplitudes are in each real parameter's native units. The second instrument
// answers the first with a time lag. Counts, seeds and tessellation stay fixed.
const SCORES={
 nacre:{voice:['cellExposure',.21],answer:['cellSpineBend',.32],surface:['cellFilm',114],phrases:['unfold','breath','pull'],camera:['arc','macro'],light:'rim'},
 mineral:{voice:['rotateY',40],answer:['rotateX',12],surface:['roughness',.15],phrases:['sweep','steps','drift'],camera:['level','rise'],light:'sweep'},
 knot:{voice:['loopKnot',.20],answer:['loopTwist',.48],surface:['iridescence',.19],phrases:['pull','ripple','sweep'],camera:['arc','macro'],light:'cross'},
 quills:{voice:['filComb',.34],answer:['filBend',.3],surface:['filTintAmount',.17],phrases:['ripple','pull','breath'],camera:['level','rise'],light:'rim'},
 veil:{voice:['pVeilTwist',.34],answer:['pVeilSpread',.16],surface:['pVeilEdge',.19],phrases:['breath','drift','unfold'],camera:['fall','macro'],light:'through'},
 petals:{voice:['structCurl',.25],answer:['structFlap',.28],surface:['roughness',.12],phrases:['unfold','breath','pull'],camera:['rise','arc'],light:'through'},
 reaction:{voice:['growthOpening',.19],answer:['growthExtrusion',.18],surface:['gradientOffset',.20],phrases:['surge','unfold','ripple'],camera:['macro','level'],light:'sweep'},
 plates:{voice:['structCurl',.22],answer:['structSpiral',.33],surface:['roughness',.12],phrases:['steps','sweep','surge'],camera:['fall','arc'],light:'cross'},
 blossom:{voice:['botFlowerSize',.40],answer:['botBranchBend',.18],surface:['botPetalOpacity',.16],phrases:['unfold','breath','drift'],camera:['rise','level'],light:'through'},
 web:{voice:['structWeaveGrowth',.24],answer:['structWeaveCup',.17],surface:['structWeaveCupLight',.26],phrases:['pull','ripple','breath'],camera:['macro','level'],light:'rim'},
 current:{voice:['pVortex',.38],answer:['pTravel',.37],surface:['pTrailStraighten',.20],phrases:['sweep','surge','pull'],camera:['fall','arc'],light:'cross'},
 tide:{voice:['pReentry',.23],answer:['pOpening',.18],surface:['pSoftness',.18],phrases:['breath','pull','surge'],camera:['arc','macro'],light:'through'},
 nebula:{voice:['pVolumeTurbulence',.29],answer:['pBreath',.19],surface:['pVolumeFilaments',.16],phrases:['drift','breath','sweep'],camera:['rise','fall'],light:'through'},
 drift:{voice:['pVortex',.40],answer:['pTravel',.35],surface:['pSoftness',.20],phrases:['sweep','ripple','surge'],camera:['arc','rise'],light:'rim'},
 // The fibre endpoints ride the moving grains. Animate their trajectories,
 // keeping the rest distribution (used to find neighbours) fixed on air.
 lattice:{voice:['pTravel',.39],answer:['pVortex',.37],surface:['roughness',.14],phrases:['steps','surge','pull'],camera:['level','fall'],light:'cross'}
};
const FALLBACK={volume:'reaction',ring:'knot',layers:'veil',fibres:'quills',branches:'blossom',disc:'plates',polyhedron:'mineral',ribbon:'current',cells:'nacre',shell:'petals'};

// Alternate articulation within the same silhouette. E.g. a second flower
// phrase opens corollas and curls leaves instead of rocking the entire crown.
const ARTICULATIONS={
 nacre:[['cellSpineLength',.27],['cellCore',.14]],mineral:[['rotateZ',28],['rotateX',19]],
 knot:[['loopFlat',.23],['loopTube',.08]],quills:[['filClump',.21],['filFrizz',.19]],
 veil:[['pVeilSpacing',.052],['pVeilCrease',.22]],petals:[['structRuffle',.046],['structFlap',.28]],
 reaction:[['growthExtrusion',.19],['growthOpening',.28]],plates:[['structFold',.09],['structCurl',.25]],
 blossom:[['botFlowerGrowth',.27],['botLeafBend',.28]],web:[['structWeaveReach',.21],['structWeaveFlare',.23]],
 current:[['pThickness',.13],['pVortex',.32]],tide:[['pTravel',.41],['pFill',.16]],
 nebula:[['pVolumeContinuity',.16],['pVolumeTurbulence',.29]],drift:[['pReentry',.29],['pBreath',.26]],
 lattice:[['pBreath',.24],['pReentry',.28]]
};

const GRIPS={
 // A large soft key, a grazing strip, or a changing balance between the two.
 rim:{axis:'z',angle:28,reply:14,power:.19},
 sweep:{axis:'y',angle:49,reply:9,power:.15},
 through:{axis:'x',angle:22,reply:13,power:.24},
 cross:{axis:'y',angle:37,reply:27,power:.27}
};
const TRACKING_SHOTS={current:[.33,4],plates:[.23,8],quills:[.19,7],web:[.22,5],tide:[.24,10]};
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
const wrap=t=>t-Math.floor(t);

export function pointTrack(existing,phrase,positive,negative,shift,reverse,bend,repeats=1){
 const phrasePoints=PHRASES[phrase].map(([time,height])=>{
  // Warp time without reordering points. Offsetting a phrase keeps the wrap
  // continuous and lets the light catch the form before or after it opens.
  const at=wrap((reverse?1-time:time)+bend*Math.sin(time*Math.PI*2)/(Math.PI*2)+shift);
  return {at,offset:height*(height<0?negative:positive)||0};
 });
 const points=Array.from({length:repeats},(_,i)=>phrasePoints.map(p=>({...p,at:Number(((p.at+i)/repeats).toFixed(6))%1})))
  .flat().sort((a,b)=>a.at-b.at);
 return {...existing,enabled:true,mode:'points',clock:'loop',points,cycles:1,phase:0,direction:1,
  amplitude:Math.max(positive,negative),pace:0,pacePhase:0,hold:0};
}

function motionForGeometry(s,recipe){
 const {medium,structure,topology,detail,material,lighting}=recipe;
 let voice,answer,detailMotion;
 if(medium==='cloud'){
  voice=({sheet:['pReentry',.49],orbit:['pVortex',.68],braid:['pTravel',.54],
   plume:['pVolumeTurbulence',.34],network:['pBreath',.36]})[topology];
  answer=({ribs:['pVortex',.47],lamellae:['pTravel',.49],cells:s.pLinks>0?['pReentry',.41]:['pCellAspect',.48],
   folds:['pReentry',.48],branches:['pBreath',.32]})[structure];
  if(voice[0]===answer[0])answer=voice[0]==='pTravel'?['pVortex',.47]:['pTravel',.49];
  detailMotion=topology==='plume'?['pBreath',.31]:s.pTrailCount>0?['pTrailStraighten',.31]:['pReentry',.39];
 }else if(medium==='botanical'){
  voice=({spray:['botBranchBend',.50],fan:['botLeafDirection',.43],spire:['botStemDirection',.24]})[topology];
  answer=({branches:['botBranchDirection',.35],lamellae:['botLeafBend',.52],ribs:['botLeafAzimuth',27],
   folds:['botFlowerBend',.49],cells:['botFlowerDepth',.43]})[structure];
  detailMotion=s.botBloom>.01?['botFlowerDirection',.35]:['botLeafBend',.35];
 }else{
  const fractal=s.fractalKind===1||s.fractalKind===2?['fractalFold',.19]:['fractalPower',1.18];
  voice=({loop:['loopKnot',.36],fractal,disc:['structCurl',.51],polyhedron:['twist',.72],
   shell:['hole',.22],lobed:['lobeAmount',.24]})[topology];
  answer=({cells:s.cellMorph>.01?['cellExposure',.24]:['structWeaveCupSize',.32],
   branches:['botBranchBend',.49],folds:['structFold',.17],ribs:['structFibres',.24],
   lamellae:topology==='disc'?['structRuffle',.074]:['structSlices',.19]})[structure];
  if((detail==='fibres'||detail==='spines')&&s.filLength>.01)detailMotion=detail==='fibres'?['filComb',.45]:['filBend',.47];
  else if(s.growthAmount>.01)detailMotion=['growthExtrusion',.22];
  else detailMotion=({loop:['loopTwist',.74],disc:['hole',.19],fractal:['fractalAmount',.15],polyhedron:['cut',.21],
   shell:['twist',.42],lobed:['deform',.14]})[topology];
 }
 return {voice,answer,detailMotion,surface:material==='pearl'?['iridescence',.21]:
  ['metal','glass','lacquer'].includes(material)?['roughness',.13]:['gradientOffset',.20],
  light:['gauze','haze'].includes(lighting)?'through':['cut','facets'].includes(lighting)?'cross':lighting==='rake'?'sweep':'rim'};
}

// Phase the existing guide forces independently. Cohorts tighten and release
// at different places along the same construction. Whole passage counts retain
// periodic endpoints, even when two lanes run at different speeds.
function scoreGuides(state,recipe,random,drive){
 const guides=state.forcePaths;
 if(!guides?.length)return;
 const sign=recipe.act?.direction??(random(42)<.5?-1:1);
 guides.forEach((g,i)=>{
  const lane=guides.length<2?0:i/(guides.length-1);
  const counter=recipe.topology==='braid'||recipe.topology==='orbit'||recipe.topology==='network';
  g.direction=counter&&i%2?-sign:sign;
  g.phase=wrap(g.phase+random(43)*.49+lane*(.26+.38*random(44)));
  g.cycles=1+Number(i>0&&random(46+i)<.18+.48*recipe.variety);
  g.release=(2+random(51+i)*10)*drive;
  g.softness=.76+.23*random(55+i);
 });
 state.pWander=Math.max(state.pWander,.04+.15*drive);
 state.pFlowBalance=.24+.50*random(62);
 state.pWanderScale=.70+1.50*random(63);
 state.pWanderCycles=random(64)<.7?1:2;
}

export function applyFlowMotion(state,{studyId,family,recipe,seed=state.seed,mood='organic',intensity=.55,variety=.65}={}){
 const score=recipe?motionForGeometry(state,recipe):SCORES[studyId]||SCORES[FALLBACK[family]]||SCORES.mineral;
 const random=k=>flowRandom(seed,k+140),energy=limit(intensity,0,1);
 const {y}=flowMood(recipe||{mood});
 const drive=(.65+.49*y)*(.46+.74*energy)*(.86+.26*random(1));
 const reverse=variety>.28&&random(2)>.65,lag=.075+random(3)*.10,drift=(random(4)-.5)*.24;
 const phraseIndex=Math.min(2,Math.floor(random(5)*(1.25+1.75*variety)));
 let phrase=recipe?.movement??score.phrases[phraseIndex];
 if(!recipe&&mood==='electric'&&random(6)<.37)phrase=random(7)<.5?'steps':'surge';
 if(!recipe&&mood==='calm'&&random(6)<.50)phrase=random(7)<.5?'breath':'drift';
 const echo=phrase==='steps'?'sweep':phrase==='pull'?'ripple':phrase==='unfold'?'breath':'pull';
 state.duration=Number(((20-10.7*y)*(.82+.41*random(8))).toFixed(2));
 state.motionPeriod=state.duration;
 for(const track of Object.values(state.motions))track.enabled=false;
 state.environmentRotate=false;

 function play([key,depth],pattern=phrase,shift=0,repeats=1,backward=reverse,bend=drift){
  const range=META[key],track=state.motions[key];
  if(!range||!track||!Number.isFinite(state[key]))return;
  const center=state[key],amp=depth*drive;
  const pos=Math.min(amp,Math.max(0,range[2]-center)),neg=Math.min(amp,Math.max(0,center-range[1]));
  state.motions[key]=pointTrack(track,pattern,pos,neg,shift,backward,bend,repeats);
 }
 const alternate=ARTICULATIONS[studyId]&&random(10)<variety*.52?ARTICULATIONS[studyId]:null;
 if(recipe){
  const offset=random(30),delay=.14+.25*random(31);
  play(score.voice,phrase,offset);
  play(score.answer,echo,wrap(offset+delay),1+Number(mood!=='calm'&&random(32)<.55*variety),random(33)<.5,(random(34)-.5)*.51);
  if(![score.voice[0],score.answer[0]].includes(score.detailMotion[0]))
   play(score.detailMotion,random(35)<.55?'ripple':'drift',wrap(offset+delay+.12+.23*random(36)),
    1+Number(random(37)<.39+.29*variety),random(38)<.5,(random(39)-.5)*.56);
  // Hold a second scale of deformation in opposition to the main mass.
  // Choose only continuous controls of the current geometry, never counts.
  const articulation={
   disc:['structSpiral',.33],loop:['loopFlat',.23],fractal:['twist',.31],
   lobed:['pinch',.28],polyhedron:['taper',.28],shell:['lobeAmount',.1],
   spray:['botFlowerAzimuth',36],fan:['botFlowerSize',.61],spire:['botLeafDirection',.36],
   braid:['pThickness',.21],sheet:['pOpening',.18],plume:['pTravel',.21],
   network:['pSignal',.32],orbit:['pOpening',.14]
  }[recipe.topology];
  if(articulation)play(articulation,'unfold',offset+.36);
  // A fold travels through the section even as the host takes a breath.
  // Integral turns keep the seam closed without reversing the flow.
  const phaseKey=state.loopAmount>0?'loopPhase':
   recipe.medium==='body'&&(state.structFold>0||state.structRuffle>0)?'structFlowPhase':null;
  if(phaseKey&&state.motions[phaseKey])Object.assign(state.motions[phaseKey],{
   mode:'cycle',enabled:true,clock:'loop',cycles:1,phase:0,hold:0,
   direction:recipe.act?.direction??(reverse?-1:1),pace:.14+.39*energy,
   pacePhase:Math.round(360*(recipe.act?.motif??random(58)))
  });
  // Wide swells in gas, smaller folds on ribs and in networks. Score the
  // displacement as a normal editable track so the live intensity scales it.
  const folded=recipe.structure==='folds'||recipe.topology==='braid'||recipe.matter==='pleats';
  if(energy>0&&random(71)<(folded?.57:.19)+.21*variety){
   const fine=recipe.topology==='network'||recipe.structure==='ribs';
   state.flowWarpScale=(fine?.62:1.04)+random(72)*(fine?.45:.92);
   state.flowWarpDetail=limit((fine?.46:.12)+random(73)*.36+.13*variety,0,1);
   state.flowWarpCycles=mood==='electric'&&random(74)<.5?2:1;
   const amplitude=recipe.medium==='botanical'?.4:recipe.matter==='winding'?.48:recipe.matter?.38:.62;
   play(['flowWarpAmount',amplitude*energy],fine?'ripple':'sweep',wrap(offset+delay*.5),1,reverse,drift);
  }
  if(recipe.medium==='cloud')scoreGuides(state,recipe,random,drive);
 }else{
  play(alternate?.[0]||score.voice);
  play(alternate?.[1]||score.answer,echo,lag);
 }
 play(score.surface,'sweep',-lag);

 let camera=recipe?.camera??score.camera[+(random(9)<.19+.57*variety)];
 // Track along long structures so light and silhouette travel at different speeds.
 // Other takes retain a fixed frame, particularly when the subject already fills it.
 const tracking=recipe?[.19+.14*random(9),4+6*random(12)]:TRACKING_SHOTS[studyId];
 if(!recipe&&tracking&&random(12)<.38+.28*variety)camera='track';
 if(camera==='arc'){play(['rotateY',23],'sweep',lag*1.6);play(['positionX',.12],'drift',0);}
 else if(camera==='rise'||camera==='fall'){
  play(['positionY',.18],'sweep',camera==='rise'?0:.48);play(['rotateZ',8],'drift',lag*1.75);
 }else if(camera==='macro'){
  play(['scale',Math.min(.24,state.scale*.21)],'breath',-lag);play(['rotateX',12],'drift',lag);
 }else if(camera==='track'){
  const [travel,turn]=tracking;
  const angle=state.rotateZ*Math.PI/180;
  play(['positionX',travel*Math.abs(Math.cos(angle))],'sweep',lag);
  play(['positionY',travel*Math.abs(Math.sin(angle))],'sweep',angle>=0?lag:lag+.5);
  play(['rotateY',turn],'drift',-lag);
 }
 // The locked camera is deliberate: its local gesture and light still move.
 const rig=GRIPS[score.light],key=state.lights?.[0],fill=state.lights?.[1];
 if(key){
  key.orbit={...pointTrack(key.orbit,'sweep',rig.angle*drive,rig.angle*drive,-lag*.8,reverse,drift),axis:rig.axis};
  const amp=key.power*rig.power*drive;
  key.pulse=pointTrack(key.pulse,'breath',amp,amp,-lag,reverse,drift);
 }
 if(fill?.enabled){
  fill.orbit={...pointTrack(fill.orbit,'drift',rig.reply*drive,rig.reply*drive,lag,reverse,drift),axis:rig.axis==='y'?'x':'y'};
  const amp=fill.power*(rig.power+.1)*drive;
  fill.pulse=pointTrack(fill.pulse,echo,amp,amp,.5+lag,reverse,drift);
 }
 return recipe?rescoreLiveScene(state,recipe):state;
}

// Accents follow the current energy and timbre. The smaller gestures trail
// the weight of the body and the rim light foreshadows it. Uneven windows
// let an accent answer a longer gesture without repeating the same envelope.
// Write regular loop points, so playback, manual editing and export agree.
export function rescoreLiveScene(state,recipe,act=recipe?.act){
 if(!recipe||!act||!state?.motions)return state;
 const {accent=0,energy=.55,motif=.5,direction=1,progress=0}=act;
 const r=i=>flowRandom(recipe.seed,817+i);
 const score=motionForGeometry(state,recipe);
 const lead=PHRASES[recipe.movement]?recipe.movement:'unfold';
 const cue=recipe.musicCue;
 const answer=cue!==lead&&PHRASES[cue]?cue:['ripple','pull','surge','sweep'][Math.floor(r(9)*4)];
 const downbeat=wrap(flowRandom(recipe.seed,19)+.13*progress+.08*motif);
 const delay=.046+.06*motif,drive=.71+.46*energy;
 function write(track,layer,lag,sign,positive,negative){
  if(!track?.enabled||track.mode!=='points'||!(track.points?.length))return;
  const points=[],shift=downbeat+lag*delay;
  const skew=(r(20+layer)-.5)*.62;
  const strokes=Math.min(3,1+Math.floor(energy*2.15+.66*r(710+layer)));
  const windows=[0],heights=[];
  for(let n=0;n<strokes;n++){
   const k=740+layer*7+n;
   windows.push(n===strokes-1?1:(n+1+.38*(r(k)-.5))/strokes);
   heights.push(Math.min(1,.54+.45*r(k+50)+accent*(n-.5*(strokes-1))*.18));
  }
  for(let i=0;i<windows.length-1;i++){
   const start=windows[i],span=windows[i+1]-start;
   const pattern=layer===3||layer>4?'drift':layer===4?'breath':
    layer===1?(i%2?'unfold':answer):layer===2?(energy>.72?'pull':'ripple'):i%2?answer:lead;
   for(const [t,h] of PHRASES[pattern]){
    const beat=t+skew*Math.sin(t*2*Math.PI)/(2*Math.PI);
    const at=wrap(shift+start+span*beat);
    const offset=h*sign*heights[i]*(h*sign<0?negative:positive);
    points.push({at:Math.round(at*1e6)%1000000/1e6,offset:offset||0});
   }
  }
  track.points=points.sort((a,b)=>a.at-b.at);
  track.amplitude=Math.max(positive,negative);
 }
 for(const [key,m] of Object.entries(state.motions)){
  if(!m?.enabled||m.mode!=='points'||!META[key]||!Number.isFinite(state[key])||state.controlLocks?.includes(key))continue;
  const camera=/^(rotate[XYZ]|position[XY]|scale)$/.test(key);
  if(camera&&recipe.passage&&/^(position|scale)/.test(key))continue;
  const layer=camera?3:key===score.voice[0]?0:key===score.answer[0]?1:
   key===score.surface[0]?4:key===score.detailMotion[0]||key==='flowWarpAmount'?2:1;
  if(!camera&&!m.points?.length)continue;
  if(/^(finish|sceneGrains|field|deform|pVolumeDolly|focus)/.test(key))continue;
  const lag=camera?(key.startsWith('rotate')?-.68:.45):
   layer===1&&key!==score.answer[0]?-.83:key==='flowWarpAmount'?2.21:[0,1,1.67,-.36,.63][layer];
  const sign=camera?(key==='positionY'&&recipe.camera==='fall'?-1:key==='positionX'||key==='rotateY'?direction:1):
   layer===1?-direction:layer===2?direction:1;
  const amp=m.amplitude*drive;
  if(!Number.isFinite(amp))continue;
  const [,low,high]=META[key];
  const angular=key.startsWith('rotate')||key.endsWith('Azimuth');
  write(m,layer,lag,sign,angular?amp:limit(high-state[key],0,amp),angular?amp:limit(state[key]-low,0,amp));
 }
 for(const [i,lamp] of (state.lights||[]).entries()){
  if(!lamp.enabled)continue;
  const sweep=lamp.orbit?.amplitude*drive,power=lamp.pulse?.amplitude*drive;
  if(Number.isFinite(sweep))write(lamp.orbit,5+i,i?1.26:-1.04,i?-direction:direction,sweep,sweep);
  if(Number.isFinite(power))write(lamp.pulse,4,i?.54:-.35,i?-1:1,Math.min(power,Math.max(0,6-lamp.power)),Math.min(power,lamp.power));
 }
 return state;
}

export function captureFlowMotion(state){
 const candidates=[...Object.values(state.motions),...(state.lights||[]).flatMap(l=>[l.orbit,l.pulse])];
 return {factor:1,tracks:candidates.filter(t=>t?.enabled&&t.mode==='points'&&t.points?.length)
  .map(t=>({points:t.points,offsets:t.points.map(p=>p.offset)}))};
}

export function scaleFlowMotion(capture,factor){
 if(Math.abs(capture.factor-factor)<.001)return false;
 for(const track of capture.tracks){
  for(let i=0;i<track.points.length;i++)track.points[i].offset=track.offsets[i]*factor;
 }
 capture.factor=factor;
 return true;
}
