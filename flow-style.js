import {MusicStyle} from './music-style.js?v=5d53bcb22216';
import {mixSwatches} from './material-color.js?v=5d53bcb22216';

// First preference, alternate. The decision uses the bands actually present.
// Roles: mass, articulation, field, filigree, material, colour, light, FX, texture, return.
const accents={
 minimal:'low hat kick space mid density swing offbeat snare rise',
 acid:'mid brightness low hat swing mid accent onset high rise',
 hardtechno:'kick low snare onset mid density hat kick high drop',
 hardcore:'kick onset low high snare all accent drop density kick',
 melodic:'rise mid low space density brightness high accent swing rise',
 deep:'low swing mid space density all hat snare brightness rise',
 techhouse:'offbeat low kick snare high mid hat accent swing drop',
 trance:'rise all mid high space density brightness onset hat rise',
 psytrance:'low hat offbeat mid swing brightness snare rise high kick',
 breakbeat:'snare offbeat onset hat low space accent kick high drop',
 dubstep:'low snare density high mid rise space drop brightness onset',
 techno:'kick swing low hat mid space onset snare offbeat drop',
 hardtek:'kick offbeat onset hat low brightness snare kick high drop',
 house:'low offbeat kick high space mid swing snare hat rise',
 metal:'onset mid low high density mid kick snare brightness drop',
 metalcore:'kick snare onset hat mid density high drop accent low',
 rap:'low snare mid hat all space accent onset high rise',
 trap:'low hat kick high density mid snare accent offbeat drop',
 samba:'snare offbeat kick high mid space accent swing hat rise',
 baile:'kick snare low hat onset mid offbeat accent swing drop',
 bossa:'mid space low high density brightness all swing snare rise',
 classical:'rise mid all brightness density space high accent mid rise',
 orchestral:'all rise low high mid space accent onset brightness drop',
 ambient:'density space low brightness mid high rise all space rise',
 jungle:'snare kick low hat mid high offbeat onset accent drop'
};
// Keep the familiar beat routes until the analyser has separated a
// sufficiently strong part. A sparse tonal passage can then drive a
// different gesture from a dense kick at the very same BPM.
const layers={
 minimal:{matter:'bassLine',detail:'cymbals'},acid:{surface:'harmonic',motion:'melody'},
 techno:{field:'bassLine',texture:'cymbals'},melodic:{motion:'harmonic',color:'harmony'},
 hardtechno:{detail:'drums',texture:'cymbals'},hardtek:{field:'drums',surface:'bassLine'},
 hardcore:{surface:'drums',color:'harmonic'},psytrance:{motion:'bassLine',light:'cymbals'},
 jungle:{motion:'drums',field:'bassLine'},trance:{light:'harmonic',color:'harmony'},
 deep:{field:'bassLine',surface:'harmonic'},techhouse:{texture:'cymbals',motion:'drums'},
 dubstep:{surface:'bassLine',field:'harmonic'},breakbeat:{detail:'drums',light:'cymbals'}
};
const roles=['matter','motion','field','detail','surface','color','light','fx','texture','return'];
const response=['impact','fold','travel','detail','swirl','groove','light','impact','detail','groove'];
export function arrangeStyle(rows,id,activity){
 const parts=accents[id]?.split(' ');
 if(!parts)return;
 for(const row of rows){
  const k=roles.indexOf(row.role),src=parts[k];
  const layer=layers[id]?.[row.role];
  if(layer&&activity?.[layer]>.12){row.source=layer;continue;}
  if(src&&(!activity||activity[src]>.035||src==='drop'))row.source=src;
 }
}
export function emphasis(row,v){
 return v?.[response[roles.indexOf(row.role)]]||1;
}
const axes=['speed','intensity','attack','release','travel','fold','detail','light','swirl','impact','groove'];
// One listener for both decks. Keep the shading and velocity continuous
// while evidence accumulates and when a different track comes in.
export function visualVoice(previous,next,dt){
 if(!previous&&!next)return null;
 const t=-Math.expm1(-dt/.36),v={...(next||previous)};
 v.weight=(previous?.weight||0)*(1-t)+(next?.weight||0)*t;
 if(v.weight<.001&&!next)return null;
 for(const k of axes)v[k]=(previous?.[k]??1)*(1-t)+(next?.[k]??1)*t;
 if(next&&previous)v.palette=next.palette.map((color,i)=>mixSwatches(previous.palette[i]||color,color,Math.max(.06,t)));
 return v;
}

export class FlowStyle{
 constructor(){this.listener=new MusicStyle();this.reset();}
 reset(){this.listener.reset();this.voice=null;this.result=null;this.epoch=undefined;}
 update(p,dt,flow){
  if(!flow.enabled||!flow.musicAuto||!p||flow.style==='off'){
   if(this.result)this.reset();
   return;
  }
  if(p.epoch!==this.epoch){this.reset();this.epoch=p.epoch;}
  const result=this.result=this.listener.update(p,dt,flow.style);
  const target=result.profile;
  const previous=this.voice;
  if(!target&&!previous)return;
  const t=1-Math.exp(-dt/(target?.id===previous?.id ? 1.25 : .72));
  const strength=target&&p.active&&p.signal!==false?1:0;
  const voice={...(target||previous),weight:(previous?.weight||0)*(1-t)+strength*t};
  for(const key of axes){
   const from=previous?.[key]??1;
   voice[key]=from+(1+strength*((target?.[key]??1)-1)-from)*t;
  }
  if(target&&previous)voice.palette=target.palette.map((color,i)=>mixSwatches(previous.palette[i]||color,color,Math.max(.05,t)));
  this.voice=voice.weight<.002&&!strength?null:voice;
 }
 settings(f){
  const v=this.voice;
  if(!v)return f;
  return {...f,musicVoice:v,speed:f.speed*v.speed,intensity:Math.min(1,f.intensity*v.intensity)};
 }
 tint(s,f){
  const v=this.voice;
  if(!v||f.colors!=='auto'||!s.palette?.length||s.controlLocks?.includes('palette'))return s;
  const weight=.52*v.weight*Math.min(1,f.intensity*1.65);
  return {...s,palette:s.palette.map((c,i)=>mixSwatches(c,v.palette[s.palette.length===1?1:i%v.palette.length],weight))};
 }
}
