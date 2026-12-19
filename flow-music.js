import {journeyDepth} from './flow-journey.js?v=8ebd98b0900c';
import {evolutionPlan,evolve} from './music-evolution.js?v=8ebd98b0900c';
import {flowRandom} from './flow-model.js?v=8ebd98b0900c';
import {flowMood} from './flow-mood.js?v=8ebd98b0900c';
import {sources,stepLinks} from './music-matrix.js?v=8ebd98b0900c';
import {routeTarget} from './parameter-routing.js?v=8ebd98b0900c';
import {cloudBody,grainMix} from './body-layers.js?v=8ebd98b0900c';
import {mediumSource} from './particle-medium.js?v=8ebd98b0900c';

const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const timing={
 // Attack and release in beats. A punch stays prompt even at a slow tempo.
 hit:[.029,.37],spark:[.012,.21],swell:[.27,1.1],drift:[.72,1.7],wave:[.11,.48],return:[.041,.89]
};
const labels={scale:'Dimensione',rotateZ:'Rotazione Z',rotateX:'Rotazione X',rotateY:'Rotazione Y',
 gradientOffset:'Posizione colori',pLinkWidth:'Spessore dei fili',pSize:'Diametro',pTrailWidth:'Spessore scie'};
const belongs=(row,id)=>!row.deck||row.deck==='both'||row.deck===id;
function reserved(state,id,settings){
 const result=new Set(state.controlLocks||[]);
 for(const row of settings.links||[])if(row.enabled!==false&&belongs(row,id))result.add(row.target);
 for(const route of state.parameterRoutes||[])if(route.enabled!==false)result.add(route.target);
 // ParticleLinks rebuilds the rest graph with a synchronous GPU readback
 // if any of these parameters changes. Bend the paths/edges instead.
 if(state.pLinks>0){
  for(const key of ['pOpening','pThickness','pFill','pClumps','pGrainSpacing','pGroupSpacing','stretchX','stretchY','stretchZ','volume'])result.add(key);
  if(!cloudBody(state))for(const key of ['pCellSize','pCellAspect','pCellRelief'])result.add(key);
 }
 return result;
}

// Build a small pool of moves for each *active* part of the artwork. Amounts
// are in scene units. The last two optional values are guardrails: a volume,
// field, filament or filter already in use must stay on the same GPU path.
function instruments(s,recipe,flow,direction){
 const shape=[],fold=[],detail=[],force=[],surface=[],color=[],lights=[],fx=[],fxDetail=[];
 const enabled=k=>Math.abs(s[k]||0)>.0001;
 const add=(list,k,amount,low,high)=>{if(enabled(k))list.push([k,amount,low,high]);};
 const cloud=cloudBody(s),volume=s.pVolumeContinuity>.001;
 const plant=s.botGrowth>.001&&(recipe.medium==='botanical'||!s.botAttach);
 const veil=s.pLiving===4||s.veilAmount>0;
 const grains=grainMix(s)>.001&&s.pOpacity>0&&s.pCount>0;
 const trails=grainMix(s)>.001&&s.pLiving!==4&&s.pTrailCount>0&&s.pTrailOpacity>0&&s.pTrailLength>0;
 const branches=s.botGrowth>.001;
 const free=cloud&&!volume&&!plant&&!s.pLiving;
 const d=direction;
 if(veil){
  shape.push(['pVeilSpread',.44],['pVeilTwist',d*.89],['pVeilSpacing',.088]);
  fold.push(['pVeilRipple',.18],['pVeilCrease',.53],['pVeilAsymmetry',.51]);
  detail.push(['pVeilFeather',.048],['pVeilEdge',.49]);
  surface.push(['pVeilOpacity',.21,.04],['pVeilLayerColor',.49]);
 }
 if(volume){
  // Roll, porosity, filaments, pleats and grain also change GPU target
  // sizes and march variants. Animate the coordinates and scattering.
  shape.push(['pVolumeTurbulence',.55]);
  fold.push(['pVortex',.89*d],['pTravel',.63]);
  detail.push(['pFrequency',2.62],['scatterDirection',.56*d]);
  if(mediumSource(s)!=='legacy'){
   shape.push(['pVolumeScale',.92]);
   surface.push(['pVolumeDensity',Math.max(.7,s.pVolumeDensity*.67),.08]);
  }
  surface.push(['thickness',.7,.08],['emission',.53]);
  if((s.absorption||0)>.015)surface.push(['absorption',.16,.016]);
  add(surface,'pVolumeShadow',.47,.025);
 }
 if(s.pLiving>0&&s.pLiving<4){
  if(s.pLiving===3||s.pSkin>0){
   shape.push(['pSkinScale',.36],['pSkinOffset',d*.31]);
   add(shape,'pSkinOpening',.39,.015);
   fold.push(['pFoldDepth',.26],['pInflate',.17],['pContract',.34]);
   detail.push(['pPores',.34],['pFoldDepth',.21]);
  }
  if(s.pLiving!==3){
   shape.push(['pBundleSpread',.38],['pBend',.51]);
   fold.push(['pElastic',.55],['pBundleSpread',.36]);
   detail.push(['pThreadWidth',Math.max(.31,s.pThreadWidth*.85)],['pThreadOpacity',.41,.03]);
   add(detail,'pWeft',.48,.01);
  }
 }
 if(branches){
  const stem=plant?shape:detail;
  stem.push(['botStemDirection',d*.36],['botStemAzimuth',d*55],['botStemLength',s.botStemLength*.32]);
  if(s.botBranchGrowth>0)fold.push(['botBranchBend',d*.64],['botBranchDirection',d*.45],
   ['botBranchLength',s.botBranchLength*.52],['botSpread',.39]);
  if(s.botFlowerGrowth>0&&s.botBloom>0){
   detail.push(['botFlowerSize',s.botFlowerSize*.72],['botFlowerBend',d*.63],['botPetalWidth',.61],['botPetalTip',d*.69]);
   surface.push(['botPetalOpacity',-.43,.22],['botPetalColorVariation',.61]);
  }
  if(s.botLeafGrowth>0&&s.botLeaves>0)detail.push(['botLeafBend',d*.74],['botLeafSize',s.botLeafSize*.55]);
 }
 if(free){
  switch(recipe.topology){
   case 'orbit':shape.push(['pOrbitOval',.49],['pOrbitTilt',d*43],['pOpening',.46]);break;
   case 'sheet':shape.push(['pThickness',.37],['pOpening',.41],['pWarp',.44]);break;
   case 'braid':shape.push(['pOrbitTilt',d*39],['pFollow',.44],['pOrbitOval',.46]);break;
   case 'network':shape.push(['pCellAspect',d*.71],['pCellSize',.13],['pWarp',.42]);break;
   default:shape.push(['pOpening',.41],['pThickness',.42],['pWarp',.54],['pOrganic',.72]);
  }
  fold.push(['pVortex',d*.93],['pBreath',.41],['pCohesion',.43]);
  if(s.pTentacle>.01)shape.push(['pTentacleCurl',d*.97],['pTentacleLength',1.64]);
  if(s.pSheetRoll>0){
   shape.push(['pSheetRoll',.49,.045]);
   fold.push(['pSheetTurns',.88],['pSheetFray',.53]);
  }
  if(s.pSpaceWarp>0)force.push(['pWarpTwist',d*.83],['pSpaceWarp',.47,.02]);
  if(s.pCellAmount>0)detail.push(['pCellSize',.18],['pCellAspect',d*.87],['pCellRelief',.64]);
 }
 if(grains||trails){
  if(s.pLinks>0)detail.push(['pLinkWidth',Math.max(.28,s.pLinkWidth*1.13)],['pLinkCurve',.49]);
  if(trails){
   detail.push(['pTrailWidth',Math.max(.26,s.pTrailWidth*1.14)],['pTrailStraighten',.71],
    ['pTrailLength',Math.min(.36,s.pTrailLength*.92),.01]);
  }
  if(!volume){
   if(grains)detail.push(['pSize',Math.min(11,s.pSize*1.12)]);
   surface.push(['pSoftness',.68],['pLumaVar',.46]);
   add(surface,'pLighting',.48,.02);
   if(s.pFilm>0)surface.push(['pFilmScale',1.21]);
  }
 }
 if(!cloud){
  if(s.loopAmount>0){
   shape.push(['loopKnot',.51],['loopWave',.18],['loopRadius',.29]);
   fold.push(['loopTwist',d*1.12],['loopPhase',.31]);
  }else if(s.fractalAmount>0){
   shape.push(s.fractalKind===1||s.fractalKind===2?['fractalFold',.24]:['fractalPower',1.41]);
   fold.push(['fractalAmount',-.25,.21],['stretchZ',.43]);
  }else if(s.petalAmount>0&&!s.petalCollision){
   shape.push(['petalOpen',.53],['petalLength',.47]);fold.push(['petalCurl',d*.63],['petalWidth',.21]);
   detail.push(['petalInflate',.59],['petalSharp',.67]);
  }else if(s.cellMorph>0){
   shape.push(['cellExposure',.46],['cellSize',.37],['cellStretch',.51]);
   fold.push(['cellSpread',.43],['cellJoin',.14]);
   if(s.cellSpines>0)detail.push(['cellSpineBend',.58],['cellSpineLength',.66]);
  }else{
   add(shape,'hole',.34,.04);add(shape,'cut',.34,.035);
   add(shape,'lobeAmount',.25,.04);add(shape,'pinch',.44,.02);
   add(shape,'deform',.27,.01);add(shape,'waves',.15,.01);
   if(s.baseForm>1)shape.push(['taper',d*.46],['roundness',.31]);
   if(s.baseForm===1&&(s.structFan||s.structRadial||s.structFold))shape.push(['structCurl',d*.61],['structScallop',.46]);
   if(s.twist)fold.push(['twist',Math.sign(s.twist)*1.13,s.twist>0?.015:undefined,s.twist<0?-.015:undefined]);
  }
  if(s.structWeaveNodes>0||s.structWeaveMembrane>0){
   shape.push(['structWeaveCupSize',.49],['structWeaveReach',.63]);
   fold.push(['structWeaveGrowth',.47],['structWeaveArch',d*.62],['structWeaveSlope',d*.54]);
   detail.push(['structWeaveSpread',.41],['structWeaveFinesse',.78]);
   surface.push(['structWeaveCupLight',.81]);
  }
  if(s.structRadial>0||s.structFan>0||s.structSlices>0||s.structLayers>0||s.structFold>0){
   if(s.structRadial||s.structFan)shape.push(['structPetalWidth',.39]);
   if(s.structSlices)shape.push(['structSliceWidth',.35]);
   if(s.structLayers)fold.push(['structLayerWidth',.32]);
   fold.push(['structFold',.21,.008],['structCurl',d*.45],['structSpiral',d*.58]);
   detail.push(['structRuffle',.082],['structScallop',.51]);
  }
  if(s.structFibres>0)detail.push(['structThreadWidth',.33]);
  if(s.filLength>.001){
   detail.push(['filBend',.69*d],['filWidth',s.filWidth*.91],['filLength',s.filLength*.63,.009],['filCurl',.52]);
   fold.push(['filComb',d*.67],['filClump',.49]);
   surface.push(['filRootShade',.53],['filRibbon',.52]);
  }
  if(s.growthAmount>0){
   detail.push(['growthWarp',.48],['growthScale',.73]);
   surface.push(['growthContrast',1.47],['growthColor',.49]);
  }
 }
 for(const item of s.forcePaths||[])if(item.enabled!==false&&item.points?.length>=2){
  const key='forcePaths.'+item.id+'.';
  if(item.mode==='follow')force.push([key+'orbitRadius',.37],[key+'adherence',-.33,.12]);
  force.push([key+'z',.71*d],[key+'strength',1.13,.14]);
 }
 for(const item of s.forcePoints||[])if(item.enabled!==false){
  const key='forcePoints.'+item.id+'.';
  force.push([key+'swirl',1.21*d],[key+'radius',.75],[key+'x',.89*d],[key+'y',.74*d]);
 }
 if(s.dynAmount>0)force.push(['dynWind',1.29],['dynWindAngle',d*93],['dynTurbulence',.56],['dynGravity',d*.78]);
 if(s.flowWarpAmount)force.push(['flowWarpScale',.94],['flowWarpDetail',.55]);
 for(const index of [1,2,3]){
  const k='deform'+index;
  if(s[k+'Kind']&&s[k+'Gain'])force.push([k+'Center',.82*d],[k+'Width',.78]);
 }
 if(['fieldGrainSize','fieldFiberLength','fieldDensity','fieldTint','fieldTwist','fieldShift'].some(enabled))
  force.push(['fieldX',.86*d],['fieldY',.74*d],['fieldRadius',.64]);
 if(s.pVolumeContinuity<1||!volume){
  surface.push(['roughness',.49],['metal',.56,0,.99]);
  if(s.iridescence>0)surface.push(['iridShift',.48],['iridScale',1.48]);
  if(s.thinFilm>0)surface.push(['filmThickness',277]);
  if(s.cellPearl>0&&(s.cellMorph>0||s.nacreIndependent!==false))surface.push(['cellFilm',228],['cellColorSpread',.49]);
  if(s.transparency>.01)surface.push(['refraction',.41,1.005],['tintStrength',.49]);
  if(s.textureWrinkles||s.textureFolds||s.textureRipples)surface.push(['textureScale',1.63],['textureDepth',.57]);
 }
 if(flow.colors!=='mono'){
  if(s.palette?.length>1)color.push(['gradientAngle',d*102],['gradientOffset',.44],['gradientScale',.98]);
  if(s.colorWaveAmount>0)color.push(['colorWaveSwirl',d*.82],['colorWavePhase',.41]);
  if(s.colorLayers>0)color.push(['colorLayerShift',.46]);
  if(grains&&!volume)color.push(['pColorScatter',.39]);
 }
 for(const l of s.lights||[])if(l.enabled!==false&&l.power>.01){
  const key='lights.'+l.id+'.';
  lights.push([key+'x',d*2.35],[key+'y',-d*1.92],[key+'z',d*1.81],[key+'power',Math.min(3.2,l.power*1.21),.05]);
 }
 if(s.finishEnabled!==false&&!s.finishCompare){
  const effects={Rgb:['R',31],Glass:['Amount',34],Feedback:['Zoom',.073],Warp:['Amount',68],Glitch:['Amount',79],Edge:['Threshold',.19],Glyph:['Scale',.42],Mosaic:['CellX',28],Scan:['Depth',94],Palette:['Scale',.86]};
  for(const [name,[suffix,value]] of Object.entries(effects)){
   const k='finish'+name,mix=k+(name==='Palette'?'Map':'Mix');
   if(!s[k]||!(s[mix]>0))continue;
   fx.push([mix,name==='Feedback'?.42:.72,.012]);
   fxDetail.push([name==='Mosaic'?'finishCellX':k+suffix,value,name==='Glitch'?.5:undefined]);
  }
 }
 // A scene made entirely of trails can have no points at all. In straight
 // trails the orbital deformation can even be eliminated in the shader.
 if(trails&&!grains&&!volume&&cloud&&!s.pLiving){
  shape.length=fold.length=detail.length=surface.length=0;
  shape.push(['pTrailStraighten',s.pTrailStraighten>.5?-.77:.74]);
  fold.push(['pTrailLength',s.pTrailLength>.52?-.43:.46,.08]);
  if(s.pTrailFork>0)force.push(['pTrailForkSpread',.64]);
  else force.push(['pTrailScatter',.39]);
  detail.push(['pTrailWidth',Math.max(.24,s.pTrailWidth*1.52),.04]);
  if(s.pTrailPulse>0)surface.push(['pTrailPulseWidth',.19]);
  else surface.push(['pTrailFade',1.31]);
 }
 return {shape,fold,detail,force,surface,color,lights,fx,fxDetail};
}

// Use physical deltas (degrees, pixels, EV, scene units), then convert to the
// common signed routing scale. Do not start a new geometry or shader family
// on a beat. Each side of the crossfade keeps its original score and phase.
export function scoreFlowMusic(s,flow,id,settings,recipe={},profile){
 // Imported creations often share the original scene seed. Include the
 // authored geometry, so two different textiles do not get the same score.
 let seed=s.seed??flow.seed;
 for(const key of ['pLiving','pCount','filCount','baseForm','botShoots','loopTurns','structDensity','pStrands','pFoldDepth','pVortex','structWeaveCupSize','pSkinOffset','roughness']){
  seed=Math.imul(seed^Math.round((s[key]||0)*1000),16777619)>>>0;
 }
 let cursor=832;
 const random=()=>flowRandom(seed,cursor++);
 const blocked=reserved(s,id,settings),rows=[];
 const electric=flow.mood==='electric',soft=flow.mood==='calm'||flow.mood==='atmosphere';
 const direction=random()<.5?1:-1;
 const choose=list=>list[Math.floor(random()*list.length)];
 const make=(choices,inputs,mode,role)=>{
  const possible=choices.filter(([key])=>!blocked.has(key)&&routeTarget(key));
  while(possible.length){
   const [key,delta,floor,ceiling]=possible.splice(Math.floor(random()*possible.length),1)[0];
   const info=routeTarget(key);
   const v=info.collection?s[info.collection]?.find(l=>l.id===info.id)?.[info.key]:s[key];
   if(!Number.isFinite(v)||!Number.isFinite(delta))continue;
   const span=info.max-info.min;
   if(span<=0)continue;
   const amount=Math.abs(delta)*(.81+random()*.32);
   const min=Math.max(info.min,floor??info.min),max=Math.min(info.max,ceiling??info.max);
   if(v<min||v>max)continue;
   let sign=Math.sign(delta);
   if((sign>0?max-v:v-min)<amount*.57)sign=-sign;
   const reach=Math.min(amount,sign>0?max-v:v-min);
   if(reach<(info.step||.001)*.5)continue;
   const short=mode==='spark'||mode==='hit';
   let options=inputs.filter(k=>!rows.some(r=>r.source===k));
   if(!options.length)options=inputs;
   if(profile){
    // Choose from the signals that actually varied on the preceding bars.
    // Prefer transients to a static loud band, and leave the last row free
    // for a return even if the piece did not have one yet.
    const active=options.filter(k=>profile[k]>.045||k==='drop');
    const expressive=active.filter(k=>profile[k]>.2);
    if(active.length)options=active.concat(expressive);
    else if(mode!=='return'){
     const alternatives=(short?['accent','onset','high','low','all']:['mid','all','low','high'])
      .filter(k=>profile[k]>.055);
     const fresh=alternatives.filter(k=>!rows.some(r=>r.source===k));
     if(alternatives.length)options=fresh.length?fresh:alternatives;
    }
   }
   const source=choose(options);
   const reversible=['motion','field','surface','color','light','texture'].includes(role)&&Math.min(v-min,max-v)>=.52*reach;
   const group={lights:'Luce',forcePoints:'Campo',forcePaths:'Percorso'}[info.collection];
   const label=group?group+' '+(s[info.collection].findIndex(x=>x.id===info.id)+1)+' · '+info.name:
    labels[key]||info.name;
   // Label chosen motions, while keeping the route data valid for stepLinks.
   const reverseRoom=reversible?clamp((sign>0?v-min:max-v)/reach):0;
   const lag=flowRandom(seed,503+rows.length),turns=Math.floor(4*flowRandom(seed,619+rows.length));
   rows.push({source,target:key,mode,role,label,deck:id,enabled:true,lag,turns,reverseRoom,
    min,max,reversible,amount:sign*100*reach/span,threshold:short?(electric?7:13):0,
    curve:short?'smooth':'linear'});
   blocked.add(key);return;
  }
 };
 const motionFallback=cloudBody(s)&&s.pLinks>0?[['pOrganic',.69],['pWarp',.41],['pVortex',.87*direction],['pCohesion',.47]]:
  [['stretchX',.47],['stretchY',-.36],['stretchZ',.43]];
 const tone=flow.colors==='mono'?[['contrast',.42],['exposure',.78]]:[['temperature',direction*.49],['saturation',.73],['contrast',.37]];
 const reactive=soft?['low','all','density']:['kick','low','onset'];
 const mid=soft?['mid','all','swing']:['mid','swing','snare'];
 const bright=soft?['high','brightness','mid']:['hat','snare','high','brightness'];
 const returnInput=electric?['drop','offbeat','rise']:['rise','accent','drop'];
 const {shape,fold,detail,force,surface,color,lights,fx,fxDetail}=instruments(s,recipe,flow,direction);
 if(s.pVolumeContinuity>0){
  if(s.pVolumeLattice||s.pVolumeDroplets){
   shape.unshift(['pVolumeCohesion',.64]);fold.unshift(['pVolumePitch',.64*direction]);
   detail.unshift(['pVolumeDroplets',.73]);
  }
  lights.unshift(['pVolumeBounce',.76]);
 }
 // Only route measured parts. Old recordings and the synthetic audition
 // signals do not have a spectrogram and retain their original routes.
 if(profile?.melody>.055)mid.unshift('melody');
 if(profile?.percussion>.07)bright.unshift('percussion');
 const heard=(ids,...extra)=>ids.concat(extra.filter(k=>profile?.[k]>.05));
 const play=(pool,backup,inputs,mode,role)=>{
  const before=rows.length;
  make(pool,inputs,mode,role);
  if(before===rows.length)make(backup,inputs,mode,role);
 };
 play(shape,motionFallback,reactive,soft?'swell':'hit','matter');
 play(fold,[...shape,...motionFallback],mid,soft?'drift':'wave','motion');
 play(force,[...fold,...motionFallback],['low','onset','swing','space','phase'],soft?'swell':'wave','field');
 play(detail,[...shape,...fold,...motionFallback],bright,soft?'swell':'spark','detail');
 play(surface,tone,heard(['mid','brightness','all','rise'],'voiced','ambience'),soft?'drift':'swell','surface');
 play(color,tone,heard(['space','density','high','mid'],'harmony','melody'),soft?'swell':'wave','color');
 play(lights,tone,heard(['accent','mid','snare','onset'],'ambience'),soft?'drift':'wave','light');
 play(fx,[...tone,...surface],['snare','high','kick','onset'],soft?'swell':'hit','fx');
 play(fxDetail,[...detail,...force,...surface],['offbeat','hat','swing','rise'],soft?'drift':'wave','texture');
 play([...force,...shape,...fold,...detail],tone,returnInput,'return','return');
 return rows;
}

// Shape, trajectories, material, glints and the return have independent
// envelopes. One or two voices come into focus, leaving the others room.
const groups={matter:0,motion:1,field:1,surface:2,color:2,light:3,detail:3,texture:4,fx:4,return:5};
const TAU=2*Math.PI;
const ease=x=>x*x*(3-2*x);
const follow=(from,to,dt,seconds)=>from+(to-from)*(1-Math.exp(-dt/seconds));
const level=v=>Number.isFinite(v)?clamp(v):0;
function dynamics(){
 return {bed:0,reference:0,edge:0,impact:0,reentry:0,hold:0,drive:0,silence:0,free:0};
}
// Only the measured signal advances the gesture. An isolated onset can
// leave an afterimage while repeated attacks on a constant bed recede.
function listen(m,p,dt){
 const sounding=p?.active&&p.signal!==false;
 const energy=sounding?Math.max(level(p.all),level(p.density)*.84,
  level(p.low)*.92,level(p.mid)*.94,level(p.high)*.74):0;
 const transient=sounding?Math.max(level(p.accent),level(p.kick),level(p.snare)*.81,level(p.onset)*.84,level(p.hat)*.42):0;
 const space=m.silence;
 m.silence=energy<.022?space+dt:0;
 const jump=Math.max(0,energy-m.bed);
 m.edge=follow(m.edge,transient,dt,.78);
 const accent=clamp(1.13*transient-.77*m.edge+1.12*jump);
 m.impact=Math.max(accent,m.impact*Math.exp(-dt/.126));
 const opening=sounding&&space>.34?clamp(1.9*energy):0;
 m.reentry=Math.max(opening,sounding?level(p.drop):0,m.reentry*Math.exp(-dt/.63));
 m.bed=follow(m.bed,energy,dt,energy>m.bed?.24:.42);
 m.reference=follow(m.reference,energy,dt,3.8);
 m.hold=follow(m.hold,Math.max(0,energy-.46*transient),dt,.66);
 const surge=clamp((m.bed-m.reference)*1.8);
 const drive=Math.max(.43*m.bed+.25*surge+.19*m.impact,.61*m.reentry);
 m.drive=follow(m.drive,drive,dt,drive>m.drive?.145:.65);
 // The movement of the spectrum provides phrasing on unmetered music.
 // A still level without accents comes to rest instead of starting an LFO.
 if(sounding){
  if(p.bpm>0&&Number.isFinite(p.phase))m.free=level(p.phase);
  else m.free+=Math.min(.2,dt)*(2.2*Math.abs(energy-m.bed)+.48*m.impact);
 }
}
function phrase(seed,index){
 const lead=(Math.floor(index*1.75487766+seed*3.1)%5+5)%5;
 return {lead,reply:(lead+1+Math.floor(flowRandom(seed,index+178)*4))%5,
  air:flowRandom(seed,index+49),origin:flowRandom(seed,index+91)};
}
// A changing accent shape spans several bars. Interpolate through adjacent
// phrases to avoid a visible cut on the first beat of the next phrase.
function articulate(state,values,measure,p,dt,soft,electric,act,energyAxis){
 const m=measure.dynamics,sounding=p.signal!==false&&p.active;
 const clock=measure.position;
 const motif=level(act?.motif??state.motif),progress=level(act?.progress??.5);
 const energy=level(act?.energy??.61),direction=act?.direction===-1?-1:1;
 const accent=act?.accent??0;
 const role=[.76+.4*energy,.84+.29*energy,1-.21*accent,.68+.58*energy,.47+.68*energy,.92+.23*accent];
 const span=soft?16:electric?8:12;
 const at=clock/span+.56*motif+.25*progress,index=Math.floor(at),mix=ease(at-index);
 const seed=state.motif+motif;
 if(state.index!==index||state.seed!==seed){
  state.index=index;state.seed=seed;
  state.from=phrase(seed,index);state.to=phrase(seed,index+1);
 }
 const a=state.from,b=state.to;
 const air=a.air+(b.air-a.air)*mix;
 const intensity=(.69+.55*energy)*(.34+.63*Math.sqrt(m.bed)+.32*m.impact+.24*m.reentry);
 for(const v of values){
  const row=v.row,k=row.role,g=groups[k],gesture=state.gains;
  const foreground=(a.lead===g?1.31:a.reply===g?.86:.33)*(1-mix)+(b.lead===g?1.31:b.reply===g?.86:.33)*mix;
  const voice=g===5?.33+.95*m.reentry+.41*level(p.rise):foreground;
  // Irregular long bows for the body, counter-motion through the fibres,
  // and a short response on the brightest contours. Always phase-locked.
  const offset=a.origin+(b.origin-a.origin)*mix;
  const period=(g===2?18:g===1?10:7)+(row.turns||0);
  const turn=Math.cos(TAU*(clock/period+row.lag+offset*.32));
  const sweep=row.reversible?direction*(.28+1.03*turn):.93+.26*turn;
  const glint=k==='fx'||k==='light'||k==='detail';
  const space=glint?(.21+.83*m.impact+.62*m.reentry+.34*level(p.rise))*(1-.41*air):
   g===2?.95+.47*m.hold:.87+.32*m.hold+.29*m.impact;
  const weight=role[g]*(.31+.85*voice)*space*intensity;
  const target=sounding?weight*sweep:0;
  const old=gesture[k]??0;
  const tau=glint?.06-.037*energyAxis:g===2?.31:k==='matter'?.065:.138;
  const next=follow(old,target,dt,tau*(.93+.95*(1-energyAxis)**2));
  gesture[k]=next;
  // Limit travel *before* clamping the destination so even loud passages
  // retain detail. A reversible move cannot cross the safe shader range.
  const signed=v.depth*next*100/row.amount;
  const bound=signed<0?row.reverseRoom:1;
  const depth=bound*Math.tanh(signed/Math.max(.001,bound));
  v.depth=depth*row.amount*.01;
 }
}

// The raw analyser and the user's manual links are shared; the attacks,
// releases and rate of a particular generated scene belong only to its deck.
import {arrangeStyle,emphasis as styleEmphasis} from './flow-style.js?v=8ebd98b0900c';
// Follow a solo or breakdown even if this deck stays on screen for hours.
// A candidate has to keep beating the previous source, so a single
// hi-hat can never flip the assignment. Preserve all manual destinations.
const listening={
 matter:['bassLine','kick','harmonic','low'],motion:['harmonic','melody','bassLine','drums','mid'],
 field:['bassLine','harmony','drums','voiced','low'],detail:['cymbals','percussion','drums','hat'],
 surface:['voiced','harmonic','ambience','mid'],color:['harmony','melody','voiced','space'],
 light:['drums','cymbals','harmonic','accent'],texture:['cymbals','drums','percussion','high'],
 fx:['drums','snare','onset']
};
function redirectPart(state,history,dt){
 if(!state.profile||!dt)return false;
 state.settle=Math.max(0,(state.settle||0)-dt);
 if(state.settle)return false;
 const used=new Set(state.rows.map(r=>r.source));
 let lead=.105,choice=null;
 for(const row of state.rows){
  const pool=listening[row.role];
  if(!pool)continue;
  const previous=history[row.source]||0;
  for(const key of pool){
   if(used.has(key))continue;
   const interest=history[key]||0;
   const diff=interest-1.42*previous;
   if(interest>.17&&diff>lead){choice={row,key};lead=diff;}
  }
 }
 if(!choice){
  state.candidate=null;
  return false;
 }
 const {row,key}=choice;
 if(state.candidate?.key!==key||state.candidate?.row!==row){
  state.candidate={key,row,age:0};
 }
 if((state.candidate.age+=dt)<.68)return false;
 // Replace a single row. The UI updates its label on a new score object.
 const index=state.rows.indexOf(row);
 state.rows=state.rows.slice();
 state.rows[index]={...row,source:key};
 state.settle=2.3;state.candidate=null;
 state.profile={...history};
 return true;
}
// The first analysis may replace several assignments at once. Interpolate
// each destination independently, even if two share the same new signal.
function sampleScore(state,input,dt,gain){
 const prev=state.values;
 let levels;
 for(let i=0;i<state.rows.length;i++){
  const row=state.rows[i],v=prev[i];
  if(v&&v.row!==row&&v.row.target===row.target&&v.row.source!==row.source){
   (state.fades??=[])[i]={from:v.row.source,age:0};
   prev[i]={...v,row};
  }
  const fade=state.fades?.[i];
  if(!fade)continue;
  const fraction=ease(clamp(fade.age/.78));
  const a=level(input[fade.from]),b=level(input[row.source]);
  (levels??=[])[i]=a+(b-a)*fraction;
  if(fraction===1)state.fades[i]=null;
  fade.age+=dt;
 }
 return stepLinks(state.rows,input,dt*1000,prev,gain,levels);
}
export class FlowMusic{
 constructor(){this.clear();}
 clear(){
  this.decks=new WeakMap();this.history={};this.envelopes={};this.elapsed=0;this.last=null;
  this.beat=0;this.beats=0;this.dynamics=dynamics();this.previousPhase=null;this.sinceBeat=0;
  this.position=0;this.beatOffset=0;
  this.lastHit=-1;
 }
 observe(p,dt){
  if(this.last===p)return;
  if(this.last&&this.last.epoch!==p?.epoch)this.clear();
  this.last=p;
  listen(this.dynamics,p,dt);
  this.sinceBeat+=dt;
  if(!p?.active||p.signal===false)return;
  this.elapsed+=dt;
  const attack=Number.isFinite(p.hit)&&p.hit>=0&&p.hit!==this.lastHit;
  let step=false;
  if(p.bpm&&Number.isFinite(p.phase)){
   // Keep the gesture continuous when the analyser acquires or loses tempo.
   if(this.previousPhase===null)this.beatOffset=this.position-this.beats-p.phase;
   step=this.previousPhase!==null&&this.previousPhase-p.phase>.46&&this.sinceBeat>30/p.bpm;
   this.previousPhase=p.phase;
  }else{
   // Free-time music: count real accents, never the number of frames.
   step=attack&&this.lastHit>=0&&this.sinceBeat>=.23;
   this.previousPhase=null;
  }
  if(attack)this.lastHit=p.hit;
  if(step){this.beats++;this.beat=this.beats%16;this.sinceBeat=0;}
  this.position=this.beatOffset+this.beats+this.dynamics.free;
  const decay=Math.exp(-dt/1.6),response=1-Math.exp(-dt/.48);
  for(const key of Object.keys(sources)){
   const value=clamp(p[key]||0),mean=this.envelopes[key]??value;
   this.envelopes[key]=mean+(value-mean)*response;
   // A changing snare, for example, outranks a louder but flat bass bed.
   this.history[key]=Math.max(value*.24+Math.abs(value-mean)*.76,(this.history[key]||0)*decay);
  }
 }
 state(d,id,flow,settings,recipe){
  let state=this.decks.get(d);
  // The first deck may have been prepared before there was any signal.
  // After listening, replace silent bands without changing its destinations.
  if(state&&state.links!==settings.links){
   // A manual amount drag changes the link objects on every input event.
   // Only recompute the score if a destination enters or leaves this deck.
   const occupied=reserved(d.state,id,settings);
   if(occupied.size===state.occupied.size&&[...occupied].every(k=>state.occupied.has(k)))state.links=settings.links;
  }
  const changed=!state||state.scene!==d.state||state.id!==id||state.links!==settings.links||state.mood!==flow.mood||state.voiceId!==flow.musicVoice?.id||
     state.colors!==flow.colors||state.cameraMode!==flow.cameraMode||state.locks!==d.state.controlLocks||
     state.routes!==d.state.parameterRoutes||state.recipe!==recipe;
  const tune=!changed&&!state.profile&&this.elapsed>=1.5;
  if(changed||tune){
   const profile=this.elapsed>.75?{...this.history}:undefined;
   const rows=scoreFlowMusic(d.state,flow,id,settings,recipe,profile);
   if(tune){
    for(let i=0;i<rows.length;i++){
     const old=state.rows[i];
     if(old&&old.target===rows[i].target&&(profile[old.source]>.045||old.mode==='return'))rows[i].source=old.source;
    }
   }
   arrangeStyle(rows,flow.musicVoice?.id,profile);
   const occupied=reserved(d.state,id,settings);
   const retain=tune||state?.scene===d.state&&state.id===id&&state.voiceId!==flow.musicVoice?.id;
   const evolution=tune?state.evolution:evolutionPlan(d.state,recipe,occupied,flow.seed);
   if(!tune&&state?.scene===d.state&&state.id===id&&state.voiceId!==flow.musicVoice?.id){
    for(const k of ['axes','travel','beats','presence','low','body','air','excitation','parts'])evolution[k]=state.evolution[k];
   }
   state={voiceId:flow.musicVoice?.id,rows,scene:d.state,links:settings.links,id,mood:flow.mood,colors:flow.colors,cameraMode:flow.cameraMode,
    locks:d.state.controlLocks,routes:d.state.parameterRoutes,recipe,values:retain?state.values.slice():[],beatMs:0,profile,occupied,
    evolution,relief:retain?state.relief:null,cameraArc:retain?state.cameraArc:0,
    motif:flowRandom(d.state.seed??flow.seed,719),gains:retain?state.gains:{}};
   this.decks.set(d,state);
  }
  return state;
 }
 sample(d,id,p,dt,flow,settings,recipe,journey=null){
  if(!p){if(this.last)this.clear();return p;}
  dt=Number.isFinite(dt)?clamp(dt,0,30):0;
  this.observe(p,dt);
  let state=this.state(d,id,flow,settings,recipe);
  if(p.active&&p.signal!==false&&redirectPart(state,this.history,Math.min(.2,dt))){
   state={...state};
   this.decks.set(d,state);
  }
  const beatMs=Math.round(60000/clamp(p.bpm||112,55,260));
  const v=flow.musicVoice;
  if(state.beatMs!==beatMs||v||state.styled){
   state.styled=!!v;
   state.beatMs=beatMs;
   for(const row of state.rows){
    const [attack,release]=timing[row.mode];
    row.attack=Math.round(beatMs*attack*(v?.attack??1)*(.85+.43*row.lag));
    row.release=Math.round(beatMs*release*(v?.release??1)*(.81+.56*row.lag));
   }
  }
  const electric=flow.mood==='electric',soft=flow.mood==='calm'||flow.mood==='atmosphere';
  const {y:energyAxis}=flowMood(flow);
  const gain=clamp(settings.strength/75,0,2)*(1.16+.51*energyAxis)*Math.pow(flow.intensity,.75);
  const quiet=!p.active||p.signal===false;
  // If tempo detection is inconclusive, use the actual dynamics rather than
  // inventing a metronome. Silence lets existing tails expire naturally.
  let input=quiet?{}:p.bpm?p:{...p,swing:p.mid,offbeat:p.accent,phase:p.rise};
  // An audible rest can split two tracks even before tempo stabilises.
  // Only the generated score receives the return, never the manual links.
  if(!quiet&&this.dynamics.reentry>(p.drop||0))input={...input,drop:this.dynamics.reentry};
  const values=state.values=sampleScore(state,input,dt,gain);
  const act=journey?.act??recipe?.act??d.score?.recipe?.act;
  articulate(state,values,this,p,dt,soft,electric,act,energyAxis);
  if(v)for(let i=0;i<values.length;i++)values[i].depth*=styleEmphasis(state.rows[i],v);
  const evolution=evolve(state.evolution,p,dt,this.dynamics,flow,settings,act,id);
  // In Flow the same shape is also sculpted by the long gesture.
  // Keep the secondary oscillations as relief, with inertia of their
  // own. Leave manual links, attack lights and effect sends untouched.
  if(!evolution||!journey)state.relief=null;
  else{
   const relief=state.relief??=new Map();
   const glide=(key,x)=>{
    const y=follow(relief.get(key)??0,x,dt,.35-.27*energyAxis);
    relief.set(key,y);
    return y;
   };
   for(const v of evolution.links)v.depth=glide(v.row.target,v.depth);
   if(evolution.shell)evolution.shell=evolution.shell.map((x,i)=>glide(i,x));
  }
  if(journey&&flow.mode==='single'){
   const amplitude=.78+.38*journey.energy;
   for(const v of values)v.depth*=amplitude*journeyDepth(v.row.target,flow);
   if(evolution){
    for(const v of evolution.links)v.depth*=amplitude*journeyDepth(v.row.target,flow);
    if(evolution.shell)evolution.shell=flow.shapeDepth===0?null:evolution.shell.map(x=>x*amplitude*(flow.shapeDepth??1));
   }
  }
  const active=p.active||!!evolution||values.some(v=>Math.abs(v.depth)>.00001);
  const drive=active?this.dynamics.drive*(journey&&flow.mode==='single'?(flow.turnDepth??1):1)*(.65+.55*level(act?.energy??.61)):0;
  const links=values.concat(p.links||[]);
  // An authored macro shot can occupy all three rotations and zoom. Add
  // one low-pass roll to the base of its curves, preserving the keyframes,
  // focal distance and framing. A manual assignment still owns the axis.
  const tracks=d.state.motions;
  if(journey?.pose&&flow.mode==='single'&&flow.turnDepth>0&&gain>0&&
     tracks?.scale?.enabled&&tracks.rotateX?.enabled&&tracks.rotateY?.enabled&&tracks.rotateZ?.enabled){
   const target=['rotateZ','rotateY','rotateX'].find(k=>!state.occupied.has(k));
   if(target){
    const arc=quiet?0:Math.tanh(.78*journey.pose[7]+.52*(p.low||0)-.46*(p.high||0)+.33*journey.pose[2]);
    state.cameraArc=follow(state.cameraArc||0,arc,dt,.62-.33*energyAxis);
    const depth=state.cameraArc*flow.turnDepth*level(gain)*.037;
    if(depth)links.push({row:{enabled:true,target,deck:id},depth});
   }
  }else state.cameraArc=0;
  const shape=p.active?flow.shapeDepth??1:0;
  const intensity=Math.sqrt(Math.max(0,flow.intensity)/.65);
  return {...p,impactDeck:id,impactDepths:{finishDepth:flow.finishDepth,colorDepth:flow.colorDepth,lightDepth:flow.lightDepth},impactLinks:p.links||[],impactGain:Math.min(1.65,1.28*intensity)*shape,simulationGain:intensity*shape,routes:{},motion:0,active,evolution,links,
   rate:1+.83*Math.tanh(drive*gain*(v?.speed??1)*(.08+.98*energyAxis))};
 }
}
export function musicRowLabel(row){
 return sources[row.source]+' → '+row.label;
}
