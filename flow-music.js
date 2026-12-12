import {flowRandom} from './flow-model.js?v=f68a925f3a0f';
import {sources,stepLinks} from './music-matrix.js?v=f68a925f3a0f';
import {routeTarget} from './parameter-routing.js?v=f68a925f3a0f';
import {cloudBody,grainMix} from './body-layers.js?v=f68a925f3a0f';
import {mediumSource} from './particle-medium.js?v=f68a925f3a0f';

const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const timing={
 // Attack and release in beats. A punch stays prompt even at a slow tempo.
 hit:[0,.18],spark:[0,.12],swell:[.23,.9],drift:[.62,1.4],wave:[.035,.25],return:[.01,.71]
};
const labels={scale:'Dimensione',rotateZ:'Rotazione Z',rotateX:'Rotazione X',rotateY:'Rotazione Y',
 gradientOffset:'Posizione colori',pLinkWidth:'Spessore dei fili',pSize:'Diametro',pTrailWidth:'Spessore scie'};
const belongs=(row,id)=>!row.deck||row.deck==='both'||row.deck===id;
function reserved(state,id,settings){
 const result=new Set(state.controlLocks||[]);
 for(const row of settings.links||[])if(belongs(row,id))result.add(row.target);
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
   rows.push({source,target:key,mode,role,label,deck:id,enabled:true,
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
 const play=(pool,backup,inputs,mode,role)=>{
  const before=rows.length;
  make(pool,inputs,mode,role);
  if(before===rows.length)make(backup,inputs,mode,role);
 };
 play(shape,motionFallback,reactive,soft?'swell':'hit','matter');
 play(fold,[...shape,...motionFallback],mid,soft?'drift':'wave','motion');
 play(force,[...fold,...motionFallback],['low','onset','swing','space','phase'],soft?'swell':'wave','field');
 play(detail,[...shape,...fold,...motionFallback],bright,soft?'swell':'spark','detail');
 play(surface,tone,['mid','brightness','all','rise'],soft?'drift':'swell','surface');
 play(color,tone,['space','density','high','mid'],soft?'swell':'wave','color');
 play(lights,tone,['accent','mid','snare','onset'],soft?'drift':'wave','light');
 play(fx,[...tone,...surface],['snare','high','kick','onset'],soft?'swell':'hit','fx');
 play(fxDetail,[...detail,...force,...surface],['offbeat','hat','swing','rise'],soft?'drift':'wave','texture');
 play([...force,...shape,...fold,...detail],tone,returnInput,'return','return');
 return rows;
}

// The accents and responses are shared by both decks, the envelope and
// musical role of each destination belong only to that scene.
const roles={
 // [bar to foreground, beats per gesture, beat offset, short subdivisions]
 matter:[0,2,0,1],motion:[1,4,.5,1],detail:[1,1,.25,2],field:[1,4,0,1],
 surface:[2,8,1,1],color:[2,4,1.5,1],light:[2,2,.5,2],fx:[3,2,1,2],
 texture:[3,2,.25,3],return:[3,8,2,1]
};
const TAU=2*Math.PI;
function articulate(state,values,measure,p,dt,soft,electric){
 const phase=p.bpm>0&&Number.isFinite(p.phase)?p.phase:
  Number.isFinite(p.hit)&&p.hit>=0?1-clamp(p.onset||0):null;
 const tempo=p.signal!==false&&p.active&&phase!==null;
 const clock=measure.beat+phase;
 for(const v of values){
  const row=v.row,[section,period,offset,subdivision]=roles[row.role];
  let target=1;
  if(tempo){
   // A slow sweep and a short response inside each beat. At a phrase
   // boundary the two overlap rather than switching either one on/off.
   const run=(clock-offset)/period;
   const arc=Math.cos(TAU*run);
   const phrase=.5+.5*Math.cos(TAU*((clock-2)/16-section/4));
   const reply=.5+.5*Math.cos(TAU*(clock-offset)*subdivision);
   const intensity=soft?.56:electric?1:.82;
   const accent=.69+.74*phrase;
   const detail=row.mode==='spark'||row.role==='fx'||row.role==='texture';
   const cycle=detail?.44+.86*reply:.89+.37*arc;
   let gesture=accent*cycle;
   if(row.reversible){
    // Position, curvature and pigment can cross their natural rest point.
    // Send the two halves of the phrase in different directions.
    gesture=accent*(.27+1.24*arc);
   }
   target=1+(gesture-1)*intensity;
  }
  const tau=soft?.16:row.mode==='spark'?.025:.063;
  const previous=state.gains[row.role]??1;
  const gain=state.gains[row.role]=target+(previous-target)*Math.exp(-dt/tau);
  // A soft knee keeps loud sections from pinning every parameter at a limit.
  const unit=Math.abs(v.depth*gain/row.amount)*100;
  const knee=unit<.74?unit:.74+.56*Math.tanh((unit-.74)/.56);
  v.depth=Math.sign(v.depth*gain)*Math.abs(row.amount)*.01*knee;
 }
}

// The raw analyser and the user's manual links are shared; the attacks,
// releases and rate of a particular generated scene belong only to its deck.
export class FlowMusic{
 constructor(){this.clear();}
 clear(){
  this.decks=new WeakMap();this.history={};this.envelopes={};this.elapsed=0;this.last=null;
  this.beat=0;this.previousPhase=null;this.sinceBeat=0;
  this.lastHit=-1;
 }
 observe(p,dt){
  if(this.last===p)return;
  if(this.last&&this.last.epoch!==p?.epoch)this.clear();
  this.last=p;
  this.sinceBeat+=dt;
  if(!p?.active||p.signal===false)return;
  this.elapsed+=dt;
  const attack=Number.isFinite(p.hit)&&p.hit>=0&&p.hit!==this.lastHit;
  let step=false;
  if(p.bpm&&Number.isFinite(p.phase)){
   step=this.previousPhase!==null&&this.previousPhase-p.phase>.46&&this.sinceBeat>30/p.bpm;
   this.previousPhase=p.phase;
  }else{
   // Free-time music: count real accents, never the number of frames.
   step=attack&&this.lastHit>=0&&this.sinceBeat>=.23;
   this.previousPhase=null;
  }
  if(attack)this.lastHit=p.hit;
  if(step){this.beat=(this.beat+1)%16;this.sinceBeat=0;}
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
  const tune=state&&!state.profile&&this.elapsed>=1.5;
  if(state&&state.links!==settings.links){
   // A manual amount drag changes the link objects on every input event.
   // Only recompute the score if a destination enters or leaves this deck.
   const occupied=reserved(d.state,id,settings);
   if(occupied.size===state.occupied.size&&[...occupied].every(k=>state.occupied.has(k)))state.links=settings.links;
  }
  if(!state||tune||state.scene!==d.state||state.id!==id||state.links!==settings.links||state.mood!==flow.mood||
     state.colors!==flow.colors||state.cameraMode!==flow.cameraMode||state.locks!==d.state.controlLocks||
     state.routes!==d.state.parameterRoutes||state.recipe!==recipe){
   const profile=state?.profile||(this.elapsed>.75?{...this.history}:undefined);
   const rows=scoreFlowMusic(d.state,flow,id,settings,recipe,profile);
   if(tune){
    for(let i=0;i<rows.length;i++){
     const old=state.rows[i];
     if(old&&old.target===rows[i].target&&(profile[old.source]>.045||old.mode==='return'))rows[i].source=old.source;
    }
   }
   const occupied=reserved(d.state,id,settings);
   state={rows,scene:d.state,links:settings.links,id,mood:flow.mood,colors:flow.colors,cameraMode:flow.cameraMode,
    locks:d.state.controlLocks,routes:d.state.parameterRoutes,recipe,values:tune?state.values:[],beatMs:0,profile,occupied,
    gains:tune?state.gains:{}};
   this.decks.set(d,state);
  }
  return state;
 }
 sample(d,id,p,dt,flow,settings,recipe){
  if(!p){if(this.last)this.clear();return p;}
  dt=Number.isFinite(dt)?clamp(dt,0,30):0;
  this.observe(p,dt);
  const state=this.state(d,id,flow,settings,recipe);
  const beatMs=Math.round(60000/clamp(p.bpm||112,55,195));
  if(state.beatMs!==beatMs){
   state.beatMs=beatMs;
   for(const row of state.rows){
    const [attack,release]=timing[row.mode];
    row.attack=Math.round(beatMs*attack);row.release=Math.round(beatMs*release);
   }
  }
  const electric=flow.mood==='electric',soft=flow.mood==='calm'||flow.mood==='atmosphere';
  const gain=clamp(settings.strength/75,0,2)*(electric?1.64:soft?1.22:1.45)*Math.pow(flow.intensity,.75);
  const quiet=!p.active||p.signal===false;
  // If tempo detection is inconclusive, use the actual dynamics rather than
  // inventing a metronome. Silence lets existing tails expire naturally.
  const input=quiet?{}:p.bpm?p:{...p,swing:p.mid,offbeat:p.accent,phase:p.rise};
  const values=state.values=stepLinks(state.rows,input,dt*1000,state.values,gain);
  articulate(state,values,this,p,dt,soft,electric);
  const active=p.active||values.some(v=>Math.abs(v.depth)>.00001);
  const drive=quiet?0:clamp(.49*(p.accent||0)+.24*(p.low||0)+.35*(p.kick||0)+.65*(p.drop||0));
  return {...p,routes:{},motion:0,active,links:values.concat(p.links||[]),
   rate:1+drive*gain*(electric?1.04:soft?.18:.58)};
 }
}
export function musicRowLabel(row){
 return sources[row.source]+' → '+row.label;
}
