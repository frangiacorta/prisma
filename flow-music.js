import {flowRandom} from './flow-model.js?v=1f81210cfd04';
import {sources,stepLinks} from './music-matrix.js?v=1f81210cfd04';
import {routeTarget} from './parameter-routing.js?v=1f81210cfd04';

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
 return result;
}

// Use physical deltas (degrees, pixels, EV, scene units), then convert to the
// common signed routing scale. Do not start a new geometry or shader family
// on a beat. Each side of the crossfade keeps its original score and phase.
export function scoreFlowMusic(s,flow,id,settings,recipe={},profile){
 let cursor=832;
 const random=()=>flowRandom(s.seed??flow.seed,cursor++);
 const blocked=reserved(s,id,settings),rows=[];
 const electric=flow.mood==='electric',soft=flow.mood==='calm'||flow.mood==='atmosphere';
 const choose=list=>list[Math.floor(random()*list.length)];
 const make=(choices,inputs,mode,role)=>{
  const possible=choices.filter(([key])=>!blocked.has(key)&&routeTarget(key));
  while(possible.length){
   const [key,delta]=possible.splice(Math.floor(random()*possible.length),1)[0];
   const info=routeTarget(key);
   const v=info.collection?s[info.collection]?.find(l=>l.id===info.id)?.[info.key]:s[key];
   if(!Number.isFinite(v))continue;
   const span=info.max-info.min;
   if(span<=0)continue;
   const amount=Math.abs(delta)*(.74+random()*.42);
   let sign=Math.sign(delta);
   if((sign>0?info.max-v:v-info.min)<amount*.57)sign=-sign;
   const reach=Math.min(amount,sign>0?info.max-v:v-info.min);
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
   const label=info.collection?'Luce '+(s.lights.findIndex(l=>l.id===info.id)+1)+' · '+info.name:
    labels[key]||info.name;
   // Label chosen motions, while keeping the route data valid for stepLinks.
   rows.push({source,target:key,mode,role,label,deck:id,enabled:true,
    amount:sign*100*reach/span,threshold:short?(electric?7:13):0,
    curve:short?'smooth':'linear'});
   blocked.add(key);return;
  }
 };
 const volume=s.pVolumeContinuity>.01;
 const plant=recipe.medium==='botanical'||s.botGrowth>0;
 const grains=s.sceneGrains>.01&&s.pOpacity>0&&s.pCount>0;
 const matter=[];
 if(volume)materialVolume(s,matter);
 else if(s.pLiving===4)matter.push(['pVeilRipple',.11],['pVeilSpread',.26]);
 else if(plant){
  if(s.botFlowerGrowth>0&&s.botBloom>0)matter.push(['botFlowerSize',s.botFlowerSize*.45],['botFlowerBend',.38]);
  if(s.botLeafGrowth>0&&s.botLeaves>0)matter.push(['botLeafBend',.49]);
  if(s.botBranchGrowth>0)matter.push(['botBranchBend',.36]);
  matter.push(['botStemDirection',.15]);
 }else if(grains){
  if(s.pLinks>0)matter.push(['pLinkWidth',Math.max(.18,s.pLinkWidth*.82)]);
  if(s.pTrailLength>0&&s.pTrailOpacity>0&&s.pTrailCount>0)matter.push(['pTrailWidth',Math.max(.18,s.pTrailWidth*.86)]);
  if(s.pSheetRoll>0)matter.push(['pSheetRoll',.34]);
  if(s.pTentacle>.05)matter.push(['pTentacleCurl',.72]);
  if(s.pWarp>.02)matter.push(['pWarp',.32]);
  matter.push(['pSize',Math.min(9,s.pSize*1.03)]);
 }else if(s.filLength>.001)matter.push(['filBend',.47],['filWidth',s.filWidth*.75]);
 else if(s.loopAmount>.01)matter.push(['loopTwist',.48],['loopTube',s.loopTube*.27]);
 else{
  if(s.lobeAmount>.01)matter.push(['lobeAmount',.09]);
  if(s.twist||s.motions?.twist?.enabled)matter.push(['twist',1.04]);
  if(s.waves>.005)matter.push(['waves',.13]);
  if(s.deform1Kind>0)matter.push(['deform1Gain',.27]);
  if(s.fieldTwist)matter.push(['fieldTwist',32]);
  if(s.fieldShift)matter.push(['fieldShift',.28]);
 }
 const sign=random()<.5?1:-1;
 const motion=flow.cameraMode==='forward'||recipe.passage?[['rotateZ',sign*13],['rotateY',sign*16]]:
  [['scale',Math.min(.56,s.scale*.31)],['rotateZ',sign*17],['rotateY',sign*27],['rotateX',sign*22]];
 const bass=soft?['low','all']:['low','kick','onset'];
 const groove=soft?['mid','all','swing']:['mid','swing','low'];
 const energy=soft?['rise','density','mid']:['snare','accent','high'];
 make(matter.length?matter:motion,bass,soft?'swell':'hit','matter');
 make(motion,groove,soft?'drift':'wave','motion');
 const lights=s.lights?.filter(l=>l.enabled!==false&&l.power>.01)||[];
 const lamps=lights.map(l=>['lights.'+l.id+'.power',Math.min(2.5,l.power*.98)]);
 make(lamps.length?lamps:[['exposure',.88]],soft?['high','brightness','mid']:['hat','snare','accent'],soft?'swell':'spark','light');
 const colors=flow.colors==='mono'?[['contrast',.26],['exposure',.42]]:
  [['temperature',sign*.34],['saturation',.56]];
 if(flow.colors!=='mono'&&s.palette?.length>1)colors.push(['gradientOffset',.26]);
 if(s.iridescence>.01&&flow.colors!=='mono'&&!plant&&!volume)colors.push(['iridescence',.38]);
 make(colors,soft?['density','space','mid']:['brightness','mid','rise'],soft?'drift':'swell','color');
 const effects=[];
 if(s.finishEnabled!==false&&!s.finishCompare){
  for(const name of ['Rgb','Glass','Feedback','Warp','Glitch','Edge','Glyph','Mosaic','Scan']){
   const k='finish'+name;
   if(s[k])effects.push([k+'Mix',name==='Feedback'?.33:.63]);
  }
 }
 make(effects.length?effects:[['exposure',.74],['contrast',.31]],energy,soft?'swell':'hit','fx');
 // On a return, move a real source across the material instead of
 // simply multiplying the brightness of the whole frame.
 const release=lights.flatMap(l=>[['lights.'+l.id+'.x',sign*1.86],['lights.'+l.id+'.y',-sign*1.52]]);
 make([...release,['exposure',.91],['rotateZ',sign*18]],electric?['drop','offbeat']:['drop','rise','accent'],'return','return');
 return rows;
}
function materialVolume(s,rows){
 rows.push(['pVolumeDensity',Math.max(.46,s.pVolumeDensity*.67)],['pVolumeTurbulence',.34]);
 if(s.pVolumePleat>.12)rows.push(['pVolumePleat',.29]);
 if(Math.abs(s.pVolumeRoll)>.05)rows.push(['pVolumeRoll',.39]);
}

// The raw analyser and the user's manual links are shared; the attacks,
// releases and rate of a particular generated scene belong only to its deck.
export class FlowMusic{
 constructor(){this.clear();}
 clear(){
  this.decks=new WeakMap();this.history={};this.elapsed=0;this.last=null;
  this.beat=0;this.previousPhase=null;this.sinceBeat=0;
 }
 observe(p,dt){
  if(this.last===p)return;
  if(this.last&&this.last.epoch!==p?.epoch)this.clear();
  this.last=p;
  if(!p?.active||p.signal===false)return;
  this.elapsed+=dt;
  this.sinceBeat+=dt;
  if(p.bpm&&Number.isFinite(p.phase)){
   if(this.previousPhase!==null&&this.previousPhase-p.phase>.46&&this.sinceBeat>30/p.bpm){
    this.beat=(this.beat+1)%16;this.sinceBeat=0;
   }
   this.previousPhase=p.phase;
  }else this.previousPhase=null;
  const decay=Math.exp(-dt/1.6);
  for(const key of Object.keys(sources)){
   this.history[key]=Math.max(p[key]||0,(this.history[key]||0)*decay);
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
  if(!state||tune||state.id!==id||state.links!==settings.links||state.mood!==flow.mood||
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
   state={rows,links:settings.links,id,mood:flow.mood,colors:flow.colors,cameraMode:flow.cameraMode,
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
  const input=quiet?{}:p.bpm?p:{...p,swing:p.mid,offbeat:p.accent};
  const values=state.values=stepLinks(state.rows,input,dt*1000,state.values,gain);
  // Four beats each of body, travel, colour and release. A syncopated
  // answer on the lights and FX never touches manual route amounts.
  if((!quiet&&p.bpm)||state.phrasing){
   state.phrasing=true;
   const section=this.beat>>2,downbeat=(this.beat&3)===0;
   for(const v of values){
    const role=v.row.role;
    const main=role==='matter'?0:role==='motion'?1:role==='color'||role==='light'?2:3;
    const reply=role==='light'||role==='fx';
    const accent=reply?(this.beat&1):downbeat;
    const target=quiet||!p.bpm?1:1+((main===section?.29:-.08)+(accent?.19:0))*(soft?.4:1);
    const previous=state.gains[role]??1;
    state.gains[role]=target+(previous-target)*Math.exp(-dt/(soft?.18:.055));
    v.depth*=state.gains[role];
   }
  }
  const active=p.active||values.some(v=>Math.abs(v.depth)>.00001);
  const drive=quiet?0:clamp(.49*(p.accent||0)+.24*(p.low||0)+.35*(p.kick||0)+.65*(p.drop||0));
  return {...p,routes:{},motion:0,active,links:values.concat(p.links||[]),
   rate:1+drive*gain*(electric?1.04:soft?.18:.58)};
 }
}
export function musicRowLabel(row){
 return sources[row.source]+' → '+row.label;
}
