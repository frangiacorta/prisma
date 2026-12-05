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
 if(!s.flowWarpAmount)return 0;
 const [distance,,detail]=flowWarpUniforms(s);
 return 2*Math.abs(distance)*(1+.26*detail+.09*detail*detail);
}
export function flowWarpSlope(s){
 if(!s.flowWarpAmount)return 0;
 const [distance,frequency,detail]=flowWarpUniforms(s);
 // The spectral norm of one shear with gradient length g is
 // sqrt(1+(g/2)^2)+g/2. Bound all three for conservative distance marching.
 const half=.5*Math.abs(distance)*frequency*(1+.55*detail+.41*detail*detail);
 return (Math.sqrt(1+half*half)+half)**3-1;
}
// The editor queries the same shape when positioning a light in the material.
export function flowWarpInversePoint(s,world){
 if(!s.flowWarpAmount)return world;
 const [a,k,d,t]=flowWarpUniforms(s);
 function shear(x,y,phase){
  const wave=(u,v,time)=>Math.sin(k*(x*u+y*v)+time)-Math.sin(time);
  return a*(wave(.91,.414,phase)+d*(.26*wave(-.84,1.93,.71-phase)+.09*d*wave(4.2,-1.7,1.23+phase)));
 }
 const cx=s.positionX||0,cy=s.positionY||0;
 let x=world[0]-cx,y=world[1]-cy,z=world[2];
 z-=shear(x,y,4.1887902+t);
 y-=shear(z,x,2.0943951-t);
 x-=shear(y,z,t);
 return [x+cx,y+cy,z];
}
export const FLOW_WARP_GLSL=`
uniform vec4 uFlowWarp; // displacement, spatial frequency, fine bands, phase
uniform vec3 uFlowWarpCenter;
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
vec3 flowWarpForward(vec3 world){
 if(uFlowWarp.x==0.)return world;
 vec3 p=world-uFlowWarpCenter;
 p.x+=flowShear(p.yz,uFlowWarp.w);
 p.y+=flowShear(p.zx,2.0943951-uFlowWarp.w);
 p.z+=flowShear(p.xy,4.1887902+uFlowWarp.w);
 return p+uFlowWarpCenter;
}
vec3 flowWarpInverse(vec3 world){
 if(uFlowWarp.x==0.)return world;
 vec3 p=world-uFlowWarpCenter;
 p.z-=flowShear(p.xy,4.1887902+uFlowWarp.w);
 p.y-=flowShear(p.zx,2.0943951-uFlowWarp.w);
 p.x-=flowShear(p.yz,uFlowWarp.w);
 return p+uFlowWarpCenter;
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
void flowWarpFrame(vec3 world,inout vec3 normal,inout vec3 tangent){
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
}`;
