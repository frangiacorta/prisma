import {sectionOnlyGLSL,geometryUniforms} from './geometry-operators.js?v=8ebd98b0900c';
import {strandSitesGLSL,strandSites} from './hosted-grains.js?v=8ebd98b0900c';
import {probe,picking} from './scene-pick.js?v=8ebd98b0900c';
import {gpuDeadline} from './render-guard.js?v=8ebd98b0900c';
import {canvasColorFormat,canvasColorType} from './playground-deck-buffer.js?v=8ebd98b0900c';
import {FILAMENT_GROOM as GROOM,FILAMENT_TINT_GLSL,bindFilamentGroom} from './filament-groom.js?v=8ebd98b0900c';
import {linearRgb as rgb,PHOTO_GAMMA_GLSL} from './material-color.js?v=8ebd98b0900c';
import {GROWTH_GLSL,bindGrowth} from './growth-material.js?v=8ebd98b0900c';
import {FIBER_MATERIAL_GLSL,fiberMaterialUniform} from './fiber-material.js?v=8ebd98b0900c';
import {NACRE_GLSL,uploadCellular} from './cellular-form.js?v=8ebd98b0900c';
import {BASE_FORM_GLSL} from './base-forms.js?v=8ebd98b0900c';
import {flowWarpBound} from './flow-warp.js?v=8ebd98b0900c';
import {SOLID_FORCES_GLSL,uploadSolidForces} from './solid-forces.js?v=8ebd98b0900c';
import {specializeLightRig,FILM_SPECTRUM,FILM_PATTERN_GLSL,FORM_MATERIAL_GLSL,FRACTAL_LOCAL_MATERIAL_GLSL,uploadFractalMaterial} from './solid-renderer.js?v=8ebd98b0900c';
import {FILAMENT_DEFAULTS} from './filament-model.js?v=8ebd98b0900c';
import {materialCavity} from './particle-shading.js?v=8ebd98b0900c';
import {focusSlope} from './finishing.js?v=8ebd98b0900c';
import {SURFACE_LIGHT_GLSL} from './surface-light.js?v=8ebd98b0900c';
import {volumeCameraGLSL,activeVolumeTravel} from './volume-camera.js?v=8ebd98b0900c';
import {spatialFieldGLSL,spatialFieldScale,setSpatialFieldUniforms} from './spatial-field.js?v=8ebd98b0900c';

// Instanced tapered strands attached to the existing implicit surface. Geometry,
// depth, shadows and colour share the same pass for preview and export.
import {spatialDeformationDefines,SPATIAL_DEFORM_GLSL} from './spatial-deformation.js?v=8ebd98b0900c';
const HEADER='#version 300 es\nprecision highp float;precision highp int;\n';
const QUAD=HEADER+`void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const SPACE=`
${spatialFieldGLSL}
uniform vec4 uFrame,uAxes,uAngles,uCameraSize;
uniform vec3 uCameraX,uCameraY,uCameraZ;
uniform float uLens,uVolumeDolly;
${volumeCameraGLSL}
mat2 turn(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
vec3 toLocal(vec3 p){p.xy-=uFrame.yz;p/=uFrame.x;p.xy=turn(uAngles.z)*p.xy;p.xz=turn(uAngles.y)*p.xz;p.yz=turn(uAngles.x)*p.yz;return p/uAxes.xyz;}
vec3 toWorld(vec3 p){p*=uAxes.xyz;p.yz=turn(-uAngles.x)*p.yz;p.xz=turn(-uAngles.y)*p.xz;p.xy=turn(-uAngles.z)*p.xy;p*=uFrame.x;p.xy+=uFrame.yz;return p;}
vec3 normalWorld(vec3 n){n/=uAxes.xyz;n.yz=turn(-uAngles.x)*n.yz;n.xz=turn(-uAngles.y)*n.xz;n.xy=turn(-uAngles.z)*n.xy;return normalize(n);}
vec3 strandView(vec3 p){return uVolumeDolly>0.?volumeViewDirection(p,uCameraSize.zw,1.,uVolumeDolly):uCameraZ;}
float strandPixel(vec3 p){return uVolumeDolly>0.?2./(uCameraSize.w*volumeCameraNdcScale(p,uCameraSize.zw,1.,uVolumeDolly).y):2.*uCameraSize.y/uCameraSize.w;}
vec4 project(vec3 p){if(uVolumeDolly>0.)return volumeCameraProject(p,uCameraSize.zw,1.,uVolumeDolly);
 vec2 xy=vec2(dot(p,uCameraX),dot(p,uCameraY));
 // Invert the radial camera mapping used by the solid ray tracer.
 if(abs(uLens)>.00001){vec2 target=xy;float r=length(target),x=r;for(int i=0;i<8;i++)x=max(0.,x-(x*(1.+uLens*x*x*.18)-r)/max(.1,1.+uLens*x*x*.54));xy*=x/max(.00001,r);}
 return vec4(xy/uCameraSize.xy,-dot(p,uCameraZ)/12.,1.);}
#if FILAMENT_RIGID && defined(PRISMA_FIELD_DEFORMATION)
${SPATIAL_DEFORM_GLSL}
vec3 deformWorld(vec3 p){return spatialFieldDeformWorld(p,false);}
vec3 sculptMap(vec3 p,out float barrier){barrier=-1e6;return p;}
vec3 dynamicsInverse(vec3 p){return spatialFieldDeformWorld(p,true);}
float dynamicsBarrier(vec3 p){return -1e6;}
#elif FILAMENT_ELLIPSOID || FILAMENT_RIGID
vec3 deformWorld(vec3 p){return p;}
vec3 sculptMap(vec3 p,out float barrier){barrier=-1e6;return p;}
vec3 dynamicsInverse(vec3 p){return p;}
float dynamicsBarrier(vec3 p){return -1e6;}
#else
${SOLID_FORCES_GLSL}
vec3 deformWorld(vec3 p){if(!sculptActive())return p;p=dynamicsForward(p);if(uSculptPointCount+uSculptPathCount==0)return p;vec3 q=p;float barrier;for(int i=0;i<uSculptIterations;i++)q+=clamp(p-sculptMap(q,barrier),vec3(-.15),vec3(.15));
 for(int i=0;i<uSculptPointCount;i++){vec3 v=q-uSculptPoints[i].xyz;float d=length(v),r=uSculptPointOptions[i].x*smoothstep(1.2,3.,-uSculptPoints[i].w);if(d<r)q=uSculptPoints[i].xyz+v/max(.00001,d)*r;}
 for(int i=0;i<uSculptPathCount;i++){vec3 center=sculptClosest(q,i,uSculptPaths[i].w>.5),v=q-center;float d=length(v),r=uSculptPaths[i].y*smoothstep(1.2,3.,-uSculptPaths[i].x);if(d<r)q=center+v/max(.00001,d)*r;}
 return dynamicsContact(q);}
#endif
`;
const FIELD=`
#if !FILAMENT_ELLIPSOID
${BASE_FORM_GLSL}
uniform sampler2D uField;
uniform vec4 uAtlas;
uniform vec3 uFieldMin,uFieldMax;
uniform vec2 uFieldWarp;
uniform float uPrimitive,uFloat,uDeferred,uShell;
vec2 decode(vec4 t){return (vec2(dot(t.rg,vec2(1.,1./255.)),dot(t.ba,vec2(1.,1./255.)))-.5)*2.*uAtlas.w;}
vec2 slice(vec2 index,float z){vec2 tile=vec2(mod(z,uAtlas.y),floor(z/uAtlas.y)),pixel=tile*(uAtlas.x+2.)+1.+index;
 if(uFloat>.5)return texture(uField,(pixel+.5)/uAtlas.z).rg;
 ivec2 a=ivec2(floor(pixel));vec2 f=fract(pixel);return mix(mix(decode(texelFetch(uField,a,0)),decode(texelFetch(uField,a+ivec2(1,0),0)),f.x),mix(decode(texelFetch(uField,a+ivec2(0,1),0)),decode(texelFetch(uField,a+ivec2(1,1),0)),f.x),f.y);}
float localField(vec3 p){if(uPrimitive>.5)return baseFormField(p);
 p.xz=turn(uFieldWarp.x*p.y*.7+uFieldWarp.y)*p.xz;
 vec3 q=clamp(p,uFieldMin,uFieldMax),index=(q-uFieldMin)/(uFieldMax-uFieldMin)*(uAtlas.x-1.);
 float z=floor(index.z);vec2 d=mix(slice(index.xy,z),slice(index.xy,min(z+1.,uAtlas.x-1.)),fract(index.z));
 return (uDeferred>.5?max(d.x,d.y):d.x)+length(p-q);}
float worldField(vec3 p){float barrier;vec3 q=sculptMap(p,barrier);return max(localField(toLocal(dynamicsInverse(q)))*min(min(uAxes.x,uAxes.y),uAxes.z)*uFrame.x*.5,max(barrier,dynamicsBarrier(p))*.5);}
#endif
`;
const ROOT=HEADER+SPACE+FIELD+`
uniform float uCount,uSeed,uClumps,uHairScatter;
layout(location=0)out vec4 root;layout(location=1)out vec4 normal;
float hash(float x){return fract(sin(x*127.1+uSeed)*43758.5453);}
void main(){float id=floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*256.;if(id>=uCount){root=vec4(0);normal=vec4(0);return;}
 float z=1.-2.*(id+.5)/uCount,a=id*2.39996323+uSeed,r=sqrt(max(0.,1.-z*z));vec3 dir=normalize(vec3(cos(a)*r,sin(a)*r,z)+uHairScatter/sqrt(uCount)*vec3(hash(id+1.)-.5,hash(id+2.)-.5,hash(id+3.)-.5)*3.);
#if FILAMENT_ELLIPSOID
 vec3 p=dir,n=dir;
#else
 float bound=max(length(uFieldMin),length(uFieldMax))+.1,t=0.,last=0.;vec3 p=dir*bound;bool hit=false;
 for(int j=0;j<180;j++){p=dir*(bound-t);float d=localField(p);if(d<.001){hit=true;break;}last=t;t+=clamp(d*.6,.0007,.09);if(t>bound*2.)break;}
 if(!hit){root=vec4(0);normal=vec4(0);return;}
 for(int j=0;j<7;j++){float mid=(last+t)*.5;if(localField(dir*(bound-mid))>0.)last=mid;else t=mid;}p=dir*(bound-(last+t)*.5);
 float e=uPrimitive>.5?.001:max(.002,(uFieldMax.x-uFieldMin.x)/uAtlas.x*.6);vec3 n=vec3(localField(p+vec3(e,0,0))-localField(p-vec3(e,0,0)),localField(p+vec3(0,e,0))-localField(p-vec3(0,e,0)),localField(p+vec3(0,0,e))-localField(p-vec3(0,0,e)));
#endif
 root=vec4(p,1.);float best=-2.,chosen=0.;for(int j=0;j<250;j++){if(float(j)>=uClumps)break;float zz=1.-2.*(float(j)+.5)/uClumps,aa=float(j)*2.39996323+uSeed;vec3 g=vec3(cos(aa)*sqrt(1.-zz*zz),sin(aa)*sqrt(1.-zz*zz),zz);g=normalize(g+uHairScatter/sqrt(uClumps)*vec3(hash(float(j)+41.)-.5,hash(float(j)+71.)-.5,hash(float(j)+91.)-.5)*2.);float score=dot(normalize(p),g);if(score>best){best=score;chosen=float(j);}}normal=vec4(normalize(n),chosen);}
`;
const CORE=HEADER+SPACE+FIELD+`
uniform sampler2D uScene;uniform float uShadowPass,uBound,uCore,uDepthOnly;
out vec4 color;
void main(){vec2 uv=(gl_FragCoord.xy/uCameraSize.zw*2.-1.)*uCameraSize.xy;uv*=1.+uLens*dot(uv,uv)*.18;
 vec3 origin=uCameraX*uv.x+uCameraY*uv.y+uCameraZ*10.,direction=-uCameraZ;
 if(uVolumeDolly>0.)volumeCameraRay(uv/uCameraSize.xy,uCameraSize.zw,1.,uVolumeDolly,origin,direction);
#if FILAMENT_ELLIPSOID
 vec3 o=toLocal(origin),d=toLocal(origin+direction)-o;
 float a=dot(d,d),b=dot(o,d),disc=b*b-a*(dot(o,o)-1.);
 float root=sqrt(max(0.,disc)),t=(-b-root)/a;if(t<.002)t=(-b+root)/a;
 bool hit=uCore>0.&&disc>=0.&&t>=.002;
#else
 vec3 center=vec3(uFrame.yz,0.),oc=origin-center;float b=dot(oc,direction),disc=b*b-dot(oc,oc)+uBound*uBound,t=max(.002,-b-sqrt(max(0.,disc)));bool hit=false;
 for(int i=0;i<220;i++){if(uCore<=0.||disc<0.||t> -b+sqrt(disc))break;float d=worldField(origin+direction*t);if(abs(d)<.001){hit=true;break;}t+=clamp(abs(d)*.9,.0008,.2);if(t>40.)break;}
#endif
 vec4 clip=project(origin+direction*t);
 gl_FragDepth=hit&&(uCore>=.999||uDepthOnly>.5||uShadowPass>.5)?clamp(.5+.5*clip.z/clip.w,0.,1.):1.;
 color=uShadowPass>.5?vec4(0.):texture(uScene,gl_FragCoord.xy/uCameraSize.zw);}
`;
// Each row is a strand. The textures keep the original position and tangent
// samples. The index buffer then reuses each vertex of the tube or ribbon.
const strandMask=`
float strandSpatialMask(vec3 root){
#if FILAMENT_ELLIPSOID
 return spatialFieldValue(root*uAxes.xyz);
#else
 return spatialFieldValue(toLocal(deformWorld(toWorld(root)))*uAxes.xyz);
#endif
}`;
const axisFragment=wrap=>HEADER+'#define WRAPPED_STRANDS '+Number(wrap)+'\n'+SPACE+GROOM+strandMask+`
layout(location=0)out vec4 axisPoint;
layout(location=1)out vec4 axisTangent;
void main(){
 ivec2 address=ivec2(gl_FragCoord.xy);
 int instance=address.y+uInstanceStart,id=int((uint(instance)*uint(uRootOrder.y))%uint(uRootOrder.x));
 ivec2 at=ivec2(id%256,id/256);
 vec4 root=texelFetch(uRoots,at,0),nr=texelFetch(uNormals,at,0);
 if(root.w<.5){axisPoint=vec4(0);axisTangent=vec4(0);return;}
 if(uSpatialAmounts.y!=0.)spatialStrandLengthScale=spatialFieldScale(strandSpatialMask(root.xyz),uSpatialAmounts.y);
 if(spatialStrandLengthScale<=.00001){axisPoint=vec4(0);axisTangent=vec4(0);return;}
 float index=float(id),len=strandLength(index,nr.w),split=.32+.32*rnd(index+47.);
 bool branch=uHairBranch.w>=0.;
 float gain=clamp(uHairBranch.w-float(instance),0.,1.);
 float extent=branch?max(.001,gain*uHairBranch.y):0.;
 float t=axisTime(float(address.x)/uSegments,len,branch);
 vec3 p,tangent;axisSample(root.xyz,nr.xyz,index,nr.w,t,split,extent,p,tangent);
 axisPoint=vec4(p,t);axisTangent=vec4(tangent,0.);
}
`;
import {filamentField,useField,flowing} from './colony.js?v=8ebd98b0900c';
const hairVertex=(cached,wrap=false)=>HEADER+'#define AXIS_CACHE '+Number(cached)+'\n#define WRAPPED_STRANDS '+Number(wrap)+'\n'+SPACE+GROOM+strandMask+`
${filamentField}
flat out float vSpatialMask;
flat out ivec2 vRootTexel;
out vec3 vWorld,vTangent,vNormal,vRootLocal,vRootNormal,vCoatingLocal;out vec2 vAcross;out float vAlong,vRandom,vCoverage,vJoin,vBlur;
#if AXIS_CACHE
uniform highp sampler2D uAxisPoints,uAxisTangents;
#endif
void main(){
 int instance=gl_InstanceID+uInstanceStart,id=int((uint(instance)*uint(uRootOrder.y))%uint(uRootOrder.x)),vertex=gl_VertexID,faces=uTube>.5?int(uSides):1;
#if AXIS_CACHE
 int sampleIndex=vertex/(faces+1);
 float edgeIndex=float(vertex%(faces+1)),side=edgeIndex*2.-1.;
#else
 int seg=vertex/(6*faces),facet=(vertex/6)%faces,k=vertex%6;
 float end=(k==1||k==2||k==4)?1.:0.,side=(k==0||k==1||k==3)?-1.:1.,t=(float(seg)+end)/uSegments;
 float edgeIndex=float(facet)+(side>0.?1.:0.);
#endif
 ivec2 at=ivec2(id%256,id/256);vec4 root=texelFetch(uRoots,at,0),nr=texelFetch(uNormals,at,0);
 vRootTexel=at;
 if(root.w<.5){gl_Position=vec4(2,2,2,1);vCoverage=0.;return;}
 vSpatialMask=uSpatialAmounts.y!=0.||uSpatialAmounts.w!=0.?strandSpatialMask(root.xyz):0.;
 spatialStrandLengthScale=spatialFieldScale(vSpatialMask,uSpatialAmounts.y);
 if(spatialStrandLengthScale<=.00001){gl_Position=vec4(2,2,2,1);vCoverage=0.;return;}
 float len=strandLength(float(id),nr.w);
 bool branch=uHairBranch.w>=0.;
 float gain=branch?clamp(uHairBranch.w-float(instance),0.,1.):1.;
 float split=.32+.32*rnd(float(id)+47.),extent=branch?max(.001,gain*uHairBranch.y):0.;
#if AXIS_CACHE
 ivec2 sampleAt=ivec2(sampleIndex,gl_InstanceID);
 vec4 point=texelFetch(uAxisPoints,sampleAt,0);
 float t=point.w;vec3 p=point.xyz,tangent=texelFetch(uAxisTangents,sampleAt,0).xyz;
#else
 t=axisTime(t,len,branch);
 vec3 p,tangent;axisSample(root.xyz,nr.xyz,float(id),nr.w,t,split,extent,p,tangent);
#endif
 if(uColonyGain.x>0.){
  ivec2 cell=organism(vec4(fract((float(id)+.5)*.61803398875)));
  vec3 target=mix(texelFetch(uColony,cell,0).xyz,texelFetch(uColonyStart,cell,0).xyz,uColonyReturn.x);
  float phi=target.y*uColonyGain.w;
  target.xz=mat2(cos(phi),-sin(phi),sin(phi),cos(phi))*target.xz;
  target=(target-vec3(0.,uColonyLook.x,0.))*(abs(uColonyLook.x)>.1?3.9:1.28);
  // The actual root belongs to the advancing surface. Use the individual
  // agent for tangent motion only, otherwise the opaque core eats the hairs.
  vec3 n=normalize(nr.xyz+vec3(1.e-7)),sway=target-root.xyz;
  sway-=n*dot(n,sway);
  vec3 drift=colonyTransport(root.xyz).xyz;
  float along=branch?mix(split,1.,t*extent):t;
  vec3 bend=sway*(uColonyGain.x*(1.-.86*uColonyGain.y)*min(.55,len*.92)/(.25+length(sway)));
  vec3 delta=drift+along*along*bend;
  p+=toWorld(delta)-toWorld(vec3(0.));
  tangent=normalize(tangent+(toWorld(bend)-toWorld(vec3(0.)))*2.*along/max(.07,len)+vec3(1.e-7));
 }
 vec3 right=cross(tangent,strandView(p));right=length(right)<.00001?uCameraX:normalize(right);
 float materialT=branch?mix(split,1.,t*extent):t;
 float branchTaper=branch?.56*gain*mix(1.,.05,t):1.;
 float radius=strandRadius(materialT,len)*uFrame.x*branchTaper;
 float rootRadius=uHairA.y*.5*min(1.,spatialStrandLengthScale*uHairA.x/.025),height=len*t-min(uHairA.y*.65,len*.08)*(1.-smoothstep(0.,.3,t));
 vJoin=uRootCore*uHairBase.w*smoothstep(0.,.15,uHairBase.x)*(1.-smoothstep(0.,max(.00001,baseHeight(len,rootRadius)),height));
 float plane=uFocus.y+uFocus.z*dot(p,uCameraY);
 float pixel=strandPixel(p),defocus=uFocus.x*smoothstep(.06,1.2,abs(dot(p,uCameraZ)-plane))*.038;
 float sigma=defocus*.5,aa=max(radius,pixel*.55)+3.*sigma,coverage=min(1.,radius/max(pixel*.55,radius));vBlur=sigma;
 vRootNormal=normalWorld(nr.xyz);vRootLocal=root.xyz*uAxes.xyz;vNormal=vec3(0);vWorld=p;vTangent=tangent;vAcross=vec2(side,radius);vAlong=materialT;vRandom=rnd(float(id)+4.);vCoverage=coverage;
 // Sample the coating along the actual curved axis in the object's frame.
 // Wrapped strands close to one another share the same bands of optical thickness.
 vCoatingLocal=toLocal(p);
 if(branch)vJoin=0.;
 if(uTube>.5){
  // Transport a fixed root frame to the tangent instead of switching axes mid-curve.
  vec3 rn=normalWorld(nr.xyz),axis=abs(nr.y)<.95?vec3(0,1,0):vec3(1,0,0),rb=normalWorld(normalize(cross(nr.xyz,axis))),v=cross(rn,tangent);
  vec3 bx=rb+cross(v,rb)+cross(v,cross(v,rb))/max(.02,1.+dot(rn,tangent));bx=normalize(bx-tangent*dot(bx,tangent));vec3 by=cross(tangent,bx);
  float angle=edgeIndex*6.2831853/uSides;float thin=1.-.88*uHairD.z;vec3 radial=bx*cos(angle)+by*sin(angle)*thin;
  float lo=max(0.,materialT-.001),hi=min(1.,materialT+.001),slope=(strandRadius(hi,len)-strandRadius(lo,len))*branchTaper/max(.00001,(hi-lo)*len);
  vNormal=normalize(bx*cos(angle)+by*sin(angle)/thin-tangent*slope);vec3 front=normalize(cross(right,tangent));vec3 offset=radial*radius;if(defocus>0.){float extent=radius+3.*sigma,filtered=smoothstep(0.,pixel*.15,sigma);offset=radial*extent;offset-=front*dot(offset,front)*(1.-uTubeDepth*radius/max(.000001,extent));vAcross=vec2(dot(offset,right)/max(.000001,extent),radius);vCoverage=radius/max(.000001,radius+(1.-filtered)*3.*sigma);}else{offset-=front*dot(offset,front)*(1.-uTubeDepth);vAcross=vec2(0.,radius);vCoverage=1.;}vWorld=p+offset;if(defocus>0.){vec3 physicalOffset=radial*radius;physicalOffset-=front*dot(physicalOffset,front)*(1.-uTubeDepth);vWorld=p+physicalOffset;}gl_Position=project(p+offset);
 }else gl_Position=project(p+right*side*aa);}
`;
// Material relief and the growth pigment both sample the attachment, even
// at the tip of a curved filament. Store their view-independent inputs once
// per root in RGBA32F. Preserve every spectral, normal and lighting sample.
const materialSlice=(a,b)=>FORM_MATERIAL_GLSL.slice(FORM_MATERIAL_GLSL.indexOf(a),FORM_MATERIAL_GLSL.indexOf(b,FORM_MATERIAL_GLSL.indexOf(a)));
const ROOT_MATERIAL=HEADER+GROWTH_GLSL+`
uniform highp sampler2D uRoots;
uniform vec4 uAxes,uRuntime,uMaterialDetail,uMaterialLayers,uOrganicDetail;
uniform vec4 uGradient,uColorWave,uColorAxis,uColorLayers;
uniform vec3 uPalette[12],uPaletteMean;
uniform int uPaletteCount;
uniform float uTextureSeed,uSeed;
const float PI=3.141592653589793;
vec3 axes(){return uAxes.xyz;}
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
vec4 rootGrowth;
${materialSlice('vec3 palette(', 'float fixture(').replace('organicGrowth(p/axes())','rootGrowth')}
${materialSlice('float organicHash','vec4 materialRelief')}
layout(location=0)out vec4 outA;
layout(location=1)out vec4 outB;
layout(location=2)out vec4 outC;
layout(location=3)out vec4 outD;
void main(){
 ivec2 pixel=ivec2(gl_FragCoord.xy),at=ivec2(pixel.x%256,pixel.y);
 vec4 root=texelFetch(uRoots,at,0);
 outA=vec4(0.);outB=vec4(0.);outC=vec4(0.);outD=vec4(0.);
 if(root.w<.5)return;
 vec3 local=root.xyz*uAxes.xyz;
 if(pixel.x>=512){
  rootGrowth=uGrowthShape.x>0.?organicGrowth(local/uAxes.xyz):vec4(0.);
  float v=dot(local,vec3(cos(uGradient.x),sin(uGradient.x),.35))*uGradient.y*.3+uGradient.z;
  outA=vec4(surfacePaletteMapped(local,palette(v),local/uAxes.xyz,true),1.);
  outB=rootGrowth;
  return;
 }
 ${materialSlice('vec3 size=axes(),q=local/size;','// Conservative projected pixel footprint')}
 vec3 scratchK=vec3(57.,3.,7.);
 vec3 wear=scratchK+organic*3.*warpGradient;
 if(pixel.x<256){
  float scratch=dot(q,scratchK)+organic*3.*warp;
  outA=vec4(mapping[0],organicMask);
  outB=vec4(mapping[1],sin(scratch));
  outC=vec4(mapping[2],cos(scratch));
  ${materialSlice('float wearPatch=mix(', 'vec3 k=vec3(57.,3.,7.)')}
  outD=vec4(patchGradient,wearPatch);
  return;
 }
 if(uMaterialLayers.x>.000001){
  ${materialSlice('vec3 k=mix(vec3(4.,32.,3.)','float band=')}
  float ridge=.5+.5*sin(phase);
  outA=vec4(derivative*(2.*ridge*ridge*ridge*cos(phase))*.045*uMaterialLayers.x,1.75*length(derivative));
 }
 if(uMaterialLayers.y>.000001){
  ${materialSlice('vec3 k=vec3(1.,8.,1.3);','float band=')}
  outB=vec4(derivative*cos(phase)*.08*uMaterialLayers.y,length(derivative));
 }
 if(uMaterialLayers.w>.000001){
  ${materialSlice('vec3 k=vec3(2.,15.,4.);','float band=')}
  outC=vec4(derivative*cos(phase)*.05*uMaterialLayers.w,length(derivative));
 }
 outD=vec4(wear,length(wear));
}`;
// Preserve the exact directional anti-aliasing. Neither the projected
// frequency, nor any normal, lighting or spectral response is interpolated.
const ROOT_RELIEF=`
vec4 cachedRelief(vec3 geometricNormal,vec3 rd){
 vec3 size=axes();float density=uMaterialDetail.y;
 ${materialSlice('float view=max(.12,abs(dot(geometricNormal,-rd)))','if(uMaterialLayers.x>.000001)')}
 ivec2 at=vRootTexel+ivec2(256,0);
 vec4 x=texelFetch(uRootA,at,0),y=texelFetch(uRootB,at,0),z=texelFetch(uRootC,at,0);
 vec3 band=1.-smoothstep(.22,.48,vec3(x.w,y.w,z.w)*footprint/(2.*PI));
 gradient+=x.xyz*band.x;
 gradient+=y.xyz*band.y;
 vec4 m0=texelFetch(uRootA,vRootTexel,0),m1=texelFetch(uRootB,vRootTexel,0),m2=texelFetch(uRootC,vRootTexel,0);
 if(uMaterialLayers.z>.000001){
  vec4 wear=texelFetch(uRootD,vRootTexel,0),derivative=texelFetch(uRootD,at,0);
  float wearBand=1.-smoothstep(.22,.48,12.*footprint/(2.*PI));
  float scratchBand=1.-smoothstep(.2,.45,derivative.w*footprint/(2.*PI));
  gradient+=(wear.xyz*(.044+.007*m1.w*scratchBand)*wearBand+derivative.xyz*m2.w*(.007*wear.w)*scratchBand)*uMaterialLayers.z;
  roughening=uMaterialLayers.z*(.18+.42*mix(.5,wear.w,wearBand));
 }
 gradient+=z.xyz*band.z;
 mat3 mapping=mat3(m0.xyz,m1.xyz,m2.xyz);float organicMask=m0.w;
 ${materialSlice('gradient=transpose(mapping)*gradient*organicMask','return vec4(gradient,roughening);').replace('organicGrowth(local/size)','texelFetch(uRootB,vRootTexel+ivec2(512,0),0)')}
 return vec4(gradient,roughening);
}`;

// Filaments always bind all 24 wavelengths. Integrate four at a time
// while accumulating in the original order; fwidth stays per wavelength.
const spectrum4=Array.from({length:6},(_,i)=>{
 const entries=[0,1,2,3].map(n=>390+(i*4+n)*15+'.');
 const response=entries.map((_,n)=>'xyz+=uFilmResponse['+(i*4+n)+']*reflectance['+n+'];').join('');
 return '{vec4 w=vec4('+entries.join(',')+');'+
  'vec4 phase=opticalLength/w,width=max(vec4(.0001),fwidth(phase)*.5),'+
  'interference=cos(phase)*sin(min(width,vec4(PI)))/width;'+
  'vec4 reflectance=.5*((ss.x+twice.x*interference)/(den.x+twice.x*interference)'+
  '+(ss.y+twice.y*interference)/(den.y+twice.y*interference));'+response+'}';
}).join('\n');
const HAIR_MATERIAL=FORM_MATERIAL_GLSL
 .replace('for(int i=0;i<uLightCount;i++)color+=envLight(direction,p,i,rough);','')
 .replace('vec3 palette(float t){','$&if(uPaletteCount==1)return uPalette[0];')
 .replace(/for\(int j=0;j<[^{}]*uFilmMotion.w[^{}]*\{[^}]+?xyz\+=response[^}]+?\}/,'float opticalLength=4.*PI*n1*max(20.,thickness)*c1;vec2 product=r01*r12,ss=r01*r01+r12*r12,twice=2.*product,den=vec2(1.)+product*product;'+spectrum4)
 .replace('vec3 surfacePaletteMapped(vec3 p,vec3 base,vec3 world,bool worldKnown){','$&if(uCachedRoot)return texelFetch(uRootA,vRootTexel+ivec2(512,0),0).xyz;');
const HAIR_FRAG=HEADER+PHOTO_GAMMA_GLSL+strandSitesGLSL+sectionOnlyGLSL+`
flat in float vSpatialMask;
flat in ivec2 vRootTexel;
uniform bool uCachedRoot;
uniform highp sampler2D uRootA,uRootB,uRootC,uRootD;
uniform bool uStudioPick;in vec3 vWorld,vTangent,vNormal,vRootLocal,vRootNormal,vCoatingLocal;uniform float uTube,uRepOpacity;in vec2 vAcross;in float vAlong,vRandom,vCoverage,vJoin,vBlur;
uniform sampler2D uCoreDepth;uniform vec2 uViewSize;
uniform sampler2D uShadow;
uniform vec3 uShadowX,uShadowY,uShadowZ;
uniform float uShadowExtent,uShadowPass,uOpaquePass,uHairOpacity;
${FILAMENT_TINT_GLSL}
uniform vec4 uHairColor,uHairPulse,uPhoto1,uPhoto2,uPhoto3,uPhoto4;uniform float uRootCore;
${SPACE}
layout(location=0)out vec4 color;layout(location=1)out vec4 extinction;
float hairShadow(vec3 p){vec2 uv=vec2(dot(p,uShadowX),dot(p,uShadowY))/uShadowExtent*.5+.5;float texel=uShadowExtent*2./2048.,bias=max(.001,texel*1.4)+(uTube>.5?0.:vAcross.y);float depth=.5-(dot(p,uShadowZ)+bias)/24.;
 float sum=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float d=texture(uShadow,uv+vec2(x,y)/2048.).r;sum+=depth<=d?1.:0.;}return mix(1.,.3+.7*sum/9.,1.-uHairColor.w);}
const float PI=3.141592653589793;
uniform vec3 uPalette[12],uPaletteMean,uLightColors[8],uInternalColor,uSssColor;
uniform int uPaletteCount,uLightCount;
uniform vec4 uGradient,uColorWave,uColorAxis,uColorLayers,uEnvironment,uLights[8],uLightProps[8],uLightExtra[8];
${SURFACE_LIGHT_GLSL}
${FIBER_MATERIAL_GLSL}
uniform vec4 uMat,uSurface,uCoat,uOptics,uTexture,uScatter,uModern,uFilmMotion,uTransport,uMaterialDetail,uMaterialLayers,uOrganicDetail,uRuntime,uOther,uExtraShape3;
uniform vec2 uResolution;uniform float uSeed,uTextureSeed,uSurfaceSeed,uHairCavity;
uniform vec3 uHairDarkCore;
uniform vec3 uFilmResponse[24],uFilmWhite;
uniform vec4 uCellOptics;
${NACRE_GLSL}
mat2 rot(float a){return turn(a);}vec3 axes(){return uAxes.xyz;}
${FILM_PATTERN_GLSL}
float filteredInterference(float phase){float width=max(.0001,fwidth(phase)*.5);return cos(phase)*sin(min(width,PI))/width;}
${GROWTH_GLSL}
#define FRACTAL_ENABLED (!FILAMENT_ELLIPSOID && FILAMENT_FRACTAL)
${FRACTAL_LOCAL_MATERIAL_GLSL}
${HAIR_MATERIAL.replaceAll('uSeed','uSurfaceSeed').replace('cos(4.*PI*n1*max(20.,thickness)*c1/wavelength)', 'filteredInterference(4.*PI*n1*max(20.,thickness)*c1/wavelength)')}
${ROOT_RELIEF}
// Reflection and clearcoat share the same reflection vector. Ambient and
// specular samples also share the same lamp frame, distance and falloff.
// Only the fixture profile depends on the roughness of each lobe.
vec2 lampPlane(vec3 r,int i,vec3 right,vec3 up,float facing,float distance){
 ${materialSlice('vec2 q=rot(uLightProps[i].z)*vec2(dot(r,right)','vec4 props=uLightProps[i];')}
 if(uLightProps[i].w>1.5&&uLightProps[i].w<2.5)q/=distance;
 return q;
}
vec3 lobe(vec2 q,int i,vec3 intensity,float rough){
 ${materialSlice('vec4 props=uLightProps[i];props.xy+=rough*.9;','if(props.w>1.5')}
 return intensity*fixture(q,props,extra)*1.5;
}
void lampResponse(vec3 n,vec3 eye,vec3 p,float rough,out vec3 spec,out vec3 ambient,out vec3 coat){
 vec3 r=reflect(-eye,n);
 spec=environment(r,p,rough);ambient=environment(n,p,1.);
 coat=uCoat.x>.001?environment(r,p,uCoat.y):vec3(0.);
 for(int i=0;i<uLightCount;i++){
  vec3 offset=uLights[i].xyz-p;float distance=max(.25,length(offset));vec3 ld=offset/distance;
  float facing=dot(r,ld),upFacing=dot(n,ld);
  if(max(facing,upFacing)<=.01)continue;
  vec3 right=normalize(cross(abs(ld.y)>.98?vec3(1,0,0):vec3(0,1,0),ld)),up=cross(ld,right);
  vec3 intensity=uLightColors[i]*uLights[i].w*lightWindow(i,offset);
  if(facing>.01){
   vec2 q=lampPlane(r,i,right,up,facing,distance);
   spec+=lobe(q,i,intensity,rough);
   if(uCoat.x>.001)coat+=lobe(q,i,intensity,uCoat.y);
  }
  if(upFacing>.01)ambient+=lobe(lampPlane(n,i,right,up,upFacing,distance),i,intensity,1.);
 }
}
float strandCoreVisibility(vec3 world){
 float radius=length(toLocal(world).xy),inner=uHairDarkCore.y*uHairDarkCore.z*.45;
 return 1.-uHairDarkCore.x*(1.-smoothstep(inner,uHairDarkCore.y,radius));
}
vec4 strandMaterial(vec3 base,vec3 local,vec3 p,vec3 normal,vec3 tangent,float radius){
 vec3 view=strandView(p),n=normal;if(dot(n,view)<0.)n=-n;
 // Unresolved highlights are filtered with roughness, without replacing the strand normal.
 float resolved=smoothstep(.75,3.,radius/strandPixel(p));
 // Pigment follows the root; reflections follow the strand, even below a pixel.
 // Borrowing the root normal paints a false smooth body over dense opaque hair.
 vec3 cylinderFront=normalize(view-tangent*dot(view,tangent)+vec3(0,.000001,0));
 n=normalize(mix(cylinderFront,n,resolved));
 // Blend only the attachment normal, never copy the image underneath an opaque strand.
 vec3 parent=normalize(vRootNormal);if(dot(parent,view)<0.)parent=-parent;
 n=normalize(mix(n,parent,clamp(vJoin,0.,1.)));
 float rough=uMat.w;
 if(FILAMENT_COATING!=0&&(dot(uMaterialLayers,vec4(1.))>.00001||uGrowthShape.x>0.)){vec4 detail=uCachedRoot?cachedRelief(n,-view):materialRelief(local,n,-view);n=reliefNormal(n,n,-view,detail.xyz*mix(resolved,1.,clamp(vJoin,0.,1.)));rough=clamp(rough+detail.w*(1.-rough),0.,1.);}
 // Filter unresolved normal variation instead of turning it into coloured glitter.
 rough=max(rough,max(mix(.38,0.,resolved),min(.7,sqrt(length(fwidth(n)))*.3)));
 float facing=max(.001,dot(n,view));vec3 spec,ambient,coat;
 lampResponse(n,view,p,rough,spec,ambient,coat);
 vec3 diffuse=ambient*.14;
 for(int i=0;i<uLightCount;i++){vec3 off=uLights[i].xyz-p;float shadow=i==0?hairShadow(p):1.;
  float incident=emitterDiffuse(n,p,uLights[i],uLightProps[i],uLightExtra[i],max(dot(n,normalize(off)),0.));
  float inner=1.-exp(-uSharedLightResponse.y-uSharedLightResponse.z);
  incident+=inner*diffuseThrough(dot(n,normalize(off)),facing,uSharedLightResponse.z)*(1.-uMat.z);
  diffuse+=uLightColors[i]*incident*uLights[i].w*lightWindow(i,off)*.35/(1.+dot(off,off)*.08)*shadow;}
 vec3 dielectric=fresnel(facing,1.,max(1.,uMat.y),local),sigma=absorptionCoefficient(base);
 // Optical thickness comes from the cylinder diameter, not a fixed alpha per strand.
 float path=2.*radius*(1.-uHairCavity)/max(.15,sqrt(max(0.,1.-pow(dot(tangent,view),2.))));
 vec3 transmittance=exp(-sigma*path*4.),absorb=vec3(1.)-transmittance;
 float transmission=uMat.x,alpha=(1.-transmission)+transmission*max(max(absorb.r,absorb.g),absorb.b);
 vec3 below=(vec3(1.)-dielectric)*base*diffuse*(1.-uMat.z*(1.-transmission))*(1.-transmission)+base*absorb*transmission;
 vec3 surfaceF=dielectric*max(.1,uSurface.z)*(1.-clamp(uModern.x,0.,1.));
 below+=spec*surfaceF;alpha=1.-(1.-alpha)*(1.-max(max(surfaceF.r,surfaceF.g),surfaceF.b));
 vec3 metalF=mix(base,vec3(1.),pow(1.-facing,5.))*uMat.z*(1.-transmission*.48);
 below=below*(1.-metalF)+spec*metalF;alpha=1.-(1.-alpha)*(1.-max(max(metalF.r,metalF.g),metalF.b));
 if(FILAMENT_COATING!=0&&uCellOptics.x>.0001){
  float rim=(1.-facing)*(1.-facing);
  vec3 tint=mix(vec3(.86,.95,1.),nacreSpectrum(vCoatingLocal,facing,uCellOptics.y,uCellOptics.z),.84);
  vec3 milk=mix(vec3(.75,.85,.96),base,.54)*diffuse;
  vec3 pearl=milk*(.65+.55*facing)*(1.-transmission)*mix(vec3(1.),tint,.27)
            +spec*(vec3(.16)+tint*(.70+.55*rim));
  float pearlAlpha=mix(1.,.12+.55*rim,transmission),strength=uCellOptics.x*.88;
  below=mix(below,pearl*pearlAlpha,strength);
  alpha=mix(alpha,pearlAlpha,strength);
 }
 float filmAmount=uScatter.z+(1.-uScatter.z)*uSurface.x*.6;
 vec3 thin=dielectric*2./(1.+dielectric)*clamp(uModern.x,0.,1.),filmF=thin;
 if(FILAMENT_COATING!=0&&filmAmount>.0001){
  // Integrate the unresolved cylinder's angular footprint for the film only.
  float filmFacing=mix(.66,facing,.48+.52*resolved);
  vec3 spectrum=soapFilm(vCoatingLocal*uAxes.xyz,filmFacing);
  vec3 spectralReflection=mix(vec3(dot(spectrum,vec3(.2126,.7152,.0722))),spectrum,.64+.36*uSurface.x);
  filmF=mix(thin,spectralReflection,filmAmount);
  // Metal and nacre both return light through the coating. Apply its spectral
  // attenuation before adding the front reflection and the clear coat.
  float peak=max(max(spectrum.r,spectrum.g),spectrum.b);
  vec3 tint=(spectrum+.012)/(peak+.012);
  float substrate=max(uMat.z*(1.-transmission*.48),uCellOptics.x);
  vec3 throughFilm=pow(clamp(tint,0.,1.),vec3(.65+1.4*uSurface.x));
  // A pearly substrate contributes a broad, neutral lobe where a lamp is reflected.
  float whiteLobe=.085+.46*smoothstep(.45,2.,dot(spec,vec3(.2126,.7152,.0722)));
  throughFilm=mix(throughFilm,vec3(1.),uCellOptics.x*whiteLobe);
  below*=mix(vec3(1.),throughFilm,filmAmount*uSurface.z*substrate);
 }
 filmF*=uSurface.z;
 below=below*(1.-filmF)+spec*filmF;alpha=1.-(1.-alpha)*(1.-max(max(filmF.r,filmF.g),filmF.b));
 if(uCoat.x>.001){vec3 f=fresnel(facing,1.,1.5,local)*uCoat.x;below=below*(1.-f)+coat*f;alpha=1.-(1.-alpha)*(1.-max(max(f.r,f.g),f.b));}
 below+=base*uSurface.w*(1.-transmission+transmission*pow(1.-facing,3.));
 if(uFiberPile.x>0.&&uFiberPile.z<.5){
  float signal=fiberThreads(local,max(.001,length(fwidth(local))));
  below=fiberScatter(base,below,diffuse+ambient*.19+uSurface.w,facing,rough,signal,uFiberPile.x);
  alpha=mix(alpha,1.,uFiberPile.x);
 }
 float coreVisibility=strandCoreVisibility(p);below*=coreVisibility;alpha=1.-(1.-clamp(alpha,0.,1.))*coreVisibility;
 return vec4(below/max(.0001,alpha),alpha);
}

vec3 photoHair(vec3 c){c=max(vec3(0),c*exp2(uPhoto1.x));c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));c+=uPhoto1.y;float lum=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(lum),c,uPhoto1.w);c=(c-.5)*uPhoto1.z+.5;c+=uPhoto3.x*pow(max(0.,1.-lum),2.)+uPhoto3.y*pow(max(0.,lum),2.);c*=vec3(1.+uPhoto2.x*.18+uPhoto2.y*.08,1.-uPhoto2.y*.14,1.-uPhoto2.x*.18+uPhoto2.y*.08);return photoGamma(c,uPhoto4.x,uPhoto4.z)*(1.-uPhoto2.z*smoothstep(.3,2.4,length(vWorld.xy)));}
float gaussianErf(float x){float a=abs(x),t=1./(1.+.3275911*a);float y=1.-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*exp(-a*a);return sign(x)*y;}
float focusCoverage(){
 if(vBlur<=0.)return 1.-smoothstep(.7,1.,abs(vAcross.x));
 float pixel=strandPixel(vWorld),r=uTube>.5?vAcross.y:max(vAcross.y,pixel*.55),extent=r+3.*vBlur;
 float x=vAcross.x*extent,den=max(.0000001,1.41421356237*vBlur);
 float profile=clamp(.5*(gaussianErf((x+r)/den)-gaussianErf((x-r)/den)),0.,1.);
 // Below a fraction of one pixel the rasterizer owns edge coverage. Sampling
 // an almost discontinuous Gaussian at pixel centers would erase covered MSAA
 // samples, because their interpolated center can lie outside the primitive.
 float filtered=smoothstep(0.,pixel*.15,vBlur);
 if(uTube<.5){float old=1.-smoothstep(.7,1.,abs(vAcross.x));profile=mix(old,profile*.85,filtered);}
 else profile=mix(1.,profile,filtered);
 return profile;
}
// Tube indices have inward winding. Geometric facing, rather than interpolated
// shading normals, keeps defocus coverage continuous across segment triangles.
void main(){gl_FragDepth=gl_FragCoord.z;float barrier;sculptMap(vWorld,barrier);if(max(barrier,dynamicsBarrier(vWorld))>.0001)discard;float edge=focusCoverage(),backWeight=uTube>.5&&gl_FrontFacing?1.-smoothstep(0.,.35,vBlur/max(.000001,vAcross.y)):1.,baseAlpha=edge*vCoverage*backWeight,alpha=1.-pow(max(.0001,1.-baseAlpha),uRepOpacity);
 if(alpha<.001)discard;
 if(uGeometryEnabled.y>0.){
  float section=geometrySection(toLocal(vWorld));
  float feather=max(.0001,fwidth(section))+.24*uGeometryDetail.y;
  if(section>=feather)discard;
  float fraction=1.-smoothstep(0.,feather,section);
  alpha*=fraction;baseAlpha*=fraction;
 }
 vec3 grainDye=vec3(1.);
 float sites=yarnSites(vAlong,vRandom,grainDye);
 if(sites<=.001)discard;
 baseAlpha*=sites;alpha*=sites;
 bool opaqueMaterial=uHairColor.w<=0.&&uHairOpacity>=1.&&uStrandSites.x<=0.;
 bool solidCoverage=baseAlpha>=.999&&vCoverage>=.999&&(vBlur<=0.||baseAlpha>=.999);
 if(uOpaquePass>.5&&!(opaqueMaterial&&solidCoverage))discard;
 if(uOpaquePass<.5&&uShadowPass<.5&&opaqueMaterial&&solidCoverage)discard;
 if(uShadowPass>.5){
  if(alpha*(1.-uHairColor.w)<.5)discard;
  // Partial strands occupy a stable fraction of the light's depth samples.
  if(uHairOpacity<1.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=uHairOpacity)discard;
  color=vec4(1);return;
 }
 if(uHairOpacity<1.&&uHairColor.w<=0.&&uTube>.5&&vBlur<=0.&&gl_FrontFacing)discard;
 vec3 view=strandView(vWorld),right=normalize(cross(vTangent,view)+vec3(.000001,0,0)),radial=normalize(view-vTangent*dot(view,vTangent)+vec3(0,.000001,0));
 vec3 n=uTube>.5?normalize(vNormal):normalize(radial*sqrt(max(0.,1.-vAcross.x*vAcross.x))+right*vAcross.x);

 float index=clamp(vAlong+(vRandom-.5)*uHairColor.y,0.,.99999)*float(max(1,uPaletteCount-1));int a=int(floor(index)),b=min(a+1,uPaletteCount-1);vec3 along=mix(uPalette[a],uPalette[b],fract(index));
 float attachment=clamp(vJoin,0.,1.);
 vec3 base=mix(surfacePaletteMapped(vRootLocal,palette(dot(vRootLocal,vec3(cos(uGradient.x),sin(uGradient.x),.35))*uGradient.y*.3+uGradient.z),vRootLocal/uAxes.xyz,true),along,uHairColor.x*(1.-attachment));
 float tint=uHairTint.a*(1.-attachment);
 base=tintedFilament(base,tint,uHairColor.y,vRandom);
 if(uSpatialAmounts.w!=0.)base=spatialFieldColor(base,vSpatialMask);
 base*=mix(1.-uHairColor.z*.9*(1.-attachment),1.,smoothstep(0.,.85,vAlong));
 vec4 material=strandMaterial(base,vRootLocal,vWorld,n,normalize(vTangent),vAcross.y);
 float visibility=gl_FragCoord.z>texture(uCoreDepth,gl_FragCoord.xy/uViewSize).r+.00004?1.-uRootCore:1.;
 alpha=1.-pow(max(.0001,1.-baseAlpha*material.a*visibility*uHairOpacity),uRepOpacity);if(alpha<.0001)discard;
 if(uStudioPick){gl_FragDepth=gl_FragCoord.z;color=vec4(vWorld,3.);extinction=vec4(0);return;}
 vec3 lit=material.rgb*grainDye;
 if(uHairPulse.x>0.){
  float distanceToPulse=abs(fract(vAlong-uHairPulse.y+vRandom*.1+.5)-.5);
  lit+=tintedFilament(along,tint,uHairColor.y,vRandom)*uHairPulse.x*(1.-smoothstep(0.,uHairPulse.z,distanceToPulse))*strandCoreVisibility(vWorld);
 }
 // The attachment is shaded as geometry, so opaque roots also occlude the core.
 vec3 shaded=photoHair(lit);
 if(uOpaquePass>.5){gl_FragDepth=gl_FragCoord.z-(uTube>.5?0.:sqrt(max(0.,1.-vAcross.x*vAcross.x))*vAcross.y/24.);color=vec4(shaded,alpha);extinction=vec4(0);return;}alpha=min(.98,alpha);float weight=clamp(pow(1.-gl_FragCoord.z,12.)*5000.,.02,100.);color=vec4(shaded*alpha*weight,alpha*weight);extinction=vec4(-log(max(.001,1.-alpha)),0,0,0);}
`;
const RESOLVE=HEADER+`uniform sampler2D uScene,uAccum,uExtinction;uniform vec2 uSize;out vec4 color;
void main(){vec2 uv=gl_FragCoord.xy/uSize;vec4 base=texture(uScene,uv),sum=texture(uAccum,uv);float alpha=1.-exp(-texture(uExtinction,uv).r);vec3 hair=sum.rgb/max(.00001,sum.a);float a=alpha+base.a*(1.-alpha);color=vec4((hair*alpha+base.rgb*base.a*(1.-alpha))/max(.00001,a),a);}`;
const opaqueFilaments=s=>s.transparency===0&&s.filOpacity>=1&&!(s.pCount>0&&s.sceneGrains>0);
const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const posePrograms=['resolveProgram','rootProgram','materialProgram','coreProgram','hairProgram','axisProgram','wrappedAxisProgram','wrappedHairProgram','fallbackProgram'];
export class FilamentPass{
 constructor(gl,ellipsoid=false,spatialMotion=false,features=0){
  this.gl=gl;this.features=features;this.parallelExtension=gl.getExtension('KHR_parallel_shader_compile');
  if(!gl.getExtension('EXT_color_buffer_float'))throw Error('I filamenti richiedono una GPU con buffer colore float.');
  this.vao=gl.createVertexArray();this.indexBuffers=new Map();this.axisCapacity=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  this.axes=this.axisTarget();
  Object.assign(this,this.linkPose(ellipsoid,spatialMotion,features));
  this.roots=this.target(256,235,true);this.shadow=null;this.scene=gl.createTexture();this.rootBuilds=0;
 }
 // Only shader programs change when the local brush touches or releases
 // the strands. Keep a single alternate pose, without duplicating GPU targets.
 linkPose(ellipsoid,spatialMotion,features,wrap=false){
  const pose={ellipsoid,spatialMotion,features,pendingPrograms:new Set()};
  const link=(v,f)=>this.createProgram(v,f,pose);
  pose.resolveProgram=link(QUAD,RESOLVE);
  pose.rootProgram=link(QUAD,ROOT);
  if(!ellipsoid&&!(features&2))pose.materialProgram=link(QUAD,ROOT_MATERIAL);
  pose.coreProgram=link(QUAD,CORE);
  pose.hairProgram=link(hairVertex(!!this.axes),HAIR_FRAG);
  if(this.axes)pose.axisProgram=link(QUAD,axisFragment(false));
  if(wrap&&this.axes)pose.wrappedAxisProgram=link(QUAD,axisFragment(true));
  if(wrap&&!this.axes)pose.wrappedHairProgram=link(hairVertex(false,true),HAIR_FRAG);
  return pose;
 }
 deletePose(pose){
  if(pose)for(const key of posePrograms)if(pose[key])this.gl.deleteProgram(pose[key].program);
 }
 switchPose(ellipsoid,spatialMotion,features,primeOnly=false,wrap=false){
  if(features===this.features&&ellipsoid===this.ellipsoid&&spatialMotion===this.spatialMotion)return;
  if(!this.spare||this.spare.features!==features||this.spare.ellipsoid!==ellipsoid||this.spare.spatialMotion!==spatialMotion){
   this.deletePose(this.spare);
   this.spare=this.linkPose(ellipsoid,spatialMotion,features,wrap);
  }
  if(primeOnly)return;
  const previous={features:this.features,ellipsoid:this.ellipsoid,spatialMotion:this.spatialMotion,pendingPrograms:this.pendingPrograms};
  for(const key of posePrograms){previous[key]=this[key];this[key]=this.spare[key];}
  Object.assign(this,this.spare);
  this.spare=previous;
  this.rootKey=null;
 }
 createProgram(v,f,variant=this){const g=this.gl,p=g.createProgram();for(const [type,source] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const s=g.createShader(type);g.shaderSource(s,specializeLightRig(source,variant.features>>3).replace(HEADER,HEADER+spatialDeformationDefines(variant.spatialMotion)+'#define FILAMENT_ELLIPSOID '+Number(variant.ellipsoid)+'\n#define FILAMENT_RIGID '+(variant.features&1)+'\n#define FILAMENT_COATING '+Number(!variant.ellipsoid&&!(variant.features&2))+'\n#define FILAMENT_FRACTAL '+Number(!(variant.features&4))+'\n'));g.compileShader(s);g.attachShader(p,s);g.deleteShader(s);}g.linkProgram(p);const result={program:p,locations:{},ready:false};variant.pendingPrograms.add(result);return result;}
 finishProgram(p){if(p.ready)return;const g=this.gl;if(!g.getProgramParameter(p.program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p.program)||'Impossibile preparare i filamenti.');for(let i=0;i<g.getProgramParameter(p.program,g.ACTIVE_UNIFORMS);i++){const u=g.getActiveUniform(p.program,i);p.locations[u.name.replace('[0]','')]=g.getUniformLocation(p.program,u.name);}p.ready=true;this.pendingPrograms.delete(p);}
 prepare(wrap=false){
  if(wrap&&this.axes)this.wrappedAxisProgram??=this.createProgram(QUAD,axisFragment(true));
  if(wrap&&!this.axes)this.wrappedHairProgram??=this.createProgram(hairVertex(false,true),HAIR_FRAG);
  let ready=true;for(const p of this.pendingPrograms){if(this.parallelExtension&&!this.gl.getProgramParameter(p.program,this.parallelExtension.COMPLETION_STATUS_KHR)){ready=false;continue;}this.finishProgram(p);}return ready;}
 async prepareAsync(o={}){while(!o.cancelled?.()){if(this.gl.isContextLost())throw Error('La GPU è stata interrotta.');if(this.prepare())return true;o.onStage?.('preparing');await new Promise(r=>setTimeout(r,16));}return false;}

 u(p,key,...v){this.finishProgram(p);this.gl['uniform'+v.length+'fv'](p.locations[key]??null,v);}
 tex(p,key,t,unit){this.finishProgram(p);const g=this.gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t);g.uniform1i(p.locations[key]??null,unit);}
 texture(w,h,format,internal,type){const g=this.gl,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,internal,w,h,0,format,type,null);for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);return t;}
 axisTarget(){
  const g=this.gl,framebuffer=g.createFramebuffer();
  g.bindFramebuffer(g.FRAMEBUFFER,framebuffer);g.activeTexture(g.TEXTURE0);
  const pair=Array.from({length:2},(_,i)=>{
   const texture=this.texture(113,this.axisCapacity,g.RGBA,g.RGBA32F,g.FLOAT);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,texture,0);
   return texture;
  });
  g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);
  const ready=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;
  g.bindFramebuffer(g.FRAMEBUFFER,null);
  if(ready)return {framebuffer,pair};
  pair.forEach(texture=>g.deleteTexture(texture));g.deleteFramebuffer(framebuffer);return null;
 }
 updateMaterial(s,phase,options){
  this.cachedRoot=false;
  if(this.rootMaterialUnsupported||!this.materialProgram||!options.preview||!options.liveDynamics||!this.previewGeometry||
     this.drawCount<512||s.fractalAmount>0||
     !(s.growthAmount>0||s.textureRandomness>0||s.textureWarp>0||s.texturePatch>0))return;
  const g=this.gl,p=this.materialProgram;
  if(!this.rootMaterial){
   g.activeTexture(g.TEXTURE5);
   const textures=Array.from({length:4},()=>this.texture(768,235,g.RGBA,g.RGBA32F,g.FLOAT)),fbo=g.createFramebuffer();
   g.bindFramebuffer(g.FRAMEBUFFER,fbo);
   textures.forEach((tex,i)=>g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,tex,0));
   g.drawBuffers(textures.map((_,i)=>g.COLOR_ATTACHMENT0+i));
   if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){
    g.bindFramebuffer(g.FRAMEBUFFER,null);textures.forEach(t=>g.deleteTexture(t));g.deleteFramebuffer(fbo);this.rootMaterialUnsupported=true;return;
   }
   this.rootMaterial={textures,fbo};
  }
  g.bindFramebuffer(g.FRAMEBUFFER,this.rootMaterial.fbo);
  g.viewport(0,0,768,Math.ceil(this.rootCount/256));
  this.finishProgram(p);g.useProgram(p.program);
  this.tex(p,'uRoots',this.roots.textures[0],0);
  this.u(p,'uAxes',s.stretchX,s.stretchY,Math.max(.06,s.volume*s.stretchZ),0);
  this.u(p,'uTextureSeed',s.textureSeed||0);this.u(p,'uRuntime',0,0,0,16);
  this.u(p,'uMaterialDetail',s.textureDepth??.35,s.textureScale??1,s.textureOrganic??.65,(s.textureAngle||0)*(Math.PI/180));
  this.u(p,'uSeed',(s.seed%1000)*.013);
  this.u(p,'uMaterialLayers',s.textureWrinkles||0,s.textureFolds||0,s.textureWear||0,s.textureRipples||0);
  this.u(p,'uOrganicDetail',s.textureRandomness||0,s.textureWarp||0,s.textureLink||0,s.texturePatch||0);
  this.u(p,'uGradient',s.gradientAngle*(Math.PI/180),s.gradientScale,s.gradientOffset,s.colorSoftness);
  this.u(p,'uColorWave',s.colorWaveAmount||0,s.colorWaveBands??1,s.colorWaveWarp??.2,((s.colorWavePhase||0)%1+1)%1);
  this.u(p,'uColorAxis',s.colorWaveHeight??1,s.colorWaveRadius||0,s.colorWaveSwirl||0,0);
  this.u(p,'uColorLayers',s.colorLayers||0,s.colorLayerScale??1,s.colorLayerShift||0,s.colorLayerMix??.5);
  g.uniform1i(p.locations.uPaletteCount,s.palette.length);
  g.uniform3fv(p.locations.uPalette,s.palette.flatMap(rgb));
  this.u(p,'uPaletteMean',...s.palette.map(rgb).reduce((sum,c)=>sum.map((v,i)=>v+c[i]/s.palette.length),[0,0,0]));
  bindGrowth(g,p.program,s,phase);
  g.drawArrays(g.TRIANGLES,0,3);
  this.cachedRoot=true;
 }
 indices(segments,faces){
  const key=segments+':'+faces;
  if(this.indexBuffers.has(key))return this.indexBuffers.get(key);
  const g=this.gl,buffer=g.createBuffer(),indices=new Uint16Array(segments*faces*6),stride=faces+1;
  let offset=0;
  for(let row=0;row<segments;row++)for(let side=0;side<faces;side++){
   const a=row*stride+side,b=a+stride;
   indices.set([a,b,b+1,a,b+1,a+1],offset);offset+=6;
  }
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,buffer);g.bufferData(g.ELEMENT_ARRAY_BUFFER,indices,g.STATIC_DRAW);
  if(this.indexBuffers.size>=24){const first=this.indexBuffers.keys().next().value;g.deleteBuffer(this.indexBuffers.get(first));this.indexBuffers.delete(first);}
  this.indexBuffers.set(key,buffer);return buffer;
 }
 hairGeometry(p,s,tube,segments,rootStride,branches){
  const g=this.gl;
  setSpatialFieldUniforms(g,p.program,s);
  if(flowing(s))useField(this,p,s);
  else this.u(p,'uColonyGain',0,0,1,0);
  this.tex(p,'uRoots',this.roots.textures[0],0);this.tex(p,'uNormals',this.roots.textures[1],1);
  this.u(p,'uSegments',segments);this.u(p,'uTube',+tube);
  g.uniform2i(p.locations.uRootOrder,this.rootCount,rootStride);
  bindFilamentGroom((key,...values)=>this.u(p,key,...values),s,branches);
  this.u(p,'uFocus',this.focus.blur,this.focus.depth,this.focus.slope);
  this.u(p,'uSharedLightResponse',s.lightWrap||0,s.translucency||0,s.scattering||0,s.subsurface||0);
  this.u(p,'uFiberPile',...fiberMaterialUniform(s));
 }
 *drawStrands(p,s,camera,w,h,tube,segments,sides,count,rootStride,branches){
  const g=this.gl,faces=tube?sides:1,capacity=Math.min(this.axisCapacity,Math.max(96,Math.floor((this.useAxes?1500000:140000)/(segments*faces))));
  this.focus=camera.shadow?{blur:0,depth:0,slope:0}:{blur:s.focusBlur||0,depth:s.focusDepth||0,slope:focusSlope(s.focusTilt)};
  this.hairGeometry(p,s,tube,segments,rootStride,branches);
  if(!this.useAxes){
   g.uniform1i(p.locations.uInstanceStart,0);
   for(let start=0;start<count;start+=capacity){
    const batch=Math.min(capacity,count-start);
    g.uniform1i(p.locations.uInstanceStart,start);
    g.drawArraysInstanced(g.TRIANGLES,0,segments*faces*6,batch);
    if(!camera.shadow&&picking(g))probe(g,()=>g.drawArraysInstanced(g.TRIANGLES,0,segments*faces*6,batch));
    yield batch*segments*faces;
   }
   return;
  }
  const fbo=g.getParameter(g.DRAW_FRAMEBUFFER_BINDING),blend=g.isEnabled(g.BLEND),depth=g.isEnabled(g.DEPTH_TEST),coverage=g.isEnabled(g.SAMPLE_ALPHA_TO_COVERAGE);
  const axis=s.filWrap?this.wrappedAxisProgram:this.axisProgram,axes=this.axes;
  this.common(axis,s,camera,w,h);this.hairGeometry(axis,s,tube,segments,rootStride,branches);
  for(let start=0;start<count;start+=capacity){
   const batch=Math.min(capacity,count-start);
   g.bindFramebuffer(g.FRAMEBUFFER,axes.framebuffer);g.viewport(0,0,segments+1,batch);
   g.disable(g.BLEND);g.disable(g.DEPTH_TEST);g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
   g.useProgram(axis.program);g.uniform1i(axis.locations.uInstanceStart,start);g.drawArrays(g.TRIANGLES,0,3);
   this.axisSamples+=batch*(segments+1);
   g.bindFramebuffer(g.FRAMEBUFFER,fbo);g.viewport(0,0,w,h);
   if(blend)g.enable(g.BLEND);if(depth)g.enable(g.DEPTH_TEST);if(coverage)g.enable(g.SAMPLE_ALPHA_TO_COVERAGE);
   g.useProgram(p.program);g.uniform1i(p.locations.uInstanceStart,start);
   this.tex(p,'uAxisPoints',axes.pair[0],11);this.tex(p,'uAxisTangents',axes.pair[1],12);
   g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.indices(segments,faces));
   g.drawElementsInstanced(g.TRIANGLES,segments*faces*6,g.UNSIGNED_SHORT,0,batch);
    if(!camera.shadow&&picking(g))probe(g,()=>g.drawElementsInstanced(g.TRIANGLES,segments*faces*6,g.UNSIGNED_SHORT,0,batch));
   yield batch*segments*faces;
  }
 }
 target(w,h,roots=false,shadow=false){const g=this.gl,fbo=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fbo);const t={fbo,w,h,textures:[]};if(shadow){t.depth=this.texture(w,h,g.DEPTH_COMPONENT,g.DEPTH_COMPONENT24,g.UNSIGNED_INT);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,t.depth,0);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);}else{for(let i=0;i<(roots?2:1);i++){const tex=this.texture(w,h,g.RGBA,roots?g.RGBA16F:g.RGBA8,roots?g.HALF_FLOAT:g.UNSIGNED_BYTE);t.textures.push(tex);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,tex,0);}g.drawBuffers(t.textures.map((_,i)=>g.COLOR_ATTACHMENT0+i));}if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Buffer filamenti incompleto');g.bindFramebuffer(g.FRAMEBUFFER,null);return t;}
 resize(w,h){if(this.width===w&&this.height===h)return;this.release();const g=this.gl;g.deleteTexture(this.scene);g.activeTexture(g.TEXTURE0);this.scene=this.texture(w,h,g.RGBA,canvasColorFormat(g),canvasColorType(g));this.width=w;this.height=h;this.coreDepth=this.target(w,h,false,true);this.oit=this.target(w,h,true);this.oit.depth=g.createRenderbuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.oit.fbo);g.bindRenderbuffer(g.RENDERBUFFER,this.oit.depth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,this.oit.depth);this.fbo=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);this.color=g.createRenderbuffer();this.depth=g.createRenderbuffer();const colorFormat=canvasColorFormat(g),sampleCounts=g.getInternalformatParameter(g.RENDERBUFFER,colorFormat,g.SAMPLES);const samples=[...sampleCounts].find(n=>n<=4)??0;for(const [r,format,attachment] of [[this.color,colorFormat,g.COLOR_ATTACHMENT0],[this.depth,g.DEPTH_COMPONENT24,g.DEPTH_ATTACHMENT]]){g.bindRenderbuffer(g.RENDERBUFFER,r);g.renderbufferStorageMultisample(g.RENDERBUFFER,samples,format,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,attachment,g.RENDERBUFFER,r);}if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Antialias filamenti non disponibile');const floatSamples=[...g.getInternalformatParameter(g.RENDERBUFFER,g.RGBA16F,g.SAMPLES)];
 if(w*h<=4194304&&floatSamples.includes(samples)&&samples>1){this.oitMs={fbo:g.createFramebuffer(),buffers:[]};g.bindFramebuffer(g.FRAMEBUFFER,this.oitMs.fbo);for(const [format,attachment]of [[g.RGBA16F,g.COLOR_ATTACHMENT0],[g.RGBA16F,g.COLOR_ATTACHMENT1]]){const buffer=g.createRenderbuffer();this.oitMs.buffers.push(buffer);g.bindRenderbuffer(g.RENDERBUFFER,buffer);g.renderbufferStorageMultisample(g.RENDERBUFFER,samples,format,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,attachment,g.RENDERBUFFER,buffer);}g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,this.depth);g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Antialias trasparenza incompleto');}
 g.bindFramebuffer(g.FRAMEBUFFER,null);}
 field(p,s,solid){if(this.ellipsoid)return;this.tex(p,'uField',solid.fieldTexture,3);this.u(p,'uAtlas',...solid.fieldAtlas);this.u(p,'uFieldMin',...solid.fieldMin);this.u(p,'uFieldMax',...solid.fieldMax);this.u(p,'uFieldWarp',...(solid.fieldWarp||[0,0]));this.u(p,'uPrimitive',+solid.cachedBasePrimitive);this.u(p,'uFloat',+solid.fieldHalfFloat);this.u(p,'uDeferred',+solid.deferredStructure);this.u(p,'uBaseForm',s.baseForm||0);}
 common(p,s,camera,w,h){const g=this.gl;g.useProgram(p.program);this.u(p,'uFrame',s.scale,s.positionX,s.positionY,0);this.u(p,'uAxes',s.stretchX,s.stretchY,Math.max(.06,s.volume*s.stretchZ),0);this.u(p,'uAngles',s.rotateX*Math.PI/180,s.rotateY*Math.PI/180,s.rotateZ*Math.PI/180,0);this.u(p,'uCameraX',...camera.x);this.u(p,'uCameraY',...camera.y);this.u(p,'uCameraZ',...camera.z);this.u(p,'uCameraSize',camera.ex,camera.ey,w,h);this.u(p,'uLens',camera.shadow?0:s.lensDistortion||0);this.u(p,'uVolumeDolly',camera.shadow?0:activeVolumeTravel(s));this.u(p,'uShadowPass',+!!camera.shadow);this.u(p,'uSeed',(s.seed%997)*.013);this.u(p,'uHairScatter',s.filScatter);this.locations=p.locations;this.program=p.program;if(!this.ellipsoid)uploadSolidForces(this,s);}
 tubeBlend(s,camera,h){
  const physical=this.previewGeometry?0:Math.max(0,Math.min(1,(s.filWidth-.006)/.006));
  const projected=camera.shadow&&!this.previewGeometry?0:Math.max(0,Math.min(1,(s.filWidth*.5*s.scale*h/(2*camera.ey)-.6)/.8));
  const ribbon=s.filRibbon>0&&projected>.05?Math.min(1,s.filRibbon+projected):0;
  const x=Math.max(physical,projected,ribbon);
  return x*x*(3-2*x);
 }
 *hair(s,camera,w,h,phase){
  // The fragment shader discards shadow coverage below 0.5. Even the
  // centre of a fully covered strand cannot pass this test here.
  if(camera.shadow&&Math.fround(s.transparency)>.5)return;
  const mix=this.tubeBlend(s,camera,h);if(s.transparency===0){const tube=mix>0;
  // Opaque tubes have full coverage and are already in the multisample color pass.
  if(opaqueFilaments(s)&&tube&&!camera.shadow&&!camera.opaque&&!(s.focusBlur>0))return;
  yield* this.hairPart(s,camera,w,h,phase,tube,1,mix);return;
 }if(mix<1)yield* this.hairPart(s,camera,w,h,phase,false,1-mix);if(mix>0)yield* this.hairPart(s,camera,w,h,phase,true,mix);}
 *hairPart(s,camera,w,h,phase,tube,opacity,tubeDepth=1){const g=this.gl;
 const p=this.useAxes?this.hairProgram:s.filWrap?(this.wrappedHairProgram??=this.createProgram(hairVertex(false,true),HAIR_FRAG)):this.axes?(this.fallbackProgram??=this.createProgram(hairVertex(false),HAIR_FRAG)):this.hairProgram;this.finishProgram(p);this.common(p,s,camera,w,h);this.tex(p,'uShadow',camera.shadow?this.roots.textures[0]:this.shadow.depth,2);
 bindGrowth(g,p.program,s,phase);uploadFractalMaterial(s,(name,values)=>this.u(p,name,...values));
 g.uniform1i(p.locations.uCachedRoot??null,+this.cachedRoot);
 for(const [i,slot] of [5,8,9,10].entries())this.tex(p,'uRoot'+'ABCD'[i],this.cachedRoot?this.rootMaterial.textures[i]:this.roots.textures[0],slot);
 uploadCellular(s,g,p.locations,false);
 const pixelsPerUnit=s.scale*h/(2*camera.ey),radiusPixels=s.filWidth*.5*pixelsPerUnit;
 const sides=Math.max(12,Math.min(32,Math.ceil(Math.PI*Math.sqrt(Math.max(1,radiusPixels*(1+s.filBaseWidth))/.12)/2)*2));
 const curvature=.08+Math.abs(s.filBend)*.3+Math.abs(s.filComb)*.25+Math.abs(s.filWrap)*3+s.filClump*.5+s.filCurl*s.filCurlTurns**2+s.filFrizz*6+s.filWind;
 const maxLength=s.filLength*spatialFieldScale(1,Math.max(0,s.fieldFiberLength||0));
 const segments=Math.max(24,Math.min(112,Math.ceil(Math.sqrt(maxLength*pixelsPerUnit*curvature)*2.2/4)*4));
 geometryUniforms(s,(k,...v)=>this.u(p,k,...v));
 strandSites(s,(k,...v)=>this.u(p,k,...v));
 this.u(p,'uHairOpacity',s.filOpacity);this.u(p,'uHairTint',...rgb(s.filTintColor),s.filTintAmount);
 this.tex(p,'uCoreDepth',this.coreDepth.depth,6);this.u(p,'uViewSize',w,h);this.u(p,'uRootCore',s.filCore*(1-s.transparency));this.u(p,'uRepOpacity',opacity);this.u(p,'uTubeDepth',tubeDepth);this.u(p,'uSides',sides);this.u(p,'uOpaquePass',camera.opaque?1:0);this.u(p,'uHairColor',s.filColor,s.filColorScatter,s.filRootShade,s.transparency);this.u(p,'uHairCavity',materialCavity(s));this.u(p,'uHairDarkCore',s.structCoreDark||0,s.structCoreRadius??.3,s.structFan||0);this.u(p,'uHairPulse',s.filPulse,phase*Math.round(s.filPulseCycles)/(2*Math.PI),s.filPulseWidth,0);this.u(p,'uShadowX',...this.lightCamera.x);this.u(p,'uShadowY',...this.lightCamera.y);this.u(p,'uShadowZ',...this.lightCamera.z);this.u(p,'uShadowExtent',this.lightCamera.ex);
 const rad=Math.PI/180;this.u(p,'uMat',s.transparency,s.refraction,s.metal,Math.min(1,s.roughness+(1-s.gloss)*.35));this.u(p,'uSurface',s.iridescence,s.thickness,s.gloss,s.emission);this.u(p,'uCoat',s.coat||0,s.coatRoughness||.1,s.fresnel??1,s.iridShift||0);this.u(p,'uOptics',s.iridScale||1,s.dispersion||0,s.absorption||0,s.tintStrength??.15);this.u(p,'uTexture',s.anisotropy||0,(s.anisotropyAngle||0)*rad,s.surfaceTexture||0,0);this.u(p,'uScatter',s.scatterDirection??.25,0,s.thinFilm||0,s.filmThickness??420);this.u(p,'uModern',s.thinShell||0,0,0,0);
 this.u(p,'uResolution',w,h);this.u(p,'uOther',s.rotateY*rad,s.rotateX*rad,0,0);this.u(p,'uExtraShape3',0,0,s.rotateZ*rad,0);this.u(p,'uRuntime',0,0,0,16);this.u(p,'uMaterialDetail',s.textureDepth??.35,s.textureScale??1,s.textureOrganic??.65,(s.textureAngle||0)*rad);this.u(p,'uMaterialLayers',s.textureWrinkles||0,s.textureFolds||0,s.textureWear||0,s.textureRipples||0);this.u(p,'uOrganicDetail',s.textureRandomness||0,s.textureWarp||0,s.textureLink||0,s.texturePatch||0);this.u(p,'uTextureSeed',s.textureSeed||0);this.u(p,'uSurfaceSeed',(s.seed%1000)*.013);
 this.u(p,'uTransport',s.subsurface||0,s.sssRadius??.35,0,0);this.u(p,'uSssColor',...rgb(s.sssColor||'#ffc49b'));this.u(p,'uInternalColor',...rgb(s.internalColor||'#e6f5ff'));
 this.u(p,'uFilmPattern',s.filmPattern||0,s.filmPatternScale??1.5,s.filmPatternWarp??.8,s.filmPatternDetail??.5);this.u(p,'uFilmAccent',s.filmChroma||0,s.filmDuo||0,s.filmIslands||0);this.u(p,'uFilmMotion',phase*(s.perfectLoop===false?s.filmCycles||1:Math.max(1,Math.round(s.filmCycles||1))),s.filmFlow||0,s.filmSwirl||0,24);g.uniform3fv(p.locations.uFilmResponse,FILM_SPECTRUM.data);g.uniform3fv(p.locations.uFilmWhite,FILM_SPECTRUM.white);
 this.u(p,'uEnvironment',['studio','sunset','neon','sky','aquarium','aurora','city'].indexOf(s.environment),s.environmentAngle*rad,s.environmentPower,0);this.u(p,'uGradient',s.gradientAngle*rad,s.gradientScale,s.gradientOffset,s.colorSoftness);this.u(p,'uColorWave',s.colorWaveAmount||0,s.colorWaveBands??1,s.colorWaveWarp??.2,((s.colorWavePhase||0)%1+1)%1);this.u(p,'uColorAxis',s.colorWaveHeight??1,s.colorWaveRadius||0,s.colorWaveSwirl||0,0);this.u(p,'uColorLayers',s.colorLayers||0,s.colorLayerScale??1,s.colorLayerShift||0,s.colorLayerMix??.5);
 g.uniform1i(p.locations.uPaletteCount,s.palette.length);g.uniform3fv(p.locations.uPalette,s.palette.flatMap(rgb));this.u(p,'uPaletteMean',...s.palette.map(rgb).reduce((sum,c)=>sum.map((v,i)=>v+c[i]/s.palette.length),[0,0,0]));
 const lights=s.lights.filter(l=>l.enabled).slice(0,8),types={circle:0,bar:1,spot:2,diffuser:3,grid:4,ring:5,orb:6};g.uniform1i(p.locations.uLightCount,lights.length);if(lights.length){g.uniform1fv(p.locations.uLightRanges,lights.map(l=>l.range||0));g.uniform4fv(p.locations.uLights,lights.flatMap(l=>[l.x,l.y,l.z,l.power]));g.uniform3fv(p.locations.uLightColors,lights.flatMap(l=>rgb(l.color)));g.uniform4fv(p.locations.uLightProps,lights.flatMap(l=>[l.size,l.length,l.roll*rad,types[l.type]??0]));g.uniform4fv(p.locations.uLightExtra,lights.flatMap(l=>[l.softness,Math.tan(l.cone*rad),l.grid,+!!l.visible]));}
 this.u(p,'uPhoto1',s.exposure||0,s.brightness||0,s.contrast??1,s.saturation??1);this.u(p,'uPhoto2',s.temperature||0,s.photoTint||0,s.vignette||0,0);this.u(p,'uPhoto3',s.blacks||0,s.highlights||0,0,0);this.u(p,'uPhoto4',s.gamma||1,0,+!!s.gammaLuma,0);
 yield* this.drawStrands(p,s,camera,w,h,tube,segments,sides,this.drawCount,this.rootStride,-1);
 const branches=s.filBranchAmount*this.drawCount;
 if(branches>0){
  const branchSegments=Math.max(12,Math.ceil(segments*.55));
  yield* this.drawStrands(p,s,camera,w,h,tube,branchSegments,sides,Math.ceil(branches),this.branchStride,branches);
 }
 }
 draw(frame,phase,w,h,solid,options={}){
  for(const _ of this.drawFrame(frame,phase,w,h,solid,options)){}
  return true;
 }
 async drawAsync(frame,phase,w,h,solid,options={}){
  const g=this.gl;let work=0,slice=0,complete=false;
  const yieldBrowser=()=>globalThis.scheduler?.yield?.()||new Promise(resolve=>setTimeout(resolve,0));
  try{
   for(const triangles of this.drawFrame(frame,phase,w,h,solid,options)){
    if(options.cancelled?.())return false;
    work+=triangles;slice+=triangles;
    if(work<(this.useAxes?12000000:540000)){
     if(slice>=540000){slice=0;await yieldBrowser();}
     continue;
    }
    work=0;slice=0;
    const sync=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0),expired=gpuDeadline();
    if(!sync)throw Error('La GPU non può sincronizzare i filamenti.');
    try{
     g.flush();
     let polls=0;
     for(;;){
      if(polls++<4)await yieldBrowser();
      else await new Promise(resolve=>setTimeout(resolve,4));
      if(options.cancelled?.())return false;
      if(g.isContextLost())throw Error('La GPU si è interrotta mentre disegnava i filamenti.');
      if(g.getSyncParameter(sync,g.SYNC_STATUS)===g.SIGNALED)break;
      if(expired())throw Error('La GPU non risponde durante il disegno dei filamenti.');
     }
    }finally{g.deleteSync(sync);}
   }
   complete=true;return true;
  }finally{
   if(!complete&&!g.isContextLost()){
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindVertexArray(null);g.disable(g.BLEND);g.disable(g.DEPTH_TEST);g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);g.depthMask(true);g.activeTexture(g.TEXTURE0);
   }
  }
 }
 prepareTargets(w,h,options={}){
  const size=options.preview&&options.quality==='fast'?512:2048;
  if(this.shadow?.w!==size){
   const g=this.gl;if(this.shadow){g.deleteFramebuffer(this.shadow.fbo);g.deleteTexture(this.shadow.depth);}
   this.shadow=this.target(size,size,false,true);
  }
  this.resize(w,h);
 }
 *drawFrame(frame,phase,w,h,solid,options={}){const s={...FILAMENT_DEFAULTS,...frame};if(s.filLength<=.000001||s.filOpacity<=0)return;const g=this.gl;
 this.useAxes=!!this.axes&&options.filamentAxisCache!==false;this.axisSamples=0;
 this.previewGeometry=!!options.preview&&options.quality==='fast';const budget=this.previewGeometry?Math.max(1/16,Math.min(1,options.geometryBudget??1)):1;
 this.rootCount=Math.round(s.filCount);this.drawCount=Math.min(this.rootCount,Math.max(100,Math.round(this.rootCount*budget)));this.rootStride=1;
 // A nested, evenly distributed subset: taking the first Fibonacci roots
 // would leave only one polar cap. Export keeps the original complete order.
 this.branchStride=1;
 if(this.drawCount<this.rootCount||s.filBranchAmount>0){let step=Math.max(1,Math.floor(this.rootCount*.61803398875)),gcd=(a,b)=>b?gcd(b,a%b):a;while(gcd(step,this.rootCount)!==1)step++;this.branchStride=step;if(this.drawCount<this.rootCount)this.rootStride=step;}
 this.previewCounts={filaments:this.drawCount};

 // The solid renderer owns the cached field; no second independent shape.
 if(!this.ellipsoid)solid.ensurePreviewField(s,options,s);
 this.prepareTargets(w,h,options);g.bindVertexArray(this.vao);g.disable(g.SCISSOR_TEST);g.disable(g.BLEND);g.disable(g.CULL_FACE);g.disable(g.DEPTH_TEST);g.depthMask(true);g.colorMask(true,true,true,true);
 const main={x:[1,0,0],y:[0,1,0],z:[0,0,1],ex:1.7*w/Math.min(w,h),ey:1.7*h/Math.min(w,h)};
 const maxLength=s.filLength*spatialFieldScale(1,Math.max(0,s.fieldFiberLength||0));
 const light=s.lights.find(l=>l.enabled),z=norm(light?[light.x-s.positionX,light.y-s.positionY,light.z]:[-2,3,4]),x=norm(cross(Math.abs(z[1])>.95?[1,0,0]:[0,1,0],z)),y=cross(z,x),extent=Math.max(3,(this.ellipsoid?1:Math.max(...solid.fieldMax.map(Math.abs)))*(Math.max(s.stretchX,s.stretchY,s.volume*s.stretchZ)+maxLength)*s.scale+Math.hypot(s.positionX,s.positionY)+(s._dynamics?.max||0)*2+flowWarpBound(s)*1.733);this.lightCamera={x,y,z,ex:extent,ey:extent,shadow:true};
 const key=JSON.stringify([this.ellipsoid?0:solid.cachedBasePrimitive?s.baseForm:solid.fieldKey,this.ellipsoid?null:solid.fieldWarp,s.filCount,s.seed,s.filClumps,s.filScatter]);if(key!==this.rootKey){g.bindFramebuffer(g.FRAMEBUFFER,this.roots.fbo);g.viewport(0,0,256,235);this.common(this.rootProgram,s,main,256,235);this.field(this.rootProgram,s,solid);this.u(this.rootProgram,'uCount',s.filCount);this.u(this.rootProgram,'uClumps',s.filClumps);g.drawArrays(g.TRIANGLES,0,3);this.rootKey=key;this.rootBuilds++;}
 // Capture only after the root pass; it never touches the default framebuffer.
 this.updateMaterial(s,phase,options);
 g.bindFramebuffer(g.FRAMEBUFFER,null);g.activeTexture(g.TEXTURE5);g.bindTexture(g.TEXTURE_2D,this.scene);g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,w,h);
 this.common(this.coreProgram,s,main,w,h);this.field(this.coreProgram,s,solid);this.tex(this.coreProgram,'uScene',this.scene,5);this.u(this.coreProgram,'uBound',extent);this.u(this.coreProgram,'uCore',s.filCore);this.u(this.coreProgram,'uDepthOnly',1);g.bindFramebuffer(g.FRAMEBUFFER,this.coreDepth.fbo);g.viewport(0,0,w,h);g.enable(g.DEPTH_TEST);g.depthFunc(g.ALWAYS);g.drawArrays(g.TRIANGLES,0,3);this.u(this.coreProgram,'uDepthOnly',0);
 for(const camera of light?[this.lightCamera,main]:[main]){
  const shadow=!!camera.shadow,cw=shadow?this.shadow.w:w,ch=shadow?this.shadow.h:h;
  // The actual occlusion and light-space passes still trace the field.
  // This colour-only pass writes far depth for every translucent core.
  const opacity=s.filCore*(1-s.transparency);
  const copyOnly=!shadow&&this.previewGeometry&&options.liveDynamics&&opacity<.999;
  if(copyOnly&&!opaqueFilaments(s)){
   // The current scene already resides in this.scene. With no opaque
   // draw in between, resolving a second copy only copies it back.
   // This is the same OIT target and the same number of MSAA samples.
   g.bindFramebuffer(g.FRAMEBUFFER,this.oitMs?.fbo||this.oit.fbo);
   g.viewport(0,0,cw,ch);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
   g.clearColor(0,0,0,0);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   g.depthMask(false);g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFunc(g.ONE,g.ONE);
   yield* this.hair(s,camera,cw,ch,phase);
   g.disable(g.BLEND);g.depthMask(true);continue;
  }
  g.bindFramebuffer(g.FRAMEBUFFER,shadow?this.shadow.fbo:this.fbo);g.viewport(0,0,cw,ch);g.enable(g.DEPTH_TEST);g.depthFunc(g.ALWAYS);g.clearDepth(1);g.clear(g.DEPTH_BUFFER_BIT);this.common(this.coreProgram,s,camera,cw,ch);this.field(this.coreProgram,s,solid);this.tex(this.coreProgram,'uScene',this.scene,5);this.u(this.coreProgram,'uBound',extent);this.u(this.coreProgram,'uCore',copyOnly?0:opacity);g.drawArrays(g.TRIANGLES,0,3);g.depthFunc(g.LEQUAL);if(!shadow){if(opaqueFilaments(s)){g.enable(g.SAMPLE_ALPHA_TO_COVERAGE);yield* this.hair(s,{...camera,opaque:true},cw,ch,phase);g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);}
  g.bindFramebuffer(g.READ_FRAMEBUFFER,this.fbo);
  if(opaqueFilaments(s)&&s.bgMode!=='transparent'&&this.tubeBlend(s,camera,ch)>0&&!(s.focusBlur>0)){
   // A fully covered opaque tube can resolve straight to the canvas.
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null);g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT,g.NEAREST);
   g.bindFramebuffer(g.FRAMEBUFFER,null);g.disable(g.DEPTH_TEST);g.bindVertexArray(null);g.activeTexture(g.TEXTURE0);return;
  }
  g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.oitMs?.fbo||this.oit.fbo);if(!this.oitMs)g.blitFramebuffer(0,0,w,h,0,0,w,h,g.DEPTH_BUFFER_BIT,g.NEAREST);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null);g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT,g.NEAREST);g.bindFramebuffer(g.FRAMEBUFFER,null);g.activeTexture(g.TEXTURE5);g.bindTexture(g.TEXTURE_2D,this.scene);g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,w,h);g.bindFramebuffer(g.FRAMEBUFFER,this.oitMs?.fbo||this.oit.fbo);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.depthMask(false);g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFunc(g.ONE,g.ONE);}yield* this.hair(s,camera,cw,ch,phase);g.disable(g.BLEND);g.depthMask(true);}
 if(this.oitMs){g.bindFramebuffer(g.READ_FRAMEBUFFER,this.oitMs.fbo);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.oit.fbo);for(let i=0;i<2;i++){g.readBuffer(g.COLOR_ATTACHMENT0+i);g.drawBuffers(i?[g.NONE,g.COLOR_ATTACHMENT1]:[g.COLOR_ATTACHMENT0,g.NONE]);g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT,g.NEAREST);}g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);}
 g.bindFramebuffer(g.FRAMEBUFFER,null);g.disable(g.DEPTH_TEST);g.useProgram(this.resolveProgram.program);this.tex(this.resolveProgram,'uScene',this.scene,0);this.tex(this.resolveProgram,'uAccum',this.oit.textures[0],1);this.tex(this.resolveProgram,'uExtinction',this.oit.textures[1],2);this.u(this.resolveProgram,'uSize',w,h);g.drawArrays(g.TRIANGLES,0,3);g.bindVertexArray(null);g.activeTexture(g.TEXTURE0);
 }
 release(){const g=this.gl;if(this.oitMs){g.deleteFramebuffer(this.oitMs.fbo);for(const b of this.oitMs.buffers)g.deleteRenderbuffer(b);this.oitMs=null;}if(this.coreDepth){g.deleteFramebuffer(this.coreDepth.fbo);g.deleteTexture(this.coreDepth.depth);this.coreDepth=null;}if(this.oit){g.deleteFramebuffer(this.oit.fbo);for(const t of this.oit.textures)g.deleteTexture(t);g.deleteRenderbuffer(this.oit.depth);this.oit=null;}if(this.fbo)g.deleteFramebuffer(this.fbo);if(this.color)g.deleteRenderbuffer(this.color);if(this.depth)g.deleteRenderbuffer(this.depth);this.fbo=this.color=this.depth=null;this.width=this.height=0;}
 dispose(){const g=this.gl;this.release();this.deletePose(this);this.deletePose(this.spare);this.spare=null;
  if(this.rootMaterial){g.deleteFramebuffer(this.rootMaterial.fbo);for(const t of this.rootMaterial.textures)g.deleteTexture(t);this.rootMaterial=null;}
  for(const b of this.indexBuffers.values())g.deleteBuffer(b);if(this.axes){for(const t of this.axes.pair)g.deleteTexture(t);g.deleteFramebuffer(this.axes.framebuffer);}for(const t of [this.roots,this.shadow]){if(!t)continue;g.deleteFramebuffer(t.fbo);for(const tex of t.textures)g.deleteTexture(tex);if(t.depth)g.deleteTexture(t.depth);}g.deleteTexture(this.scene);if(this.sculptTexture)g.deleteTexture(this.sculptTexture);g.deleteVertexArray(this.vao);}
}
