import {FILAMENT_DEFAULTS} from './filament-model.js?v=9abd17b98ada';
import {FILAMENT_GROOM,bindFilamentGroom} from './filament-groom.js?v=9abd17b98ada';
import {BOTANICAL_SPACE_GLSL,BOTANICAL_SECTION_GLSL,bindBotanicalSpace} from './botanical-space.js?v=9abd17b98ada';
import {cloudHostOpacity} from './surface-web-model.js?v=9abd17b98ada';
import {PARTICLE_DEFAULTS} from './particle-model.js?v=9abd17b98ada';
import {livingOcclusionGLSL} from './living-composition.js?v=9abd17b98ada';

const vertex=common=>`#version 300 es
precision highp float;precision highp int;
${common}
uniform sampler2D uPlantFilamentAnchors;
uniform int uAnchorCount;
uniform bool uPlantFilamentSource;
uniform float uFilamentGeometrySegments;
out vec3 vPosition,vDye,vViewNormal;
out float vAlong,vAcross,vCoverage,vRadius;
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
vec3 unpackTangent(float value){
 vec2 p=vec2(mod(value,1024.),floor(value/1024.))/1023.*2.-1.;
 vec3 t=vec3(p,1.-dot(abs(p),vec2(1.)));
 if(t.z<0.)t.xy=(1.-abs(t.yx))*mix(vec2(-1.),vec2(1.),step(0.,t.xy));
 return normalize(t);
}
void main(){
 int anchor=int(mod(float(gl_InstanceID),float(uAnchorCount)))*2;
 vec4 location=texelFetch(uPlantFilamentAnchors,ivec2(anchor,0),0);
 vec4 pigment=texelFetch(uPlantFilamentAnchors,ivec2(anchor+1,0),0);
 vCoverage=0.;vPosition=location.xyz;vDye=pigment.rgb;vViewNormal=vec3(0,0,1);vAlong=0.;vAcross=0.;vRadius=0.;
 if(location.w<.5){gl_Position=vec4(3,3,3,1);return;}
 vec3 radial=normalize(location.xyz-vec3(uFrame.yz,0.)+vec3(.00001));
 vec3 tangent=uPlantFilamentSource?unpackTangent(pigment.a):normalize(cross(radial,abs(radial.y)>.9?vec3(1,0,0):vec3(0,1,0)));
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
 vec4 clip=project(vPosition);
 vec2 direction=(project(upper).xy-project(lower).xy)*uResolution;
 vec2 side=normalize(vec2(-direction.y,direction.x)+vec2(.000001));
 float width=strandRadius(vAlong,strandLength(id,cluster))*uFrame.x;
 if(extent>0.)width*=.56;
 float ribbon=.32+.68*abs(dot(normal,normalize(vec3(0,0,7.5)-vPosition)));
 width*=mix(1.,ribbon,uHairD.z);
 vRadius=.5*uResolution.x*abs(project(vPosition+vec3(width,0,0)).x-clip.x);
 float filtered=sqrt(vRadius*vRadius+.30+.13*pow(particleDefocus(vPosition),2.));
 clip.xy+=vAcross*side*filtered*2./uResolution;
 vCoverage=clamp(vRadius/max(.001,filtered),0.,1.);
 vViewNormal=normalize(vec3(side*.45,.8)+normal*.55);
 gl_Position=clip;
}`;

const fragment=common=>`#version 300 es
precision highp float;precision highp int;
${common}
${livingOcclusionGLSL}
${BOTANICAL_SPACE_GLSL}
${BOTANICAL_SECTION_GLSL}
uniform vec4 uFilamentColor,uFilamentPulse;
uniform bool uPlantFilamentSource;
uniform float uFilamentOpacity;
in vec3 vPosition,vDye,vViewNormal;
in float vAlong,vAcross,vCoverage,vRadius;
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
 vec3 dye=mix(vDye,mix(uPalette[a],uPalette[b],fract(t)),uFilamentColor.x*mix(1.,smoothstep(0.,.2,vAlong),uFilamentColor.w));
 dye*=mix(1.-uFilamentColor.z*.75,1.,smoothstep(0.,.85,vAlong));
 vec3 light=shadeParticle(dye,vPosition,normalize(vViewNormal));
 float pulse=abs(fract(vAlong-uFilamentPulse.y+.5)-.5);
 light+=dye*uFilamentPulse.x*(1.-smoothstep(0.,uFilamentPulse.z,pulse));
 color=vec4(light*alpha,alpha);
}`;

export class AnchoredFilaments{
 constructor(owner,common){
  this.owner=owner;this.gl=owner.gl;
  this.program=owner.program(vertex(common),fragment(common));
 }
 draw(state,phase,texture,anchorCount,plant=true){
  const o=this.owner,gl=this.gl,p=this.program,s={...FILAMENT_DEFAULTS,...state};
  const budget=o.adaptiveGeometry?Math.max(.08,Math.min(.5,o.geometryBudget||.5)):1;
  const count=Math.max(1,Math.round(s.filCount*budget));
  const segments=o.adaptiveGeometry?8:16;
  o.settings(p,s,phase);o.tex(p,'uPlantFilamentAnchors',texture,3);
  if(plant)bindBotanicalSpace(o,p,s);
  gl.uniform1i(o.loc(p,'uAnchorCount'),anchorCount);
  gl.uniform1i(o.loc(p,'uPlantFilamentSource'),plant?1:0);
  o.u(p,'uFilamentOpacity',plant?1:Math.min(1,cloudHostOpacity(s)/PARTICLE_DEFAULTS.pOpacity));
  o.u(p,'uBotanicalFilamentSeed',(s.seed%997)*.013);
  o.u(p,'uHairScatter',s.filScatter);
  o.u(p,'uFilamentColor',s.filColor,s.filColorScatter,s.filRootShade,s.filBaseBlend);
  o.u(p,'uFilamentPulse',s.filPulse,o.botanicalPhase*Math.round(s.filPulseCycles),s.filPulseWidth,0);
  o.u(p,'uFilamentGeometrySegments',segments);
  gl.bindVertexArray(o.empty);
  gl.enable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);o.opticalDrawState();
  if(!o.shadowPass){gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.depthFunc(gl.LEQUAL);}
  const write=(key,...values)=>o.u(p,key,...values);
  bindFilamentGroom(write,s,-1);
  gl.drawArraysInstanced(gl.TRIANGLES,0,6*segments,count);
  const branches=s.filBranchAmount*count;
  if(branches>0){
   bindFilamentGroom(write,s,branches);
   gl.drawArraysInstanced(gl.TRIANGLES,0,6*segments,Math.ceil(branches));
  }
  if(!o.shadowPass)gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(null);
 }
 dispose(){
  this.owner.pendingPrograms.delete(this.program);
  this.gl.deleteProgram(this.program.program);
 }
}
