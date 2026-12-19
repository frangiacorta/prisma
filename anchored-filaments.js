import {strandSitesGLSL,strandSites} from './hosted-grains.js?v=6a42f620a142';
import {picking,probe} from './scene-pick.js?v=6a42f620a142';
import {FILAMENT_DEFAULTS} from './filament-model.js?v=6a42f620a142';
import {linearRgb} from './material-color.js?v=6a42f620a142';
import {FILAMENT_GROOM,FILAMENT_TINT_GLSL,bindFilamentGroom} from './filament-groom.js?v=6a42f620a142';
import {BOTANICAL_SPACE_GLSL,BOTANICAL_SECTION_GLSL,BOTANICAL_TANGENT_GLSL,bindBotanicalSpace} from './botanical-space.js?v=6a42f620a142';
import {cloudHostOpacity} from './surface-web-model.js?v=6a42f620a142';
import {PARTICLE_DEFAULTS} from './particle-model.js?v=6a42f620a142';
import {livingOcclusionGLSL} from './living-composition.js?v=6a42f620a142';

const vertex=common=>`#version 300 es
precision highp float;precision highp int;
${common}
uniform sampler2D uPlantFilamentAnchors;
uniform int uAnchorCount;
uniform bool uPlantFilamentSource;
uniform float uFilamentGeometrySegments,uSheetLens;
vec4 filamentProject(vec3 p){
 vec4 clip=project(p);
 if(uSheetLens>=0.&&uVolumeDolly<=0.)clip.xy=mix(p.xy*min(uResolution.x,uResolution.y)/uResolution/1.7,clip.xy,uSheetLens);
 return clip;
}
out vec3 vPosition,vDye,vViewNormal,vTangent;
out float vAlong,vAcross,vCoverage,vRadius;
flat out float vStrandRandom;
flat out float vSpatialMask;
vec3 strandBase;
mat3 strandBasis;
vec3 toWorld(vec3 p){return strandBase+strandBasis*p*uFrame.x;}
vec3 deformWorld(vec3 p){return p;}
#define BOTANICAL_FILAMENTS 1
#define FILAMENT_WRAP_MIN .0002
#define WRAPPED_STRANDS 1
#define uSeed uBotanicalFilamentSeed
${FILAMENT_GROOM}
#undef uSeed
${BOTANICAL_TANGENT_GLSL}
${BOTANICAL_SPACE_GLSL}
void main(){
 int anchor=int(mod(float(gl_InstanceID),float(uAnchorCount)))*2;
 vec4 location=texelFetch(uPlantFilamentAnchors,ivec2(anchor,0),0);
 vec4 pigment=texelFetch(uPlantFilamentAnchors,ivec2(anchor+1,0),0);
 vCoverage=0.;vPosition=location.xyz;vDye=pigment.rgb;vViewNormal=vec3(0,0,1);vTangent=vec3(0,1,0);vAlong=0.;vAcross=0.;vRadius=0.;
 vStrandRandom=rnd(float(gl_InstanceID)+4.);
 if(location.w<.5){gl_Position=vec4(3,3,3,1);return;}
 vSpatialMask=0.;
 if(uSpatialAmounts.y!=0.||uSpatialAmounts.w!=0.){
  vSpatialMask=uPlantFilamentSource?spatialFieldValue(plantLocal(location.xyz)*plantAxes()*uPlant.y):particleSpatialMask(location.xyz);
  spatialStrandLengthScale=spatialFieldScale(vSpatialMask,uSpatialAmounts.y);
  if(spatialStrandLengthScale<=.00001){gl_Position=vec4(3,3,3,1);return;}
 }
 vec3 radial=normalize(location.xyz-vec3(uFrame.yz,0.)+vec3(.00001));
 vec3 tangent=uPlantFilamentSource?botanicalAnchorTangent(pigment.a):normalize(cross(radial,abs(radial.y)>.9?vec3(1,0,0):vec3(0,1,0)));
 vec3 crosswise=normalize(cross(tangent,abs(tangent.y)>.9?vec3(1,0,0):vec3(0,1,0)));
 float id=float(gl_InstanceID),angle=id*2.39996323+uHairScatter*(rnd(id+51.)-.5)*3.2;
 vec3 normal=crosswise*cos(angle)+cross(tangent,crosswise)*sin(angle);
 if(!uPlantFilamentSource){
  float z=2.*rnd(id+5.)-1.;
  normal=normalize(normal*sqrt(max(0.,1.-z*z))+tangent*z);
  tangent=normalize(cross(normal,abs(normal.y)>.9?vec3(1,0,0):vec3(0,1,0)));
 }
 strandBasis=mat3(cross(tangent,normal),tangent,normal);
 float radius=max(.0002,location.w-1.)/max(.001,uFrame.x);
 strandBase=location.xyz+tangent*radius*uFrame.x*uHairScatter*(rnd(id+74.)-.5);
 vec3 root=vec3(0,0,radius),n=vec3(0,0,1);
 float cluster=floor(rnd(float(anchor)+162.)*uHairC.y);
 float split=.32+.32*rnd(id+47.);
 float extent=uHairBranch.w>=0.?max(.001,clamp(uHairBranch.w-id,0.,1.)*uHairBranch.y):0.;
 int corner=gl_VertexID%6;
 float next=corner==1||corner==2||corner==4?1.:0.;
 vAcross=corner==2||corner==4||corner==5?1.:-1.;
 vAlong=(float(gl_VertexID/6)+next)/uFilamentGeometrySegments;
 vPosition=hairPoint(root,n,id,cluster,vAlong,split,extent);
 vec3 upper=hairPoint(root,n,id,cluster,min(1.,vAlong+.006),split,extent);
 vec3 lower=hairPoint(root,n,id,cluster,max(0.,vAlong-.006),split,extent);
 vec3 direction3D=upper-lower;
 vTangent=length(direction3D)>.000001?normalize(direction3D):normal;
 vec4 clip=filamentProject(vPosition);
 vec2 direction=(clipNdc(filamentProject(upper))-clipNdc(filamentProject(lower)))*uResolution;
 vec2 side=normalize(vec2(-direction.y,direction.x)+vec2(.000001));
 float width=strandRadius(vAlong,strandLength(id,cluster))*uFrame.x;
 if(extent>0.)width*=.56;
 vec3 eye=uVolumeDolly>0.?volumeViewDirection(vPosition,uResolution,uVolumeCameraProjection,uVolumeDolly):normalize(vec3(0,0,7.5)-vPosition);
 float ribbon=.32+.68*abs(dot(normal,eye));
 width*=mix(1.,ribbon,uHairD.z);
 vRadius=.5*uResolution.x*abs(clipNdc(project(vPosition+vec3(width,0,0))).x-clipNdc(clip).x);
 float filtered=sqrt(vRadius*vRadius+.30+.13*pow(particleDefocus(vPosition),2.));
 clip.xy+=vAcross*side*filtered*2.*clip.w/uResolution;
 vCoverage=clamp(vRadius/max(.001,filtered),0.,1.);
 vViewNormal=normalize(vec3(side*.45,.8)+normal*.55);
 gl_Position=clip;
}`;

const fragment=common=>`#version 300 es
precision highp float;precision highp int;
#define PRISMA_ANCHORED_STRAND 1
${common}
${livingOcclusionGLSL}
${BOTANICAL_SPACE_GLSL}
${BOTANICAL_SECTION_GLSL}
uniform vec4 uFilamentColor,uFilamentPulse;
${FILAMENT_TINT_GLSL}
uniform bool uPlantFilamentSource;
${strandSitesGLSL}
uniform float uFilamentOpacity;uniform bool uStudioPick;
in vec3 vPosition,vDye,vViewNormal,vTangent;
in float vAlong,vAcross,vCoverage,vRadius;
flat in float vStrandRandom;
flat in float vSpatialMask;
out vec4 color;
vec3 cloudSectionLocal(vec3 p){
 p=(p-vec3(uFrame.yz,0.))/max(.001,uFrame.x);
 p.xz=rot(-uRotation.y)*p.xz;
 p.yz=rot(-uRotation.x)*p.yz;
 p.xy=rot(-uRotation.z)*p.xy;
 return p/plantAxes();
}
void main(){
 float edge=clamp(.65/max(1.,vRadius),.06,.65);
 float alpha=(1.-smoothstep(1.-edge,1.,abs(vAcross)))*vCoverage*uFinish.z*uFilamentOpacity*livingVisibility(vPosition.z);
 if(uGeometryEnabled.y>0.)alpha*=botanicalSectionOpacity(uPlantFilamentSource?plantLocal(vPosition):cloudSectionLocal(vPosition));
 if(alpha<.001)discard;
 float offset=(fract(sin(dot(vPosition,vec3(14.1,7.6,31.5)))*7619.)-.5)*uFilamentColor.y;
 float t=clamp(vAlong+offset,0.,.9999)*float(max(0,uPaletteCount-1));
 int a=int(t),b=min(a+1,uPaletteCount-1);
 float shaft=mix(1.,smoothstep(0.,.2,vAlong),uFilamentColor.w);
 vec3 dye=mix(vDye,mix(uPalette[a],uPalette[b],fract(t)),uFilamentColor.x*shaft);
 dye=tintedFilament(dye,uHairTint.a*shaft,uFilamentColor.y,vStrandRandom);
 if(uSpatialAmounts.w!=0.)dye=spatialFieldColor(dye,vSpatialMask);
 dye*=mix(1.-uFilamentColor.z*.75,1.,smoothstep(0.,.85,vAlong));
 vec3 n=normalize(vViewNormal),tangent=vTangent/max(.000001,length(vTangent));
 float optical=max(max(uMaterial.w,uNacre.x),max(uFilmLayer.x,uFiberLight.x));
 if(optical>0.){
  // Reconstruct the visible cylindrical section. On subpixel strands a
  // single sample represents the section, so attenuate transverse variation.
  vec3 view=uVolumeDolly>0.?volumeViewDirection(vPosition,uResolution,uVolumeCameraProjection,uVolumeDolly):normalize(vec3(0,0,7.5)-vPosition);
  vec3 side=cross(view,tangent);
  if(dot(side,side)>.000001){
   side=normalize(side);
   vec3 front=normalize(cross(tangent,side));
   float crossSection=clamp(vAcross,-1.,1.)*smoothstep(.35,1.8,vRadius);
   vec3 cylinder=front*sqrt(max(0.,1.-crossSection*crossSection))+side*crossSection;
   n=normalize(mix(n,cylinder,optical));
  }
 }
 vec3 light=shadeFibre(dye,vPosition,n,tangent);
 float pulse=abs(fract(vAlong-uFilamentPulse.y+.5)-.5);
 light+=dye*uFilamentPulse.x*(1.-smoothstep(0.,uFilamentPulse.z,pulse));
 alpha*=yarnSites(vAlong,vStrandRandom,light);
 if(uStudioPick){if(alpha<.001)discard;color=vec4(vPosition,3.);return;}
 color=vec4(light*alpha,alpha);
}`;

export class AnchoredFilaments{
 constructor(owner,common){
  this.owner=owner;this.gl=owner.gl;
  this.program=owner.program(vertex(common),fragment(common));
 }
 draw(state,phase,texture,anchorCount,plant=true){
  const o=this.owner,gl=this.gl,p=this.program,s={...FILAMENT_DEFAULTS,...state};
  if(s.filOpacity<=0)return;
  const budget=o.adaptiveGeometry?Math.max(.08,Math.min(.5,o.geometryBudget||.5)):1;
  const count=Math.max(1,Math.round(s.filCount*budget));
  const normalSegments=o.adaptiveGeometry?8:16;
  const segments=Math.max(normalSegments,Math.ceil(normalSegments*s.filCurlTurns*.5*Math.sqrt(s.filCurl)));
  o.settings(p,s,phase);o.tex(p,'uPlantFilamentAnchors',texture,3);
  if(plant)bindBotanicalSpace(o,p,s);
  o.u(p,'uSheetLens',s.pLiving===4?(s.pVeilFromForm&&!s.pVeilSourceKind?s.pVeilMorph:1):-1);
  gl.uniform1i(o.loc(p,'uAnchorCount'),anchorCount);
  gl.uniform1i(o.loc(p,'uPlantFilamentSource'),plant?1:0);
  const hostOpacity=plant?1:Math.min(1,cloudHostOpacity(s)/PARTICLE_DEFAULTS.pOpacity);
  o.u(p,'uFilamentOpacity',hostOpacity*s.filOpacity);
  o.u(p,'uHairTint',...linearRgb(s.filTintColor),s.filTintAmount);
  o.u(p,'uBotanicalFilamentSeed',(s.seed%997)*.013);
  o.u(p,'uHairScatter',s.filScatter);
  o.u(p,'uFilamentColor',s.filColor,s.filColorScatter,s.filRootShade,s.filBaseBlend);
  o.u(p,'uFilamentPulse',s.filPulse,o.botanicalPhase*Math.round(s.filPulseCycles),s.filPulseWidth,0);
  o.u(p,'uFilamentGeometrySegments',segments);
  gl.bindVertexArray(o.empty);
  gl.enable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);o.opticalDrawState();
  if(!o.shadowPass){gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.depthFunc(gl.LEQUAL);}
  const write=(key,...values)=>o.u(p,key,...values);
  strandSites(s,write);
  bindFilamentGroom(write,s,-1);
  const draw=n=>{
   const run=()=>gl.drawArraysInstanced(gl.TRIANGLES,0,6*segments,n);
   if(!o.shadowPass&&picking(gl))probe(gl,run);
   run();
  };
  draw(count);
  const branches=s.filBranchAmount*count;
  if(branches>0){
   bindFilamentGroom(write,s,branches);
   draw(Math.ceil(branches));
  }
  if(!o.shadowPass)gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(null);
 }
 dispose(){
  this.owner.pendingPrograms.delete(this.program);
  this.gl.deleteProgram(this.program.program);
 }
}
