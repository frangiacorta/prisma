// Coordinates are in the same stretched, object-local space as material fields.
// Integrate a piecewise-linear velocity exactly on each interval. Reversing
// time traverses the same intervals without folding a hard-edged mask.
import {spatialFieldGLSL,spatialFieldValue,setSpatialFieldUniforms} from './spatial-field.js?v=f02b68a74e6b';

const rad=Math.PI/180,TAU=2*Math.PI;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function spatialDeformationActive(s){
 return !s._undeformedSource&&!!(s.fieldShift||s.fieldTwist||s.motions?.fieldShift?.enabled||s.motions?.fieldTwist?.enabled||
  s._spatialMotionRoute||s.parameterRoutes?.some(row=>row&&row.enabled!==false&&row.depth!==0&&(row.target==='fieldShift'||row.target==='fieldTwist')));
}
// Zero removes the entire program. Pattern 4 keeps the profile dynamic if
// the same timeline needs several of them during playback.
export function spatialDeformationVariant(s){
 if(!spatialDeformationActive(s))return 0;
 return s.motions?.fieldPattern?.enabled?4:1+Math.round(s.fieldPattern||0);
}
export function spatialDeformationDefines(variant){
 return variant?'#define PRISMA_FIELD_DEFORMATION\n'+(variant<4?'#define PRISMA_FIELD_PROFILE '+(variant-1)+'\n':''):'';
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
function axes(s){
 const a=(s.fieldAngle??0)*rad,e=(s.fieldTilt??0)*rad,ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
 return [[ca*ce,sa*ce,se],[-sa,ca,0],[-ca*se,-sa*se,ce]];
}
export function spatialDeformLocal(point,s,inverse=false){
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
  const bound=pattern===0?Math.sqrt(Math.max(0,1-rho*rho)):Infinity;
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
 if(!spatialDeformationActive(s)||!(s.fieldShift||s.fieldTwist))return point;
 const basis=poseBasis(s,cloud),origin=[s.positionX||0,s.positionY||0,0],scale=Math.max(.0001,s.scale??1);
 const p=point.map((v,i)=>(v-origin[i])/scale);
 const rest=spatialDeformLocal(p.map((_,i)=>basis.reduce((n,column,j)=>n+column[i]*p[j],0)),s,inverse);
 return basis.map((column,i)=>origin[i]+scale*dot(column,rest));
}
export function spatialDeformationBound(s){
 if(s._undeformedSource)return 0;
 const angle=Math.min(Math.PI,Math.abs(s.fieldTwist||0)*rad);
 // On a bounded sphere this is a chord; the unbounded profiles attenuate
 // angle by 1/rho outside one radius, so the remote limit is the arc length.
 const transverse=s.fieldPattern?angle:2*Math.sin(angle/2);
 return (Math.abs(s.fieldShift||0)+transverse)*(s.fieldRadius??1.5)*(s.scale??1);
}
export const SPATIAL_DEFORM_GLSL=`
#ifdef PRISMA_FIELD_DEFORMATION
${spatialFieldGLSL}
uniform vec2 uSpatialMotion;
uniform highp int uSpatialSteps;
uniform vec4 uSpatialObjectPose;
uniform mat3 uSpatialObjectBasis;
bool spatialMotionActive(){return any(notEqual(uSpatialMotion,vec2(0.)));}
#ifdef PRISMA_FIELD_PROFILE
const float spatialMotionPattern=float(PRISMA_FIELD_PROFILE);
#else
#define spatialMotionPattern uSpatialShape.x
#endif
float spatialMotionMask(vec3 p){
 float softness=max(spatialMotionPattern>1.5?.35:.18,uSpatialShape.y);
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
void spatialMove(inout vec3 q,float shift,float rho){
 float extent=spatialMotionPattern<.5?sqrt(max(0.,1.-rho*rho)):1.e19;
 float low=spatialMotionPattern>.5&&spatialMotionPattern<1.5?-max(.18,uSpatialShape.y):-extent;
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
vec3 spatialFieldDeformWorld(vec3 world,bool inverse){
 if(!spatialMotionActive())return world;
 mat3 frame=spatialBasis();
 vec3 local=uSpatialObjectBasis*((world-uSpatialObjectPose.xyz)/uSpatialObjectPose.w);
 vec3 q=((local-uSpatialCenterRadius.xyz)/uSpatialCenterRadius.w)*frame;
 float rho=length(q.yz);
 if(spatialMotionPattern<.5&&dot(q,q)>=1.)return world;
 if(inverse&&uSpatialMotion.y!=0.)spatialTurn(q,-uSpatialMotion.y,rho);
 if(uSpatialMotion.x!=0.)spatialMove(q,inverse?-uSpatialMotion.x:uSpatialMotion.x,rho);
 if(!inverse&&uSpatialMotion.y!=0.)spatialTurn(q,uSpatialMotion.y,rho);
 local=uSpatialCenterRadius.xyz+uSpatialCenterRadius.w*(frame*q);
 return (local*uSpatialObjectBasis)*uSpatialObjectPose.w+uSpatialObjectPose.xyz;
}
#endif
`;
const uniforms=new WeakMap();
export function bindSpatialDeformation(gl,program,s,cloud=defaultCloudPose(s)){
 let u=uniforms.get(program);
 if(!u){
  u={steps:gl.getUniformLocation(program,'uSpatialSteps'),motion:gl.getUniformLocation(program,'uSpatialMotion'),pose:gl.getUniformLocation(program,'uSpatialObjectPose'),basis:gl.getUniformLocation(program,'uSpatialObjectBasis')};
  uniforms.set(program,u);
 }
 if(u.motion===null)return;
 const shift=s._undeformedSource?0:s.fieldShift||0,twist=s._undeformedSource?0:s.fieldTwist||0;
 gl.uniform1i(u.steps,7);gl.uniform2f(u.motion,shift,twist*rad);
 if(!(shift||twist))return;
 setSpatialFieldUniforms(gl,program,s);
 gl.uniform4f(u.pose,s.positionX||0,s.positionY||0,0,Math.max(.0001,s.scale??1));
 const x=s.rotateX||0,y=s.rotateY||0,z=s.rotateZ||0;
 if(u.x!==x||u.y!==y||u.z!==z||u.cloud!==cloud){
  gl.uniformMatrix3fv(u.basis,false,poseBasis(s,cloud).flat());
  Object.assign(u,{x,y,z,cloud});
 }
}
