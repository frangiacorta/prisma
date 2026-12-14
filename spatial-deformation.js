// Coordinates are in the same stretched, object-local space as material fields.
// Integrate a piecewise-linear velocity exactly on each interval. Reversing
// time traverses the same intervals without folding a hard-edged mask.
import {SPATIAL_META,SPATIAL_DEFAULTS,spatialFieldGLSL,spatialFieldValue,setSpatialFieldUniforms} from './spatial-field.js?v=fd2a8b8520aa';

const rad=Math.PI/180,TAU=2*Math.PI;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// A committed gesture keeps its local support and orientation. The current
// field remains editable and is applied last, in the already sculpted space.
export const MAX_STROKES=8;
const strokeKeys=['fieldX','fieldY','fieldZ','fieldRadius','fieldSoftness','fieldAngle','fieldTilt','fieldShift','fieldTwist'];
export function normalizeStrokes(input){
 if(!Array.isArray(input))return [];
 return input.slice(0,MAX_STROKES).filter(x=>x&&typeof x==='object').map(x=>{
  const out={enabled:x.enabled!==false};
  for(const key of strokeKeys){
   const [,low,high]=SPATIAL_META[key];
   out[key]=Number.isFinite(x[key])?Math.min(high,Math.max(low,x[key])):SPATIAL_DEFAULTS[key];
  }
  return out;
 }).filter(p=>p.fieldShift||p.fieldTwist);
}
export function strokeIssue(s,undo=false){
 const list=s.fieldStrokes||[];
 if(undo&&(!list.length||s.fieldShift||s.fieldTwist))return 'Azzera o fissa prima il gesto attuale.';
 if(!undo&&list.length>=MAX_STROKES)return 'Otto gesti fissati. Elimina un gesto dal pannello Campo spaziale.';
 if(!undo&&(s.fieldPattern||!(s.fieldShift||s.fieldTwist)))return 'Sposta o torci la forma con il campo sferico.';
 if([...strokeKeys,'fieldPattern'].some(k=>s.controlLocks?.includes(k)||s.motions?.[k]?.enabled||
   s.parameterRoutes?.some(r=>r.enabled!==false&&r.target===k&&r.depth!==0)))return 'Il campo è animato o bloccato. Libera i controlli del campo prima di fissarlo.';
 return '';
}
export function changeStrokes(s,action,index=-1){
 const rows=normalizeStrokes(s.fieldStrokes);
 if(action==='pin'){
  if(strokeIssue(s))return false;
  rows.push(...normalizeStrokes([{...s,enabled:true}]));
  s.fieldShift=s.fieldTwist=0;
 }else if(action==='edit'){
  if(strokeIssue(s,true))return false;
  const last=rows.pop();
  if(!last)return false;
  for(const key of strokeKeys)s[key]=last[key];
  s.fieldPattern=0;
 }else if(action==='toggle'&&rows[index])rows[index].enabled=!rows[index].enabled;
 else if(action==='delete'&&rows[index])rows.splice(index,1);
 else return false;
 s.fieldStrokes=rows;
 return true;
}
export function activeStrokes(s){
 return s._undeformedSource||!s.fieldStrokes?.length?[]:s.fieldStrokes.filter(row=>row.enabled!==false);
}
export function spatialDeformationActive(s){
 return !s._undeformedSource&&!!(s.fieldShift||s.fieldTwist||s.fieldStrokes?.some(p=>p.enabled!==false)||s.motions?.fieldShift?.enabled||s.motions?.fieldTwist?.enabled||
  s._spatialMotionRoute||s.parameterRoutes?.some(row=>row&&row.enabled!==false&&row.depth!==0&&(row.target==='fieldShift'||row.target==='fieldTwist')));
}
// Zero removes the entire program. Pattern 4 keeps the profile dynamic if
// the same timeline needs several of them during playback.
export function spatialDeformationVariant(s){
 if(!spatialDeformationActive(s))return 0;
 if(!s.motions?.fieldPattern?.enabled&&!s.fieldPattern)return 5;
 if(s.fieldStrokes?.length)return 6;
 return s.motions?.fieldPattern?.enabled?4:1+Math.round(s.fieldPattern||0);
}
export function spatialDeformationDefines(variant){
 return variant?'#define PRISMA_FIELD_DEFORMATION\n'+(variant>=5?'#define PRISMA_FIELD_STACK 9\n'+(variant===5?'#define PRISMA_FIELD_PROFILE 0\n#define PRISMA_MERGED_STROKES\n':''):variant<4?'#define PRISMA_FIELD_PROFILE '+(variant-1)+'\n':''):'';
}
function transport(start,time,spacing,sample,lo=-Infinity,hi=Infinity){
 if(!time||start<=lo||start>=hi)return start;
 const sign=Math.sign(time);let remaining=Math.abs(time),x=start;
 let cell=sign>0?Math.floor(x/spacing):Math.ceil(x/spacing)-1;
 for(let i=0;i<7&&remaining>0;i++,cell+=sign){
  const left=Math.max(lo,cell*spacing),right=Math.min(hi,(cell+1)*spacing),edge=sign>0?right:left;
  const edgeSpeed=t=>Math.min(sample(t),4*Math.min(t-lo,hi-t));
  const low=edgeSpeed(left),high=edgeSpeed(right),span=right-left;
  if(span<=0)break;
  const speed=low+(high-low)*(x-left)/span,atEdge=sign>0?high:low;
  if(speed<=1e-7)break;
  const slope=sign*(high-low)/span,dist=Math.abs(edge-x);
  const until=Math.abs(slope)<1e-5?dist/speed:atEdge>1e-7?Math.log(atEdge/speed)/slope:Infinity;
  if(remaining<=until){
   x+=sign*speed*(Math.abs(slope)<1e-5?remaining:Math.expm1(slope*remaining)/slope);
   break;
  }
  x=edge;remaining-=until;
  if(x<=lo||x>=hi)break;
 }
 return x;
}
// Compact monotone chart on the chord of a sphere. Translation in this
// chart keeps the two ends fixed, even under very large overlapping pulls.
// The rationalized quadratic inverse avoids cancellation near the origin.
function chordMotion(x,rho,soft,amount){
 const b=Math.sqrt(Math.max(0,1-rho*rho)),gap=b-Math.abs(x);
 if(gap<=1e-6)return x;
 const u=Math.min(1,Math.max(0,(1-rho)/soft));
 const k=.04+.36*soft*soft;
 const y=(x*(1+k*Math.abs(x)/gap)+amount*u*u*(3-2*u))/b;
 const t=Math.abs(y);
 return b*2*y/(1+t+Math.sqrt((1-t)*(1-t)+4*k*t));
}
// Exact inverse of chordMotion at the brush centre. For a fixed radius,
// the soft boundary limits displacement before the edge can fold over.
export function shiftForDistance(distance,radius,softness=.65){
 const x=Math.max(0,distance)/Math.max(.02,radius);
 if(x>=1)return 1;
 const k=.04+.36*Math.max(.18,softness)**2;
 return Math.min(1,x*(1+k*x/(1-x)));
}
function axes(s){
 const a=(s.fieldAngle??0)*rad,e=(s.fieldTilt??0)*rad,ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
 return [[ca*ce,sa*ce,se],[-sa,ca,0],[-ca*se,-sa*se,ce]];
}
export function spatialDeformLocal(point,s,inverse=false){
 if(!s._undeformedSource&&s.fieldStrokes?.length){
  const rows=activeStrokes(s),live={...s,fieldStrokes:null};
  if(inverse)point=spatialDeformLocal(point,live,true);
  for(let i=0;i<rows.length;i++)point=spatialDeformLocal(point,rows[inverse?rows.length-1-i:i],inverse);
  return inverse?point:spatialDeformLocal(point,live);
 }
 const shift=s.fieldShift||0,twist=(s.fieldTwist||0)*rad;
 if(s._undeformedSource||!(shift||twist))return point;
 const frame=axes(s),r=Math.max(.02,s.fieldRadius??1.5),centre=[s.fieldX||0,s.fieldY||0,s.fieldZ||0];
 const local=point.map((v,i)=>(v-centre[i])/r),q=frame.map(axis=>dot(axis,local));
 const pattern=Math.round(s.fieldPattern||0);
 if(pattern===0&&dot(q,q)>=1)return point;
 const toLocal=(a,b,c)=>centre.map((v,i)=>v+r*(frame[0][i]*a+frame[1][i]*b+frame[2][i]*c));
 // Geometry retains a short transition at hard optical edges. Otherwise a
 // discontinuity would fold a solid or collapse multiple points onto its rim.
 const soft=Math.max(pattern===2?.35:.18,s.fieldSoftness??.65),shape=soft===s.fieldSoftness?s:{...s,fieldSoftness:soft};
 const mask=(a,b,c)=>spatialFieldValue(toLocal(a,b,c),shape);
 const rho=Math.hypot(q[1],q[2]);
 function move(){
  if(pattern===0){q[0]=chordMotion(q[0],rho,soft,inverse?-shift:shift);return;}
  const bound=Infinity;
  const low=pattern===1?-soft:-bound;
  q[0]=transport(q[0],inverse?-shift:shift,.25,a=>mask(a,q[1],q[2]),low,bound);
 }
 function turn(){
  if(!rho)return;
  const angle=Math.atan2(q[2],q[1]),amount=(inverse?-twist:twist)/(pattern===0?1:Math.max(1,rho));
  const end=pattern===2?transport(angle,amount,TAU/8,t=>mask(q[0],rho*Math.cos(t),rho*Math.sin(t))):angle+amount*mask(...q);
  q[1]=Math.cos(end)*rho;q[2]=Math.sin(end)*rho;
 }
 if(inverse){if(twist)turn();if(shift)move();}
 else{if(shift)move();if(twist)turn();}
 return toLocal(...q);
}

// Rotation matrices are stored in column-major order, as in GLSL. Object
// stretch is part of the shape, so the pose removes uniform zoom only.
export function poseBasis(s,cloud){
 const angles=[s.rotateX||0,s.rotateY||0,s.rotateZ||0].map(v=>v*rad);
 const order=cloud?[[0,2,-angles[1]],[1,2,-angles[0]],[0,1,-angles[2]]]:
  [[0,1,angles[2]],[0,2,angles[1]],[1,2,angles[0]]];
 return [0,1,2].map(column=>{
  const v=[0,0,0];v[column]=1;
  for(const [a,b,t] of order){const c=Math.cos(t),n=Math.sin(t),x=v[a],y=v[b];v[a]=c*x+n*y;v[b]=-n*x+c*y;}
  return v;
 });
}
const defaultCloudPose=s=>s.grainSource==='cloud'||(!s.grainSource&&s.engine==='particles');
export function spatialDeformWorld(point,s,inverse=false,cloud=defaultCloudPose(s)){
 if(!spatialDeformationActive(s)||!(s.fieldShift||s.fieldTwist||s.fieldStrokes?.length))return point;
 const basis=poseBasis(s,cloud),origin=[s.positionX||0,s.positionY||0,0],scale=Math.max(.0001,s.scale??1);
 const p=point.map((v,i)=>(v-origin[i])/scale);
 const rest=spatialDeformLocal(p.map((_,i)=>basis.reduce((n,column,j)=>n+column[i]*p[j],0)),s,inverse);
 return basis.map((column,i)=>origin[i]+scale*dot(column,rest));
}
// A point cannot travel between disjoint groups of bounded fields. Include
// the editable stroke in the same calculation so pinning never changes LOD.
export function spatialGroups(s){
 if(s._undeformedSource)return [];
 const rows=activeStrokes(s);
 if(!s.fieldPattern&&(s.fieldShift||s.fieldTwist))rows.push(s);
 const groups=[];
 while(rows.length){
  const group=[rows.pop()];
  for(const a of group)for(let i=rows.length-1;i>=0;i--){
   const b=rows[i];
   if(Math.hypot((a.fieldX||0)-(b.fieldX||0),(a.fieldY||0)-(b.fieldY||0),
      (a.fieldZ||0)-(b.fieldZ||0))<(a.fieldRadius??1.5)+(b.fieldRadius??1.5))group.push(rows.splice(i,1)[0]);
  }
  groups.push(group);
 }
 return groups;
}
export function spatialDeformationBound(s){
 if(s._undeformedSource)return 0;
 const remote=s.fieldPattern?(Math.abs(s.fieldShift||0)+Math.abs(s.fieldTwist||0)*rad)*(s.fieldRadius??1.5):0;
 const reach=Math.max(0,...spatialGroups(s).map(group=>group.reduce((sum,p)=>{
  const angle=Math.min(Math.PI,Math.abs(p.fieldTwist||0)*rad);
  return sum+Math.min(2,Math.abs(p.fieldShift||0)+2*Math.sin(angle/2))*(p.fieldRadius??1.5);
 },0)));
 return (reach+remote)*(s.scale??1);
}
export const SPATIAL_DEFORM_GLSL=`
#ifdef PRISMA_FIELD_DEFORMATION
${spatialFieldGLSL}
uniform vec2 uSpatialMotion;
uniform highp int uSpatialSteps;
uniform vec4 uSpatialObjectPose;
uniform mat3 uSpatialObjectBasis;
#ifdef PRISMA_FIELD_STACK
#ifdef PRISMA_MERGED_STROKES
#define uStrokeCount uMergedCount
#endif
uniform highp int uStrokeCount;
uniform vec4 uStrokeOrigin[PRISMA_FIELD_STACK],uStrokePose[PRISMA_FIELD_STACK],uStrokeMotion[PRISMA_FIELD_STACK];
#ifdef PRISMA_MERGED_STROKES
bool spatialMotionActive(){return uStrokeCount>0;}
#else
bool spatialMotionActive(){return uStrokeCount>0||any(notEqual(uSpatialMotion,vec2(0.)));}
#endif
#else
bool spatialMotionActive(){return any(notEqual(uSpatialMotion,vec2(0.)));}
#endif
#define spatialMotionSoftness uSpatialShape.y
#ifdef PRISMA_FIELD_PROFILE
const float spatialMotionPattern=float(PRISMA_FIELD_PROFILE);
#else
#define spatialMotionPattern uSpatialShape.x
#endif
float spatialMotionMask(vec3 p){
 float softness=max(spatialMotionPattern>1.5?.35:.18,spatialMotionSoftness);
 if(spatialMotionPattern<.5)return 1.-smoothstep(1.-softness,1.,length(p));
 if(spatialMotionPattern<1.5)return smoothstep(-softness,softness,p.x);
 return spatialFieldInBasisSoft(p,softness);
}
float spatialVelocity(vec3 q,float x,float rho,bool angular){
 return spatialMotionMask(angular?vec3(q.x,rho*cos(x),rho*sin(x)):vec3(x,q.yz));
}
float spatialAdvance(vec3 q,float start,float time,float spacing,vec2 bounds,float rho,bool angular){
 if(time==0.||start<=bounds.x||start>=bounds.y)return start;
 float direction=sign(time),remaining=abs(time),x=start;
 float cell=direction>0.?floor(x/spacing):ceil(x/spacing)-1.;
 for(int i=0;i<uSpatialSteps;i++){
  float left=max(bounds.x,cell*spacing),right=min(bounds.y,(cell+1.)*spacing);
  if(right<=left)break;
  float lo=min(spatialVelocity(q,left,rho,angular),4.*min(left-bounds.x,bounds.y-left));
  float hi=min(spatialVelocity(q,right,rho,angular),4.*min(right-bounds.x,bounds.y-right));
  float v=mix(lo,hi,clamp((x-left)/(right-left),0.,1.));
  if(v<=1.e-7)break;
  float k=direction*(hi-lo)/(right-left),edge=direction>0.?right:left,speed=direction>0.?hi:lo;
  float distance=abs(edge-x),ratio=k*distance/v;
  float until=abs(ratio)<.001?distance/v*(1.-ratio*.5+ratio*ratio/3.):speed>1.e-7?log(speed/v)/k:1.e20;
  if(remaining<=until){
   float t=k*remaining;
   float stepTime=abs(t)<.001?remaining*(1.+t*.5+t*t/6.):(exp(t)-1.)/k;
   x=clamp(x+direction*v*stepTime,left,right);break;
  }
  x=edge;remaining-=until;cell+=direction;
  if(x<=bounds.x||x>=bounds.y)break;
 }
 return x;
}
void spatialChord(inout vec3 q,float shift,float rho,float soft){
  float b=sqrt(max(0.,1.-rho*rho)),gap=b-abs(q.x);
  if(gap<=1.e-6)return;
  float k=.04+.36*soft*soft;
  float y=(q.x*(1.+k*abs(q.x)/gap)+shift*smoothstep(0.,soft,1.-rho))/b;
  float t=abs(y);
  q.x=b*2.*y/(1.+t+sqrt((1.-t)*(1.-t)+4.*k*t));
}
void spatialMove(inout vec3 q,float shift,float rho){
 if(spatialMotionPattern<.5){spatialChord(q,shift,rho,max(.18,spatialMotionSoftness));return;}
 float extent=1.e19;
 float low=spatialMotionPattern>.5&&spatialMotionPattern<1.5?-max(.18,spatialMotionSoftness):-extent;
 q.x=spatialAdvance(q,q.x,shift,.25,vec2(low,extent),rho,false);
}
// Some mobile/desktop drivers approximate atan2 with a visible drift after
// compression. Half-angle reduction keeps the series argument below .415.
float spatialAngle(vec2 v){
 vec2 a=abs(v);float z=min(a.x,a.y)/max(a.x,a.y);
 float t=z/(1.+sqrt(1.+z*z)),k=t*t;
 float angle=2.*t*(1.+k*(-1./3.+k*(1./5.+k*(-1./7.+k*(1./9.+k*(-1./11.+k*(1./13.-k/15.)))))));
 if(a.y>a.x)angle=1.570796327-angle;
 if(v.x<0.)angle=3.141592654-angle;
 return v.y<0.?-angle:angle;
}
void spatialTurn(inout vec3 q,float turn,float rho){
 if(rho==0.)return;
 float amount=turn/(spatialMotionPattern<.5?1.:max(1.,rho)),delta;
 if(spatialMotionPattern<1.5)delta=amount*spatialMotionMask(q);
 else{
  float angle=spatialAngle(q.yz);
  delta=spatialAdvance(q,angle,amount,.7853981634,vec2(-1.e19,1.e19),rho,true)-angle;
 }
 q.yz=mat2(cos(delta),sin(delta),-sin(delta),cos(delta))*q.yz;
}
vec3 spatialLive(vec3 local,bool inverse){
 if(all(equal(uSpatialMotion,vec2(0.))))return local;
 mat3 frame=spatialBasis();
 vec3 q=((local-uSpatialCenterRadius.xyz)/uSpatialCenterRadius.w)*frame;
 if(spatialMotionPattern<.5&&dot(q,q)>=1.)return local;
 float rho=length(q.yz);
 if(inverse&&uSpatialMotion.y!=0.)spatialTurn(q,-uSpatialMotion.y,rho);
 if(uSpatialMotion.x!=0.)spatialMove(q,inverse?-uSpatialMotion.x:uSpatialMotion.x,rho);
 if(!inverse&&uSpatialMotion.y!=0.)spatialTurn(q,uSpatialMotion.y,rho);
 return uSpatialCenterRadius.xyz+uSpatialCenterRadius.w*(frame*q);
}
vec3 spatialFieldDeformWorld(vec3 world,bool inverse){
 if(!spatialMotionActive())return world;
 vec3 local=uSpatialObjectBasis*((world-uSpatialObjectPose.xyz)/uSpatialObjectPose.w);
#ifdef PRISMA_FIELD_STACK
 #ifndef PRISMA_MERGED_STROKES
 if(inverse)local=spatialLive(local,true);
 #endif
 for(int i=0;i<uStrokeCount;i++){
  int k=inverse?uStrokeCount-i-1:i;
  vec4 origin=uStrokeOrigin[k];
  vec3 p=(local-origin.xyz)/origin.w;
  if(dot(p,p)>=1.)continue;
  vec4 axis=uStrokePose[k];
  mat3 frame=mat3(vec3(axis.xy*axis.z,axis.w),vec3(-axis.y,axis.x,0.),vec3(-axis.xy*axis.w,axis.z));
  vec3 q=p*frame;
  vec3 m=uStrokeMotion[k].xyz;
  float soft=max(.18,m.z),rho=length(q.yz);
  if(!inverse&&m.x!=0.)spatialChord(q,m.x,rho,soft);
  if(m.y!=0.&&rho>0.){
   float a=(inverse?-m.y:m.y)*(1.-smoothstep(1.-soft,1.,length(q)));
   q.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.yz;
  }
  if(inverse&&m.x!=0.)spatialChord(q,-m.x,rho,soft);
  local=origin.xyz+origin.w*(frame*q);
 }
 #ifndef PRISMA_MERGED_STROKES
 if(!inverse)local=spatialLive(local,false);
 #endif
#else
 local=spatialLive(local,inverse);
#endif
 return (local*uSpatialObjectBasis)*uSpatialObjectPose.w+uSpatialObjectPose.xyz;
}
#endif
`;
const uniforms=new WeakMap();
export function bindSpatialDeformation(gl,program,s,cloud=defaultCloudPose(s)){
 let u=uniforms.get(program);
 if(!u){
  const merged=gl.getUniformLocation(program,'uMergedCount');
  u={merged,count:merged??gl.getUniformLocation(program,'uStrokeCount'),origin:gl.getUniformLocation(program,'uStrokeOrigin[0]'),
   poseRows:gl.getUniformLocation(program,'uStrokePose[0]'),motionRows:gl.getUniformLocation(program,'uStrokeMotion[0]'),
   steps:gl.getUniformLocation(program,'uSpatialSteps'),motion:gl.getUniformLocation(program,'uSpatialMotion'),pose:gl.getUniformLocation(program,'uSpatialObjectPose'),basis:gl.getUniformLocation(program,'uSpatialObjectBasis')};
  uniforms.set(program,u);
 }
 if(u.motion===null&&u.count===null)return;
 const shift=s._undeformedSource?0:s.fieldShift||0,twist=s._undeformedSource?0:s.fieldTwist||0;
 gl.uniform1i(u.steps,7);gl.uniform2f(u.motion,shift,twist*rad);
 const rows=activeStrokes(s);
 if(u.count!==null){
  // The sphere kernel has no separate live uniforms. Treat the current
  // gesture as the last element, exactly as if the user had pinned it.
  if(u.merged!==null&&(shift||twist))rows.push({...s,fieldX:s.fieldX||0,fieldY:s.fieldY||0,fieldZ:s.fieldZ||0,
   fieldRadius:s.fieldRadius??1.5,fieldAngle:s.fieldAngle||0,fieldTilt:s.fieldTilt||0,fieldSoftness:s.fieldSoftness??.65,
   fieldShift:shift,fieldTwist:twist});
  gl.uniform1i(u.count,rows.length);
  if(rows.length){
   gl.uniform4fv(u.origin,rows.flatMap(p=>[p.fieldX,p.fieldY,p.fieldZ,p.fieldRadius]));
   gl.uniform4fv(u.poseRows,rows.flatMap(p=>[Math.cos(rad*p.fieldAngle),Math.sin(rad*p.fieldAngle),Math.cos(rad*p.fieldTilt),Math.sin(rad*p.fieldTilt)]));
   gl.uniform4fv(u.motionRows,rows.flatMap(p=>[p.fieldShift,p.fieldTwist*rad,p.fieldSoftness,0]));
  }
 }
 if(!(shift||twist||rows.length))return;
 setSpatialFieldUniforms(gl,program,s);
 gl.uniform4f(u.pose,s.positionX||0,s.positionY||0,0,Math.max(.0001,s.scale??1));
 const x=s.rotateX||0,y=s.rotateY||0,z=s.rotateZ||0;
 if(u.x!==x||u.y!==y||u.z!==z||u.cloud!==cloud){
  gl.uniformMatrix3fv(u.basis,false,poseBasis(s,cloud).flat());
  Object.assign(u,{x,y,z,cloud});
 }
}
