import {flowMood,mistWeight} from './flow-mood.js?v=8ebd98b0900c';

// Each decision has a separate random stream. Editing a finish or the number
// of lights therefore cannot change the path or topology of a saved scene.
function hash(value){
 value=Math.imul(value^(value>>>16),0x7feb352d);
 value=Math.imul(value^(value>>>15),0x846ca68b);
 return (value^(value>>>16))>>>0;
}
export const takeSeed=(seed,step)=>hash((seed>>>0)^Math.imul(step+1,0x9e3779b1));
const roll=(seed,channel)=>hash(seed^Math.imul(channel,0x85ebca6b))/4294967296;
const pick=(list,v)=>list[Math.floor(v*list.length)];

const forms={
 body:['shell','loop','polyhedron','fractal','lobed','disc'],
 cloud:['sheet','braid','orbit','plume','network'],
 botanical:['spray','fan','spire']
};
const structures=['ribs','lamellae','cells','folds','branches'];
const details=['fibres','etch','spines','veins','pores'];
const coatings=['satin','pearl','metal','lacquer','chalk','glass','phosphor'];
const lights={
 satin:['thread','rake','gauze','pearl'],pearl:['pearl','crown','lacquer','gauze'],
 metal:['facets','cut','lacquer','rake'],lacquer:['lacquer','cut','thread','facets'],
 chalk:['rake','crown','gauze','pearl'],glass:['gauze','thread','cut','haze'],phosphor:['haze','thread','crown','lacquer']
};
const shapeNames={shell:'Guscio',loop:'Anello',polyhedron:'Poliedro',fractal:'Frattale',lobed:'Volume lobato',disc:'Disco',
 sheet:'Membrana',braid:'Treccia',orbit:'Orbita',plume:'Pennacchio',network:'Rete',spray:'Racemo',fan:'Ventaglio',spire:'Spiga'};
const constructionNames={ribs:'coste',lamellae:'lamelle',cells:'cellule',folds:'pieghe',branches:'rami'};
const finishes={satin:'raso',pearl:'madreperla',metal:'metallo',lacquer:'smalto',chalk:'gesso',glass:'vetro',phosphor:'fosforo'};
const materialAffinity={body:['metal','pearl','lacquer','chalk','glass'],cloud:['phosphor','satin','pearl','glass'],botanical:['satin','chalk','pearl','lacquer']};
const cameras=['level','arc','rise','fall','macro','track'];
const phrases=['breath','pull','sweep','ripple','unfold','surge','steps','drift'];
const allForms=Object.values(forms).flat();
const atmosphericForms=['sheet','plume','disc','lobed','braid','shell','orbit'];
// Position each construction in the same space as the live pad. Give the
// six sculptural carriers more room: clouds already occur as a material
// on solids, in grain crossovers, and on the live modulation lanes.
const contour={
 shell:[.39,.31],loop:[.14,.6],polyhedron:[.02,.37],fractal:[.24,.91],lobed:[.78,.52],disc:[.06,.12],
 sheet:[.49,.18],braid:[.68,.74],orbit:[.29,.49],plume:[.83,.24],network:[.32,.89],
 spray:[.98,.61],fan:[.69,.29],spire:[.89,.83]
};
export function contourAffinity(key,x,y){
 if(!Object.hasOwn(contour,key))return .35;
 const [u,v]=contour[key];
 return 1/(1+5*(x-u)**2+2.6*(y-v)**2);
}
function chooseContour(seed,x,y,variety,haze){
 let best,score=Infinity;
 for(const [i,key] of allForms.entries()){
  const carrier=forms.body.includes(key)?1.7:forms.cloud.includes(key)?.68:1;
  const a=contourAffinity(key,x,y);
  const weight=carrier*(.04+variety*.23+a*a)*(atmosphericForms.includes(key)?1:1-haze);
  if(weight===0)continue;
  // Each family has a fixed random ticket for this take. Moving the pad
  // changes its weight, without re-rolling all the other decisions.
  const rank=-Math.log(1-roll(seed,i+650))/weight;
  if(rank<score){best=key;score=rank;}
 }
 return best;
}
export function movementFamily(energy,x,y,draw){
 const impulse=.46*energy+.54*y;
 if(draw<impulse*impulse)return x>.64?['pull','ripple','sweep','surge']:['steps','pull','surge','ripple'];
 if(draw>1-(1-impulse)**2)return ['breath','drift','unfold','sweep'];
 return ['unfold','pull','ripple','breath','sweep'];
}
const matterNames={pleats:'fumo piegato',billow:'cresta di polvere',winding:'membrana avvolta'};
const family={shell:'shell',loop:'ring',polyhedron:'polyhedron',fractal:'volume',lobed:'cells',disc:'disc',sheet:'layers',braid:'ribbon',orbit:'ring',plume:'volume',network:'fibres',spray:'branches',fan:'shell',spire:'branches'};

// For a new deck inherit neighbouring colour and motion decisions. There
// is no section index or prescribed order of quiet and intense scenes.
export function actAt(flow,step=flow.step||0){
 const seed=takeSeed(flow.seed,step),r=k=>roll(seed,k+141);
 const memory=(k,fade)=>{
  let sum=0,weight=0;
  for(let n=0,v=1;n<9;n++,v*=fade){
   sum+=v*roll(takeSeed(flow.seed,step-n),k);weight+=v;
  }
  return sum/weight;
 };
 const motif=(roll(flow.seed,381)+1.62*memory(6,.77))%1;
 const {y}=flowMood(flow);
 const energy=.05+.9*(.53*r(4)+.22*memory(4,.59)+.25*y);
 const accent=2*r(8)-1;
 return {index:step,energy,motif,direction:memory(14,.64)<.5?-1:1,accent,progress:r(6)};
}
export function flowRecipe(flow){
 const {mood='organic',variety=.65,intensity=.55,step=0}=flow;
 const seed=takeSeed(flow.seed,step),r=channel=>roll(seed,channel),act=flow.act||actAt(flow);
 // A motif can survive a cut. Its next occurrence still gets a fresh construction,
 // scale, finish and score. Rebuild its origin directly even when seeking far ahead.
 let origin=step;
 while(origin>0 && step-origin<6 && roll(takeSeed(flow.seed,origin),1)<.64*(1-variety))origin--;
 const {x,y}=flowMood(flow),haze=mistWeight(x,y);
 const topology=chooseContour(takeSeed(flow.seed,origin),x,y,variety,haze);
 const medium=Object.keys(forms).find(key=>forms[key].includes(topology));
 const structure=pick(structures,r(4)),detail=pick(details,r(5));
 const material=pick(r(6)<.79-.38*variety?materialAffinity[medium]:coatings,r(7));
 const lighting=pick(lights[material],r(8));
 const phrase=movementFamily(act.energy,x,y,r(43));
 const movement=pick(r(9)<.69?phrase:phrases,r(10));
 const camera=pick(act.energy>.72&&r(25)<.53?['macro','arc','track']:cameras,r(11));
 const distance=camera==='macro'?'close':pick(act.energy>.69?['medium','medium','close','close','wide']:
  act.energy<.34?['wide','wide','medium','medium']:['wide','medium','close'],r(12));
 let passage=null;
 if(flow.cameraMode==='forward'||camera==='macro'){
  if(topology==='plume'||(topology==='lobed'&&r(13)<.67))passage='smoke';
  else if(medium==='botanical')passage='canopy';
  else if(medium==='body')passage='cavity';
  else passage=topology==='braid'||topology==='network'?'fibres':'grains';
 }
 const canWind=medium==='cloud'&&topology!=='plume';
 const canFold=atmosphericForms.includes(topology);
 const matter=canFold&&r(41)<haze+(1-haze)*((canWind?.39:.12)+.16*variety)
  ?pick(canWind?['winding','winding','pleats','billow']:['pleats','billow'],r(42)):null;
 return {act,seed,mood,moodX:x,moodY:y,variety,intensity,medium,topology,structure,detail,material,lighting,movement,camera,distance,passage,matter,
  engine:medium==='body'?'solid':'particles',family:family[topology],id:[topology,structure,detail,material].join('.'),
  name:shapeNames[topology]+' · '+constructionNames[structure]+' / '+(matter?matterNames[matter]:finishes[material])};
}

export function swatch(hue,saturation,lightness){
 const h=((hue%360)+360)%360/30,s=saturation,l=lightness;
 const channel=n=>{
  const k=(n+h)%12,value=l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1));
  return Math.round(255*value).toString(16).padStart(2,'0');
 };
 return '#'+channel(0)+channel(8)+channel(4);
}
export function recipePalette(flow,step){
 const seed=takeSeed(flow.seed,step),r=i=>roll(seed,80+i);
 // Carry a related pigment forward. Counter-colour depends on contrast.
 const a=actAt(flow,step),direction=a.direction,v=flow.variety??.65;
 const secondary=a.accent>.46?1:0;
 const hue=360*a.motif+direction*(secondary*(75+56*v)+a.energy*(26+54*v)+(r(0)-.5)*(12+47*v));
 const span=(a.energy>.72?146:pick([16,32,55,96],r(2)))+r(3)*22*a.energy;
 const lift=Math.max(0,-a.accent)*.085;
 const {x,y}=flowMood(flow),haze=mistWeight(x,y);
 if(r(11)<haze){
  const tint=.05+.34*r(4),rim=hue+direction*span;
  return [swatch(hue,tint,.065+.08*r(5)),swatch(hue+direction*22,tint,.30+.09*r(6)),
   swatch(rim,tint*.83,.59+.12*r(7)),swatch(rim,tint*.53,.86+.08*r(8))];
 }
 const chroma=Math.min(.97,.29+.47*y+.13*r(4)+.19*a.energy);
 return [swatch(hue,.37+.22*r(5),.09+.09*r(6)),swatch(hue+direction*span*.32,chroma,.31+.12*r(7)),
  swatch(hue+direction*span,chroma,.49+.14*r(8)+lift),swatch(hue+direction*(span+12),.23+.36*r(9),.83+.10*r(10))];
}
