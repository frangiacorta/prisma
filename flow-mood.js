// Coordinates belong to the scene and survive MIDI/controller edits. Old
// projects only have a name, so read that name as a point in the new space.
const points={
 calm:[.18,.13],organic:[.74,.56],electric:[.18,.94],atmosphere:[.86,.13]
};
const axis=(value,fallback)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;
const anchors=Object.values(points);
export function flowMood(f={}){
 const [x,y]=Object.hasOwn(points,f.mood)?points[f.mood]:points.organic;
 // Legacy mappings sometimes replace just the name on a normalized
 // scene. Move an old named anchor with it, never a hand-placed point.
 if(f.mood&&(f.moodX!==x||f.moodY!==y)&&
   anchors.some(([u,v])=>f.moodX===u&&f.moodY===v))return {x,y};
 return {x:axis(f.moodX,x),y:axis(f.moodY,y)};
}
// A continuous bias towards fine low-contrast structures, strongest at
// the position of the old atmospheric preset. No hard quadrant edges.
export function mistWeight(x,y){
 const t=Math.max(0,1-Math.hypot((x-.86)/.52,(y-.13)/.46));
 return t*t*(3-2*t);
}
export function setFlowMood(f,x,y){
 const fallback=flowMood(f);
 const p=typeof x==='string'?flowMood({mood:x}):{x:axis(x,fallback.x),y:axis(y,fallback.y)};
 let distance=Infinity;
 for(const [name,[mx,my]] of Object.entries(points)){
  const d=(p.x-mx)**2+(p.y-my)**2;
  if(d<distance){distance=d;f.mood=name;}
 }
 f.moodX=p.x;f.moodY=p.y;
 return f;
}
