import {DEFORM_STACK_GLSL,deformPoint,deformationRows,deformationBound,deformationStretch} from './deformation-stack.js?v=0ed022db8ea9';
import {SPATIAL_DEFORM_GLSL,spatialGroups,spatialDeformationActive,spatialDeformationBound,spatialDeformWorld} from './spatial-deformation.js?v=0ed022db8ea9';
// Three transverse shears have unit Jacobian determinant. Each offset depends
// only on the two coordinates it leaves intact, so reversing their order gives
// an exact inverse even when the finest bands are enabled.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function flowWarpUniforms(s){
 const strength=clamp(s.flowWarpAmount||0,-1,1);
 const size=clamp(s.flowWarpScale??1,.25,3)*Math.max(.001,s.scale??1);
 return [.38*size*strength,2.55/size,clamp(s.flowWarpDetail??.4,0,1),s._flowWarpPhase||0];
}
export function flowWarpBound(s){
 const stages=deformationBound(s)+spatialDeformationBound(s);
 if(!s.flowWarpAmount)return stages;
 const [distance,,detail]=flowWarpUniforms(s);
 return stages+2*Math.abs(distance)*(1+.26*detail+.09*detail*detail);
}
export function flowWarpSlope(s){
 const gain=p=>Math.exp(2*Math.abs(p.fieldShift||0))*(1+Math.abs(p.fieldTwist||0)*Math.PI/120);
 const stretch=Math.max(1,...spatialGroups(s).map(group=>group.reduce((v,p)=>v*gain(p),1)));
 // Marching the entire scene with the product of local gradients exhausts
 // the ray budget even on unobstructed rays. Refine near hits by bisection.
 const local=s.fieldPattern&&!s._undeformedSource?gain(s):1;
 const stages=deformationStretch(s)*Math.min(5,stretch)*local;
 if(!s.flowWarpAmount)return stages-1;
 const [distance,frequency,detail]=flowWarpUniforms(s);
 // The spectral norm of one shear with gradient length g is
 // sqrt(1+(g/2)^2)+g/2. Bound all three for conservative distance marching.
 const half=.5*Math.abs(distance)*frequency*(1+.55*detail+.41*detail*detail);
 return stages*(Math.sqrt(1+half*half)+half)**3-1;
}
// The editor queries the same shape when positioning a light in the material.
export function flowWarpInversePoint(s,world){
 const stages=deformationRows(s);
 if(!s.flowWarpAmount&&!stages.length)return spatialDeformationActive(s)?spatialDeformWorld(world,s,true):world;
 const [a,k,d,t]=flowWarpUniforms(s);
 function shear(x,y,phase){
  const wave=(u,v,time)=>Math.sin(k*(x*u+y*v)+time)-Math.sin(time);
  return a*(wave(.91,.414,phase)+d*(.26*wave(-.84,1.93,.71-phase)+.09*d*wave(4.2,-1.7,1.23+phase)));
 }
 const cx=s.positionX||0,cy=s.positionY||0;
 let x=world[0]-cx,y=world[1]-cy,z=world[2];
 if(stages.length)[x,y,z]=deformPoint([x,y,z],stages,true);
 z-=shear(x,y,4.1887902+t);
 y-=shear(z,x,2.0943951-t);
 x-=shear(y,z,t);
 return spatialDeformWorld([x+cx,y+cy,z],s,true);
}
export const FLOW_WARP_GLSL=`
${DEFORM_STACK_GLSL}
${SPATIAL_DEFORM_GLSL}
uniform vec4 uFlowWarp; // displacement, spatial frequency, fine bands, phase
uniform vec3 uFlowWarpCenter;
bool spatialWarpActive(){
#ifdef PRISMA_FIELD_DEFORMATION
 if(spatialMotionActive())return true;
#endif
 return uFlowWarp.x!=0.||uDeformCount>0;
}
float flowShear(vec2 p,float t){
 vec2 q=p*uFlowWarp.y;
 float offset=sin(dot(q,vec2(.91,.414))+t)-sin(t);
 if(uFlowWarp.z>0.){
  float band=sin(dot(q,vec2(-.84,1.93))-t+.71)-sin(.71-t);
  float grain=sin(dot(q,vec2(4.2,-1.7))+t+1.23)-sin(t+1.23);
  offset+=uFlowWarp.z*(.26*band+.09*uFlowWarp.z*grain);
 }
 return uFlowWarp.x*offset;
}
vec3 legacyFlowForward(vec3 world){
 if(uFlowWarp.x==0.)return world;
 vec3 p=world-uFlowWarpCenter;
 p.x+=flowShear(p.yz,uFlowWarp.w);
 p.y+=flowShear(p.zx,2.0943951-uFlowWarp.w);
 p.z+=flowShear(p.xy,4.1887902+uFlowWarp.w);
 return p+uFlowWarpCenter;
}
vec3 flowWarpInverse(vec3 world){
 if(uDeformCount>0)world=deformStack(world-uFlowWarpCenter,true)+uFlowWarpCenter;
 if(uFlowWarp.x!=0.){
  vec3 p=world-uFlowWarpCenter;
  p.z-=flowShear(p.xy,4.1887902+uFlowWarp.w);
  p.y-=flowShear(p.zx,2.0943951-uFlowWarp.w);
  p.x-=flowShear(p.yz,uFlowWarp.w);
  world=p+uFlowWarpCenter;
 }
#ifdef PRISMA_FIELD_DEFORMATION
 world=spatialFieldDeformWorld(world,true);
#endif
 return world;
}
vec3 flowWarpForward(vec3 world){
#ifdef PRISMA_FIELD_DEFORMATION
 world=spatialFieldDeformWorld(world,false);
#endif
 vec3 p=legacyFlowForward(world);
 return uDeformCount>0?deformStack(p-uFlowWarpCenter,false)+uFlowWarpCenter:p;
}
vec2 flowShearGradient(vec2 p,float t){
 vec2 q=p*uFlowWarp.y;
 vec2 major=vec2(.91,.414),second=vec2(-.84,1.93),third=vec2(4.2,-1.7);
 vec2 gradient=cos(dot(q,major)+t)*major;
 if(uFlowWarp.z>0.)gradient+=uFlowWarp.z*(.26*cos(dot(q,second)-t+.71)*second
                        +.09*uFlowWarp.z*cos(dot(q,third)+t+1.23)*third);
 return gradient*(uFlowWarp.x*uFlowWarp.y);
}
// Transport the material frame using J on tangents and inverse-transpose J on
// normals. Only fold/sheet shaders call this; spherical sprites do not need it.
void legacyFlowFrame(vec3 world,inout vec3 normal,inout vec3 tangent){
 vec3 p=world-uFlowWarpCenter;
 float t=uFlowWarp.w;
 vec2 g=flowShearGradient(p.yz,t);
 tangent.x+=dot(g,tangent.yz);normal.yz-=g*normal.x;
 p.x+=flowShear(p.yz,t);
 g=flowShearGradient(p.zx,2.0943951-t);
 tangent.y+=dot(g,tangent.zx);normal.zx-=g*normal.y;
 p.y+=flowShear(p.zx,2.0943951-t);
 g=flowShearGradient(p.xy,4.1887902+t);
 tangent.z+=dot(g,tangent.xy);normal.xy-=g*normal.z;
 normal/=max(.000001,length(normal));
 tangent/=max(.000001,length(tangent));
}
void flowWarpFrame(vec3 world,inout vec3 normal,inout vec3 tangent){
#ifdef PRISMA_FIELD_DEFORMATION
 if(spatialMotionActive()){
  float epsilon=max(.00001,.001*uSpatialCenterRadius.w*uSpatialObjectPose.w);
  vec3 b=cross(normal,tangent);
  vec3 t=spatialFieldDeformWorld(world+tangent*epsilon,false)-spatialFieldDeformWorld(world-tangent*epsilon,false);
  b=spatialFieldDeformWorld(world+b*epsilon,false)-spatialFieldDeformWorld(world-b*epsilon,false);
  vec3 n=cross(t,b);
  if(dot(t,t)>1.e-24)tangent=normalize(t);
  if(dot(n,n)>1.e-24)normal=normalize(n);
  world=spatialFieldDeformWorld(world,false);
 }
#endif
 if(uFlowWarp.x!=0.)legacyFlowFrame(world,normal,tangent);
 if(uDeformCount==0)return;
 vec3 p=legacyFlowForward(world)-uFlowWarpCenter;
 for(int i=0;i<3;i++){
  if(i>=uDeformCount)break;
  vec4 row=uDeformRows[i];
  float epsilon=max(.00001,.001*row.w);
  vec3 bitangent=cross(normal,tangent);
  vec3 t=deformStage(p+tangent*epsilon,row,false)-deformStage(p-tangent*epsilon,row,false);
  vec3 b=deformStage(p+bitangent*epsilon,row,false)-deformStage(p-bitangent*epsilon,row,false);
  vec3 n=cross(t,b);
  tangent=t/max(1.e-12,length(t));
  if(dot(n,n)>1.e-24)normal=normalize(n);
  p=deformStage(p,row,false);
 }
}`;
