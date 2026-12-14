// A vote stores a few numbers from the performance, never pixels or audio.
// Keep enough alternatives to prefer a direction without replaying a scene.
const clamp=(v,a=-1,b=1)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):0;
const features=['medium','topology','movement','material','distance','contour'];
const weights=[.16,.26,.18,.16,.11,.13];
export function readVotes(raw){
 if(!Array.isArray(raw))return [];
 const safe=v=>typeof v==='string'&&v.length<=60?v:'';
 return raw.slice(-16).filter(v=>v&&(v.sign===1||v.sign===-1)&&Array.isArray(v.pose)&&v.pose.length===8).map(v=>({
  ...Object.fromEntries(features.map(key=>[key,safe(v[key])])),
  sign:v.sign,pose:v.pose.map(x=>clamp(x,-2,2)),lamp:clamp(v.lamp),wash:clamp(v.wash),
  hue:clamp(v.hue,-360,360),fill:clamp(v.fill,0,1),contrast:clamp(v.contrast,0,1)
 }));
}
export function recordVote(f,sign,recipe,journey,sample){
 if(!journey||!f.vision||!f.enabled)return;
 const vote={...recipe,sign,pose:journey.pose,lamp:journey.lamp,wash:journey.wash,
  hue:journey.hue,fill:sample?.fill,contrast:sample?.contrast};
 f.votes=readVotes([...(f.votes||[]),vote]);
}
export function preferenceCost(votes,recipe){
 if(!recipe||!votes?.length)return 0;
 let cost=0,norm=0;
 for(let i=0;i<votes.length;i++){
  const vote=votes[i],weight=Math.pow(.9,votes.length-1-i);
  let likeness=0;
  for(let k=0;k<features.length;k++){
   const key=features[k];
   if(vote[key]&&vote[key]===recipe[key])likeness+=weights[k];
  }
  cost-=vote.sign*weight*likeness*(vote.sign<0?3.4:2.6);
  norm+=weight;
 }
 return cost/Math.sqrt(norm);
}
// Interpolate an evolving bias in gesture space. Manual locks, automation,
// grouped depth and the audio envelopes are applied afterwards.
export function directGesture(eye,f,j,dt){
 const active=f.vision&&f.intensity>0;
 const votes=active?f.votes:null;
 const target=Array(11).fill(0);
 if(votes?.length){
  let total=0;
  for(let k=0;k<votes.length;k++){
   const v=votes[k],a=Math.pow(.91,votes.length-1-k);
   const dot=v.pose.reduce((sum,x,i)=>sum+x*j.pose[i],0)/8;
   const w=a*(v.sign>0?1:clamp(.83+dot,.23,1.35));
   for(let i=0;i<8;i++)target[i]+=w*v.sign*v.pose[i];
   target[8]+=w*v.sign*v.lamp;
   target[9]+=w*v.sign*v.wash;
   target[10]+=w*v.sign*Math.sin((v.hue-j.hue)*Math.PI/180);
   total+=a;
  }
  for(let i=0;i<target.length;i++)target[i]/=total;
 }
 const previous=eye.preference??=Array(11).fill(0);
 const fade=-Math.expm1(-dt/2.6);
 for(let i=0;i<previous.length;i++)previous[i]+=(target[i]-previous[i])*fade;
 if(!active)return;
 const grip=.58-.31*(f.variety??.65);
 for(let i=0;i<8;i++)j.pose[i]+=grip*previous[i];
 j.lamp+=.44*previous[8];
 if(f.colors!=='current'){j.wash+=.4*previous[9];j.hue+=38*previous[10];}
}

// Use a damped travelling camera. Its target follows the actual silhouette
// and its velocity survives a change of direction. Never reverse a forward dive.
export function frameSubject(eye,f,j,dt){
 const c=eye.tracking??={x:0,y:0,z:0,vx:0,vy:0,vz:0};
 const q=eye.history?.at(-1),shape=q?.contour;
 const active=f.vision&&f.intensity>0;
 const follow=active&&f.cameraMode!=='forward';
 const target={x:0,y:0,z:0};
 if(follow&&q&&q.ceiling>.065&&q.clipped<.12){
  const [open,reach,curl,fold,,drift]=j.pose;
  const advance=clamp(.64*reach-.27*open+.38*fold);
  if(shape){
   const fav=f.votes?.findLast(v=>v.sign>0&&v.fill>.04&&v.fill<.62);
   const fill=(fav?.fill??.26)+.08*advance;
   const lead=clamp(.55*drift+.31*curl);
   target.z=clamp(.52*Math.log(fill/Math.max(.035,q.fill))+.21*advance,-.28,.6);
   target.x=clamp(-1.28*shape.cx+.13*lead,-.32,.32);
   // readPixels and the scene both use the lower left as origin.
   target.y=clamp(-1.07*shape.cy+.048*open,-.24,.24);
   const span=Math.max(shape.sx||0,shape.sy||0);
   if(span>.61){
    // Use the size already visible in the frame. Referencing the previous
    // camera offset avoids a zoom-in/zoom-out oscillation at the boundary.
    const limit=(1+c.z)*.77/span-1;
    target.z=Math.min(target.z,clamp(limit,-.42,.51));
    const k=clamp((span-.64)*3.2,0,1);
    target.x+=k*(clamp(c.x-.98*(shape.ox||0),-.35,.35)-target.x);
    target.y+=k*(clamp(c.y-1.11*(shape.oy||0),-.28,.28)-target.y);
   }
  }else if(q.field){
   target.z=clamp(.18*advance-.09*q.rim,-.22,.13);
   target.x=clamp(.086*drift,-.10,.10);
   target.y=clamp(.057*curl,-.08,.08);
  }
 }
 const h=Math.min(.18,dt);
 for(const k of ['x','y','z']){
  const v='v'+k,rate=k==='z'?(target.z<c.z?2.45:1.42):1.75;
  const a=c[k]-target[k],b=c[v]+rate*a;
  c[k]=target[k]+(a+b*h)*Math.exp(-rate*h);
  c[v]=(c[v]-rate*b*h)*Math.exp(-rate*h);
 }
 // Do not increase detail when the frame already has too many edges.
 // A stationary outline calls for a new section; a crowded texture
 // calls for a larger, simpler fold. Smooth both the attack and recovery.
 const tired=eye.stuck||eye.dwell>=3||eye.recall>1;
 const goal=!active||!q||q.ceiling<.05?0:tired?.94:shape&&shape.fill>.83&&shape.stretch<.24?.56:0;
 c.relief=(c.relief||0)+(goal-(c.relief||0))*-Math.expm1(-h/(goal?1.64:3.85));
 if(active&&c.relief>.0001)j.redraw=c.relief*(1-.83*(eye.clarify||0));
 if(follow&&q)c.engaged=true;
 if(follow&&c.engaged){
  // A cut clears the measurements, not the existing camera velocity.
  c.light=(c.light||0)+(1-(c.light||0))*-Math.expm1(-h/.58);
  j.framing={x:c.x,y:c.y,z:c.z,light:c.light};
 }
}
