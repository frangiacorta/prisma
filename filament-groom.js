// Choose one neighboring hue for the entire strand, including its branches.
export const FILAMENT_TINT_GLSL=`
uniform vec4 uHairTint;
vec3 tintedFilament(vec3 dye,float amount,float scatter,float strand){
 if(amount<=0.)return dye;
 float shift=scatter*(2.*strand-1.);
 vec3 adjacent=shift<0.?uHairTint.gbr:uHairTint.brg;
 vec3 pigment=mix(uHairTint.rgb,adjacent,.36*abs(shift))*(1.-.24*abs(shift));
 return mix(dye,pigment,amount);
}`;

export const FILAMENT_GROOM=`
#ifndef FILAMENT_WRAP_MIN
#define FILAMENT_WRAP_MIN .04
#endif
uniform sampler2D uRoots,uNormals;
uniform vec4 uHairA,uHairB,uHairC,uHairD,uHairBase,uHairBranch;
#ifndef BOTANICAL_FILAMENTS
uniform vec3 uFocus;
#endif
uniform float uSeed,uSegments,uHairScatter,uTube,uSides,uRootCore,uTubeDepth;uniform ivec2 uRootOrder;
uniform int uInstanceStart;
float spatialStrandLengthScale=1.;
float rnd(float x){return fract(sin(x*127.1+uSeed)*43758.5453);}
vec3 guide(float id,float count){float z=1.-2.*(id+.5)/count,a=id*2.39996323+uSeed;return normalize(vec3(cos(a)*sqrt(max(0.,1.-z*z)),sin(a)*sqrt(max(0.,1.-z*z)),z)+uHairScatter/sqrt(count)*vec3(rnd(id+41.)-.5,rnd(id+71.)-.5,rnd(id+91.)-.5)*2.);}
float strandLength(float id,float clusterId){float variation=mix(rnd(id+19.),.75*rnd(clusterId+114.)+.25*rnd(id+19.),uHairC.x);return spatialStrandLengthScale*uHairA.x*mix(1.,.12+.88*variation,uHairB.x);}
float baseHeight(float len,float r){return min(len*.4,r*uHairBase.y);}
float strandRadius(float t,float len){
 float r=uHairA.y*.5*min(1.,spatialStrandLengthScale*uHairA.x/.025),embed=min(uHairA.y*.65,len*.08),height=len*t-embed*(1.-smoothstep(0.,.3,t));
 float q=clamp(1.-height/max(.00001,baseHeight(len,r)),0.,1.);
 float profile=mix(q,1.-sqrt(max(0.,1.-q*q)),uHairBase.z);
 return r*(mix(1.,max(.002,pow(max(0.,1.-t),.85)),uHairA.z)+uHairBase.x*profile);
}
vec3 strand(vec3 root,vec3 n,float id,float clusterId,float t){
 vec3 axis=abs(n.y)<.95?vec3(0,1,0):vec3(1,0,0),b=normalize(cross(n,axis)),c=cross(n,b);
 float az=rnd(id+7.)*6.2831853;vec3 side=b*cos(az)+c*sin(az),around=normalize(cross(vec3(0,1,.0001),n));
 float len=strandLength(id,clusterId),phase=uHairD.x*6.2831853;
 vec3 cluster=guide(clusterId,uHairC.y);
 vec3 offset=cluster-normalize(root);offset-=n*dot(offset,n);
 vec3 groupSide=normalize(cross(cluster,vec3(.01,1,.001)));side=normalize(mix(side,groupSide,uHairC.x*.9));float embed=min(uHairA.y*.65,len*.08);vec3 p=root+n*(len*t-embed*(1.-smoothstep(0.,.3,t)))+side*uHairB.y*len*t*t*.8+around*uHairB.z*len*t*smoothstep(0.,.15,t);
 #if WRAPPED_STRANDS
 if(abs(uHairA.w)>.0001){
  float radius=max(FILAMENT_WRAP_MIN,length(root)),amount=smoothstep(0.,.24,abs(uHairA.w));
  vec3 radial=root/radius;
  vec3 tangent=mix(side,around*(uHairB.z<0.?-1.:1.),abs(uHairB.z)*.82);
  tangent-=radial*dot(tangent,radial);
  tangent=normalize(tangent+cross(radial,axis)*.00001);
  float turn=uHairA.w*6.2831853*t*len/1.4;
  vec3 wrapped=(radius-embed*(1.-smoothstep(0.,.3,t))+len*t*.12)*(radial*cos(turn)+tangent*sin(turn));
  p=mix(p,wrapped,amount);
 }
 #endif
 p+=uHairC.x*offset*(min(length(root),1.5)*min(1.,spatialStrandLengthScale)+len)*smoothstep(0.,1.,t)*(1.-uHairC.z*t*t*.65);
 p+=side*uHairC.x*uHairC.z*len*t*t*.25;
 float curlAngle=t*(6.283185*uHairD.w)+az;
 p+=uHairB.w*len*t*(b*(cos(curlAngle)-cos(az))+c*(sin(curlAngle)-sin(az)))*.18;
 p+=uHairC.w*len*t*(b*sin(t*21.+az)*.1+c*sin(t*17.+az*2.)*.1);
 p+=uHairD.y*len*t*t*(b*sin(phase+dot(root,vec3(2,3,4))-t*4.)+c*cos(phase+root.y*4.-t*3.));
 return p;
}
vec3 hairPoint(vec3 root,vec3 normal,float id,float cluster,float t,float split,float extent){
 vec3 p=strand(root,normal,id,cluster,mix(t,mix(split,1.,t),extent>0.?1.:0.));
 if(extent>0.){
  vec3 axis=abs(normal.y)<.95?vec3(0,1,0):vec3(1,0,0);
  vec3 u=normalize(cross(normal,axis)),v=cross(normal,u);
  float angle=rnd(id+31.)*6.2831853;
  vec3 direction=u*cos(angle)+v*sin(angle);
  vec3 joint=strand(root,normal,id,cluster,split);
  p=mix(joint,p,extent)+direction*strandLength(id,cluster)*uHairBranch.z*extent*t*t*.55;
 }
 return deformWorld(toWorld(p));
}
float axisTime(float t,float len,bool branch){
 if(uTube<.5||branch)return t;
 float foot=min(.45,(min(uHairA.y*.65,len*.08)+baseHeight(len,uHairA.y*.5))/max(.00001,len));
 float focused=t<.3?foot*pow(t/.3,1.4):mix(foot,1.,(t-.3)/.7);
 return mix(t*t,focused,smoothstep(0.,.15,uHairBase.x));
}
void axisSample(vec3 root,vec3 n,float id,float cluster,float t,float split,float extent,out vec3 p,out vec3 tangent){
 p=hairPoint(root,n,id,cluster,t,split,extent);
 vec3 next=hairPoint(root,n,id,cluster,min(1.,t+.002),split,extent);
 vec3 prev=hairPoint(root,n,id,cluster,max(0.,t-.002),split,extent);
 tangent=normalize(next-prev);
}
`;

export function bindFilamentGroom(write,s,branches){
 write('uHairA',s.filLength,s.filWidth,s.filTaper,s.filWrap);
 write('uHairB',s.filVariation,s.filBend,s.filComb,s.filCurl);
 write('uHairC',s.filClump,s.filClumps,s.filSpread,s.filFrizz);
 write('uHairD',s.filPhase,s.filWind,s.filRibbon,s.filCurlTurns);
 write('uHairBase',s.filBaseWidth,s.filBaseHeight,s.filBaseCurve,s.filBaseBlend);
 write('uHairBranch',0,s.filBranchLength,s.filBranchSpread,branches);
}
