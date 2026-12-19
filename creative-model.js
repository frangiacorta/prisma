import {proceduralWarpMoves} from './warp-map.js?v=8ebd98b0900c';
import {flowWarpMoves} from './flow-warp-model.js?v=8ebd98b0900c';
import {surfaceWebStrength} from './surface-web-model.js?v=8ebd98b0900c';
import {botanicalActive,BOTANICAL_GROWTH_KEYS} from './botanical-model.js?v=8ebd98b0900c';
import {migrateFiberMaterial} from './fiber-material.js?v=8ebd98b0900c';
import {normalizeFinishPalette} from './finish-palette.js?v=8ebd98b0900c';
import {normalizePlayground} from './playground-model.js?v=8ebd98b0900c';
import {applyParameterRoutes,normalizeRoutes} from './parameter-routing.js?v=8ebd98b0900c';
import {imageGraphAnimates,normalizeImageGraph} from './image-graph.js?v=8ebd98b0900c';
import {grainMix,cloudBody,hasGrainLayer,normalizeBodyLayers} from './body-layers.js?v=8ebd98b0900c';
import {integrateStructure,STRUCTURE_META} from './structure-model.js?v=8ebd98b0900c';
import {FRACTAL_META} from './fractal-form.js?v=8ebd98b0900c';
import {CELLULAR_META,restoreNacre} from './cellular-form.js?v=8ebd98b0900c';
import {normalizeFinishRegions,normalizeFinishOrder,normalizeBrushStrokes} from './finishing.js?v=8ebd98b0900c';
import {normalizeAudioClip} from './audio-recording.js?v=8ebd98b0900c';
import {normalizeBodyTracking} from './body-tracking-model.js?v=8ebd98b0900c';
import {hasMotionPoints,motionParameterRange,normalizeMotionPoints} from './motion-keyframes.js?v=8ebd98b0900c';
import {ULTRA_PARAMS,colonyDefaults} from './ultra.js?v=8ebd98b0900c';
import {normalizeAudio} from './audio-model.js?v=8ebd98b0900c';
import {PARTICLE_META,PARTICLE_VERSION,varyParticles,migrateGrainSizes} from './particle-model.js?v=8ebd98b0900c';
import {normalizeForcePaths} from './particle-paths.js?v=8ebd98b0900c';
import {normalizeForcePoints} from './particle-forces.js?v=8ebd98b0900c';
import {preset,MOODS,META,GROUPS,random,randomize} from './model.js?v=8ebd98b0900c';
import {newLight,cleanLightName,MATERIAL_STYLES,MODERN_BASE,EXTRA_BASE,SHAPE_TRACKS,LIGHT_RIGS,TEXTURE_STYLES,ORGANIC_DETAIL_DEFAULTS,TRACK_META,syncMaterialControl} from './studio-model.js?v=8ebd98b0900c';

export function setFullness(s,value){s.fullness=value;syncMaterialControl(s,'fullness');}
export function upgrade(s){if((s.renderVersion||1)<2){Object.assign(s,MODERN_BASE,{fullness:1-(s.hollow||0)*(1-(s.wallThickness??.08))});}return s;}
export function material(s,index){Object.assign(s,MATERIAL_STYLES[index].values);s.materialName=MATERIAL_STYLES[index].name;return s;}
export function textureStyle(s,index){if(!TEXTURE_STYLES[index])throw Error('Scegli una texture disponibile.');upgrade(s);Object.assign(s,ORGANIC_DETAIL_DEFAULTS,TEXTURE_STYLES[index].values);return s;}
export function newCreation(){const s=preset(1);s.imageGraph=normalizeImageGraph();material(s,14);Object.assign(s,{materialName:'Sfera semplice',volume:1,volumeSourceVersion:1,bgMode:'solid',background:'#000000',background2:'#000000',grounding:0,palette:['#d9dce2'],roughness:.55,gloss:.25,grain:0,glow:0,edge:0,rotateX:0,rotateY:0,scale:.92,duration:12});for(const t of Object.values(s.motions))t.enabled=false;s.lights.forEach(l=>l.visible=false);return s;}

export const MOTION_PRESETS=[['turn','Rotazione'],['float','Fluttuazione'],['pulse','Pulsazione'],['emerge','Spuntano e rientrano'],['wrap','Avanzano intorno alla sfera'],['roots','Radici in movimento'],['bloom','Petali che si aprono'],['sprout','Sviluppo dei germogli'],['chromatic','Onde cromatiche'],['breathe','Bolla che respira'],['reflect','Riflessi che girano'],['film','Colori che colano e vorticano'],['orbit','Luce che orbita'],['wave','Forma che ondeggia']];
export function motionPreset(s,key){
 if(key==='sprout'){
  for(const organ of BOTANICAL_GROWTH_KEYS){
   const mature=s[organ]>0?s[organ]:1;
   s[organ]=mature;
   s.motions[organ]={...s.motions[organ],enabled:true,mode:'points',clock:'loop',cycles:1,phase:0,direction:1,
    points:[{at:0,offset:-mature},{at:.20,offset:-.75*mature},{at:.74,offset:0},{at:.88,offset:0,shape:'smooth'}]};
  }
  return s;
 }
 upgrade(s);
 if(!Number.isFinite(s.duration))s.duration=12;if(!Number.isFinite(s.speed))s.speed=1;if(!Number.isFinite(s.motion))s.motion=.3;
 if(['emerge','wrap','roots'].includes(key)){
  if(!(s.petalAmount>0))Object.assign(s,{petalAmount:1,petalCoverage:1,petalCount:8,petalRows:3,petalLength:1.05,petalWidth:.14,petalSharp:.45,petalBlend:.75,petalRoot:.25,petalWander:.35,petalDisorder:.55});
  const move=(k,amplitude,phase=0)=>s.motions[k]={...s.motions[k],enabled:true,amplitude,phase,cycles:1,direction:1,curve:'sine',mode:'wave'};
  if(key==='emerge'||key==='roots'){s.petalGrowth=.5;move('petalGrowth',.5,270);}
  if(key==='wrap'){Object.assign(s,{petalGrowth:1,petalCoil:.65,petalReentry:.75,petalCoverage:1,petalDirectionSpread:1,petalFlow:.6});move('petalOrbitPhase',1);s.motions.petalOrbitPhase.mode='cycle';move('petalFlowPhase',1);s.motions.petalFlowPhase.mode='cycle';}
  if(key==='roots'){s.petalCoil=.35;s.petalWander=Math.max(.35,Math.min(.75,s.petalWander||0));s.petalReentry=.4;move('petalCoil',.25);move('petalWander',.12,90);move('petalReentry',.2,90);}
 }

 if(key==='turn')s.motions.rotateY={...s.motions.rotateY,enabled:true,amplitude:360,mode:'cycle',clock:'loop',cycles:1,direction:1};
 if(key==='float')for(const [k,amp,phase]of [['positionX',.18,0],['positionY',.12,90]])s.motions[k]={...s.motions[k],enabled:true,amplitude:amp,mode:'wave',curve:'sine',cycles:1,phase};
 if(key==='pulse')s.motions.scale={...s.motions.scale,enabled:true,amplitude:.08,mode:'wave',curve:'sine',cycles:2,phase:0};
 if(key==='breathe'){s.motions.volume={...s.motions.volume,enabled:true,amplitude:.045,curve:'sine',phase:0,cycles:1};s.motions.scale={...s.motions.scale,enabled:true,amplitude:.018,phase:0,cycles:1,mode:'wave'};}
 if(key==='reflect')s.environmentRotate=true;
 if(key==='film'){s.thinFilm=Math.max(.7,s.thinFilm||0);s.filmFlow=.7;s.filmSwirl=.6;s.filmCycles=1;}
 if(key==='orbit'){let l=s.lights.find(l=>l.type==='orb')||s.lights[0];if(!l){l=newLight(1);s.lights.push(l);}Object.assign(l,{x:1.7,y:.4,z:1.7,visible:true,size:.13,type:'orb',power:2.4,orbit:{...l.orbit,enabled:true,mode:'cycle',axis:'y',cycles:1,phase:0,direction:1}});}
 if(key==='wave'){s.deform=Math.max(.09,s.deform);s.motions.deform={...s.motions.deform,enabled:true,amplitude:.065,phase:0,cycles:1,curve:'sine'};s.motions.twist={...s.motions.twist,enabled:true,amplitude:.14,phase:90,cycles:1,curve:'sine'};}
 if(key==='bloom'){s.petalAmount=Math.max(.8,s.petalAmount||0);s.motions.petalOpen={...s.motions.petalOpen,enabled:true,amplitude:.2,phase:0,cycles:1,curve:'sine'};s.motions.petalCurl={...s.motions.petalCurl,enabled:true,amplitude:.2,phase:90,cycles:1,curve:'sine'};s.motions.stemBend={...s.motions.stemBend,enabled:true,amplitude:.12,phase:0,cycles:1,curve:'sine'};}
 if(key==='chromatic'){s.colorWaveAmount=1;s.motions.colorWavePhase={...s.motions.colorWavePhase,enabled:true,mode:'cycle',cycles:1,phase:0,direction:1};}
 return s;
}
function nativeMotion(s){return flowWarpMoves(s)||(botanicalActive(s)&&s.filWind>0)||(s.veilAmount>0&&(s.pVeilFlow>0||s.pVeilBreath>0||s.pVeilRipple>0))||(s.grainMotion!==false&&s.structWeaveFlex>0&&surfaceWebStrength(s)>0)||s.dynAmount>0||(s.grainMotion!==false&&(hasGrainLayer(s)&&s.grainDispersal>0||cloudBody(s)||s.pLiving>0))||(s.filLength>0&&s.filPulse>0)||(s.finishEnabled!==false&&s.finishScan&&s.finishScanMix>0&&s.finishScanAnimate&&s.finishScanCycles!==0)||(s.growthAmount>0&&s.growthFlow>0)||(s.finishEnabled!==false&&((proceduralWarpMoves(s))||(s.finishGlass&&s.finishGlassMix>0&&s.finishGlassMotion>0)))||(s.finishEnabled!==false&&s.finishGlitch&&s.finishGlitchAnimate&&s.finishGlitchMix>0&&s.finishGlitchCoverage>0&&(s.finishGlitchAmount>0||s.finishGlitchSplit>0))||(s.finishEnabled!==false&&s.finishGlyph&&s.finishGlyphMix>0&&s.finishGlyphVariation>0)|| Object.values(s.motions||{}).some(t=>t.enabled)||s.lights.some(l=>l.orbit?.enabled||l.pulse?.enabled)||!!s.environmentRotate||(s.filmFlow||0)>0||(s.filmSwirl||0)>0;}
import {growing} from './growth-model.js?v=8ebd98b0900c';
export function hasMotion(s){
 if(growing(s)&&s.bioFlow>0)return true;
 if(s.ultra?.enabled&&(s.ultra.mix>0&&s.ultra.freeze==null||Object.values(s.ultra.motions||{}).some(hasMotionPoints)))return true;
 if(s.finishEnabled!==false&&imageGraphAnimates(s.imageGraph))return true;
 if(nativeMotion(s)||movingVolume(s))return true;
 const routed=applyParameterRoutes(s);
 return routed!==s&&(nativeMotion(routed)||movingVolume(routed));
}
function movingVolume(s){
 if(!(s.pVolumeContinuity>0)||(s.pVolumeDensity??1)===0)return false;
 // Smoke advection uses scene time, independently of the grain transport.
 if(s.pVolumeSmoke>0)return true;
 return s.grainMotion!==false&&((s.pTravel??PARTICLE_DEFAULTS.pTravel)>0||
  Math.abs(s.pVortex??PARTICLE_DEFAULTS.pVortex)>0||s.pVolumeFilaments*(s.pSignal??PARTICLE_DEFAULTS.pSignal)>0);
}
function hue(hex,angle){let [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=d?(max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)/6:0;h=(h+angle/360+1)%1;const sat=max?d/max:0,x=h*6,j=Math.floor(x),f=x-j,p=max*(1-sat),q=max*(1-f*sat),t=max*(1-(1-f)*sat);const c=[[max,t,p],[q,max,p],[p,max,t],[p,q,max],[t,p,max],[max,p,q]][j%6];return '#'+c.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');}
const clamp=(key,value)=>META[key]?Math.max(META[key][1],Math.min(META[key][2],value)):value;
export function similar(s,seed,count=8,strength=.7){const r=random(seed),profiles=[[1,.4,.45],[.45,1,.45],[.5,.45,1],[.9,.9,.5],[.6,.9,.9],[1,.5,.9],[.7,1,.6],[1,1,1]],amount=Math.max(0,Math.min(1,strength));return Array.from({length:count},(_,i)=>{
 const v=structuredClone(s),delta=()=>r()*2-1,[shape,color,light]=profiles[i%profiles.length];
 if(amount===0)return v;
 for(const [k,a] of [['stretchX',.2],['stretchY',.2],['deform',.15],['asymmetry',.13],['twist',.5],['rotateX',25],['rotateY',25]])v[k]=clamp(k,(v[k]||0)+delta()*a*shape*amount);
 for(const [k,a] of [['metal',.22],['transparency',.16],['roughness',.2],['iridescence',.28],['coat',.16],['filmThickness',170],['gradientAngle',35],['gradientScale',.35],['gradientOffset',.18],['colorWavePhase',.2]])v[k]=clamp(k,(v[k]??EXTRA_BASE[k]??0)+delta()*a*color*amount);
 if(v.petalAmount>0){for(const [k,a] of [['petalOpen',.28],['petalCurl',.35],['petalLength',.3],['petalWidth',.065],['petalInflate',.25],['petalSharp',.22],['petalCoverage',.18],['petalBlend',.15],['petalRoot',.15],['petalRandom',.12],['petalGrowth',.14],['petalWander',.2],['petalCoil',.23],['petalReentry',.2],['petalKnots',.18],['petalRidges',.18],['petalDisorder',.18]])v[k]=clamp(k,(v[k]??EXTRA_BASE[k]??0)+delta()*a*shape*amount);v.petalCount=clamp('petalCount',Math.round(v.petalCount+delta()*4*shape*amount));}
 if(['textureWrinkles','textureFolds','textureWear','textureRipples'].some(k=>(v[k]||0)>0)){for(const [k,a] of [['textureDepth',.1],['textureScale',.25],['textureOrganic',.12],['textureAngle',25],['textureWrinkles',.12],['textureFolds',.12],['textureWear',.12],['textureRipples',.12]])v[k]=clamp(k,(v[k]??EXTRA_BASE[k])+delta()*a*color*amount);}
 v.environmentAngle=clamp('environmentAngle',(v.environmentAngle||0)+delta()*95*light*amount);
 const angle=(i%2?-1:1)*(25+r()*45)*color*amount;v.palette=v.palette.map(c=>hue(c,angle));for(const k of ['internalColor','sssColor'])if(v[k])v[k]=hue(v[k],angle);
 v.lights=v.lights.map(l=>({...l,x:Math.max(-5,Math.min(5,l.x+delta()*.5*light*amount)),y:Math.max(-5,Math.min(5,l.y+delta()*.5*light*amount)),z:Math.max(-5,Math.min(5,l.z+delta()*.4*light*amount)),power:Math.max(.1,Math.min(6,l.power*(1+delta()*.4*light*amount)))}));v.seed=(s.seed+Math.round(delta()*70*amount))>>>0;return v;
});}
export const SCULPT_EXAMPLES=[
 {name:'Rosetta',values:{petalOpen:.66,petalWidth:.3,petalLength:.8,petalInflate:.95,petalCurl:.05}},
 {name:'Riccio',values:{petalCoverage:1,petalSharp:.86,petalWidth:.13,petalLength:.72,petalCount:18,petalRows:7,petalBlend:.78,petalRoot:.55,petalRandom:.22,petalCurl:.18}},
 {name:'Borchie',values:{petalCoverage:1,petalSharp:.9,petalWidth:.22,petalLength:.32,petalCount:14,petalRows:6,petalBlend:.85,petalRoot:.65,petalRandom:.16,petalCurl:.08}},
 {name:'Aghi',values:{petalCoverage:1,petalSharp:1,petalWidth:.05,petalLength:.95,petalCount:18,petalRows:7,petalBlend:.72,petalRoot:.45,petalRandom:.25,petalCurl:.22}},
 {name:'Radici',values:{petalCoverage:1,petalCount:8,petalRows:3,petalLength:1.15,petalWidth:.14,petalSharp:.6,petalBlend:.75,petalRoot:.25,petalRandom:.45,petalWander:.55,petalCoil:.18,petalReentry:.35,petalKnots:.5,petalRidges:.4,petalDisorder:.7}},
 {name:'Corde',values:{petalCoverage:1,petalCount:8,petalRows:3,petalLength:1.4,petalWidth:.105,petalSharp:.12,petalBlend:.6,petalRoot:.12,petalRandom:.2,petalWander:.35,petalCoil:.7,petalReentry:.25,petalKnots:.1,petalRidges:.3,petalDisorder:.6}},
 {name:'Rigonfiamenti',values:{petalCoverage:1,petalCount:10,petalRows:4,petalLength:.3,petalWidth:.24,petalSharp:0,petalBlend:.8,petalRoot:.3,petalGrowth:.45,petalWander:.1,petalKnots:.25,petalDisorder:.65}},
 {name:'Radici intrecciate',values:{petalCoverage:1,petalCount:8,petalRows:3,petalLength:1.3,petalWidth:.12,petalSharp:.22,petalBlend:.75,petalRoot:.15,petalWander:.55,petalCoil:.55,petalReentry:.95,petalKnots:.25,petalDisorder:.8}}
];
export function sculpt(s,index){upgrade(s);const base=preset(1);for(const k of GROUPS.shape)s[k]=base[k];Object.assign(s,{petalAmount:1,rotateX:35,rotateY:0,rotateZ:0,...SCULPT_EXAMPLES[index].values});for(const k of SHAPE_TRACKS)s.motions[k].enabled=false;return s;}
export function bloomExample(){const s=newCreation();material(s,18);sculpt(s,0);Object.assign(s,{stemAmount:.68,stemBend:.18,scale:.85,positionY:.55,sssColor:'#ffffff',subsurface:.12,petalOpen:.62,petalCurl:.08,petalWidth:.32,petalInflate:1,rotateX:38,palette:['#173bd2','#fb3266','#82aa4d','#ede5be','#0a1226'],colorWaveAmount:1,colorWaveHeight:.7,colorWaveRadius:.75,colorWaveSwirl:.3,colorWaveBands:1.15,colorWaveWarp:.35,bgMode:'studio',background:'#d0dbea',background2:'#929ba7',grounding:0});motionPreset(s,'bloom');s.motions.colorWavePhase={...s.motions.colorWavePhase,enabled:true,mode:'cycle',cycles:1,direction:1,phase:0};s.environmentPower=.7;s.lights.forEach((l,i)=>Object.assign(l,{visible:false,color:i?'#cadbff':'#ffffff',power:i?.7:1.7}));return s;}
export function lightRig(s,index){upgrade(s);s.lights=LIGHT_RIGS[index].lights.map((v,i)=>({...newLight(i+1),x:0,y:0,z:2,length:v.size||.9,...v}));return s;}
// Generate independent, compatible ingredients rather than cycling complete presets.
// Family recipes constrain silhouette and optical cost; every recipe has continuous
// geometry, material, colour and lighting variation, all driven by this seed.
function surpriseColor(h,s,v){const sector=((h%360)+360)%360/60,i=Math.floor(sector),f=sector-i,p=v*(1-s),q=v*(1-s*f),t=v*(1-s*(1-f));return '#'+[[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('');}
function surprisePalette(r){
 const n=2+Math.floor(r()*5),offset=r()*360;
 if(r()<.45){const source=MOODS[Math.floor(r()*MOODS.length)].colors,shift=r()*100-50;return Array.from({length:n},(_,i)=>hue(source[Math.floor(i*source.length/n)%source.length],shift+(i-(n-1)/2)*5));}
 const spread=[28,65,155,210][Math.floor(r()*4)],sat=.42+r()*.45;
 return Array.from({length:n},(_,i)=>surpriseColor(offset+spread*(i/Math.max(1,n-1)-.5),i===n-1?sat*.36:sat,.64+r()*.34));
}
export function surprise(seed){
 const r=random(seed),range=(a,b)=>a+r()*(b-a),integer=(a,b)=>Math.floor(range(a,b+1)),pick=items=>items[integer(0,items.length-1)],signed=a=>range(-a,a),s=newCreation();
 const form=integer(0,13),complex=form>=8;
 // Keep refractive multi-interface roots less frequent; all surfaces remain editable.
 const materials=complex?[4,5,8,9,10,11,12,13,14,15,17,18]:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18];
 const m=pick(materials);material(s,m);s.seed=seed>>>0;
 Object.assign(s,{background:'#000000',bgMode:'solid',grain:0,glow:0,edge:0,grounding:0,scale:range(.79,.95),rotateX:signed(24),rotateY:signed(30),rotateZ:signed(25)});
 if(form===0)Object.assign(s,{stretchX:range(.82,1.16),stretchY:range(.88,1.21),volume:range(.82,1.12),taper:signed(.1)});
 if(form===1)Object.assign(s,{taper:range(.24,.61),stretchY:range(1.12,1.46),stretchX:range(.72,.94),bendX:signed(.19),asymmetry:signed(.12),scale:range(.72,.85)});
 if(form===2)Object.assign(s,{deform:range(.18,.46),twist:signed(1.15),asymmetry:signed(.22),stretchX:range(.86,1.2),stretchY:range(.78,1.12),waves:range(.015,.085),waveScale:range(2,5)});
 if(form===3)Object.assign(s,{roundness:range(.4,.96),volume:range(.47,.85),stretchX:range(1.02,1.34),stretchY:range(.76,1.12),deform:range(.015,.11),rotateX:range(-30,35),rotateY:range(-40,40)});
 if(form===4)Object.assign(s,{hole:range(.35,.62),holeAspect:range(.77,1.35),holeX:signed(.12),holeY:signed(.12),volume:range(.3,.65),deform:range(.01,.09),stretchX:range(.87,1.18),rotateX:range(10,35),rotateY:signed(23)});
 if(form===5)Object.assign(s,{cut:range(.76,1.02),cutX:range(.42,.66),cutY:signed(.19),cutAspect:range(.82,1.2),volume:range(.34,.67),rotateX:signed(14),rotateY:signed(16),rotateZ:signed(100),rimRound:range(.015,.075)});
 if(form===6)Object.assign(s,{lobeAmount:range(.13,.32),lobes:integer(3,8),volume:range(.48,.92),twist:signed(.8),pinch:range(0,.14),deform:range(.015,.12),rotateX:range(-25,25)});
 if(form===7)Object.assign(s,{volume:range(.17,.36),stretchX:range(1.05,1.44),stretchY:range(.74,1.12),deform:range(.22,.47),twist:signed(.7),asymmetry:signed(.21),bendX:signed(.22),rotateX:signed(18),rotateY:signed(18)});
 if(form>=8){
  Object.assign(s,{petalAmount:1,petalBlend:range(.58,.86),petalRoot:range(.13,.38),petalRandom:range(.15,.48),petalPhase:range(0,360),rotateX:range(15,45),scale:range(.65,.8)});
  if(form===8)Object.assign(s,{petalCount:integer(6,15),petalCoverage:range(0,.2),petalOpen:range(.35,.88),petalCurl:signed(.38),petalLength:range(.58,1.08),petalWidth:range(.18,.34),petalInflate:range(.4,.95),petalSharp:range(0,.35)});
  if(form===9)Object.assign(s,{petalCount:integer(8,13),petalRows:integer(3,5),petalCoverage:1,petalLength:range(.36,.76),petalWidth:range(.08,.19),petalSharp:range(.68,.96),petalCurl:signed(.25),petalInflate:range(.2,.6)});
  if(form>=10)Object.assign(s,{petalCoverage:1,petalCount:integer(5,9),petalRows:integer(2,3),petalDisorder:range(.36,.85),petalWander:range(.15,.6),petalRidges:range(.05,.45)});
  if(form===10)Object.assign(s,{petalLength:range(.64,1.28),petalWidth:range(.11,.19),petalSharp:range(.22,.65),petalCoil:signed(.4),petalReentry:range(.05,.65),petalKnots:range(.23,.67)});
  if(form===11)Object.assign(s,{petalLength:range(.92,1.5),petalWidth:range(.09,.15),petalSharp:range(.02,.3),petalCoil:range(.43,.86)*(r()<.5?-1:1),petalReentry:range(.1,.7),petalKnots:range(0,.22)});
  if(form===12)Object.assign(s,{petalGrowth:range(.45,.8),petalLength:range(.2,.4),petalWidth:range(.2,.33),petalSharp:range(0,.22),petalBlend:range(.72,.94),petalWander:range(0,.2),petalKnots:range(.05,.4),scale:range(.86,1.05)});
  if(form===13)Object.assign(s,{petalLength:range(.83,1.39),petalWidth:range(.1,.18),petalSharp:range(.12,.4),petalCoil:range(.25,.65)*(r()<.5?-1:1),petalReentry:range(.72,1),petalKnots:range(.15,.48)});
 }
 s.palette=surprisePalette(r);Object.assign(s,{gradientAngle:range(-180,180),gradientOffset:r(),gradientScale:range(.58,1.8),colorSoftness:range(.48,.99)});
 if(r()<.4)Object.assign(s,{colorWaveAmount:range(.3,.85),colorWaveHeight:signed(1.4),colorWaveRadius:signed(1.1),colorWaveSwirl:signed(.7),colorWaveBands:range(.55,1.9),colorWaveWarp:range(.1,.55),colorWavePhase:r()});
 s.internalColor=pick(s.palette);s.sssColor=hue(s.internalColor,signed(18));
 for(const [k,a] of [['roughness',.07],['coat',.17],['iridescence',.18],['subsurface',.12]])s[k]=clamp(k,s[k]+signed(a));
 s.coatRoughness=range(.025,.2);s.iridShift=r();s.filmThickness=range(170,820);s.iridScale=range(.7,2.4);
 if(s.metal>.7){s.metal=range(.78,1);s.anisotropy=r()<.4?range(.18,.78):0;s.anisotropyAngle=range(-180,180);}
 if(m===0){s.roughness=range(0,.025);s.subsurface=0;s.coat=0;s.transparency=1;}
 if(m===1||m===2||m===3||m===6){s.roughness=range(0,.065);s.transparency=range(.91,1);s.tintStrength=range(.01,.12);s.subsurface=0;}
 if(m===13||m===14||m===18){s.transparency=0;s.coat=m===14?0:range(.14,.88);}
 if(m===7||m===8||m===10||m===17||m===18)s.sssRadius=range(.36,1.05);
 // Generating new geometry does not silently enable animations or bright floor rings.
 s.environment=pick(['studio','sunset','neon','sky','aquarium','aurora','city']);s.environmentAngle=range(-180,180);s.environmentPower=range(.78,1.35);
 s.lights=Array.from({length:r()<.32?3:2},(_,i)=>{
  const l=newLight(i+1),angle=range(.55,1.3)*(i%2?-1:1),radius=range(2.5,3.8);
  return {...l,visible:false,type:pick(i===0?['diffuser','circle','bar','ring']:['bar','circle','ring','spot','grid']),x:Math.sin(angle)*radius,y:i===0?range(.8,2.6):range(-.7,1.5),z:i===0?range(1.8,3.2):range(-2.2,2.8),size:range(.38,1.25),length:range(.55,1.6),roll:range(-100,100),softness:range(.12,.55),power:i===0?range(1.15,2.15):range(.6,1.35),color:i===0?'#f4f6ff':pick(s.palette),cone:range(28,65),grid:integer(3,7)};
 });
 if(s.subsurface>.4&&r()<.3)s.lights.push({...newLight(s.lights.length+1),type:'orb',x:signed(.22),y:signed(.25),z:0,size:.1,length:.1,power:range(.8,1.8),color:s.sssColor,visible:false});
 return s;
}
import {normalizeStrokes} from './spatial-deformation.js?v=8ebd98b0900c';
// A library gesture writes ordinary editable automation, never a second
// scene. Preserve the seed, bindings, camera, lights, locks and authored lanes.
export function evolutionTracks(scene,target){
 const occupied=new Set(scene.controlLocks||[]);
 for(const route of scene.parameterRoutes||[])if(route.enabled!==false)occupied.add(route.target);
 const tracks={};
 for(const [key,track] of Object.entries(scene.motions||{})){
  if(track.enabled||occupied.has(key)||!META[key])continue;
  if(/^(finish|position|rotate|scale$|focus|exposure|saturation|light|bg|environment|pVolumeDolly)/.test(key))continue;
  const [,low,high,step]=META[key];
  if(step>=1&&high-low<32)continue;
  const from=key==='sceneGrains'?grainMix(scene):scene[key];
  let to=key==='sceneGrains'?grainMix(target):target[key];
  // Retain a shape to sample even when the target has no visible carrier.
  if(key==='bioSupport'&&surfaceWebStrength(target)>.001&&grainMix(target)>0&&target.pCount<scene.pCount){
   // Fade the carrier to match coverage, keeping the original sample identities.
   to*=Math.sqrt(target.pCount/Math.max(1,scene.pCount));
  }
  if(key==='bioSupport'&&botanicalActive(target)&&target.pOpacity===0&&grainMix(target)===1)to=0;
  if(!Number.isFinite(from)||!Number.isFinite(to))continue;
  const offset=Math.min(high,Math.max(low,to))-from;
  if(Math.abs(offset)<Math.max(.000001,(step||0)*.49))continue;
  // Roots arrive before branches. Optical changes linger past the crest.
  const delay=/^(bot(Leaf|Flower)|bioCubes|bioTrails|structWeaveCup|filBranch)/.test(key)?.14:
   /^(structWeave|botBranch|pVolume|bio|cell)/.test(key)?.065:0;
  const points=[{at:0,offset:0,shape:'smooth'}];
  if(delay)points.push({at:delay,offset:0,shape:'smooth'});
  points.push({at:.50+delay*.52,offset,shape:'smooth'},{at:.65+delay*.36,offset,shape:'smooth'});
  tracks[key]={...track,enabled:true,mode:'points',clock:'loop',cycles:1,phase:0,direction:1,points};
 }
 return tracks;
}
export function normalizeCreation(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Il file non contiene una creazione Prisma.');
 const s=preset(0);
 if(raw.ultra?.config?.rule?.length===120){
  s.ultra=colonyDefaults(structuredClone(raw.ultra));s.ultra.contain=Math.max(0,Math.min(1,Number(s.ultra.contain)||0));
  // Timeline keys of Fluoddity obey the rules of every saved curve.
  const keys=s.ultra.motions;delete s.ultra.motions;
  for(const e of ULTRA_PARAMS){
   const k=e.ultra.at(-1),t=keys?.[k],points=normalizeMotionPoints(t?.points,[e.name,e.min,e.max]);
   if(points.length>1)(s.ultra.motions??={})[k]={enabled:t.enabled===true,mode:'points',clock:'loop',points};
  }
  if(!raw.ultra.integrated){
   const u=s.ultra;u.integrated=1;u.rtx=false;
   raw={...raw,...(u.enabled&&u.mix>0?{pCount:u.n||raw.pCount,sceneGrains:1}:{}),
    ...(u.enabled&&u.mode==='volume'?{pVolumeContinuity:1,pVolumeSource:2}:{}),
    ...(u.enabled&&u.mode==='curves'?{pTrailLength:.27,pTrailOpacity:.82,pTrailCount:Math.min(60000,u.n||12000)}:{})};
  }
 }
 if(raw.fieldStrokes?.length)s.fieldStrokes=normalizeStrokes(raw.fieldStrokes);s.playground=normalizePlayground(raw.playground);s.layerMemory={};for(const key of ['pLinks','pTrailCount','pLiving'])if(Number.isFinite(raw.layerMemory?.[key]))s.layerMemory[key]=Math.max(0,Math.min(key==='pLinks'?1:key==='pLiving'?4:60000,raw.layerMemory[key]));s.controlLocks=Array.isArray(raw.controlLocks)?[...new Set(raw.controlLocks.map(k=>({pLargeSize:'pSizeRatio',pLinkNodeSize:'pNodeRatio'}[k]||k)).filter(k=>typeof k==='string'&&(META[k]||PARTICLE_META[k]||k==='ultra.enabled'||ULTRA_PARAMS.some(e=>e.path===k))))].slice(0,1000):[];s.audioClip=normalizeAudioClip(raw.audioClip);s.audioReactive=normalizeAudio(raw.audioReactive,raw.engine);s.bodyTracking=normalizeBodyTracking(raw.bodyTracking,raw.engine);s.forcePoints=normalizeForcePoints(raw.forcePoints);s.forcePaths=normalizeForcePaths(raw.forcePaths);s.keepMotionSpeed=raw.keepMotionSpeed!==false;s.motionPeriod=Number.isFinite(raw.motionPeriod)&&raw.motionPeriod>0?Math.max(2,Math.min(300,raw.motionPeriod)):0;s.perfectLoop=raw.perfectLoop!==false;for(const [k,meta] of Object.entries(META)){if(Number.isFinite(raw[k]))s[k]=clamp(k,raw[k]);}
 for(const k of ['finishGlitchAttack','finishGlitchRelease'])if(!Number.isFinite(raw[k]))s[k]=Number.isFinite(raw.finishGlitchSoftness)?Math.max(0,Math.min(1,raw.finishGlitchSoftness)):.35;
 for(const k of ['background','background2','internalColor','sssColor','filTintColor','botPetalTintColor','finishGlyphColor','finishEdgeColor','finishScanColor'])if(typeof raw[k]==='string'&&/^#[0-9a-f]{6}$/i.test(raw[k]))s[k]=raw[k];
 s.finishPaletteColors=normalizeFinishPalette(raw.finishPaletteColors);
 // Preserve the density field of older projects that already use or animate smoke.
 const usesLegacyVolume=raw.volumeSourceVersion===0||raw.pVolumeContinuity>0||raw.motions?.pVolumeContinuity?.enabled;
 s.volumeSourceVersion=raw.volumeSourceVersion===1||!usesLegacyVolume?1:0;
 // Older woven projects tied the coat of growing nodules to their surface texture.
 migrateFiberMaterial(s,raw);
 if(Array.isArray(raw.palette)&&raw.palette.length&&raw.palette.every(c=>/^#[0-9a-f]{6}$/i.test(c)))s.palette=raw.palette.slice(0,12);
 if(['solid','gradient','transparent','studio'].includes(raw.bgMode))s.bgMode=raw.bgMode;
 Object.assign(s,{...MODERN_BASE,renderVersion:raw.renderVersion>=2?2:1});
 for(const k of Object.keys(MODERN_BASE))if(typeof raw[k]===typeof MODERN_BASE[k]&&k!=='renderVersion')s[k]=typeof raw[k]==='number'&&META[k]?clamp(k,raw[k]):raw[k];
 if(!['studio','sunset','neon','sky','aquarium','aurora','city'].includes(s.environment))s.environment='studio';
 if(MATERIAL_STYLES.some(m=>m.name===raw.materialName))s.materialName=raw.materialName;
 for(const k of ['dynObstacle','dynFloor','growthAge','growthCycles','growthSeed','flowWarpCycles','botShoots','botBranchDepth','botPetalCount'])s[k]=Math.round(s[k]);s.baseForm=Math.round(s.baseForm||0);s.renderVersion=raw.renderVersion>=2?2:1;s.thinShell=Math.max(0,Math.min(1,Number(raw.thinShell)||0));s.seed=Number(raw.seed)>>>0;s.engine=raw.engine==='particles'?'particles':'solid';s.particleVersion=PARTICLE_VERSION;for(const [key,meta]of Object.entries(PARTICLE_META))if(meta[3]>=1)s[key]=Math.round(s[key]);if(s.pDirection!==-1)s.pDirection=1;
 migrateGrainSizes(s,raw);
 if(Array.isArray(raw.lights)){
  const lamps=raw.lights.slice(0,8).filter(l=>l&&typeof l==='object');
  const reserved=new Set(lamps.map(l=>l.id).filter(id=>Number.isSafeInteger(id)&&id>0&&id<=1000000)),used=new Set();
  let next=1;
  s.lights=lamps.map(l=>{
   let id=l.id;
   if(!reserved.has(id)||used.has(id)){
    while(reserved.has(next)||used.has(next))next++;
    id=next++;
   }
   used.add(id);
   const v=newLight(id);
   const name=cleanLightName(l.name);
   if(name)v.name=name;
   for(const k of ['x','y','z'])if(Number.isFinite(l[k]))v[k]=Math.max(-5,Math.min(5,l[k]));
   for(const k of ['power','size','length','roll','softness','cone','grid'])if(Number.isFinite(l[k]))v[k]=Math.max(k==='roll'?-180:0,Math.min(k==='power'?6:k==='roll'?180:k==='cone'?85:k==='grid'?12:3,l[k]));
   if(Number.isFinite(l.range))v.range=Math.max(0,Math.min(8,l.range));
   if(/^#[0-9a-f]{6}$/i.test(l.color))v.color=l.color;
   if(['circle','bar','spot','diffuser','grid','ring','orb'].includes(l.type))v.type=l.type;
   v.enabled=l.enabled!==false;v.visible=l.visible===true;
   for(const key of ['orbit','pulse'])if(l[key])v[key]=safeTrack(v[key],l[key],motionParameterRange(key,META),s.keepMotionSpeed);
   return v;
  });
  if(s.pShadowLight>=0&&!used.has(s.pShadowLight))s.pShadowLight=-1;
 }
 for(const k of Object.keys(s.motions))if(raw.motions?.[k]){
  s.motions[k]=safeTrack(s.motions[k],raw.motions[k],META[k],s.keepMotionSpeed);
 }
 const [stem,...organs]=BOTANICAL_GROWTH_KEYS;
 if(!organs.some(key=>Object.hasOwn(raw,key)||Object.hasOwn(raw.motions??{},key))){
  // Projects saved with one growth control retain its value and authored curve.
  for(const organ of organs){
   s[organ]=s[stem];
   if(raw.motions?.[stem])s.motions[organ]=structuredClone(s.motions[stem]);
  }
 }
 restoreNacre(s,raw);
 for(const k of ['internalColor','sssColor'])if(!/^#[0-9a-f]{6}$/i.test(s[k]||''))s[k]=k==='internalColor'?'#e6f5ff':'#ffc49b';
 for(const k of ['photoAll','gammaLuma','environmentRotate'])s[k]=raw[k]===true;
 for(const k of ['finishEnabled','finishTone'])s[k]=raw[k]!==false;
 for(const k of ['finishPalette','finishGlitchFlash','finishScan','finishScanSource','finishScanAnimate','finishRgb','finishMosaic','finishGlyph','finishGlitch','finishEdge','finishEdgeSource','finishEdgeOnly','finishWarp','finishGlass','finishFeedback','finishPrintOnly'])s[k]=raw[k]===true;
 if(raw.finishFeedbackLumen>0&&!Object.hasOwn(raw,'finishPrintLife'))s.finishPrintLife=0;
 for(const k of ['finishScanOnly','finishRegionScan','finishGlitchAnimate','finishRegionEdge','finishRegionGlitch','finishRegionWarp','finishRegionGlass'])s[k]=raw[k]!==false;for(const k of ['finishGlitchCycles','finishGlitchSeed'])s[k]=Math.round(s[k]);
 for(const k of ['finishScanCycles','finishGlyphFont','finishGlyphSet','finishGlyphSeed','finishGlitchShape','finishWarpLayers','finishWarpCycles','finishWarpSeed','finishWarpChannelX','finishWarpChannelY','finishGlassShape','finishGlassCycles'])s[k]=Math.round(s[k]);s.finishGlyphChars=typeof raw.finishGlyphChars==='string'?Array.from(raw.finishGlyphChars.replace(/[\x00-\x1f\x7f]/g,'')).slice(0,64).join('')||' .:-=+*#%@':' .:-=+*#%@';
 s.finishOrder=normalizeFinishOrder(raw.finishOrder);s.finishGlyphStyle=Math.round(s.finishGlyphStyle);s.finishGlyphCycles=Math.round(s.finishGlyphCycles);s.finishGlyphSource=raw.finishGlyphSource!==false;s.finishRegionGlyph=raw.finishRegionGlyph!==false;s.finishCompare=false;s.finishRegions=normalizeFinishRegions(raw.finishRegions);s.finishBrushStrokes=normalizeBrushStrokes(raw.finishBrushStrokes);s.finishRegionMosaic=raw.finishRegionMosaic!==false;for(const k of ['finishRegionsEnabled','finishRegionRgb','finishRegionInvert'])s[k]=raw[k]===true;
 // Existing v33 veil creations gain the editable source bridge on reopen.
 if(s.pLiving===4&&raw.pVeilFromForm===undefined){s.pVeilFromForm=1;s.pVeilMorph=1;s.pVeilSourceKind=0;s.pVeilMemory=0;}
 // The old bridge used a renderer selector to store the source alongside its morph.
 // Earlier standalone files without layered bodies keep their original archive migration.
 if(s.pLiving===4&&(Number.isFinite(raw.sceneGrains)||raw.veilProjectionVersion===1)){
  s.veilAmount=s.pVeilFromForm?s.pVeilMorph:1;
  s.pLiving=s.pVeilSourceKind===4?0:s.pVeilSourceKind;
  s.engine=s.pVeilSourceKind>0?'particles':'solid';
  s.grainSource=s.pVeilSourceKind>0?'cloud':'body';
  if(s.motions.pVeilMorph.enabled)s.motions.veilAmount={...s.motions.pVeilMorph};
  s.motions.pVeilMorph.enabled=false;
 }
 s.fieldPattern=Math.round(s.fieldPattern);s.fieldSeed=Math.round(s.fieldSeed);
 for(const [k,m] of Object.entries(STRUCTURE_META))if(m[3]>=1)s[k]=Math.round(s[k]);
 for(const meta of [CELLULAR_META,FRACTAL_META])for(const [k,m] of Object.entries(meta))if(m[3]===1)s[k]=Math.round(s[k]);
 if(raw.structureOriginal&&typeof raw.structureOriginal==='object'&&!Array.isArray(raw.structureOriginal)){s.structureOriginal=structuredClone(raw.structureOriginal);delete s.structureOriginal.structureOriginal;}
 if(raw.pBundleAmount===undefined)s.pBundleAmount=raw.pLiving===1?1:0;
 if(!s.structureOriginal&&(s.engine==='solid'&&s.pLiving>0||s.pLiving===4)){s.structureOriginal=structuredClone(raw);delete s.structureOriginal.structureOriginal;}
 if(Number.isFinite(raw.fullness)&&!Number.isFinite(raw.hollow)&&!Number.isFinite(raw.wallThickness)){
  syncMaterialControl(s,'fullness');
  if(!Number.isFinite(raw.thinShell))s.thinShell=1-Math.min(1,s.fullness/.09);
 }
 else if(!Number.isFinite(raw.fullness))syncMaterialControl(s,'wallThickness');
 if(Number.isFinite(raw.thinFilm)&&!Number.isFinite(raw.pFilm))syncMaterialControl(s,'thinFilm');
 normalizeBodyLayers(s,raw);integrateStructure(s);if(s.dynAmount>0)upgrade(s);
 s.parameterRoutes=normalizeRoutes(raw.parameterRoutes);
 s.imageGraph=normalizeImageGraph(raw.imageGraph);
 s.animateRotation=['rotateX','rotateY','rotateZ'].some(k=>s.motions[k].enabled);
 s.animateShape=SHAPE_TRACKS.some(k=>s.motions[k].enabled);
 s.animateColor=s.motions.gradientOffset.enabled||s.motions.colorWavePhase.enabled;s.animateLight=s.lights.some(l=>l.orbit.enabled);
 return s;
}
function safeTrack(base,raw,pointRange=null,legacyCadence=true){const t={...base,enabled:raw.enabled===true};for(const k of ['pace','pacePhase','hold'])if(Number.isFinite(raw[k]))t[k]=Math.max(0,Math.min(k==='pace'?.95:k==='hold'?.8:360,raw[k]));for(const k of ['amplitude','cycles','phase'])if(Number.isFinite(raw[k]))t[k]=Math.max(0,Math.min(k==='amplitude'?360:k==='cycles'?8:360,raw[k]));t.cycles=Math.max(.1,t.cycles);t.direction=raw.direction===-1?-1:1;if(['sine','soft','triangle'].includes(raw.curve))t.curve=raw.curve;if(['wave','cycle'].includes(raw.mode))t.mode=raw.mode;if(['x','y','z'].includes(raw.axis))t.axis=raw.axis;
 const points=normalizeMotionPoints(raw.points,pointRange);
 if(raw.inTimeline===true)t.inTimeline=true;
 if(points.length>1){t.points=points;if(raw.mode==='points')t.mode='points';}
 t.clock=raw.clock==='motion'||raw.clock!=='loop'&&t.mode==='points'&&legacyCadence?'motion':'loop';
 return t;
}

// Scoped variations never switch renderer or revive unrelated controls from a stale anchor.
export function varyCreation(source,seed,amount=.45,scope='all',locks={}){
 if(amount<=0)return structuredClone(source);
 const varyGrains=hasGrainLayer(source)||source.grainSource==='cloud'||source.pLiving>0;
 let out=randomize(source,seed,amount,scope,locks);
 if(varyGrains){const p=varyParticles(source,seed,amount,scope);for(const k of Object.keys(PARTICLE_META))out[k]=p[k];}
 const allowed=g=>!locks[g]&&(scope==='all'||scope===g);
 if(allowed('shape')){const target=surprise(seed);for(const k of GROUPS.shape){if(Object.hasOwn(PARTICLE_META,k))continue;if(typeof source[k]==='number'&&typeof target[k]==='number'){const m=META[k];out[k]=source[k]+(target[k]-source[k])*amount;if(m?.[3]>=1)out[k]=Math.round(out[k]);}}}
 if((allowed('motion')||scope==='sceneMotion')&&!locks.motion){
  const r=random(seed^0x72963),keys=scope==='sceneMotion'?['rotateX','rotateY','rotateZ','positionX','positionY','scale']:Object.keys(TRACK_META).filter(k=>(varyGrains||!k.startsWith('pCell'))&&(!k.startsWith('petal')&&!k.startsWith('struct')&&!k.startsWith('fil')&&!k.startsWith('loop')||source[k]>0||source.motions[k]?.enabled));
  out.motions=structuredClone(source.motions);
  const active=keys.filter(k=>source.motions[k]?.enabled),chosen=active.length?active:keys.filter(k=>['rotateY','positionY','scale'].includes(k));
  for(const k of chosen){const t=out.motions[k],m=TRACK_META[k];if(!t||!m)continue;if(hasMotionPoints(t)){const factor=1+(r()-.5)*amount;t.points=t.points.map(point=>({...point,offset:point.offset*factor}));continue;}t.enabled=true;t.amplitude=Math.max(m[1],Math.min(m[2],t.amplitude+(m[2]*(.08+r()*.3)-t.amplitude)*amount));t.cycles=1+Math.floor(r()*3);t.phase=Math.round(r()*360);t.direction=r()<.5?-1:1;t.curve=['sine','soft','triangle'][Math.floor(r()*3)];}
  if(scope==='sceneMotion'){out.environmentRotate=r()>.5;out.environmentCycles=1+Math.floor(r()*3);out.lights=structuredClone(source.lights);for(const l of out.lights)if(l.orbit?.enabled||l.pulse?.enabled){l.orbit.cycles=1+Math.floor(r()*3);l.orbit.phase=r()*360;l.pulse.cycles=1+Math.floor(r()*3);}}
 }
 for(const [g,keys]of Object.entries(GROUPS))if(!allowed(g)&&!(g==='motion'&&scope==='sceneMotion'))for(const k of keys)out[k]=structuredClone(source[k]);
 if(scope==='sceneMotion'&&!locks.motion&&!locks.light){const r=random(seed^0x144ab);out.environmentRotate=true;out.environmentCycles=1+Math.floor(r()*3);out.lights=structuredClone(source.lights);for(const l of out.lights){if(l.orbit?.enabled){l.orbit.cycles=1+Math.floor(r()*3);l.orbit.phase=r()*360;}if(l.pulse?.enabled){l.pulse.cycles=1+Math.floor(r()*3);l.pulse.phase=r()*360;}}}
 if(!allowed('shape'))out.seed=source.seed;
 out.engine=source.engine;out.renderVersion=source.renderVersion;out.pLiving=source.pLiving;out.pVeilFromForm=source.pVeilFromForm;out.pVeilSourceKind=source.pVeilSourceKind;
 return normalizeCreation(out);
}
