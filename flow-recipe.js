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
const themes={calm:['shell','disc','sheet','orbit','fan','lobed'],organic:['braid','plume','lobed','shell','spray','spire'],electric:['network','polyhedron','fractal','loop','braid','disc']};
const materialAffinity={body:['metal','pearl','lacquer','chalk','glass'],cloud:['phosphor','satin','pearl','glass'],botanical:['satin','chalk','pearl','lacquer']};
const cameras=['level','arc','rise','fall','macro','track'];
const phrases=['breath','pull','sweep','ripple','unfold','surge','steps','drift'];
const allForms=Object.values(forms).flat();
const atmosphericForms=['sheet','plume','disc','lobed','braid','shell','orbit'];
const matterNames={pleats:'fumo piegato',billow:'cresta di polvere',winding:'membrana avvolta'};
const family={shell:'shell',loop:'ring',polyhedron:'polyhedron',fractal:'volume',lobed:'cells',disc:'disc',sheet:'layers',braid:'ribbon',orbit:'ring',plume:'volume',network:'fibres',spray:'branches',fan:'shell',spire:'branches'};

// Three connected sections per 24 takes. Unequal lengths, moving crests and a
// delayed echo make the form seekable without keeping a growing cue list.
export function actAt(flow,step=flow.step||0){
 const block=Math.floor(step/24),root=takeSeed(flow.seed,block),at=step%24;
 const first=6+Math.floor(roll(root,161)*5),second=first+7+Math.floor(roll(root,162)*3);
 const part=at<first?0:at<second?1:2;
 const begin=[0,first,second][part],length=[first,second-first,24-second][part];
 const chapter=3*block+part,index=at-begin,progress=index/(length-1);
 const seed=takeSeed(flow.seed,chapter),u=i=>roll(seed,i+170),motif=u(1);
 const peak=Math.round((length-1)*(.51+.25*u(2)));
 const role=index===0?'open':index===peak?'crest':index===length-1?'echo':index>peak?'release':'grow';
 const ascent=index/peak;
 const curve=index<=peak?.18+.8*Math.pow(ascent,.63+u(3)):.18+.69*((length-1-index)/(length-1-peak))**1.25;
 const energy=Math.max(.08,Math.min(1,curve+(roll(seed,210+index)-.5)*.24));
 const direction=u(4)<.5?-1:1;
 return {role,chapter,index,length,progress,energy,motif,direction,peak};
}
export function flowRecipe(flow){
 const {mood='organic',variety=.65,intensity=.55,step=0}=flow;
 const seed=takeSeed(flow.seed,step),r=channel=>roll(seed,channel),act=flow.act||actAt(flow);
 // A motif can survive a cut. Its next occurrence still gets a fresh construction,
 // scale, finish and score. Rebuild its origin directly even when seeking far ahead.
 let origin=step;
 while(origin>0 && step-origin<6 && roll(takeSeed(flow.seed,origin),1)<.64*(1-variety))origin--;
 const motif=takeSeed(flow.seed,origin),favoured=themes[mood]||themes.organic;
 const topology=pick(mood==='atmosphere'?atmosphericForms:roll(motif,2)<.55-.28*variety?favoured:allForms,roll(motif,3));
 const medium=Object.keys(forms).find(key=>forms[key].includes(topology));
 const structure=pick(structures,r(4)),detail=pick(details,r(5));
 const material=pick(r(6)<.79-.38*variety?materialAffinity[medium]:coatings,r(7));
 const lighting=pick(lights[material],r(8));
 const rhythm=mood==='calm'?['breath','drift','unfold','sweep']:mood==='electric'?['pull','steps','surge','ripple']:['unfold','pull','ripple','breath'];
 const phrase=act.role==='crest'?['surge','pull','sweep','ripple']:act.energy<.32?['drift','unfold','breath','sweep']:rhythm;
 const movement=pick(r(9)<.69?phrase:phrases,r(10));
 const camera=pick(act.role==='crest'&&r(25)<.53?['macro','arc','track']:cameras,r(11));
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
 const matter=canFold&&(mood==='atmosphere'||r(41)<.23+.23*variety)
  ?pick(canWind?['winding','winding','pleats','billow']:['pleats','billow'],r(42)):null;
 return {act,seed,mood,variety,intensity,medium,topology,structure,detail,material,lighting,movement,camera,distance,passage,matter,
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
 // One pigment anchors an entire phrase. Bring it back in the last
 // scene, with an opposing accent at the peak and quieter intermediate tones.
 const a=actAt(flow,step),direction=a.direction,v=flow.variety??.65;
 const secondary=a.index%3===2&&a.role!=='echo'?1:0;
 const hue=360*a.motif+direction*(secondary*(75+56*v)+a.energy*(26+54*v)+(r(0)-.5)*(12+47*v));
 const span=(a.role==='crest'?146:pick([16,32,55,96],r(2)))+r(3)*22*a.energy;
 const lift=a.role==='echo'?.085:0;
 if(flow.mood==='atmosphere'){
  const tint=.05+.34*r(4),rim=hue+direction*span;
  return [swatch(hue,tint,.065+.08*r(5)),swatch(hue+direction*22,tint,.30+.09*r(6)),
   swatch(rim,tint*.83,.59+.12*r(7)),swatch(rim,tint*.53,.86+.08*r(8))];
 }
 const chroma=Math.min(.97,(flow.mood==='electric'?.74:flow.mood==='calm'?.34:.53)+.13*r(4)+.19*a.energy);
 return [swatch(hue,.37+.22*r(5),.09+.09*r(6)),swatch(hue+direction*span*.32,chroma,.31+.12*r(7)),
  swatch(hue+direction*span,chroma,.49+.14*r(8)+lift),swatch(hue+direction*(span+12),.23+.36*r(9),.83+.10*r(10))];
}
