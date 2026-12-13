import {takeSeed} from './flow-recipe.js?v=bc5108ad1e9b';

const unit=x=>Math.min(1,Math.max(0,x));
const rnd=(seed,k)=>takeSeed(seed,k)/4294967296;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>x*x*x*(10+x*(6*x-15));

// A theme has an orientation and a characteristic bend. Reprise it at a
// different scale, between excursions in which other axes take the lead.
// Columns: aperture, extension, twist, fold, detail, drift, polish, turn.
const poses=[
 [-.86, .30, .22, .47,-.28, .18, .24,-.12],
 [-.38, .68, .71,-.26, .47, .59, .54, .62],
 [ .72, .24,-.83, .67,-.59,-.76, .64, .83],
 [-.95,-.74, .41,-.92, .48, .55,-.84,-.61],
 [ .93,-.58, .38, .31, .56, .87, .87,-.36],
 [-.41, .96,-.63, .93,-.79, .29,-.30,-.91],
 [ .18,-.69,-.93,-.51, .88,-.99, .28, .71],
 [ .84, .63, .86,-.84, .58, .18, .74,-.79],
 [-.96, .41,-.48,1.08,-.29,-.81,-.44, .68]
];
const names=['Apertura','Tema','Variazione','Contrazione','Sviluppo','Culmine','Ripresa','Ritorno'];
const roles=['open','grow','grow','release','grow','crest','echo','release'];
const boundary=(root,i)=>i===0?0:96*i+18*(rnd(root,i+217)-.5);

// The grid is a function of integrated time only. A tempo correction,
// a seek or a restored project cannot move the boundaries behind us.
export function journeyAt(flow,time,style=null,audio=null){
 const root=takeSeed(flow.seed,flow.step||0),t=Number.isFinite(time)?Math.max(0,time):0;
 let index=Math.floor(t/96);
 if(t<boundary(root,index))index--;
 else if(t>=boundary(root,index+1))index++;
 const start=boundary(root,index),duration=boundary(root,index+1)-start;
 const progress=unit((t-start)/duration),seed=takeSeed(root,index+501);
 const r=k=>rnd(seed,k),variety=flow.variety??.65;
 const direction=rnd(root,74)<.5?-1:1,motif=rnd(root,779);
 // Four variations form a larger movement. The main subject stays
 // recognisable as a secondary one gradually takes over and recedes.
 const movement=Math.floor(index/4),voice=takeSeed(root,movement+743);
 const counter=movement?(.27+.51*variety)*[.34,.73,1,.46][index%4]:0;
 const secondary=1+Math.floor(8*rnd(voice,1));
 const family=Math.floor(motif*6)+1;
 const pick=k=>1+Math.floor(r(k)*7);
 const apex=1+Math.floor(2*r(47)),contrast=(index+Math.floor(r(21)*2))%3;
 const sequence=[0,family,pick(8),3,contrast===0?6:5,apex===1?7:4,8,family,0];
 // Sometimes withhold the open silhouette until late, sometimes open
 // it first and let a tightly folded mass be the high point.
 if(contrast===1){sequence[5]=8;sequence[6]=2;}
 if(sequence[2]===family)sequence[2]=family%7+1;
 const grid=[0,.105,.25,.375,.46,.61,.725,.865,1];
 const bias=counter*(rnd(voice,2)-.5)*.18;
 for(let k=1;k<8;k++){
  const x=grid[k]+(r(32+k)-.5)*.064;
  grid[k]=x+bias*4*x*(1-x);
 }
 let stage=0;
 while(stage<7&&progress>=grid[stage+1])stage++;
 const u=(progress-grid[stage])/(grid[stage+1]-grid[stage]);
 // Smooth offsets stagger colour, light and structure without a discontinuity
 // when the next phrase changes length. Short strokes remain free to overlap.
 const phase=lag=>ease(unit(u-lag*4*u*(1-u)));
 const volumes=[.065,.53,.77+.15*r(3),.19+.23*r(18),.71,1,.98,.46,.065];
 const energy=unit(mix(volumes[stage],volumes[stage+1],phase(0))+(audio?.pressure||0)*.27);
 const echo=k=>k===1||k===7;
 const point=(k,i)=>{
  const id=sequence[k],v=poses[id][i];
  if(!id)return v;
  const scale=echo(k)?1+.17*(rnd(root,81+i)-.5):1+variety*.49*(r(k*11+60+i)-.5);
  const sign=(i===2||i===5||i===7)?direction:1;
  const reply=poses[secondary][i]*(k%2&&i===5?-1:1);
  const theme=mix(v,reply,counter*(echo(k)?.32:k===3||k===4?.94:.41));
  return theme*scale*sign+(echo(k)?0:variety*.36*(r(145+k*9+i)-.5));
 };
 const pose=Array.from({length:8},(_,i)=>mix(point(stage,i),point(stage+1,i),phase([0,.045,-.06,.08,.105,-.095,.13,.04][i])));
 const sweep=direction*(.64+.57*variety)*(r(5)<.44?-1:1);
 const hues=[0,24,46+76*r(9),-36,53+r(89)*42,132+61*r(16),62,24,0];
 const shade=mix(hues[stage],hues[stage+1],phase(.12))*sweep;
 const transpose=(rnd(voice,3)-.5)*266*counter*Math.sin(Math.PI*progress)**2;
 const power=({calm:.76,atmosphere:.85,electric:1.10})[flow.mood]??1;
 const gain=(.036+1.08*energy)*power;
 const pace=unit(flow.intensity??.55)*unit(flow.turnDepth??1);
 return {index,movement,progress,stage,label:names[stage],phase:u,start,duration,energy,pose,gain,
  hue:shade+transpose+42*(audio?.air||0),air:audio?.air||0,bass:audio?.bass||0,
  profile:mix(sequence[stage]%3,sequence[stage+1]%3,phase(.04))*.5,
  animationRate:1+pace*1.35*(energy-.49),
  act:{role:roles[stage],direction,energy,motif,progress}};
}

// Separate slow musical phrasing from the per-beat mappings. The first
// affects where the scene travels, the second what happens on each hit.
export class JourneyMusic{
 constructor(){this.reset();}
 reset(){this.bass=this.air=this.pressure=this.tempo=0;}
 listen(meter,p,dt,depth,externalClock){
  const active=p?.active&&p.signal!==false;
  meter.listen(active?p:null,dt);
  const gain=active?depth:0;
  const glide=(k,v,tau)=>this[k]+=(gain*v-this[k])*-Math.expm1(-dt/tau);
  const pressure=active?2*meter.drive-1:0;
  glide('pressure',pressure,pressure>this.pressure?.54:1.15);
  glide('bass',unit(p?.low||0)-unit(p?.mid||0),.7);
  glide('air',unit(meter.shimmer*1.7)-.52,1.2);
  glide('tempo',!externalClock&&p?.bpm?Math.max(-.3,Math.min(.4,(p.bpm-120)/150)):0,2.4);
 }
}

// The same parameter can be addressed by the long trajectory, a generated
// hit or a musical phrase. Its group depends only on the destination.
export function journeyDepth(key,flow){
 if(/^rotate[XYZ]/.test(key))return flow.turnDepth??1;
 if(/^(lights?\.|environment|light[A-Z]|exposure|glow|pLighting|structWeaveCupLight)/.test(key))return flow.lightDepth??1;
 if(/^(gradient|color|temperature|saturation|contrast|photoTint|brightness|pColor|cellColor|botPetalColor|pVeilLayerColor|growthColor)/.test(key))return flow.colorDepth??1;
 if(/^(roughness|metal|gloss|coat|film|thinFilm|irid|transparency|cellFilm|pFilm|finish|texture|absorption|refraction|tintStrength|pLumaVar|pSoftness|filRootShade|filRibbon|pVeilOpacity|botPetalOpacity|growthContrast|pTrailFade)/.test(key))return flow.finishDepth??1;
 return flow.shapeDepth??1;
}
