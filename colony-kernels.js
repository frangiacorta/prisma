import {GROWTH_GLSL} from './growth-material.js?v=439d312a394e';
import {BASE_FORM_GLSL} from './base-forms.js?v=439d312a394e';
import {behaviour} from './fluoddity-core.js?v=439d312a394e';
// Fluoddity3D, Jesse Gelders, MIT (legion/LICENSE). GLSL ES port of
// entity_update, fourier6_6 and canvas_update_3d. Each invocation writes one
// particle. A separate additive raster pass replaces CUDA/GL image atomics.
export const screen=`#version 300 es
void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}`;
const shared=`#version 300 es
precision highp float;precision highp int;
uniform int res,count,stepNo;
uniform highp sampler2D field,xyz,speed;
uniform vec3 settings[12];uniform vec4 sweeps[12];
uniform float cohorts,ruleSeed,randomSeed;
uint pcg(uint s){uint v=s*747796405u+2891336453u,w=((v>>((v>>28u)+4u))^v)*277803737u;return (w>>22u)^w;}
float hash2(float x,float y){return float(pcg(floatBitsToUint(x)^pcg(floatBitsToUint(y))))/4294967295.;}
float param(int i,vec3 pos){
 vec3 a=settings[i];vec4 b=sweeps[i];
 float k=dot(abs(sign(b.xyz)),vec3(1.)),v=a.x;
 if(k>0.)v=mix(a.y,a.z,.5+dot(pos-.5,sign(b.xyz))/k);
 if(b.w!=0.)v+=v*b.w*(hash2(float(stepNo)+v,pos.x+pos.y*1000.)*2.-1.);
 return v;
}
ivec2 cell(ivec3 p){
 p=clamp(p,ivec3(0),ivec3(res-1));
 return p.xy+res*ivec2(p.z%16,p.z/16);
}
vec4 readCell(ivec3 p){return texelFetch(field,cell(p),0);}
vec3 sense(vec3 pos){
 vec3 f=clamp((pos*.5+.5)*float(res)-.5,vec3(0.),vec3(float(res-1)));
 int z=int(f.z);
 vec2 p=f.xy+.5,inv=1./vec2(textureSize(field,0));
 return mix(texture(field,(vec2(cell(ivec3(0,0,z)))+p)*inv).xyz,
 texture(field,(vec2(cell(ivec3(0,0,z+1)))+p)*inv).xyz,fract(f.z));
}
`;
export const diffuse=shared+`
out vec4 outV;
void main(){
 ivec2 uv=ivec2(gl_FragCoord.xy);
 ivec3 p=ivec3(uv%res,uv.x/res+16*(uv.y/res));
 vec3 t=vec3(vec2(p.xy)/float(res),0.);
 float d=clamp(param(10,t),.001,1.),k=4./max(.000001,pow(5.,d*d)-1.);
 ivec3 x=ivec3(1,0,0),y=x.zxy,z=x.yzx;
 vec4 avg=(readCell(p)*k+readCell(p+x)+readCell(p-x)+readCell(p+y)+readCell(p-y)+readCell(p+z)+readCell(p-z))/(6.+k);
 outV=clamp(avg,vec4(-100.),vec4(100.))*clamp(param(9,t),0.,.999);
}`;
export const deposit=shared+`
out vec4 flux;
void main(){
 int i=gl_VertexID;ivec2 q=ivec2(i%1024,i/1024);
 vec3 p=texelFetch(xyz,q,0).xyz;
 float a=clamp(param(9,vec3(p.xy*.5+.5,floor(cohorts*float(i)/float(count))/cohorts)),.001,.999);
 flux=vec4(clamp(texelFetch(speed,q,0).xyz*((1.-a)/a),vec3(-2.),vec3(2.)),min(.2,1.-a));
 vec2 uv=vec2(cell(ivec3((p*.5+.5)*float(res))))+.5;
 gl_Position=vec4(uv*2./vec2(16*res,res*res/16)-1.,0.,1.);gl_PointSize=1.;
}`;
export const add=`#version 300 es
precision highp float;in vec4 flux;out vec4 value;
void main(){value=flux;}`;
export const update=shared+`
uniform vec4 uRule[30],birth,env,flags,forcePt[8],strength[8];
uniform vec2 colour;
${GROWTH_GLSL}
uniform vec3 uSpine[25];
uniform vec4 uAges,uGarden,uFlows,uMotionField;
uniform vec4 envelope,sculpt,boundary;
${BASE_FORM_GLSL}
float signedBody(vec3 p){
 vec3 q=p/max(envelope.xyz,vec3(.02));
 float a=sculpt.x*q.y;
 q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;
 float d=baseFormField(q);
 if(sculpt.y!=0.)d+=sculpt.y*.18*sin(q.x*sculpt.z)*sin(q.y*sculpt.z)*cos(q.z*sculpt.z);
 if(sculpt.w>0.)d=mix(d,length(vec2(length(q.xz)-.71,q.y))-.23,sculpt.w);
 if(boundary.x>0.)d=max(d,boundary.x-length(q.xy-boundary.yz));
 return d*min(envelope.x,min(envelope.y,envelope.z));
}
void contact(inout vec3 p,inout vec3 v){
 if(envelope.w<=0.)return;
 float sd=signedBody(p);
 if(sd<=0.)return;
 vec2 h=vec2(.001,0.);
 vec3 n=normalize(vec3(signedBody(p+h.xyy)-signedBody(p-h.xyy),
 signedBody(p+h.yxy)-signedBody(p-h.yxy),signedBody(p+h.yyx)-signedBody(p-h.yyx))+vec3(.0000001));
 p-=n*min(.1,sd)*envelope.w;
 v-=(1.+boundary.w)*max(0.,dot(n,v))*n*envelope.w;
}
uniform int forceCount,initialized;
layout(location=0)out vec4 nextP;
layout(location=1)out vec4 nextV;
const float pi=3.14159265;
vec3 normal(vec3 p){return p*inversesqrt(max(1.e-23,dot(p,p)));}
vec3 randomBall(float i){
 float a=hash2(i,1.)*6.2831853,h=2.*hash2(i,2.)-1.;
 return vec3(vec2(cos(a),sin(a))*sqrt(max(0.,1.-h*h)),h);
}
float gravity(float a){return .5*sign(a)*pow(10.,4.*(max(.05,abs(a))-1.))*min(1.,abs(a)*20.);}
vec3 initial(float group,float i,float sc){
 float n=ceil(sqrt(cohorts)),j=group+floor((n*n-cohorts)*.5);
 vec3 r=randomBall(i)*pow(hash2(i,17.),.333333);
 if(birth.x==0.)return vec3((mod(j,n)+.5)/n-.5,0.,(floor(j/n)+.5)/n-.5)*1.8*birth.y+vec3(0.,-.85,0.)+r*vec3(1.,.1,1.)*(.09/(n*sc));
 if(birth.x==1.)return r*birth.y;
 if(birth.x==2.)return randomBall(i)*.25*birth.y;
 n=ceil(pow(cohorts,1./3.));j=group+floor((n*n*n-cohorts)*.5);
 return ((vec3(mod(j,n),mod(floor(j/n),n),floor(j/n/n))+.5)/n-.5)*1.8*birth.y+r*(.09/(n*sc));
}
#define AXIAL_FORCE_SETTING 0
#define LATERAL_FORCE_SETTING 1
#define DISABLE_SYMMETRY (flags.x>.5)
float calculate_setting(int key,vec2 pos,float cohort){return param(key,vec3(pos,cohort));}
${behaviour}
void main(){
 ivec2 q=ivec2(gl_FragCoord.xy);int id=q.x+1024*q.y;
 if(id>=count){nextP=nextV=vec4(0.);return;}
 float normIndex=float(id)/float(count),group=floor(cohorts*normIndex);
 float i=float(id)+randomSeed,sc=float(res)/256.;
 vec3 p=texelFetch(xyz,q,0).xyz,v=texelFetch(speed,q,0).xyz;
 vec3 t=vec3(p.xy*.5+.5,group/cohorts);
 if(stepNo==0||id>=initialized||param(11,t)>hash2(normIndex,float(stepNo))){
  nextP=vec4(initial(group,i+float(stepNo),sc),hash2(group,group));
  nextV=vec4(randomBall(i+5.)*.00005,1.);return;
 }
 vec3 u=length(v)>1.e-10?normal(v):randomBall(i),b=sense(p);
 vec3 side=b-u*dot(u,b);
 if(length(side)<1.e-9){
  vec3 axis=normal(cross(u,abs(u.y)<.94?vec3(0,1,0):vec3(1,0,0)));
  float theta=6.2831853*hash2(float(stepNo)+normIndex,randomSeed);
  side=axis*cos(theta)+cross(u,axis)*sin(theta);
 }
 side=normal(side);
 mat3 plane=mat3(u,side,cross(u,side));
 float angle=param(6,t)*pi,dist=.005/sc*param(8,t),gain=38.855*sc*param(2,t);
 vec3 L=(sense(p+dist*(cos(angle)*u+sin(angle)*side))*plane)*gain;
 vec3 R=(sense(p+dist*(cos(angle)*u-sin(angle)*side))*plane)*gain;
 Rule activeRule;
 for(int j=0;j<10;j++){
  vec4 ext=uRule[3*j+2];
  activeRule.centers[j]=FourierCenter(uRule[3*j],uRule[3*j+1],ext.xy,ext.zw);
 }
 mutate_rule(activeRule,param(3,t),group+ruleSeed);
 vec3 force,strafe;vec2 pigment;
 calculate_entity_behavior(L,R,activeRule,t.xy,t.z,force,strafe,pigment);
 float gainForce=param(7,t)/sc;
 v=v*param(4,t)+plane*force*(gainForce/400.);
 p+=v+plane*strafe*(gainForce*param(5,t)/20.);
 v.y-=.01/sc*gravity(env.x);p.y-=.01/sc*gravity(env.y);
 for(int j=0;j<8;j++){
  if(j>=forceCount)break;
  vec3 d=forcePt[j].xyz-p;
  float k=1.-smoothstep(0.,forcePt[j].w,length(d));
  v+=.002*k*(normal(d)*strength[j].x+vec3(d.y,-d.x,0.)*strength[j].y);
 }
 if(uGrowthShape.x>0.){
  vec4 tissue=organicGrowth(p*1.28);
  vec3 grad=tissue.yzw/(1.+length(tissue.yzw));
  v+=.006*uGrowthShape.x*grad*(.25+uGrowthShape.z);
 }
 // Sample the active part of the same stem used by the botanical mesh.
 float response=uMotionField.x;
 if(response>0.){
  float age=max(max(uAges.x,uAges.y),max(uAges.z,uAges.w));
  if(age>0.){
   float len=max(.02,abs(uGarden.x));
   float t=clamp((p.y+.86)/(1.73*len),0.,min(age/.32,1.));
   int k=min(23,int(t*24.));
   vec3 axis=mix(uSpine[k],uSpine[k+1],t*24.-float(k))*.625;
   axis.y=axis.y*uGarden.x-.86;
   axis.x+=uGarden.w*t*t*.26;
   float a=group*2.39996323+t*3.;
   axis.xz+=vec2(cos(a),sin(a))*smoothstep(.26,1.,t)*uGarden.y*uAges.y*.5;
   vec3 pull=axis-p;
   v+=response*min(1.,age)*(.003+.002*uAges.w*uGarden.z)*pull/(.2+length(pull));
   v.y+=.0015*response*uAges.x*sign(uGarden.x);
  }
  if(uFlows.x>0.){
   float ring=.22+uFlows.z*.41;
   float radial=length(p.xz);
   vec3 around=normal(vec3(-p.z,0.,p.x));
   v+=response*uFlows.x*(.002*around*uFlows.y-.003*normal(vec3(p.x,0.,p.z))*(radial-ring));
  }
  if(uFlows.w>0.){
   float pressure=uFlows.w*response;
   v+=.0006*pressure*vec3(sin(6.*p.y),min(2.,uMotionField.z*.5),cos(6.*p.x))*uMotionField.y;
   v*=1.-.12*pressure*clamp(uMotionField.w,0.,1.);
  }
 }
 contact(p,v);
 if(flags.z>.5&&length(p)>.97){vec3 n=normal(p);p=n*.97;v-=1.85*max(dot(v,n),0.)*n;}
 if(any(greaterThan(abs(p),vec3(1.)))){
  if(birth.z==1.){p=initial(group,i+float(stepNo),sc);v=randomBall(i)*.00005;}
  else if(birth.z==2.)p=fract(p*.5+.5)*2.-1.;
  else {v=mix(v,-v,greaterThan(abs(p),vec3(1.)));p=clamp(sign(p)*(1.-abs(1.-abs(p))),-1.,1.);}
 }
 if(any(isnan(p))||any(isinf(p))){p=initial(group,i,sc);v=vec3(0.);}
 nextP=vec4(p,flags.y>.5?hash2(group,group):abs(colour.x*pigment.x));
 nextV=vec4(v,step(.0031*colour.y,length(b)));
}`;
