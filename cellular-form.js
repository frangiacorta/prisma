const TAU=Math.PI*2;
const BUBBLE_MAX=32;
const SPINE_MAX=12;
const GOLDEN_ANGLE=Math.PI*(3-Math.sqrt(5));

export const CELLULAR_SHAPE={
 cellMorph:['Sviluppo cellulare',0,1,.01,0],
 cellCore:['Raggio del nucleo',.35,1.25,.01,.68],
 cellBubbles:['Crescita delle cellule',0,1,.01,1],
 cellCount:['Numero di cellule',3,BUBBLE_MAX,1,26],
 cellSize:['Diametro medio delle cellule',.14,1.4,.01,.51],
 cellSizeVariation:['Variazione delle dimensioni',0,1,.01,.69],
 cellExposure:['Sporgenza delle cellule',0,1,.01,.51],
 cellMagnet:['Polarizzazione',0,1,.01,0],
 cellPull:['Trazione del campo',-1,1,.01,0],
 cellLean:['Deviazione del getto',-1,1,.01,0],
 cellStretch:['Allungamento radiale',0,1,.01,.15],
 cellSpread:['Distribuzione sulla sfera',0,1,.01,1],
 cellJoin:['Fusione alla base',0,.24,.005,.085],
 cellSpines:['Crescita delle spine',0,1,.01,1],
 cellSpineCount:['Numero di spine',1,SPINE_MAX,1,7],
 cellSpineLength:['Lunghezza delle spine',.06,2.4,.01,1.22],
 cellSpineWidth:['Larghezza alla base',.03,.55,.01,.29],
 cellSpineTaper:['Affusolamento',0,1,.01,.94],
 cellSpineBend:['Curvatura delle spine',0,1,.01,.19],
 cellSpineVariation:['Variazione delle spine',0,1,.01,.66],
 cellSeed:['Variante della distribuzione',0,9999,1,811],
};
export const CELLULAR_POSE={
 cellBreath:['Respiro delle cellule',0,1,.01,.24],
 cellFlex:['Flessione delle spine',0,1,.01,.26],
 cellBreathPhase:['Fase delle cellule',0,1,.01,0],
 cellSpinePhase:['Fase delle spine',0,1,.01,0],
};
export const CELLULAR_MATERIAL={
 cellPearl:['Intensità madreperla',0,1,.01,0],
 cellFilm:['Spessore madreperla (nm)',130,900,5,395],
 cellColorSpread:['Variazione cromatica',0,1,.01,.66],
 cellClarity:['Trasparenza delle cellule',0,1,.01,.67],
};
const parameters={...CELLULAR_SHAPE,...CELLULAR_POSE,...CELLULAR_MATERIAL};
export const CELLULAR_DEFAULTS=Object.fromEntries(Object.entries(parameters).map(([key,m])=>[key,m[4]]));
export const CELLULAR_META=Object.fromEntries(Object.entries(parameters).map(([key,m])=>[key,m.slice(0,4)]));
export const CELLULAR_FIELD_KEYS=[...Object.keys(CELLULAR_SHAPE),...Object.keys(CELLULAR_POSE)];
export const CELLULAR_TRACKS=Object.fromEntries([
 'cellSize','cellSizeVariation','cellStretch','cellSpread','cellJoin','cellBreath','cellClarity',
 'cellMorph','cellCore','cellBubbles','cellMagnet','cellPull','cellLean','cellExposure','cellSpines','cellSpineLength','cellSpineBend','cellBreathPhase','cellSpinePhase','cellPearl','cellFilm','cellColorSpread',
].map(key=>[key,[CELLULAR_META[key][0],0,...CELLULAR_META[key].slice(2)]]));
export const CELLULAR_PHASES=['cellBreathPhase','cellSpinePhase'];

export function animateCellular(s){
 const cycle={enabled:true,mode:'cycle',amplitude:1,cycles:1,phase:0,direction:1,pace:0,hold:0};
 s.cellMorph=.5;
 s.motions.cellMorph={...s.motions.cellMorph,...cycle,mode:'wave',amplitude:.5,phase:270,curve:'sine'};
 for(const key of CELLULAR_PHASES)if(!s.motions[key]?.enabled)s.motions[key]={...s.motions[key],...cycle};
 return s;
}

export function cellularMayChange(s){
 const track=s.motions?.cellMorph;
 return s.cellMorph>0||!!(track?.enabled&&(track.mode==='points'?track.points?.some(point=>point.offset>0):track.amplitude>0));
}

export function nacreStrength(s){
 const strength=s.cellPearl??0;
 return s.nacreIndependent===false?strength*(s.cellMorph||0):strength;
}

export function restoreNacre(s,raw){
 if(typeof raw.nacreIndependent==='boolean'){s.nacreIndependent=raw.nacreIndependent;return;}
 const legacyStrength=Math.max(0,Math.min(1,Number.isFinite(raw.cellPearl)?raw.cellPearl:.96));
 if(s.motions?.cellMorph?.enabled&&cellularMayChange(s)){
  s.nacreIndependent=false;
  s.cellPearl=legacyStrength;
 }else s.cellPearl=(s.cellMorph||0)*legacyStrength;
}

function hash(seed,index){
 let n=Math.imul(seed^Math.imul(index+1,0x9e3779b1),0x85ebca6b);
 n=Math.imul(n^(n>>>16),0x7feb352d);
 return ((n^(n>>>15))>>>0)/4294967296;
}
function direction(index,count,spread,seed){
 const y=(1-2*(index+.5)/count)*spread;
 const angle=index*GOLDEN_ANGLE+hash(seed,0)*TAU+(hash(seed,index+1)-.5)*.5;
 const radius=Math.sqrt(1-y*y);
 return [radius*Math.cos(angle),y,radius*Math.sin(angle)];
}
const phaseAngle=(value=0)=>(value-Math.floor(value))*TAU;
const mix=(a,b,t)=>a+(b-a)*t;
const smoothMin=(a,b,k)=>Math.min(a,b)-Math.max(k-Math.abs(a-b),0)**2/Math.max(.00001,4*k);
let cachedKey,cachedGeometry;

function cellCoreRadius(s,morph){
 const size=s.cellCore??CELLULAR_DEFAULTS.cellCore;
 return mix(1,size*(1-(s.cellMagnet||0)*(s.cellBubbles??1)*.43),morph);
}
function cellularGeometry(s){
 const key=CELLULAR_FIELD_KEYS.map(key=>s[key]??CELLULAR_DEFAULTS[key]).join('|');
 if(key===cachedKey)return cachedGeometry;
 const v={...CELLULAR_DEFAULTS,...s},seed=v.cellSeed>>>0;
 const morph=v.cellMorph,core=cellCoreRadius(v,morph);
 const growth=v.cellBubbles*morph,spineGrowth=v.cellSpines*morph;
 const cells=[],spines=[];
 let radius=core;
 if(growth>.000001){
  const count=Math.round(v.cellCount),phase=phaseAngle(v.cellBreathPhase);
  for(let i=0;i<count;i++){
   const axis=direction(i,count,v.cellSpread,seed),noise=hash(seed,i+41),offset=hash(seed,i+83);
   const rest=v.cellSize*.5*mix(1,.36+noise**1.3*1.34,v.cellSizeVariation);
   const breathing=1+v.cellBreath*.32*Math.sin(phase+i*GOLDEN_ANGLE);
   const width=rest*growth*breathing,elongation=1+v.cellStretch*(.66+offset*1.85)*growth;
   const center=core+rest*growth*(mix(-.88,.49,v.cellExposure)+(offset-.5)*.62*v.cellSizeVariation);
   if(v.cellMagnet>0){
    // Share the same field on CPU and GPU. Two pools feed a stretched
    // column. Its centre bends less than its ends, and the back lobe lags.
    const blend=v.cellMagnet,force=v.cellPull;
    const rise=Math.max(0,force),split=Math.max(0,-force),bend=v.cellLean;
    const sway=Math.sin(phase),turn=Math.cos(phase);
    const h=rise*(1.55+v.cellStretch*.86)*(.65+.62*v.cellExposure);
    const span=.64+.73*v.cellSpread,waist=rise*(1-.56*sway);
    const side=i%2?1:-1;
    const root=1-rise*(.93-.88*v.cellSpread);
    const prominence=Math.max(rise,split);
    const seat=side*(.56*root+split*(.04+.23*turn))*span;
    const tip=h*(bend*.36+.069*sway);
    let x,y,z=axis[2]*.115*span,dx=0,dy=1,size,length;
    if(i<2){
     // The pools narrow as liquid migrates into the jet.
     x=seat-.10*bend;y=-.04+(.095+.82*split)*side*bend+.075*split+.11*rise*(1+side*sway);
     dx=1;dy=-.15*side+(.46+.76*split)*bend-.84*rise*side*(.91+.26*turn);
     size=(.89+.065*side)*(1-.29*rise-.16*split+.44*side*split*sway);
     length=1.33+(.89*v.cellSpread-.28)*rise+.14*split;
    }else if(i===2){
     x=tip+.28*split*turn;y=h+.06*rise+.76*split*sway;z*=.2;
     size=.37+.58*rise+.29*split+.17*sway*rise;
     dx=1;dy=.28*bend;length=1+.26*rise*Math.max(0,sway);
    }else if(i===3||i===4){
     // Overlapping tapered segments form a liquid bridge instead of a
     // chain of discrete balls. Width and axial extension trade volume.
     const t=i===3?.28:.74;
     x=t*tip+(i===3?-.3:.3)*split+(.09+.07*sway)*rise*turn-.052*bend;
     y=h*t+split*.12*turn;z*=.25;dx=split*1.1+bend*.36+.069*sway+(1-2*t)*turn*.18;
     size=.52+.17*rise-.19*waist+.10*sway*(i===3?1:-1);
     length=1+(.325*h)/(Math.max(.09,rest*size));
    }else if(i===5||i===6){
     x=seat*(.55-.42*split)+.2*tip+side*rise*.11*sway;
     y=-.055+rise*(.38+.1*side*sway)+split*(.49*side+.26*turn);
     dx=side;dy=side*bend+.25*turn-rise*1.35+split*2;z+=.12;
     size=.37+.25*rise+.08*turn;length=1.2+.42*split+.54*rise;
    }else{
     // Meniscus, lobes and droplets share an anchor on the moving
     // column. Vary their separation continuously through pinch-off.
     const w=phase+i*GOLDEN_ANGLE+.8*bend;
     const t=offset**1.5+.12*Math.cos(w);
     const zeta=Math.min(1,Math.max(0,t));
     const lag=Math.sin(w),jet=i%4===0,bead=i%4===1;
     const radial=jet?.07+.18*lag:bead?.44+.29*lag:.039+.032*lag;
     const foot=1-zeta,head=zeta*zeta;
     const rim=.09*foot*foot+.1*head;
     x=tip*t+side*(.46*(1-rise)*(1-prominence)+span*(split*(.2+.22*t)+rise*(radial+rim)))+.06*turn*rise;
     y=h*t-.08+.055*lag+prominence*(.09*sway+.14*lag)+.97*split*lag;
     z+=.12*Math.cos(w);
     dx=side*.28+bend;dy=lag+.91;
     size=(bead?.066+.097*noise:jet?.12+.11*noise:.21+.16*noise)*(.56+.44*prominence);
     length=1+prominence*(bead?.23:jet?.93:.45);
    }
    const scale=rest*growth*breathing;
    const dirLen=Math.hypot(dx,dy,.08),dir=[dx/dirLen,dy/dirLen,.08/dirLen];
    const polar=[x,y,z];
    const c=axis.map((a,j)=>mix(a*center,polar[j]*growth,blend));
    const u=axis.map((a,j)=>mix(a,dir[j],blend)),len=Math.hypot(...u)||1;
    const W=mix(width,scale*size,blend),E=mix(elongation,length,blend);
    cells.push({axis:u.map(a=>a/len),center:c,width:W,elongation:E});
    radius=Math.max(radius,Math.hypot(...c)+W*Math.max(1,E));
    continue;
   }
   cells.push({axis,center:axis.map(n=>n*center),width,elongation});
   radius=Math.max(radius,center+width*elongation);
  }
 }
 if(spineGrowth>.000001){
  const count=Math.round(v.cellSpineCount),phase=phaseAngle(v.cellSpinePhase),spineSeed=seed^0x1ae9a31;
  for(let i=0;i<count;i++){
   const axis=direction(i,count,v.cellSpread,spineSeed);
   const tangentScale=Math.hypot(axis[0],axis[2]);
   const tangent=[-axis[2]/tangentScale,0,axis[0]/tangentScale];
   // Both bend directions must be perpendicular to the spine axis: the field
   // derives its curve parameter from that axis projection. An axial bend can
   // otherwise disconnect the tapered middle from its still-visible tip.
   const cross=[-axis[1]*tangent[2],tangentScale,axis[1]*tangent[0]];
   const angle=hash(spineSeed,i+24)*TAU,offset=i*GOLDEN_ANGLE;
   const length=v.cellSpineLength*spineGrowth*mix(1,.37+hash(spineSeed,i+38)*.95,v.cellSpineVariation)
     *(1+v.cellFlex*.30*Math.sin(phase+offset));
   const bend=length*(v.cellSpineBend*(.23+hash(spineSeed,i+56)*.44)+v.cellFlex*.23*Math.cos(phase+offset));
   const deflection=tangent.map((n,k)=>(n*Math.cos(angle)+cross[k]*Math.sin(angle))*bend);
   const width=v.cellSpineWidth*spineGrowth*mix(1,.57+hash(spineSeed,i+69)*.69,v.cellSpineVariation);
   spines.push({axis,deflection,length,width});
   radius=Math.max(radius,Math.hypot(core+length,Math.abs(bend))+width);
  }
 }
 cachedKey=key;
 return cachedGeometry={cells,spines,core,morph,join:v.cellJoin*morph,taper:v.cellSpineTaper,radius};
}

export function cellularBounds(s){
 if(!(s.cellMorph>0))return 1;
 const g=cellularGeometry(s);
 return Math.max(1,g.radius+g.join+.035);
}

// Local signed distance for CPU field queries and the matching GLSL below.
export function cellularField(s,base,p){
 if(!(s.cellMorph>0))return base;
 return cellularDistance(cellularGeometry(s),base,p);
}

export function prepareCellularField(s){
 const geometry=s.cellMorph>0?cellularGeometry(s):null;
 return geometry?(base,p)=>cellularDistance(geometry,base,p):base=>base;
}

function cellularDistance(g,base,p){
 let d=base+1-g.core;
 for(const {axis,center,width,elongation} of g.cells){
  const x=p[0]-center[0],y=p[1]-center[1],z=p[2]-center[2];
  const axial=x*axis[0]+y*axis[1]+z*axis[2];
  const bubble=Math.sqrt(Math.max(0,x*x+y*y+z*z-axial*axial*(1-1/elongation**2)))-width;
  d=smoothMin(d,bubble,g.join);
 }
 for(const {axis,deflection,length,width} of g.spines){
  const axial=p[0]*axis[0]+p[1]*axis[1]+p[2]*axis[2]-g.core;
  const t=Math.max(0,Math.min(1,axial/Math.max(.0001,length)));
  const u=1-t,bend=t*t,start=g.core+t*length;
  const profile=width*mix(.48+.52*u,.055+.945*u*u*u,g.taper);
  const spine=Math.hypot(p[0]-axis[0]*start-deflection[0]*bend,p[1]-axis[1]*start-deflection[1]*bend,p[2]-axis[2]*start-deflection[2]*bend)-profile;
  const slope=2*Math.hypot(...deflection)/Math.max(.01,length)+3*width/Math.max(.01,length);
  d=smoothMin(d,spine/Math.hypot(1,slope),g.join*.65);
 }
 return d;
}

export function uploadCellular(s,gl,locations,geometry){
 const morph=s.cellMorph||0;
 if(locations.uCellOptics)gl.uniform4fv(locations.uCellOptics,[
  nacreStrength(s),s.cellFilm??CELLULAR_DEFAULTS.cellFilm,
  s.cellColorSpread??CELLULAR_DEFAULTS.cellColorSpread,morph*(s.cellClarity??CELLULAR_DEFAULTS.cellClarity),
 ]);
 if(locations.uCellCore)gl.uniform1f(locations.uCellCore,cellCoreRadius(s,morph));
 if(locations.uCellMorph)gl.uniform1f(locations.uCellMorph,morph);
 if(!locations.uCellBubbles&&!locations.uCellGeometry)return;
 if(!morph){
  gl.uniform2i(locations.uCellCounts,0,0);
  return;
 }
 const g=cellularGeometry(s);
 gl.uniform2i(locations.uCellCounts,g.cells.length,g.spines.length);
 if(g.cells.length){
  gl.uniform4fv(locations.uCellBubbles,g.cells.flatMap(c=>[...c.center,c.width]));
  gl.uniform4fv(locations.uCellAxes,g.cells.flatMap(c=>[...c.axis,1-1/c.elongation**2]));
 }
 if(!geometry||!locations.uCellGeometry)return;
 gl.uniform2f(locations.uCellGeometry,g.join,g.taper);
 if(g.spines.length){
  gl.uniform4fv(locations.uCellSpines,g.spines.flatMap(c=>[...c.axis,c.length]));
  gl.uniform4fv(locations.uCellBends,g.spines.flatMap(c=>[...c.deflection,c.width]));
 }
}

// Overlapping wavelengths approximate the angle-dependent response of nacre.
export const NACRE_GLSL=`
vec3 nacreSpectrum(vec3 p,float facing,float filmNm,float variationAmount){
 float variation=sin(dot(p,vec3(7.3,3.4,-4.8))+1.6*sin(p.z*7.1+p.y*2.2));
 float thickness=filmNm+variationAmount*(115.*variation+35.*sin(p.x*13.-p.y*9.));
 float incidence=sqrt(max(.001,1.-(1.-facing*facing)/(1.34*1.34)));
 vec3 wave=cos(12.5663706*1.34*max(40.,thickness)*incidence/vec3(625.,535.,450.)+3.14159265);
 return mix(vec3(.35),.5+.5*wave,.55+variationAmount*.45);
}
`;
export const CELLULAR_GLSL=`
uniform float uCellCore,uCellMorph;
uniform vec4 uCellOptics;
uniform ivec2 uCellCounts;
uniform vec4 uCellBubbles[${BUBBLE_MAX}],uCellAxes[${BUBBLE_MAX}];
#if CELLULAR_GEOMETRY
uniform vec2 uCellGeometry;
uniform vec4 uCellSpines[${SPINE_MAX}],uCellBends[${SPINE_MAX}];
float cellularField(float base,vec3 p){
 if(uCellMorph<=0.)return base;
 float join=uCellGeometry.x,d=base+1.-uCellCore;
 for(int i=0;i<uCellCounts.x;i++){
  vec4 bubble=uCellBubbles[i],axis=uCellAxes[i];
  vec3 q=p-bubble.xyz;
  float axial=dot(q,axis.xyz);
  float distance=sqrt(max(0.,dot(q,q)-axial*axial*axis.w))-bubble.w;
  d=-smax(-d,-distance,join);
 }
 for(int i=0;i<uCellCounts.y;i++){
  vec4 spine=uCellSpines[i],bend=uCellBends[i];
  float axial=dot(p,spine.xyz)-uCellCore;
  float t=clamp(axial/max(.0001,spine.w),0.,1.),u=1.-t;
  float width=bend.w*mix(.48+.52*u,.055+.945*u*u*u,uCellGeometry.y);
  float slope=(2.*length(bend.xyz)+3.*bend.w)/max(.01,spine.w);
  vec3 q=p-spine.xyz*(uCellCore+t*spine.w)-bend.xyz*(t*t);
  float distance=(length(q)-width)*inversesqrt(1.+slope*slope);
  d=-smax(-d,-distance,join*.65);
 }
 return d;
}
#else
float cellularField(float base,vec3 p){return base;}
#endif

${NACRE_GLSL}

// A single-scatter approximation uses actual ellipsoid intersections for
// soft internal contours and small highlights, without a second SDF march.
vec3 cellularInterior(vec3 p,vec3 ray){
 vec3 scattered=vec3(0.);
 for(int i=0;i<uCellCounts.x;i++){
  vec4 bubble=uCellBubbles[i],axis=uCellAxes[i];
  vec3 q=p-bubble.xyz;
  float qr=dot(q,axis.xyz),vr=dot(ray,axis.xyz);
  float a=1.-axis.w*vr*vr,b=dot(q,ray)-axis.w*qr*vr;
  float depth=-b/a;
  if(depth<.09)continue;
  float distance=sqrt(max(0.,dot(q,q)-axis.w*qr*qr+b*depth))/max(.001,bubble.w);
  if(distance>1.05)continue;
  float contour=smoothstep(.68,.96,distance)*(1.-smoothstep(.96,1.05,distance));
  float body=(1.-smoothstep(.3,1.,distance))*.20;
  float entry=depth-sqrt(max(0.,1.-distance*distance))*bubble.w/sqrt(max(.001,a));
  vec3 entryPoint=q+ray*entry;
  vec3 normal=normalize(entryPoint-axis.xyz*axis.w*dot(entryPoint,axis.xyz));
  vec3 reflected=reflect(ray,normal);
  vec3 points=pow(max(0.,dot(reflected,normalize(vec3(-.52,.69,.49)))),240.)*vec3(.52,.78,1.)
    +pow(max(0.,dot(reflected,normalize(vec3(.61,.36,.70)))),340.)*vec3(1.,.56,.72)
    +pow(max(0.,dot(reflected,normalize(vec3(-.52,-.53,.66)))),280.)*vec3(1.,.84,.43);
  vec3 tint=nacreSpectrum(bubble.xyz,.22+max(0.,1.-distance)*.4,uCellOptics.y,uCellOptics.z);
  scattered+=((contour*.18+body)*mix(vec3(.95,.94,.86),tint,.4)+points*3.5*step(distance,1.))*exp(-depth*.85);
 }
 return scattered/(1.+scattered*.45);
}
`;

export const CELLULAR_HELP={
 cellMagnet:'Raggruppa le cellule attorno a due poli. Aumenta la trazione per sollevare un getto o separare le gocce.',
 cellPull:'Con Polarizzazione attiva, i valori positivi sollevano il liquido e quelli negativi aprono i due poli lateralmente. A zero il liquido ricade.',
 cellMorph:'A zero mantiene la forma di base. Aumentandolo crescono cellule e spine e si riduce il nucleo. Puoi animare l’intero passaggio in Movimento.',
 cellCore:'Dimensione del corpo centrale da cui crescono cellule e spine. Puoi animarla indipendentemente dalla loro crescita, nel pannello Movimento.',
 cellBubbles:'Fa emergere gradualmente le cellule dal nucleo.',
 cellCount:'Numero di volumi cellulari distribuiti intorno al nucleo.',
 cellSize:'Dimensione media delle cellule rispetto al raggio della forma di partenza.',
 cellSizeVariation:'Distribuisce cellule piccole e grandi nella stessa struttura.',
 cellExposure:'Sposta le cellule verso l’esterno e rende più leggibili i loro profili.',
 cellLean:'Inclina il getto verso sinistra o destra. Attiva Polarizzazione e aumenta Trazione del campo.',
 cellStretch:'Allunga le cellule nella direzione in cui crescono, verso l’esterno.',
 cellSpread:'A zero concentra le cellule e le spine in una corona; al massimo le distribuisce su tutto il volume.',
 cellJoin:'Arrotonda l’incontro fra nucleo, cellule e radici delle spine.',
 cellSpines:'Estende progressivamente le spine dal nucleo.',
 cellSpineCount:'Numero di spine distribuite intorno al nucleo.',
 cellSpineLength:'Estensione delle spine a partire dal nucleo.',
 cellSpineWidth:'Apre la base della spina, da un ago a una radice larga.',
 cellSpineTaper:'Affila le punte e riduce progressivamente lo spessore verso l’esterno.',
 cellSpineBend:'Piega le spine in direzioni diverse.',
 cellSpineVariation:'Varia lunghezza e larghezza tra le spine.',
 cellSeed:'Cambia la disposizione e le variazioni delle cellule e delle spine conservando le altre impostazioni.',
 cellBreath:'Ampiezza con cui le singole cellule si gonfiano e si contraggono. Anima Fase delle cellule per vederle respirare.',
 cellFlex:'Ampiezza con cui le spine si piegano e cambiano lunghezza. Anima Fase delle spine per muoverle.',
 cellBreathPhase:'Posa del respiro lungo un ciclo. Anima la fase in Scorrimento per ripeterlo.',
 cellSpinePhase:'Posa della flessione lungo un ciclo. Anima la fase in Scorrimento per ripeterla.',
 cellPearl:'Aggiunge riflessi lattiginosi e cangianti a superfici e granelli. Conserva la forma e risponde all’angolo della luce e della vista.',
 cellFilm:'Spessore in nanometri della pellicola che produce i riflessi colorati.',
 cellColorSpread:'Varia lo spessore della pellicola lungo la superficie e differenzia il colore dei riflessi.',
 cellClarity:'Lascia passare più sfondo nelle zone esterne delle cellule. La trasparenza della materia continua a regolare la rifrazione dell’intera forma.',
};
