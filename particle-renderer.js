import {growing} from './growth-model.js?v=8ebd98b0900c';
import {bindGrowth} from './growth-material.js?v=8ebd98b0900c';
import {flowing,injectField,useField,currentColony} from './colony.js?v=8ebd98b0900c';
import {hostedGrainGLSL,hostedGrainSettings} from './hosted-grains.js?v=8ebd98b0900c';
import {probe,picking} from './scene-pick.js?v=8ebd98b0900c';
import {gpuDeadline} from './render-guard.js?v=8ebd98b0900c';
import {bindDynamics,DYNAMICS_GLSL} from './dynamics.js?v=8ebd98b0900c';
import {linearRgb,PHOTO_GAMMA_GLSL} from './material-color.js?v=8ebd98b0900c';
import {ParticleShadow,shadowProgram} from './particle-shadow.js?v=8ebd98b0900c';
import {ParticleVolume,particleVolumeAmount,volumeResolveGLSL} from './particle-volume.js?v=8ebd98b0900c';
import {activeVolumeTravel} from './volume-camera.js?v=8ebd98b0900c';
import {ParticleMedium,mediumAmount,mediumSource} from './particle-medium.js?v=8ebd98b0900c';
import {knotTurns} from './structure-model.js?v=8ebd98b0900c';
import {nacreStrength,CELLULAR_DEFAULTS} from './cellular-form.js?v=8ebd98b0900c';
import {ParticleOptics,usesCloudAbsorption} from './particle-optics.js?v=8ebd98b0900c';
import {shadowLight} from './particle-shadow.js?v=8ebd98b0900c';
import {sampleFrame,FILM_SPECTRUM,uploadFractalMaterial} from './solid-renderer.js?v=8ebd98b0900c';
import {PARTICLE_DEFAULTS,rng,grainDiameters,migrateGrainSizes,trailLightCompensation} from './particle-model.js?v=8ebd98b0900c';
import {GuideField,guideGLSL} from './particle-path-field.js?v=8ebd98b0900c';
import {ParticleLinks,PLACEMENT_CELL_KEYS} from './particle-links.js?v=8ebd98b0900c';
import {SurfaceWeb} from './surface-web.js?v=8ebd98b0900c';
import {surfaceDecorationActive,usesCloudFilaments,cloudFilamentsMayAppear,cloudHostOpacity,trailTips} from './surface-web-model.js?v=8ebd98b0900c';
import {geometryUniforms} from './geometry-operators.js?v=8ebd98b0900c';
import {deformationActive} from './deformation-stack.js?v=8ebd98b0900c';
import {spatialDeformationVariant,spatialDeformationDefines} from './spatial-deformation.js?v=8ebd98b0900c';
import {GeometryShapeProfiles} from './geometry-shape-profiles.js?v=8ebd98b0900c';
import {botanicalActive} from './botanical-model.js?v=8ebd98b0900c';
import {livingWeights,livingOcclusionGLSL,livingAttachmentGLSL,wovenGrainGLSL} from './living-composition.js?v=8ebd98b0900c';
import {LayeredVeils} from './layered-veils.js?v=8ebd98b0900c';
import {LivingStructures} from './living-structures.js?v=8ebd98b0900c';
import {ParticleSurface} from './particle-surface.js?v=8ebd98b0900c';
import {cloudBody,grainFrame,grainPhaseRadians} from './body-layers.js?v=8ebd98b0900c';
import {fieldGLSL,grainSizingGLSL} from './particle-field.js?v=8ebd98b0900c';
import {forceBarrierGLSL,scenePointFields,MAX_LIVE_FIELDS} from './particle-forces.js?v=8ebd98b0900c';
import {foldIlluminationGLSL,grainReliefGLSL,materialCavity,prismaShadingGLSL} from './particle-shading.js?v=8ebd98b0900c';
import {focusSlope} from './finishing.js?v=8ebd98b0900c';
import {fiberMaterialUniform} from './fiber-material.js?v=8ebd98b0900c';
import {setSpatialFieldUniforms,spatialFieldScale} from './spatial-field.js?v=8ebd98b0900c';
const common=`${prismaShadingGLSL}\n${fieldGLSL}
uniform vec3 uFocus;
float particleDefocus(vec3 p){
 float plane=uFocus.y;
 if(uFocus.z!=0.){
  if(uStudioPerspective>.5)plane+=uFocus.z*p.y;
  else{
   // The cloud camera projects with y/(7.5-z). Intersect that same ray
   // with z = focusDepth + slope*y, including the near projection clamp.
   float tiltOnRay=uFocus.z*p.y/max(2.,7.5-p.z);
   float rayDepth=max(2.,(7.5-plane)/max(.0001,1.+tiltOnRay));
   plane+=tiltOnRay*rayDepth;
  }
 }
 return uFocus.x*smoothstep(.06,1.4,abs(p.z-plane))*uResolution.y/58.;
}
`;
const grainGLSL=`${common}\n${livingAttachmentGLSL}\n${grainSizingGLSL}`;
const trailSampling=`
uniform sampler2D uSeeds;uniform int uBatchStart,uSegments;
uniform vec4 uFiber;
uniform float uTrailLine;
vec4 seedAt(int i){return texelFetch(uSeeds,ivec2(i%1024,i/1024),0);}
vec4 fiberSeed(vec4 r){r.w=fract(r.w+uTail.w*.618);r.zw=mix(r.zw,vec2(.5),uFiber.z);return r;}
vec3 trailPosition(int j,vec4 seed){
 float age=float(j)/float(uSegments),phase=uPhase-age*uTrails.x;
 float streamAmount=seed.w>.86?uOuter.x:0.;
 vec3 moving=uTrailLine>=.99999?vec3(0.):position(seed,mix(phase,uPhase,streamAmount));
 if(streamAmount>0.&&uTrailLine<.99999){
  vec3 head=moving,root=uStudioBody.x>0.?studioTransform(vec3(0.)):vec3(uFrame.yz,0.);
  vec3 direction=head-root,side=cross(direction,vec3(.3,.1,1.));
  side/=max(.0001,length(side));
  vec3 stream=mix(head,root,pow(clamp(age,0.,1.),.85)*clamp(abs(uTrails.x)*3.2,0.,1.));
  stream+=side*sin(age*TAU*.5)*sin(age*3.+seed.x*TAU+clockAt(uPhase*uClock.x))*.4*uNoise.x*min(3.,length(direction));
  moving=mix(moving,sceneBarriers(stream,seed,uPhase),streamAmount);
 }
 if(uTrailLine<=.00001)return moving;
 float x=(age-.5)*mix(.18,5.65,abs(uTrails.x))*sign(uTrails.x);
 float timer=clockAt(uPhase*uClock.x),fibre=seed.x*TAU;
 float envelope=.4+.6*sin(clamp(age,0.,1.)*TAU*.5);
 float wiggle=sin(timer+fibre+x*9.)*.031+sin(fibre+floor(x*14.+.5)*2.1)*.009;
 vec3 line=vec3(x,(seed.y-.5)*(.022+.17*(1.-uFiber.z))+wiggle*(.22+.78*uFlow.y)*envelope,(seed.z-.5)*.13);
 float spread=(1.-uFiber.z)*((seed.x-.5)*TAU+sin(timer+fibre)*uFlow.y*.55);
 line.xy=rot(spread)*line.xy;
 line*=vec3(uForm.xy,max(.06,uForm.z*uForm.w));
 if(uStudioPerspective>.5){line.yz=rot(-uRotation.x)*line.yz;line.xz=rot(-uRotation.y)*line.xz;line.xy=rot(-uRotation.z)*line.xy;}
 else{line.xy=rot(uRotation.z)*line.xy;line.yz=rot(uRotation.x)*line.yz;line.xz=rot(uRotation.y)*line.xz;}
 line=line*uFrame.x+vec3(uFrame.yz,0.);
 line=constrainedDynamics(line,seed,phase);
 return uTrailLine>=.99999?line:mix(moving,line,uTrailLine);
}
`;
// Keep the ordinary vertex path identical before and after a refractive pass.
// Even at zero scatter a branch in the linked program changes GPU rounding.
// A sheet needs two colour targets. On ANGLE (D3D11), link normally
// compiles the full shader for target 0 alone, then repeats the work for
// the pair at first draw. Keep the link output trivial in this case.
// Pick the layout once per program set, even if transparency is animated.
const capturesSheet=s=>(s.absorption>.015||(s.dispersion>0&&s.refraction>1))&&s.pReentry>1&&s.pSprite===0&&s.thickness>0&&s.transparency>0&&s.pLighting>0&&s.metal<1;
function grainFragment(scatter,shifted){
 const source=grainPass(pointFrag,scatter);
 return shifted?source.replace('layout(location=0) out vec4 color;', 'layout(location=0) out vec4 linkOnly;layout(location=2) out vec4 color;')
   .replace('sheetLayer=vec4(0.);','linkOnly=vec4(0.);sheetLayer=vec4(0.);'):source;
}
const grainPass=(source,scatter=false)=>source.replaceAll('if(uFoldScatter>0.){',scatter?'if(true){':'if(false){');
const useFoldScatter=(s,prepare=false)=>(s.pReentry>1||prepare&&s.motions?.pReentry?.enabled)&&s.pSprite===0&&s.dispersion>0&&s.refraction>1&&s.thickness>0&&
     s.transparency>0&&s.metal<1&&s.pLighting>0&&(s.pCloudHalo>0||s.scattering>0)&&
     s.lights.filter(light=>light.enabled).slice(0,8).some(light=>light.power>0&&light.color!=='#000000');
const pointVert=`#version 300 es
precision highp float;
layout(location=0) in vec4 aRandom;
#define RETURN_FLOW_NORMAL
${grainGLSL}
${grainReliefGLSL}
${foldIlluminationGLSL}
${wovenGrainGLSL}
uniform float uCellClosure;
flat out vec4 vPathDiffuse,vPathCrest;
out vec3 vColor,vPosition;flat out vec4 vForceSeed,vFlowNormal,vFoldLight;flat out vec3 vScatterAxis;flat out float vFleece;out float vOpacity,vCellLight,vRadius;out vec2 vSpriteUV;uniform float uPointQuad,uSphereGrain,uFoldScatter;
uniform vec3 uGrainAnisotropy;
uniform int uSeedOffset;
uniform highp sampler2D uScatterSeeds;
flat out vec2 vFoldDetail;
flat out vec3 vFoldSpecular;
void main(){
 int index=uPointQuad>.5?gl_InstanceID:gl_VertexID;
 #ifdef GENERATED_GRAINS
 index+=uSeedOffset;
 vec4 seed=generatedGrain(index);
 #else
 vec4 seed=aRandom;
 #endif
 vec2 sampleRay=vec2(0.);vec3 channel=vec3(0.);
 if(uFoldScatter>0.){
  // Stratify over the full population, including large grains, nodes and
  // procedurally generated IDs beyond the stored texture.
  int wavelength=index%3;
  index=int(floor((float(index/3)+.5)*uFoldScatter));
  seed=grainSeed(uScatterSeeds,index);
  uint key=hashGrain(uint(index)^uGrainSeed^0xc68e9da4u);
  sampleRay=vec2(hashGrain(key)>>8u,hashGrain(key+1u)>>8u)*(1./16777216.);
  channel=wavelength==0?vec3(1.,0.,0.):wavelength==1?vec3(0.,1.,0.):vec3(0.,0.,1.);
 }
 vec4 sizeSeed=seed;
 float wovenDensity=1.;
 vec2 wovenOffset=vec2(0.);
 vec3 p;
 if(seed.w<uWovenGrains.x){
  vec3 normal;
  p=wovenGrain(seed,normal,wovenDensity,wovenOffset);
  wovenDensity*=1.-uCellClosure;
  vFlowNormal=vec4(normal,1.);
 }else{
  p=attachedPosition(seed,uPhase);
  vFlowNormal=vec4(returnFlowNormal,returnFlowWeight*(1.-uSurfaceBind));
 }
 gl_Position=project(p);
 gl_Position.xy+=wovenOffset*gl_Position.w/uResolution;
 vec3 rayFlux,incoming;
 float haloMass=uCloudShape.y>0.?clamp((seed.w-1.+uCloudShape.y)/uCloudShape.y,0.,1.):0.;
 float detached=vFlowNormal.w*min(1.,uCloudShape.z)*haloMass*haloMass;
 float connected=(1.-smoothstep(.009,.11,detached))*(1.-uSphereGrain);
 vFoldLight=foldIllumination(p,vFlowNormal.xyz,vFlowNormal.w*connected,returnFlowCompression,seed.z,channel,rayFlux,incoming,vFoldSpecular);
 vFoldDetail=vec2(1.,returnFlowCompression);
 float trueSize=grainDiameter(sizeSeed,index,p)*uResolution.y/1080.;
 float airborne=smoothstep(.015,.55,grainSheetLift);
 trueSize*=1.-.58*airborne;
 if(uFoldScatter>0.){
  // A persistent sample of the light leaving this fold segment. Each
  // wavelength travels through the same suspended material at a different
  // refracted angle. The halo moves with its emitter, lights and camera.
  float radiance=max(rayFlux.r,max(rayFlux.g,rayFlux.b)),power=length(incoming);
  if(radiance<.001||power<.00001){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
  vec3 incidence=incoming/power;
  vec3 n=faceforward(vFlowNormal.xyz,incidence,vFlowNormal.xyz);
  float wavelength=channel.b-channel.r;
  float dispersion=uParticleOptical.z,ior=max(1.001,uParticleOptical.x);
  float indexOfRefraction=max(1.001,ior+(ior-1.)*dispersion*wavelength*.5);
  float eta=dot(incidence,vFlowNormal.xyz)<0.?1./indexOfRefraction:indexOfRefraction;
  vec3 direction=refract(incidence,n,eta);
  vec3 center=uStudioBody.x>0.?studioTransform(vec3(0.)):vec3(uFrame.yz,0.);
  if(dot(direction,direction)<.5){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
  float travel=sampleRay.y*sampleRay.y;
  float suspended=1.-exp(-2.7*uCloudShape.y-2.*uSharedLightResponse.z);
  vec3 radial=p-center;
  float radius=length(radial),outward=dot(radial,direction);
  float margin=abs(uFrame.x)*min(.11,.035*suspended+.12*uCloudShape.y*uCloudShape.z);
  float chord=sqrt(outward*outward+margin*(2.*radius+margin))-outward;
  float receiver=.12+.88*smoothstep(-.08,.45,-outward/max(.0001,radius));
  float distance=abs(uFrame.x)*min(5.,uParticleOptical.y)*(.16+.24*uCloudShape.z+.10*suspended);
  // A thicker scattering medium exposes a longer, lit chord in the cavity.
  float interior=1.-exp(-uSharedLightResponse.z*uParticleOptical.y);
  distance+=abs(uFrame.x)*interior*(.48+.24*min(4.,uParticleOptical.y));
  float travelDistance=min(distance*(.25+.75*travel),chord*(.76+.20*interior));
  vec3 endpoint=p+direction*travelDistance;
  vec4 start=gl_Position,end=project(endpoint);
  vec2 beam=(end.xy/end.w-start.xy/start.w)*(.5*uResolution);
  float beamLength=length(beam);
  vec2 axis=beamLength>.001?beam/beamLength:vec2(1.,0.),perpendicular=vec2(-axis.y,axis.x);
  int vertex=gl_VertexID%6;
  float along=vertex==1||vertex>=4?1.:0.,side=vertex==0||vertex==1||vertex==4?-1.:1.;
  p=mix(p,endpoint,along);gl_Position=mix(start,end,along);
  vPosition=p;vForceSeed=seed;vSpriteUV=vec2(along,side*.5+.5);
  vFleece=0.;vRadius=0.;vCellLight=1.;vScatterAxis=vec3(1.,0.,1.);
  vFoldDetail.y=3.4-2.45*interior+uGrainAbsorption.x*travelDistance/max(.01,abs(uFrame.x));
  // Integrate the whole divergent beam back to its emitter. Its width and
  // attenuation vary continuously; sampling fewer rays never detaches dots.
  float rootWidth=max(1.5,6.*uResolution.y/1080.);
  float tipWidth=rootWidth+(13.+19.*uMaterial.y+17.*travel)*uResolution.y/1080.;
  vec2 offset=perpendicular*(side*mix(rootWidth,tipWidth,along))+axis*((along-.5)*rootWidth);
  gl_Position.xy+=offset/uResolution*gl_Position.w*2.;
  gl_PointSize=1.;
  float area=(beamLength+rootWidth)*(.72*rootWidth+.28*tipWidth);
  vOpacity=uPoints.z*min(1.,trueSize*trueSize/max(1.,area))*uFoldScatter
    *suspended*receiver*min(3.,uParticleOptical.y)*radiance*(1.+interior);
  vColor=15.*rayFlux/radiance;
  return;
 }
 vRadius=trueSize*mix(max(2.,7.5-p.z)/(2.6*uResolution.y),1.7/min(uResolution.x,uResolution.y),uStudioPerspective);
 if(uVolumeDolly>0.)trueSize=vRadius*volumeCameraNdcScale(p,uResolution,uVolumeCameraProjection,uVolumeDolly).y*uResolution.y;
 bool isNode=float(index)<uNodeStyle.x;
 vFleece=isNode?uFiberPile.x*fiberGrowthWeight(0.):(uFiberPile.z<.5?uFiberPile.x:0.);
 float extent=vFleece*mix(.024,.23,uFiberPile.y);
 float px=trueSize*(1.+extent)+particleDefocus(p);
 float blur=(22.*max(0.,uPoints.w-1.)*(1.-.62*airborne)+48.*detached)*uResolution.y/1080.;
 float footprintSquared=max(4.,px*px)+blur*blur;
 float footprint=sqrt(footprintSquared);
 vFoldDetail.x=clamp((1.7+trueSize+particleDefocus(p))/footprint,.44,1.);
 float deposit=uGrainRelief.x+uGrainRelief.y>0.?grainReliefDepth(restPoint(seed)):1.;
 vScatterAxis=vec3(1.,0.,1.);
 if(uGrainAnisotropy.x>0.&&vFlowNormal.w>0.&&uPoints.w>1.){
  // The projected tangent to the rolled material orients the diffuse lobe.
  // Stretch one axis and contract the other by the same factor to keep flux.
  vec3 eye=uVolumeDolly>0.?volumeViewDirection(p,uResolution,uVolumeCameraProjection,uVolumeDolly):normalize(vec3(0.,0.,7.5)-p);
  vec3 tangent=cross(vFlowNormal.xyz,eye);
  if(uGrainSheet.x>0.)tangent=mix(tangent,grainSheetTangent,uGrainSheet.x);
  float projected=length(tangent.xy),angleWeight=smoothstep(.08,.6,projected);
  vec2 axis=vec2(tangent.x,-tangent.y)/max(.0001,projected);
  axis=mat2(uGrainAnisotropy.y,uGrainAnisotropy.z,-uGrainAnisotropy.z,uGrainAnisotropy.y)*axis;
  if(angleWeight>0.){
   // Connected creases contain both aligned fibres and diffuse dust. Their
   // variation is carried by material coordinates throughout the animation.
   float irregularity=min(1.,uGrainRelief.x+uGrainRelief.y)*uGrainReliefVariation.x;
   float current=sin(TAU*(3.*seed.x+2.*seed.y)+.75*sin(TAU*seed.y));
   axis=rot(irregularity*(.55*current+.48*(seed.z-.5)))*axis;
   float bundle=mix(1.,.18+.82*smoothstep(.18,1.8,deposit)*(.66+.34*current*current),irregularity);
   vScatterAxis.xy=axis;
   vScatterAxis.z+=2.9*uGrainAnisotropy.x*bundle*angleWeight*vFlowNormal.w*smoothstep(1.,1.65,uPoints.w);
  }
  footprint*=vScatterAxis.z;
 }
 vSpriteUV=vec2(0.);
 if(uPointQuad>.5){
  int vertex=gl_VertexID%6;
  vec2 corner=vertex==0?vec2(-1.,-1.):vertex==1?vec2(1.,-1.):vertex==2?vec2(-1.,1.):vertex==3?vec2(-1.,1.):vertex==4?vec2(1.,-1.):vec2(1.,1.);
  vec2 offset=corner;
  if(vScatterAxis.z>1.){
   vec2 axis=vec2(vScatterAxis.x,-vScatterAxis.y);
   offset=axis*corner.x+vec2(-axis.y,axis.x)*corner.y/(vScatterAxis.z*vScatterAxis.z);
  }
  gl_Position.xy+=offset*footprint/uResolution*gl_Position.w;
  vSpriteUV=vec2(corner.x,-corner.y)*.5+.5;
 }
 gl_PointSize=clamp(footprint,2.,64.);
 vForceSeed=seed;vOpacity=wovenDensity*uPoints.z*3.*min(1.,trueSize*trueSize/footprintSquared)*deposit;vPosition=p;vColor=particleColor(vec4(seed.xy,sizeSeed.zw),p);vCellLight=cellLightFactor(seed);
 vOpacity/=1.+detached*(4.+7.*detached);
 // The path through a folded point is invariant across its footprint.
 // Lit sphere sprites have their own world position but wall is zero there.
 vec3 diffuseTransmittance=vec3(1.),crestTransmittance=vec3(1.);float path=0.,entryReflection=0.;
 float wall=vFlowNormal.w*(1.-uSphereGrain)*(1.-uMaterial.x)*(1.-uFinish.z)*uFinish.y;
 if(uGrainAbsorption.x>0.&&wall>0.){
  vec3 view=uVolumeDolly>0.?volumeViewDirection(p,vec2(1.),uVolumeCameraProjection,uVolumeDolly):normalize(vec3(0.,0.,7.5)-p);
  float facing=abs(dot(vFlowNormal.xyz,view));
  float eta=max(1.,uParticleOptical.x),r0=(eta-1.)/(eta+1.);
  entryReflection=r0*r0+(1.-r0*r0)*pow(1.-facing,5.);
  float inside=uParticleOptical.y*(1.-.8*uParticleOptical.w);
  // Bound the grazing path by the curved sheet's finite extent. Light
  // scattered beneath a fold crosses it twice; its first-surface reflection
  // never travels through the absorbing layer.
  path=wall*inside*(.37+.63*vFoldDetail.y)/sqrt(.044+facing*facing);
  vec3 extinction=uGrainAbsorption.x*(vec3(.7)+(1.-uDiffusionPigment)*uGrainAbsorption.y*1.7);
  diffuseTransmittance=mix(exp(-extinction*path),vec3(1.),entryReflection);
  crestTransmittance=mix(exp(-extinction*(.32*path)),vec3(1.),entryReflection);
 }
 vPathDiffuse=vec4(diffuseTransmittance,path);vPathCrest=vec4(crestTransmittance,entryReflection);
 vOpacity*=grainSheetPacking/(1.+grainSheetLift*(1.7+2.*grainSheetLift));
 if(uGrainSheet.x>0.){
  // Dust on the far face is screened by the same folded material in front
  // of it. Lifted fibres and transparent sheets still expose both faces.
  vec3 eye=uVolumeDolly>0.?volumeViewDirection(p,uResolution,uVolumeCameraProjection,uVolumeDolly):normalize(vec3(0.,0.,7.5)-p);
  float facing=dot(vFlowNormal.xyz,eye);
  float nearSide=smoothstep(-.40,.22,facing);
  float opaque=uFinish.z*(1.-exp(-2.2*uParticleOptical.y))*(1.-min(1.,grainSheetLift*2.));
  vOpacity*=mix(1.,.04+.96*nearSide,uGrainSheet.x*opaque);
 }
}`;
const pointFrag=`#version 300 es
precision highp float;uniform bool uStudioPick;
flat in vec4 vPathDiffuse,vPathCrest;
in vec3 vColor,vPosition;flat in vec4 vForceSeed,vFlowNormal,vFoldLight;flat in vec3 vScatterAxis;flat in float vFleece;in float vOpacity,vCellLight,vRadius;in vec2 vSpriteUV;uniform float uPointQuad,uSphereGrain,uFoldScatter;
layout(location=0) out vec4 color;layout(location=1) out vec4 sheetLayer;
flat in vec2 vFoldDetail;
flat in vec3 vFoldSpecular;
${prismaShadingGLSL}
${forceBarrierGLSL}
${guideGLSL}
${DYNAMICS_GLSL}
uniform float uPhase;
${livingOcclusionGLSL}
uniform vec4 uPoints;uniform float uSprite,uCellClosure;uniform vec3 uShadeOrigin;
vec2 cubicWindow(vec2 axis){
 vec2 x=2.*abs(axis),tail=max(vec2(0.),2.-x);
 return mix(vec2(2./3.)-x*x+.5*x*x*x,tail*tail*tail/6.,step(vec2(1.),x));
}
void main(){vec2 xy=(uPointQuad>.5?vSpriteUV:gl_PointCoord)*2.-1.;
 sheetLayer=vec4(0.);
 if(vScatterAxis.z>1.&&uPointQuad<.5){
  xy=vec2(dot(xy,vScatterAxis.xy),dot(xy,vec2(-vScatterAxis.y,vScatterAxis.x))*vScatterAxis.z*vScatterAxis.z);
  if(max(abs(xy.x),abs(xy.y))>1.)discard;
 }
 vec3 barrierPoint=guidePixelPosition(gl_FragCoord.xy,vPosition);if(dynamicsBarrier(barrierPoint)>.0001||insideForceCore(barrierPoint)||insideGuideCore(barrierPoint,vForceSeed,uPhase)||outsideGuidePixel(gl_FragCoord.xy,vPosition,vForceSeed,uPhase))discard;
 float d=length(xy),aa=max(fwidth(d),.04);
 if(uFoldScatter>0.){
  float along=vSpriteUV.x,crossRay=abs(xy.y);
  float extinction=exp(-along*vFoldDetail.y-crossRay*crossRay*3.1);
  float edge=smoothstep(0.,.048,along)*(1.-smoothstep(.53,1.,along))*(1.-smoothstep(.7,1.,crossRay));
  float a=vOpacity*extinction*edge*livingVisibility(vPosition.z);
  color=vec4(vColor*a,a);sheetLayer=vec4(color.rgb,0.);return;
 }
 float coverage=1.-smoothstep(1.-aa,1.,d);
 float fiberSample=0.;
 if(vFleece>0.){
  float extent=vFleece*mix(.024,.23,uFiberPile.y);xy*=1.+extent;d=length(xy);
  vec3 cap=normalize(vec3(xy.x,-xy.y,sqrt(max(.0001,1.-d*d))));
  vec3 anchor=vForceSeed.xyz*7.3+fiberGrainLocal(cap)*.28;
  float footprint=.28*max(fwidth(xy.x),fwidth(xy.y));
  fiberSample=fiberThreads(anchor,footprint);
  coverage=fiberEdgeOpacity(d,extent,fiberSample,aa);
 }
 if(uSprite>1.5&&uSprite<2.5){float inner=.45+.36*uParticleOptical.w;coverage*=mix(smoothstep(inner-.1,inner+.1,d),1.,uCellClosure);}
 if(uSprite>2.5)coverage*=exp(-min(abs(xy.x),abs(xy.y))*12.);
 float softness=min(1.,uPoints.w);
 float profile=uSprite<.5?exp(-d*d*mix(.2,3.,softness)):mix(1.,exp(-d*d*3.),softness);
 float signal=coverage*profile;
 if(uPoints.w>1.&&uSprite<.5&&vFleece<=0.){
  // Integrated separable cubic: overlapping subpixel grains retain the
  // same total light as the sampling grid changes from preview to export.
  vec2 kernel=cubicWindow(xy);
  signal=mix(signal,3.58*kernel.x*kernel.y,smoothstep(1.,1.45,uPoints.w));
 }
 float opticalDepth=vOpacity*livingVisibility(vPosition.z)*particleWallCoverage(d);
 if(uGrainCoat.w>0.)opticalDepth*=1.-smoothstep(1.-2.*uGrainCoat.w,1.,d);
 float a=signal*opticalDepth;
 vec3 micro=vec3(xy.x,-xy.y,sqrt(max(.01,1.-d*d)));
 vec3 n=normalize(normalize(vPosition-uShadeOrigin+vec3(0.,0.,.0001))+micro*.28);
 if(vFlowNormal.w>0.){
  vec3 sheet=dot(n,vFlowNormal.xyz)<0.?-vFlowNormal.xyz:vFlowNormal.xyz;
  n=normalize(mix(n,sheet,vFlowNormal.w));
 }
 // The local sphere normal remains stable as visibility and edge softness vary.
 vec3 world=vPosition;
 if(uSphereGrain>.5){vec3 sphere=vec3(xy.x,-xy.y,sqrt(max(0.,1.-d*d)));n=normalize(sphere);world+=sphere*vRadius;}
 if(uStudioPick){if(a<.003)discard;color=vec4(world,2.);sheetLayer=vec4(0.);return;}
 float wall=vFlowNormal.w*(1.-uSphereGrain)*(1.-uMaterial.x)*(1.-uFinish.z)*uFinish.y;
 float path=vPathDiffuse.w,entryReflection=vPathCrest.w;
 vec3 diffuseTransmittance=vPathDiffuse.xyz,crestTransmittance=vPathCrest.xyz;
 vec3 firstSurface;
 vec3 shaded=shadeFiberMaterial(vColor,world,n,vec3(0.),0.,fiberSample,vFleece,diffuseTransmittance,firstSurface);
 if(vFlowNormal.w>0.&&uSphereGrain<.5){
  // The rolled sheet presents a longer optical path at grazing incidence.
  // Gradually transfer scattered light from face-on areas to the lip.
  vec3 view=uVolumeDolly>0.?volumeViewDirection(world,vec2(1.),uVolumeCameraProjection,uVolumeDolly):normalize(vec3(0.,0.,7.5)-world);
  float cosine=abs(dot(n,view));
  float rim=(1.-cosine)*(1.-cosine);
  float lightSide=vFoldLight.a;
  float grazing=.34+(1.25+1.75*lightSide)*rim;
  // A rough membrane reflects diffusely. It does not keep a mirror-bright
  // silhouette where the rolled edge turns away from the illuminant.
  float diffuseRim=mix(1.,max(.08,cosine+lightSide*.38),rim*uMaterial.y*(1.-uMaterial.x));
  float gain=mix(1.,grazing,vFlowNormal.w*(1.-uFinish.z)*uFinish.y)
    *mix(1.,diffuseRim,vFlowNormal.w*uFinish.y);
  shaded*=gain;firstSurface*=gain;
 }
 // A soft diffuse footprint can scatter over adjacent grains while a
 // specular microfacet inside it still focuses light to a much finer spot.
 float width=vFoldDetail.x;
 vec2 opticalKernel=cubicWindow(xy/width);
 float opticalSignal=3.58*opticalKernel.x*opticalKernel.y/(width*width);
 vec3 transmission=vFoldLight.rgb*crestTransmittance*mix(signal,opticalSignal,.24);
 color=vec4((shaded*a+(transmission+vFoldSpecular*opticalSignal)*opticalDepth)*vCellLight,a);
 if(wall>0.&&(path>0.||uParticleOptical.z>0.)){
  float spread=max(vFoldLight.r,max(vFoldLight.g,vFoldLight.b))-min(vFoldLight.r,min(vFoldLight.g,vFoldLight.b));
  float strength=max(vFoldLight.r,max(vFoldLight.g,vFoldLight.b));
  float chromaticity=spread/max(.0001,strength);
  float flank=(1.-exp(-2.2*spread))*smoothstep(.025,.33,chromaticity);
  // At the core of the specular lobe, the illuminated face is directly
  // visible. Behind its two spectral flanks, the view crosses more matter.
  float specular=max(vFoldSpecular.r,max(vFoldSpecular.g,vFoldSpecular.b));
  float front=specular/(specular+.18*strength+.025);
  vec3 visible=mix(firstSurface,shaded,max(entryReflection,.85*front));
  float through=1.-entryReflection;
  sheetLayer=vec4((visible*a+(vFoldSpecular*opticalSignal+mix(.12,1.,entryReflection)*transmission)*opticalDepth)*vCellLight,
    a*path*uGrainAbsorption.x*(.06+2.9*flank)*through*through);
 }
}`;
const trailVert=`#version 300 es
precision highp float;
precision highp sampler2D;
${common}
${trailSampling}
${grainReliefGLSL}
uniform sampler2D uPaths;uniform bool uBaked;uniform vec3 uShadeOrigin;
out vec3 vColor,vPosition;flat out vec4 vForceSeed;out float vForcePhase;out float vOpacity,vSide;
uniform vec2 uTrailPulse;uniform vec3 uTrailDots;out float vBead;
uniform vec2 uTrailFork;
uniform ivec2 uForkOrder;
vec3 pathAt(int j,vec4 r,int row){return uBaked?texelFetch(uPaths,ivec2(j+1,row),0).xyz:trailPosition(j,r);}
vec3 forkPoint(float t,float split,float gain,vec4 seed,vec4 r,int row){
 float at=mix(split,1.,t*.8*gain)*float(uSegments);
 int index=int(floor(at));
 vec3 previous=pathAt(index,r,row),next=pathAt(index+1,r,row);
 vec3 tangent=next-previous;
 vec3 normal=cross(tangent,vec3(cos(seed.x*TAU),sin(seed.x*TAU),.4));
 return mix(previous,next,fract(at))+normal/max(.0003,length(normal))*t*t*gain*uTrailFork.y*.44*uFrame.x;
}
void main(){
 int j=gl_VertexID/2;float side=gl_VertexID%2==0?-1.:1.,age=float(j)/float(uSegments);
 bool fork=uTrailFork.x>=0.;
 int row=fork?(gl_InstanceID*uForkOrder.y)%uForkOrder.x:gl_InstanceID;
 vec4 original=seedAt(row+uBatchStart),r=fiberSeed(original);
 vec3 p,next,prev;
 float forkWidth=1.,materialAge=age;
 if(fork){
  float gain=clamp(uTrailFork.x-float(gl_InstanceID),.001,1.),split=mix(.22,.55,original.z),step=1./float(uSegments);
  p=forkPoint(age,split,gain,original,r,row);
  next=forkPoint(min(1.,age+step),split,gain,original,r,row);
  prev=forkPoint(max(0.,age-step),split,gain,original,r,row);
  forkWidth=.64*gain*mix(1.,.1,age);materialAge=mix(split,1.,age*.8*gain);
 }else{p=pathAt(j,r,row);next=pathAt(j+1,r,row);prev=pathAt(j-1,r,row);}
 vec4 clip=project(p),a=project(next),b=project(prev);
 vec2 tangent=(clipNdc(a)-clipNdc(b))*uResolution;
 vec2 normal=vec2(-tangent.y,tangent.x)/max(.00001,length(tangent));
 // Blend line and bead diameters before tapering. Otherwise large beads
 // clamp both ends to the same width, including the forks.
 float diameter=mix(uTrails.y,max(uTrails.y,uTrailDots.z),uTrailDots.x);
 float width=diameter*mix(1.,pow(max(.001,1.-materialAge),.7),uTail.y)*uResolution.y/1080.*forkWidth;
 vBead=age*uTrailDots.y+original.w;
 float defocus=particleDefocus(p),drawWidth=width+defocus;
 clip.xy+=normal*side*max(1.,drawWidth)*clip.w/uResolution;
 gl_Position=clip;vSide=side;vPosition=p;vForceSeed=r;vForcePhase=uPhase-materialAge*uTrails.x;
 vec3 strand=next-prev;if(dot(strand,strand)<1e-12)strand=next-p;
 vColor=shadeFibre(particleColor(original,p),p,normalize(p-uShadeOrigin+vec3(0.,0.,.0001)),strand);
 if(uTrailPulse.x>0.){
  float fraction=clockAt(uPhase*uClock.x)*uLife.y/TAU-original.x*uLife.w;
  float pulse=1.-smoothstep(0.,uTrailPulse.y,abs(fract(materialAge-fraction+.5)-.5));
  float crest=pulse*pulse;vec3 glow=mix(particleColor(original,p),vec3(1.),crest*.7);
  vColor+=glow*uTrailPulse.x*pulse*(1.+crest*16.);
 }
 vColor*=cellLightFactor(original);
 vOpacity=uTrails.z*mix(pow(max(0.,1.-materialAge),uTail.x),1.,uFiber.x)*min(1.,width/max(1.,drawWidth))*uFiber.w*particleWallCoverage(.35);
 if(uGrainRelief.x+uGrainRelief.y>0.)vOpacity*=grainReliefDepth(restPoint(original));
 float appearance=pow(.5+.5*sin(clockAt(uPhase*uClock.x)+original.x*TAU),5.);
 vOpacity*=mix(1.,.045+appearance*1.5,uTrailLine*uLife.z);
}`;
const trailFrag=`#version 300 es
precision highp float;
uniform bool uStudioPick;
in float vBead;uniform vec3 uTrailDots;
${hostedGrainGLSL}
precision highp float;in vec3 vColor,vPosition;flat in vec4 vForceSeed;in float vForcePhase;in float vOpacity,vSide;out vec4 color;uniform vec4 uFiber;
${forceBarrierGLSL}
${guideGLSL}
${DYNAMICS_GLSL}
${livingOcclusionGLSL}
void main(){vec3 barrierPoint=guidePixelPosition(gl_FragCoord.xy,vPosition);if(dynamicsBarrier(barrierPoint)>.0001||insideForceCore(barrierPoint)||insideGuideCore(barrierPoint,vForceSeed,vForcePhase)||outsideGuidePixel(gl_FragCoord.xy,vPosition,vForceSeed,vForcePhase))discard;float a=livingVisibility(vPosition.z)*vOpacity*(1.-smoothstep(mix(.85,.05,uFiber.y),1.,abs(vSide)));vec3 light=vColor;
 if(uTrailDots.x>0.){
  // Place the grain on the interpolated path, including every daughter
  // branch. Its longitudinal coordinate is independent of preview LOD.
  vec3 seed=hostHash(vec3(vForceSeed.xy*91.,floor(vBead)));
  float r=hostRadius(seed,.396*pow(uTrailDots.z/2.5,.28));
  vec2 q=vec2(fract(vBead)-.5-(seed.y-.5)*.24,vSide*.45);
  float aa=clamp(.05+.27*fwidth(vBead)+.06*uHostSize.w,.04,.32);
  float rim=length(q)/max(.001,r);
  float cover=1.-smoothstep(r-aa,r+aa,length(q));
  float detail=1.-smoothstep(.45,1.3,fwidth(vBead));
  a*=mix(1.,mix(min(1.,1.62*r),cover,detail),uTrailDots.x);
  float diffuse=.57+.65*sqrt(max(0.,1.-rim*rim))-.28*q.y;
  light*=mix(vec3(1.),hostTint(seed)*diffuse,detail*uTrailDots.x);
 }
 if(uStudioPick){if(a<.0005)discard;color=vec4(barrierPoint,12.);return;}
 color=vec4(light*a,a);
}`;
const screenVert=`#version 300 es
precision highp float;in vec2 aStore;out vec2 uv,vStore;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;vStore=aStore;gl_Position=vec4(p*2.-1.,0.,1.);}`;
// Bake each trajectory sample once, in bounded batches. Triangle vertices reuse the samples.
const pathFrag=`#version 300 es
precision highp float;precision highp sampler2D;
${common}
${trailSampling}
out vec4 color;
void main(){int row=int(gl_FragCoord.y),j=int(gl_FragCoord.x)-1;vec4 r=fiberSeed(seedAt(row+uBatchStart));color=vec4(trailPosition(j,r),1.);}`;
const blurFrag=`#version 300 es
precision highp float;in vec2 uv;out vec4 color;uniform sampler2D uImage,uMedium;uniform vec2 uStep;uniform float uMediumBloom;
vec4 bloomSource(vec2 p){return texture(uImage,p)+texture(uMedium,p)*uMediumBloom;}
void main(){vec4 c=bloomSource(uv)*.227027;c+=bloomSource(uv+uStep*1.384615)*.316216;c+=bloomSource(uv-uStep*1.384615)*.316216;c+=bloomSource(uv+uStep*3.230769)*.070270;c+=bloomSource(uv-uStep*3.230769)*.070270;color=c;}`;
const composeFrag=`#version 300 es
precision highp float;in vec2 uv;out vec4 color;uniform sampler2D uImage,uBloom,uShadow,uCausticMap;uniform float uCausticOn,uShadowStrength;uniform float uGlow,uBgMode,uPhotoAll,uVeilCompose,uSurfaceEdgeAA;
uniform vec4 uGrade,uPhoto,uTone,uLens,uBg;uniform vec3 uBackground,uBackground2;
uniform float uBgShade;uniform vec2 uOutputSize;
uniform highp sampler2D uStudioSurface;
uniform float uStudioComposite,uStudioCamera,uWebActive,uWebWeight;
uniform highp sampler2D uWebLayer;
uniform highp sampler2D uSheetLayer;uniform float uSheetResolve,uSheetPortion;
uniform vec4 uSheetPrism;
uniform highp sampler2D uMedium;
uniform float uSheetFade;uniform vec2 uMediumMix;uniform float uSmokeExtinction;
${volumeResolveGLSL}
${PHOTO_GAMMA_GLSL}
vec3 grade(vec3 c){c=(c*exp2(uGrade.x)+uGrade.y-.5)*uGrade.z+.5;float grey=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(grey),c,uGrade.w);c*=vec3(1.+uPhoto.x*.25,1.+uPhoto.y*.2,1.-uPhoto.x*.25);c+=uTone.x*pow(1.-clamp(c,0.,1.),vec3(2.))+uTone.y*pow(clamp(c,0.,1.),vec3(2.));return photoGamma(c,uPhoto.z,uTone.z);}
vec4 surfaceImage(vec2 p){
 vec4 center=texture(uImage,p);
 if(uSurfaceEdgeAA<=.001)return center;
 // Resolve pixel edges after depth composition, so a grazing foreground face
 // cannot punch a dark line through another part of the same surface.
 vec2 pixel=1./uOutputSize;
 vec4 a=texture(uImage,p+vec2(pixel.x,0.)),b=texture(uImage,p-vec2(pixel.x,0.));
 vec4 c=texture(uImage,p+vec2(0.,pixel.y)),d=texture(uImage,p-vec2(0.,pixel.y));
 float low=min(center.a,min(min(a.a,b.a),min(c.a,d.a)));
 float high=max(center.a,max(max(a.a,b.a),max(c.a,d.a)));
 if(low>uSurfaceEdgeAA*.15||high<uSurfaceEdgeAA*.75)return center;
 return mix(center,(a+b+c+d)*.25,.34);
}
float foldFlux(vec2 at){
 vec3 incoming=texture(uSheetLayer,at).rgb*uSheetPortion;
 float achromatic=min(incoming.r,min(incoming.g,incoming.b));
 return log(1.+achromatic);
}
vec3 splitFoldLight(vec2 p,vec3 radiance){
 // The two spectral images must come from the same illuminated fold. Its
 // local projected direction is estimated on the material-only light map.
 float center=foldFlux(p);
 if(center<.0002)return radiance;
 float pixelScale=uOutputSize.y/1080.;
 vec2 r=vec2(6.65*pixelScale)/uOutputSize;
 float right=foldFlux(p+vec2(r.x,0.)),left=foldFlux(p-vec2(r.x,0.));
 float top=foldFlux(p+vec2(0.,r.y)),bottom=foldFlux(p-vec2(0.,r.y));
 float ne=foldFlux(p+r),sw=foldFlux(p-r);
 float nw=foldFlux(p+vec2(-r.x,r.y)),se=foldFlux(p+vec2(r.x,-r.y));
 float gx=(right-left)*.5+(ne+se-nw-sw)*.18,gy=(top-bottom)*.5+(ne+nw-se-sw)*.18;
 float xx=right+left-2.*center,yy=top+bottom-2.*center,xy=(ne+sw-nw-se)*.25;
 // Principal axis of the gradient/curvature tensor. Project the actual
 // lighting direction onto it without ever choosing a discontinuous sign.
 vec2 tensor=vec2(gx*gx-gy*gy+xx*xx-yy*yy,2.*(gx*gy+xy*(xx+yy)));
 float anisotropy=length(tensor),trace=gx*gx+gy*gy+xx*xx+yy*yy+2.*xy*xy;
 vec2 light=(uSheetPrism.zw-p)*uOutputSize;
 light/=max(.001,length(light));
 vec2 axis=.5*(light+mat2(tensor.x,tensor.y,tensor.y,-tensor.x)*light/max(.00001,anisotropy));
 axis/=sqrt(dot(axis,axis)+.12);
 vec2 offset=axis*(uSheetPrism.y*pixelScale)/uOutputSize;
 // Average a short distance along the tangent: a lone point should not
 // split like a continuous, optically thick crest.
 vec2 tangent=vec2(-axis.y,axis.x)*(3.4*pixelScale)/uOutputSize;
 float a=.60*foldFlux(p-offset)+.20*(foldFlux(p-offset+tangent)+foldFlux(p-offset-tangent));
 float b=.60*foldFlux(p+offset)+.20*(foldFlux(p+offset+tangent)+foldFlux(p+offset-tangent));
 float alignment=smoothstep(.15,.91,anisotropy/max(.00001,trace));
 float slope=(a-b)/(.14+a+b+.25*center);
 float crest=max(0.,center-.5*(a+b))/(.07+.5*(a+b));
 float shift=clamp(slope*2.25,-.68,.68)*alignment*uSheetPrism.x*.33*(1.-smoothstep(.18,.80,crest));
 vec3 split=radiance*exp(shift*vec3(-.87,-.06,1.02));
 vec3 luma=vec3(.2126,.7152,.0722);
 return split*(dot(radiance,luma)/max(.000001,dot(split,luma)));
}
void main(){vec2 p=uv-.5,world=p*uOutputSize/min(uOutputSize.x,uOutputSize.y)*3.4;
 vec2 q=.5+p*(1.+uLens.x*mix(dot(p,p),dot(world,world)*.18,uStudioCamera));vec4 src=surfaceImage(q),bloom=texture(uBloom,q);
 // Compress accumulated light with a shared scale: channel-by-channel clipping
 // used to wash different palettes into the same pink/white highlights.
 vec4 mist=viewVolume(q);
 if(uMediumMix.x>0.)mist=mix(mist,texture(uMedium,q)*uMediumMix.y,uMediumMix.x);
 src*=1.-uSheetFade;
 bloom*=1.-uSheetFade;
 float particleGain=1.7-mist.a*.95;
 vec3 radiance=max(vec3(0.),src.rgb+bloom.rgb*uGlow*2.2)*particleGain+mist.rgb;
 if(uSmokeExtinction>0.&&mist.a>.001){
  // Particles mixed through a volume see different lengths of smoke in front
  // of them. Integrate transmittance over those depths instead of imposing a
  // fixed brightness floor in an opaque bank.
  float tau=-log(max(1.e-5,1.-mist.a));
  float escapeFraction=mist.a/tau;
  float attenuated=mix(particleGain,1.7*escapeFraction,uSmokeExtinction);
  radiance+=src.rgb*(attenuated-particleGain);
  particleGain=attenuated;
 }
 if(uSheetResolve>0.){
  // Integrate the incident path through overlapping grains before tone
  // mapping. Reflections at the entry surface never traverse that path.
  vec4 layer=texture(uSheetLayer,q)*uSheetPortion;
  vec3 grains=src.rgb*particleGain,protectedLight=min(grains,layer.rgb*particleGain);
  float tau=max(0.,layer.a)*uSheetResolve,transmittance=exp(-tau);
  // The emitting grains are distributed along the path, while the far
  // background crosses the full slab. A dense bright fold stays luminous.
  float mixed=tau<.001?1.-.5*tau:(1.-transmittance)/tau;
  radiance=protectedLight+(grains-protectedLight)*mixed+max(vec3(0.),radiance-grains)*transmittance;
 }
 if(uSheetPrism.x>0.)radiance=splitFoldLight(q,radiance);
 float veilCoverage=1.-(1.-clamp(src.a,0.,1.))*(1.-mist.a);
 // The veil is premultiplied. The ray marcher already integrates radiance
 // through the medium, so its contribution must not be multiplied twice.
 float coverageWeight=mix(veilCoverage,1.,uSheetFade);
 if(uVeilCompose>.5)radiance/=max(.00001,coverageWeight);
 vec3 linear=radiance/(1.+max(radiance.r,max(radiance.g,radiance.b)));
 vec3 c=mix(linear*12.92,1.055*pow(linear,vec3(1./2.4))-.055,step(vec3(.0031308),linear));
 float bgT=dot(uv-.5,vec2(cos(uBg.x),sin(uBg.x)))+.5;
 if(uBgMode>1.5)bgT=smoothstep(-uBg.z,uBg.z,(uv.y-.5)*2.+uBg.y);
 vec3 bg=uBgMode<.5?uBackground:mix(uBackground,uBackground2,clamp(bgT,0.,1.));
 if(uBgMode>1.5)bg*=1.+uBg.w*exp(-dot(p,p)*5.);
 // Same world-space edge falloff as the solid backdrop; shade only the
 // studio background before compositing particles, shadows and caustics.
 if(uBgMode>1.5&&uBgMode<2.5){vec2 world=p*uOutputSize/min(uOutputSize.x,uOutputSize.y)*3.4;bg*=1.-uBgShade*smoothstep(.8,3.2,length(world/vec2(1.,1.3)));}
 float alpha=clamp(1.-exp(-(src.a+bloom.a*uGlow))*(1.-mist.a),0.,1.);
 if(uVeilCompose>.5){alpha=veilCoverage;c*=coverageWeight;}
 float shadow=clamp(texture(uShadow,q).a*uShadowStrength,0.,1.);
 bg*=1.-shadow;
 if(uBgMode>2.5)bg=vec3(0.);
 c=uPhotoAll>.5?grade(c+bg*(1.-alpha)):grade(c)+bg*(1.-alpha);
 c*=1.-uPhoto.w*dot(p,p)*1.5;
 vec2 cell=floor(gl_FragCoord.xy/max(1.,uLens.z));float noise=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453)-.5;
 c+=noise*uLens.y;
 if(uVeilCompose>.5&&uBgMode>2.5)c=alpha>.00001?c/alpha:vec3(0.);
 if(uBgMode>2.5&&shadow>0.){float combined=alpha+(1.-alpha)*shadow;c*=alpha/max(.00001,combined);alpha=combined;}
 if(uCausticOn>.5){
  vec4 flux=texture(uCausticMap,q);vec3 light=1.-exp(-max(vec3(0.),flux.rgb));float coverage=1.-exp(-max(0.,flux.a));
  if(uPhotoAll>.5)light=clamp(grade(light)-grade(vec3(0.)),0.,1.);
  if(uBgMode>2.5){float combined=alpha+(1.-alpha)*coverage;c=(c*alpha+light*(1.-alpha))/max(.00001,combined);alpha=combined;}
  else c+=light*(1.-alpha);
 }
 if(uStudioComposite>.5){
  vec4 surface=texture(uStudioSurface,uv);
  vec3 gradedBg=uPhotoAll>.5?grade(bg*(1.-alpha)):bg*(1.-alpha)+grade(vec3(0.));
  gradedBg*=1.-uPhoto.w*dot(p,p)*1.5;
  vec3 foreground=max(vec3(0.),c-gradedBg);
  float remaining=(1.-alpha)*(1.-shadow);
  float combined=1.-remaining*(1.-surface.a);
  color=vec4(clamp((foreground+surface.rgb*surface.a*remaining)/max(.00001,combined),0.,1.),combined);
 }else{color=vec4(clamp(c,0.,1.),uBgMode>2.5?alpha:1.);}
 // A translucent woven material covers the scene in front of it. Emissive
 // grains and trails use accumulated optical density in their own pass.
 if(uWebActive>.5){
  vec4 web=texture(uWebLayer,q)*uWebWeight;
  if(web.a>.00001){
   vec3 light=max(vec3(0.),web.rgb/web.a);
   vec3 mapped=light/(1.+max(light.r,max(light.g,light.b)));
   vec3 dye=mix(mapped*12.92,1.055*pow(mapped,vec3(1./2.4))-.055,step(vec3(.0031308),mapped));
   dye=grade(dye)*(1.-uPhoto.w*dot(p,p)*1.5);
   float combined=web.a+(1.-web.a)*color.a;
   color=vec4((dye*web.a+color.rgb*color.a*(1.-web.a))/max(.00001,combined),combined);
  }
 }
}`;
const rad=Math.PI/180,rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const environments=['studio','sunset','neon','sky','aquarium','aurora','city'];
const seedWidth=1024,seedHeight=293,storedGrains=seedWidth*seedHeight;
const emptySheet=new Float32Array(4);
const visibleGrains=s=>s.pLiving!==4&&s.pCount>0&&s.pOpacity>0;
const visibleTrails=s=>s.pLiving!==4&&s.pTrailCount>0&&s.pTrailLength>0&&s.pTrailOpacity>0;
function visibleCloudSurfaceMix(s){
 const mix=s._cloudSurfaceMix||0;
 if(!mix||s.pLiving===4||s.pCount<=0||s.pSprite===2&&cloudBody(s))return 0;
 // Only the free part of a hybrid has a cloud to reconstruct. A point
 // transferred to a thread already has a continuous counterpart.
 if(s.pLiving>0)return mix*livingWeights(s).core*Math.min(1,s.pOpacity/PARTICLE_DEFAULTS.pOpacity);
 // A reconstructed cloud inherits source visibility. The default-density
 // cloud keeps its usual solid endpoint. A body has its own material.
 return cloudBody(s)?mix*Math.min(1,s.pOpacity/PARTICLE_DEFAULTS.pOpacity):mix;
}
function decorationOnly(s){
 if(s._surfaceWebOnly||s.bioSupport<1){
  s._bioOpacity=s.pOpacity;
  if(s.bioSupport<1&&surfaceDecorationActive(s)){
   s.pOpacity*=s.bioSupport;
   if(s._cloudSurfaceActive)s._cloudSurfaceMix*=s.bioSupport;
  }
 }
 if(s._surfaceWebOnly)for(const k of ['pOpacity','pLinks','pTrailOpacity','pSkin','pVolumeContinuity','pCaustic','pCloudHalo','pCloudCore'])s[k]=0;
}
const previewGrainLimit=options=>options.preview&&options.quality!=='full'?(options.quality==='fast'?storedGrains:450000):Infinity;
// The force and dynamics fragment masks still need pixel-space coordinates
// even when there is no artist-drawn guide. Keep that camera mapping intact.
const guideFreeGLSL=`
const highp int uGuideCount=0;uniform vec4 uGuideA[4];
uniform vec2 uGuideScreenSize;uniform float uGuideDrawPass;
vec3 guidePixelPosition(vec2 pixel,vec3 world){
 if(uGuideDrawPass>.5)return world;
 return vec3((pixel/uGuideScreenSize*2.-1.)*vec2(uGuideScreenSize.x/uGuideScreenSize.y,1.)*max(2.,7.5-world.z)/2.6,world.z);
}
vec3 lockGuidePosition(vec3 p,vec4 r,float phase){return p;}
vec3 excludeGuideCores(vec3 p,vec4 r,float phase){return p;}
vec3 containGuidePosition(vec3 p,vec4 r,float phase){return p;}
vec3 guidePosition(vec3 p,vec4 r,float phase){return p;}
float guideCore(int i,vec4 r,float phase){return 0.;}
float guideClearance(int i,vec2 p){return 1e10;}
bool insideGuideCore(vec3 p,vec4 r,float phase){return false;}
bool outsideGuidePixel(vec2 pixel,vec3 world,vec4 r,float phase){return false;}
`;
const forceFreeGLSL=`
const highp int uForceCount=0;uniform highp int uForcePasses;
uniform vec4 uForcePoints[${MAX_LIVE_FIELDS}];uniform vec2 uForceOptions[${MAX_LIVE_FIELDS}];
float forceCore(int i){return 0.;}
bool insideForceCore(vec3 p){return false;}
vec3 excludeForceCores(vec3 p){return p;}
`;
export class ParticleRenderer{
 constructor(canvas){
  this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 non disponibile.');this.parallelExtension=gl.getExtension('KHR_parallel_shader_compile');this.pendingPrograms=new Set();this.float=!!gl.getExtension('EXT_color_buffer_float');this.pointSizeLimit=gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
  this.points=null;this.lines=null;this.pathProgram=null;this.blur=this.program(screenVert,blurFrag);this.compose=this.program(screenVert,composeFrag);
  this.empty=gl.createVertexArray();this.guides=new GuideField(this);this.targets=[];this.width=0;this.height=0;this.seed=null;this.completedFrames=0;this.gpuSample=0;this.gpuMilliseconds=null;
  this.maxSize=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));this.recoveryExtension=gl.getExtension('WEBGL_lose_context');
  this.timerExtension=gl.getExtension('EXT_disjoint_timer_query_webgl2');this.queries=[];
 }
 program(v,f,varyings=null,materialAlpha=false){
  // Without any authored path, remove the nested guide-search graph before
  // ANGLE inlines particle, attachment and connection evaluations. Paths that
  // are merely disabled still keep the complete program, including release
  // and coverage animation; adding/deleting a path rebuilds dependent passes.
  if(this.guideVariant===false){v=v.replace(guideGLSL,guideFreeGLSL);f=f.replace(guideGLSL,guideFreeGLSL);}
  if(this.forceVariant===false){v=v.replace(forceBarrierGLSL,forceFreeGLSL);f=f.replace(forceBarrierGLSL,forceFreeGLSL);}
  // Constant-zero optional graphs let ANGLE eliminate their nested function
  // calls. Enabled animation tracks retain the graph across every phase.
  const specialize=source=>{
   if(!this.featureVariant)return source;
   if(this.featureVariant.colony)source=injectField(source,this.featureVariant.colonyGrowth);
   if(this.guideVariant&&source.includes(guideGLSL)){
    if(this.guideVariant==='follow')source=source.replace('#version 300 es','#version 300 es\n#define PRISMA_FOLLOW_ONLY');
    if(this.guides?.program)source=source.replace('uniform bool uGuideBaked;','const bool uGuideBaked=true;');
   }
   if(this.featureVariant.spatialMotion&&source.includes('#ifdef PRISMA_FIELD_DEFORMATION')&&!source.includes('#define PRISMA_FIELD_DEFORMATION'))source=source.replace('#version 300 es','#version 300 es\n'+spatialDeformationDefines(this.featureVariant.spatialMotion));
   if(this.featureVariant.fixedBody)source=source.replace('#version 300 es','#version 300 es\n#define PRISMA_FIXED_BODY_GRAINS');
   if(this.featureVariant.standalonePlant)source=source.replace('if(uPlant.x>0.){','if(false){');
   if(this.featureVariant.liveColumns)source=source.replace('uniform bool uFastBloom;','const bool uFastBloom=true;');
   if(!this.featureVariant.cells)source=source.replace('uniform vec4 uCloudShape,uCloudCells;','uniform vec4 uCloudShape;const vec4 uCloudCells=vec4(0.);');
   if(!this.featureVariant.spacing)source=source.replace('uniform vec2 uResolution;uniform vec3 uSpacing;','uniform vec2 uResolution;const vec3 uSpacing=vec3(1.,1.,4.);');
   if(!this.featureVariant.film)source=source.replace('uniform vec4 uFilmLayer,uParticleFilmMotion,uFilmObject;','uniform vec4 uParticleFilmMotion,uFilmObject;const vec4 uFilmLayer=vec4(0.);');
   if(!this.featureVariant.body)source=source.replace('uniform vec4 uStudioBody;','const vec4 uStudioBody=vec4(0.);');
   if(!this.featureVariant.placement)source=source.replace('uniform vec4 uBodyPlacement;','const vec4 uBodyPlacement=vec4(1.,1.,4.,0.);');
   if(!this.featureVariant.attachment)source=source.replace('uniform float uSurfaceBind;','const float uSurfaceBind=0.;')
    .replace('uniform vec4 uWovenGrains;','const vec4 uWovenGrains=vec4(0.);')
    // Stored and generated seeds are in [0,1]. ANGLE cannot infer this
    // from a buffer attribute and would still compile the woven mesh.
    .replaceAll('if(seed.w<uWovenGrains.x){','if(false){');
   if(!this.featureVariant.knots)source=source.replace('uniform vec4 uKnot,uKnotPath,uKnotPigment,uKnotFrame;','uniform vec4 uKnotPath,uKnotPigment,uKnotFrame;const vec4 uKnot=vec4(0.);');
   // The driver otherwise inlines both sides of the Jacobian and the inverse
   // deformation per point, including in material lookups and shadow draws.
   if(!this.featureVariant.warp)source=source.replace('uniform highp int uDeformCount;','const highp int uDeformCount=0;')
    .replace('uniform vec4 uFlowWarp;','const vec4 uFlowWarp=vec4(0.);');
   if(!this.featureVariant.dynamics)source=source.replace('uniform float uDynAmount;','const float uDynAmount=0.;');
   if(!this.featureVariant.etched)source=source.replace('uniform vec4 uGrainRelief,uGrainReliefMap,uGrainReliefVariation;','uniform vec4 uGrainReliefMap,uGrainReliefVariation;const vec4 uGrainRelief=vec4(0.);')
    .replace('if(dot(uGrainMicrotexture,vec4(1.))>0.){','if(false){');
   if(!this.featureVariant.polish)source=source.replace('if(uGrainSatin.x>0.){','if(false){')
    .replace('if(uGrainCoat.x>0.){','if(false){')
    .replace('if(dispersion>0.&&uEnvironment.z>0.){','if(false){')
    .replace('if(uNacre.x>.0001){','if(false){');
   if(!this.featureVariant.strand)source=source.replace('if(uFiberLight.x<=0.||distance<.000001)return shadeParticle(base,p,n);','return shadeParticle(base,p,n);');
   if(!this.featureVariant.optics)source=source.replaceAll('opticalVisibility(receiver,i)','1.');
   if(!this.featureVariant.pile)source=source.replaceAll('if(vFleece>0.){','if(false){');
   if(!this.featureVariant.sheet)source=source.replace('uniform vec3 uGrainSheet;','const vec3 uGrainSheet=vec3(0.,1.,0.);');
   if(!this.featureVariant.fractal)source=source.replace('uniform vec4 uFractal;','const vec4 uFractal=vec4(0.);');
   return source;
  };
  v=specialize(v);f=specialize(f);
  const shaders=shadowProgram(v,f,materialAlpha?null:varyings);v=shaders.vertex;f=shaders.fragment;const gl=this.gl,program=gl.createProgram();for(const [type,source]of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);}if(varyings)gl.transformFeedbackVaryings(program,varyings,gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program);const result={program,uniforms:new Map(),materialAlpha,ready:false};this.pendingPrograms.add(result);return result;
 }
 // Flow and parameter automation often cross a feature threshold and
 // return to it. Keep one previous set of programs in this GL context.
 // No render targets, simulation buffers or scene settings are retained.
 // A live deck (options.retainFields) keeps drawing its previous scene while
 // the next one links, so it switches sets twice per frame. There a parked
 // set also keeps its unlinked programs and its effect passes, for at most
 // two sets: deleting a set that is linking only restarts the same compile
 // on the next frame, and the new scene never arrives.
 swapFieldPrograms(nextKey,keepMedium=false,retain=false){
  const sets=this.fieldSets??=new Map(),next=sets.get(nextKey);
  sets.delete(nextKey);
  if(!retain)for(const key of [...sets.keys()])this.retireFieldSet(key);
  const parked={key:this.fieldProgramKey,variant:[this.guideVariant,this.forceVariant,this.featureVariant,this.featureKey],programs:{},passes:{},at:performance.now()};
  for(const name of ['points','scatterPoints','proceduralPoints','lines','pathProgram','traceProgram']){
   const current=this[name];
   if(current){
    if(retain||current.ready)parked.programs[name]=current;
    else{this.pendingPrograms.delete(current);this.gl.deleteProgram(current.program);}
   }
   this[name]=next?.programs[name]??null;
  }
  for(const name of ['connections','volume','medium','optics','living','veils','cloudSurface','surfaceWeb']){
   // The smoke programs do not include particle guide/force kernels.
   // Their density cache receives the point list separately at bake time.
   if(name==='medium'&&keepMedium){if(next?.passes.medium)parked.passes.medium=next.passes.medium;continue;}
   const pass=this[name];
   if(pass){
    if(retain)parked.passes[name]=pass;
    else{for(const p of Object.values(pass))if(p?.uniforms instanceof Map)this.pendingPrograms.delete(p);pass.dispose();}
   }
   this[name]=next?.passes[name]??null;
  }
  if(!retain||!next)this.shadow?.release();
  if(Object.keys(parked.programs).length||Object.keys(parked.passes).length)sets.set(parked.key,parked);
  // Map order is insertion order: the first set was parked longest ago.
  while(sets.size>2){
   const keys=sets.keys();
   let victim=keys.next().value;
   if(retain&&victim===this.readyFieldKey)victim=keys.next().value;
   this.retireFieldSet(victim);
  }
 }
 // The size-bound targets that releaseSurface() drops on the mounted passes.
 releaseFieldSurfaces(set,medium=true){
  const p=set.passes;p.veils?.releaseBlend();p.cloudSurface?.release();p.surfaceWeb?.releaseLayer();p.volume?.release();if(medium)p.medium?.release();p.optics?.release();
  if(medium)set.slim=true;
 }
 retireFieldSet(key){
  const set=this.fieldSets.get(key);
  this.fieldSets.delete(key);this.releaseFieldSurfaces(set);(this.retiredFields??=[]).push(set);this.releaseRetiredFields();
 }
 // ANGLE can wait for a linking program inside deleteProgram. Release a
 // retired set once nothing in it is still linking, or when four more wait.
 releaseRetiredFields(force=false){
  const gl=this.gl,ext=this.parallelExtension,lost=gl.isContextLost();
  const own=pass=>[...Object.values(pass),pass.garden?.program].filter(p=>p?.uniforms instanceof Map);
  const linking=p=>!p.ready&&ext&&!lost&&gl.getProgramParameter(p.program,ext.COMPLETION_STATUS_KHR)===false;
  this.retiredFields=(this.retiredFields||[]).filter((set,i,all)=>{
   const passes=Object.values(set.passes),programs=[...Object.values(set.programs),...passes.flatMap(own)];
   if(!force&&all.length-i<=4&&programs.some(linking))return true;
   for(const p of programs)this.pendingPrograms.delete(p);
   for(const p of Object.values(set.programs))gl.deleteProgram(p.program);
   for(const pass of passes)pass.dispose();
   return false;
  });
 }
 // Once per prepare. A set that has not been mounted for a second gives
 // back its targets, like a pass after a resize, and keeps its programs.
 tendFieldSets(){
  const now=performance.now();
  for(const set of this.fieldSets?.values()||[])if(!set.slim&&now-set.at>1000)this.releaseFieldSurfaces(set);
  if(this.retiredFields?.length)this.releaseRetiredFields();
 }
 releaseFieldPrograms(){
  for(const key of [...this.fieldSets?.keys()||[]])this.retireFieldSet(key);
  this.releaseRetiredFields(true);
 }
 configureFields(s,options={}){
  const authored=s.forcePaths?.filter(path=>path.points?.length>=2);
  // A route that only attracts particles needs no distance solver for
  // excluded cores or containment. Include disabled paths in this choice
  // so toggling them mid-shot cannot switch programs.
  const active=!authored?.length?false:authored.every(p=>p.mode==='follow')?'follow':true;
  // Live tracking can briefly lose every landmark. Once its field has been
  // used, retain the complete force program instead of rebuilding on loss.
  this.bodyFieldSeen||=!!s.bodyForces?.length;
  const forces=!!(s.forcePoints?.length||this.bodyFieldSeen);
  const mayChange=key=>!!s.motions?.[key]?.enabled;
  const cloud=cloudBody(s),living=s._veilSource?.pLiving??s.pLiving;
  // Group spacing crosses neutral continuously during a live take. Keep
  // the uniform at 1 instead of relinking all particle programs on air.
  const cells=s.pCellAmount>0||mayChange('pCellAmount'),spacing=(cloud&&!!options.liveDynamics)||s.pGrainSpacing!==1||s.pGroupSpacing!==1||mayChange('pGrainSpacing')||mayChange('pGroupSpacing');
  const old=s.legacyGrainField;
  const legacySpacing=(old?.values?.pGrainSpacing??1)!==1||(old?.values?.pGroupSpacing??1)!==1||old?.motions?.pGrainSpacing?.enabled||old?.motions?.pGroupSpacing?.enabled;
  const attached=options.studioLayer?.attachment||options.plannedAttachment;
  // Flow asks for steady fields (steadyFields) while it loads and while it draws. There the key must not follow what
  // evolution switches on and off: a plant, a link or a polish would rebuild the whole grain family
  // on air. The optional parts stay in the programs and their uniforms keep them neutral.
  const steady=!!options.steadyFields;
  const liveColumns=!!(options.preview&&options.quality==='fast'&&options.liveBotany&&options.botanicalPreview!==false&&(steady||botanicalActive(s)));
  const standalonePlant=botanicalActive(s)&&s.botAttach===0&&!mayChange('botAttach');
  // The drivers inline the entire material graph per light and per
  // strand. Once a track needs a feature, keep it through its zeroes.
  const uses=k=>!!s[k]||mayChange(k);
  this.etchedSeen||=['textureWrinkles','textureFolds','surfaceTexture','textureWear','textureRipples'].some(uses);
  this.polishSeen||=['anisotropy','coat','dispersion','cellPearl'].some(uses);
  this.strandSeen||=uses('pFiberSheen');
  // Grain passes evaluate motion once per vertex. Zero strokes are
  // an identity on the same program, including a return to the base pose.
  const allowBrush=!s._undeformedSource&&s.pLiving!==4&&(steady||!s.pLinks&&!botanicalActive(s)&&!surfaceDecorationActive(s)&&!mediumAmount(s));
  const feature={optics:steady||uses('pSelfShadow')||uses('pVolumeShadow')||uses('pCaustic'),pile:steady||uses('fiberPile')||fiberMaterialUniform(s)[0]>0,colony:flowing(s),colonyGrowth:flowing(s)&&!!(s.growthAmount||mayChange('growthAmount')),etched:this.etchedSeen,polish:this.polishSeen||steady,strand:this.strandSeen,standalonePlant,liveColumns,spatialMotion:spatialDeformationVariant(s)||(allowBrush?5:0),fixedBody:!!attached&&!cloud&&!s.pLiving&&!options.volumeLayer&&!s.grainDispersal&&!mayChange('grainDispersal'),
   warp:!!(s.flowWarpAmount||mayChange('flowWarpAmount')||deformationActive(s)),
   dynamics:!!(s.dynAmount||mayChange('dynAmount')),sheet:!!(s.pSheetRoll||mayChange('pSheetRoll')),fractal:!!(s.fractalAmount||mayChange('fractalAmount')),
   cells:!!(cells||old?.values?.pCellAmount||old?.motions?.pCellAmount?.enabled),spacing:!!(spacing||legacySpacing),placement:!cloud&&s.grainPlacementVersion===1&&(cells||spacing),film:s.pFilm>0||mayChange('pFilm')||mayChange('thinFilm'),
   body:!!attached||!cloud||(s.pLiving===4&&s.pVolumeSource===2&&!s.pVeilSourceKind&&mediumAmount(s)>0),attachment:(living>0&&living!==4)||mayChange('pLiving'),knots:(s.loopAmount>0&&s.loopBands>0)||mayChange('loopAmount')||mayChange('loopBands')};
  const featureKey=JSON.stringify(feature);
  let nextKey=active+':'+forces+':'+!!(active&&this.guides?.program)+':'+featureKey,variant=[active,forces,feature,featureKey];
  // A live stand-in for a scene that is still linking is drawn with the set
  // of the last ready frame, whatever this state would ask for. A feature
  // seen for the first time (polishSeen and the like) changes the key of
  // every scene at once, and then no other set is linked.
  if(options.standIn&&options.retainFields&&this.readyFieldKey!==undefined&&this.readyFieldKey!==nextKey){
   if(this.readyFieldKey===this.fieldProgramKey)return;
   const set=this.fieldSets?.get(this.readyFieldKey);
   if(set){nextKey=set.key;variant=set.variant;}
  }
  if(this.fieldProgramKey===nextKey)return;
  if(this.guideVariant!==undefined)this.swapFieldPrograms(nextKey,this.sharesMedium(variant[2]),!!options.retainFields);
  this.fieldProgramKey=nextKey;
  [this.guideVariant,this.forceVariant,this.featureVariant,this.featureKey]=variant;
 }
 sharesMedium(feature){
  return Object.keys(feature).every(k=>k==='spatialMotion'||feature[k]===this.featureVariant[k]);
 }
 finishProgram(p){if(p.ready)return;const gl=this.gl;if(!gl.getProgramParameter(p.program,gl.LINK_STATUS)){
  const details=gl.getAttachedShaders(p.program)?.map(shader=>gl.getShaderInfoLog(shader)).filter(Boolean).join('\n');
  throw Error(details||gl.getProgramInfoLog(p.program)||'Impossibile preparare le particelle.');
 }p.ready=true;this.pendingPrograms.delete(p);}
 // A program whose link the page polls may never reach Chrome's disk cache,
 // and is then compiled from scratch at each launch. On Direct3D, ANGLE stores
 // a program again, this time on disk, whenever a draw has to compile one more
 // shader variant. Call this right after the first real draw, with the program
 // still bound: it draws one masked pixel in a way that needs the cheapest new
 // variant. For a program whose vertex shader is the screen triangle with the
 // unused aStore input, that is integer vertices: a second, tiny vertex shader.
 // For a program drawn as points with flat varyings (points=true), it is two
 // vertices of the caller's own array drawn as a line: a small geometry shader.
 // The variant is compiled on the spot, so never use this where the new variant
 // is a large shader.
 storeProgram(p,points=false){
  if(!p||p.stored||!p.ready)return;
  // Do not query GL state behind the very first live draw. Let that
  // pipeline complete first, even when several trail batches share it.
  if(this.liveStamp){
   p.firstLiveStamp??=this.liveStamp;
   if(p.firstLiveStamp===this.liveStamp)return;
  }
  p.stored=true;const g=this.gl;
  this.storeBackend??=/Direct3D/i.test(String(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??g.RENDERER)));
  if(!this.storeBackend)return;const at=points?-1:g.getAttribLocation(p.program,'aStore');if(!points&&at<0)return;
  const array=g.getParameter(g.VERTEX_ARRAY_BINDING),buffer=g.getParameter(g.ARRAY_BUFFER_BINDING),scissor=g.isEnabled(g.SCISSOR_TEST),box=g.getParameter(g.SCISSOR_BOX),mask=g.getParameter(g.COLOR_WRITEMASK),depth=g.getParameter(g.DEPTH_WRITEMASK);
  if(!points){
   this.storeArrays??=new Map();
   if(this.storeArrays.has(at))g.bindVertexArray(this.storeArrays.get(at));
   else{const a=g.createVertexArray();this.storeArrays.set(at,a);g.bindVertexArray(a);if(this.storeBuffer)g.bindBuffer(g.ARRAY_BUFFER,this.storeBuffer);else{this.storeBuffer=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.storeBuffer);g.bufferData(g.ARRAY_BUFFER,new Int8Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);}g.enableVertexAttribArray(at);g.vertexAttribPointer(at,2,g.BYTE,false,0,0);}
  }
  g.enable(g.SCISSOR_TEST);g.scissor(0,0,1,1);g.colorMask(false,false,false,false);g.depthMask(false);
  if(points)g.drawArrays(g.LINES,0,2);else g.drawArrays(g.TRIANGLES,0,3);
  g.depthMask(depth);g.colorMask(...mask);g.scissor(...box);if(!scissor)g.disable(g.SCISSOR_TEST);
  g.bindVertexArray(array);g.bindBuffer(g.ARRAY_BUFFER,buffer);
 }
 loc(p,k){this.finishProgram(p);if(!p.uniforms.has(k))p.uniforms.set(k,this.gl.getUniformLocation(p.program,k));return p.uniforms.get(k);}
 u(p,k,...v){const loc=this.loc(p,k);if(loc!==null)this.gl['uniform'+v.length+'f'](loc,...v);}
 geometry(seed){const gl=this.gl;if(this.buffer)gl.deleteBuffer(this.buffer);if(this.seedTexture)gl.deleteTexture(this.seedTexture);if(this.pointVAO)gl.deleteVertexArray(this.pointVAO);if(this.quadVAO)gl.deleteVertexArray(this.quadVAO);
  const r=rng(seed),random=new Float32Array(storedGrains*4);for(let i=0;i<random.length;i++)random[i]=r();
  this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,random,gl.STATIC_DRAW);
  this.pointVAO=gl.createVertexArray();gl.bindVertexArray(this.pointVAO);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.bindVertexArray(null);this.quadVAO=gl.createVertexArray();gl.bindVertexArray(this.quadVAO);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(0,1);gl.bindVertexArray(null);
  this.seedTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.seedTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,seedWidth,seedHeight,0,gl.RGBA,gl.FLOAT,random);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);this.seed=seed;this.random=random;
 }
 trailGeometry(segments){const gl=this.gl;if(this.segments===segments)return;this.segments=segments;
  if(this.lineVAO)gl.deleteVertexArray(this.lineVAO);if(this.lineIndices)gl.deleteBuffer(this.lineIndices);if(this.pathTarget){gl.deleteTexture(this.pathTarget.texture);this.pendingTargets?.delete(this.pathTarget.fbo);gl.deleteFramebuffer(this.pathTarget.fbo);}
  const indices=new Uint16Array(segments*6);for(let i=0;i<segments;i++)indices.set([i*2,i*2+2,i*2+3,i*2,i*2+3,i*2+1],i*6);
  this.lineVAO=gl.createVertexArray();gl.bindVertexArray(this.lineVAO);this.lineIndices=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.lineIndices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);gl.bindVertexArray(null);
  if(this.float){this.pathTarget=this.target(segments+3,1024);gl.bindTexture(gl.TEXTURE_2D,this.pathTarget.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,segments+3,1024,0,gl.RGBA,gl.FLOAT,null);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);}
 }
 target(w,h){const gl=this.gl,texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,this.float?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,this.float?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);// A readback here can block audio and BOTH decks until the first solid draw finishes.
  // Live targets are checked at the GPU fence, before the mixer can publish this frame.
  if(this.deferTargetChecks)(this.pendingTargets??=new Set()).add(fbo);
  else if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Buffer grafico non disponibile.');
  return {texture,fbo,w,h};}
 releaseSurface(shrinkCanvas=true){for(const set of this.fieldSets?.values()||[])this.releaseFieldSurfaces(set,shrinkCanvas||!this.deferTargetChecks);this.veils?.releaseBlend();this.cloudSurface?.release();this.surfaceWeb?.releaseLayer();this.volume?.release();if(shrinkCanvas||!this.deferTargetChecks)this.medium?.release();this.optics?.release();this.shadow?.release();if(this.depthCopy){this.gl.deleteTexture(this.depthCopy.texture);this.gl.deleteFramebuffer(this.depthCopy.fbo);this.depthCopy=null;}for(const t of this.targets){this.gl.deleteTexture(t.texture);this.pendingTargets?.delete(t.fbo);this.gl.deleteFramebuffer(t.fbo);if(t.depth)this.gl.deleteRenderbuffer(t.depth);if(t.sheetLayer){this.gl.deleteTexture(t.sheetLayer.texture);this.pendingTargets?.delete(t.sheetLayer.fbo);this.gl.deleteFramebuffer(t.sheetLayer.fbo);}}this.targets=[];this.sheetResolve=null;this.width=0;this.height=0;if(shrinkCanvas){this.canvas.width=1;this.canvas.height=1;}return true;}
 resize(w,h){
  if(this.canvas.width!==w)this.canvas.width=w;
  if(this.canvas.height!==h)this.canvas.height=h;
  if(this.width===w&&this.height===h)return;
  if(this.targets.length)this.releaseSurface(false);
  this.width=w;this.height=h;
  this.targets=[this.target(w,h),this.target(Math.ceil(w/4),Math.ceil(h/4)),this.target(Math.ceil(w/4),Math.ceil(h/4))];
 }
 bind(t){const gl=this.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,t?.fbo||null);gl.viewport(0,0,t?.w||this.width,t?.h||this.height);}
 tex(p,key,texture,unit){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(this.loc(p,key),unit);}
 settings(p,s,phase){const gl=this.gl;gl.useProgram(p.program);bindDynamics(gl,p.program,s);setSpatialFieldUniforms(gl,p.program,s);this.guides.bind(p);gl.uniform1ui(this.loc(p,'uGrainSeed'),s.seed>>>0);
  if(this.featureVariant?.colony)useField(this,p,s);
  if(this.featureVariant?.colonyGrowth&&this.loc(p,'uGrowthVolume'))bindGrowth(gl,p.program,s,phase,22);
  this.u(p,'uFiberPile',...fiberMaterialUniform(s));
  this.u(p,'uFocus',this.shadowPass?0:s.focusBlur||0,s.focusDepth||0,this.shadowPass?0:focusSlope(s.focusTilt));
  this.u(p,'uShadowPass',this.shadowPass?(this.shadowPass.mode||1):0);if(this.optics)this.optics.uniforms(p,s);else{this.u(p,'uOpticalShadow',0,0,0,0);this.tex(p,'uOpticalMap',this.seedTexture,8);this.tex(p,'uVolumeMap',this.seedTexture,9);}this.u(p,'uShadowHeight',s.pShadowHeight??-1.6);this.u(p,'uShadowRange',this.shadowPass?.light?.range||0);this.u(p,'uShadowOpacity',p.materialAlpha?1:Math.max(0,1-s.transparency));if(this.shadowPass)this.u(p,'uShadowLight',this.shadowPass.light.x,this.shadowPass.light.y,this.shadowPass.light.z);
  const layer=this.studioLayer,attachment=layer?.attachment;
  this.u(p,'uStudioBody',attachment?.kind||0,s.grainDispersal||0,s.pFill||0,s.pCloudCore||0);
  this.u(p,'uStudioPerspective',attachment?1:0);
  this.u(p,'uVolumeCameraProjection',attachment?1:cloudBody(s)&&s.pVolumeSource===1?-1:0);
  this.u(p,'uVolumeDolly',this.shadowPass?0:activeVolumeTravel(s));
  this.u(p,'uStudioInner',attachment?.inner||0);
  this.u(p,'uStudioOcclusion',layer?.depth&&!this.shadowPass?1:0);this.u(p,'uStudioLens',s.lensDistortion||0);
  this.tex(p,'uStudioSamples',attachment?.texture||this.seedTexture,11);this.tex(p,'uStudioDepth',layer?.depth||this.seedTexture,12);
  if(attachment){this.u(p,'uStudioMin',...(attachment.kind===1?[-1,-1,-1]:attachment.lo));this.u(p,'uStudioMax',...(attachment.kind===1?[1,1,1]:attachment.hi));if(attachment.kind===2)gl.uniform2i(this.loc(p,'uStudioSampleSize'),attachment.width,attachment.height);}
  this.u(p,'uLivingOcclusion',this.occlusion||0);this.u(p,'uLivingDepthSize',this.width,this.height);this.tex(p,'uLivingDepth',this.depthCopy?.texture||this.seedTexture,7);
  this.u(p,'uSurfaceBind',s.pLiving>0&&s.pLiving!==4&&this.living?.texture?s.pSurfaceBind:0);this.tex(p,'uAttachedSurface',s.pLiving>0&&s.pLiving!==4&&this.living?.topology?this.living.texture:this.seedTexture,6);if(s.pLiving>0&&s.pLiving!==4&&this.living?.topology)gl.uniform2i(this.loc(p,'uAttachedSize'),this.living.topology.columns,this.living.topology.rows);
  this.u(p,'uAttachedBundles',0); // One continuous material surface, including grouped fibres.
  this.u(p,'uGuideScreenSize',this.shadowPass?.width||this.width,this.shadowPass?.height||this.height);this.u(p,'uGuideDrawPass',this.shadowPass?(this.shadowPass.mode||1):0);this.u(p,'uPhase',phase);this.u(p,'uSeed',(s.seed%997)*.013);this.u(p,'uResolution',this.shadowPass?.width||this.width,this.shadowPass?.height||this.height);
  this.u(p,'uShape',s.pFamily,s.pTarget,s.pOpening,s.pThickness);this.u(p,'uStructure',s.pFill,s.pLobes,s.pLobeDepth,s.pClumps);
  this.u(p,'uCloudShape',s.pCloudCore,s.pCloudHalo,s.pCloudRadius,0);
  const placed=attachment&&s.grainPlacementVersion===1,field=placed?(s._grainField||{}):s;
  this.u(p,'uBodyPlacement',s.pGrainSpacing??1,s.pGroupSpacing??1,s.pDistributionCells??4,s.pCellAmount??0);
  this.u(p,'uCloudCells',field.pCellAmount??0,s.pCellDensity,s.pCellSize,s.pCellVariation);
  this.u(p,'uCellDetail',s.pCellAspect,s.pCellRelief,s.pCellLight);this.u(p,'uCounterflow',s.pCounterflow);this.u(p,'uGrainMotionAmount',s.grainDispersal??(cloudBody(s)?1:0));
  this.u(p,'uGrainSheet',s.pSheetRoll??0,s.pSheetTurns??1,s.pSheetFray??0);
  this.u(p,'uNoise',s.pOrganic,s.pFrequency,s.pDetail,s.pWarp);this.u(p,'uFlow',s.pCohesion,s.pRandom,s.pJitter,s.pRough);
  this.u(p,'uDynamics',s.pVortex,s.pReentry,s.pTravel,s.pMorph);this.u(p,'uPoles',s.pAttract,s.pRepel,s.pMagnet,s.pPoles);this.u(p,'uPoleRadius',s.pRadius);this.u(p,'uPoleField',s.pField);this.u(p,'uBreath',s.pBreath);
  const repeat=v=>s.perfectLoop===false?v:Math.max(1,Math.round(v||1));
  this.u(p,'uOuter',s.pOuter,s.pReach,s.pBranches,0);this.u(p,'uClock',repeat(s.pCycles),s.pRhythm,s.pPause,s.pSpeedSpread);
  this.u(p,'uSpacing',field.pGrainSpacing??1,field.pGroupSpacing??1,s.pDistributionCells??4);this.u(p,'uPoints',s.pSize,s.pSizeVar,s.pOpacity,s.pSoftness);this.u(p,'uSprite',s.pSprite);this.u(p,'uCellClosure',s._cellClosure||0);this.u(p,'uSphereGrain',+(!this.shadowPass&&s.pSprite>.5&&s.pSprite<1.5));this.u(p,'uLargeGrains',s.pLargeCount||0,grainDiameters(s).large);this.u(p,'uGrainDistribution',s.pSizeSpread||0,s.pSizeBias||0);this.u(p,'uNodeStyle',s.pLinks>0?s.pLinkNodes:0,grainDiameters(s).node);
  this.u(p,'uTrails',s.pTrailLength*s.pDirection,s.pTrailWidth,s.pTrailOpacity,0);this.u(p,'uTail',s.pTrailFade,s.pTrailTaper,0,s.pTrailScatter);
  this.u(p,'uFiber',s.pTrailPersistence,s.pTrailSoftness,s.pTrailCoherence,Math.pow(trailLightCompensation(s),s.pTrailDensity*.8));
  this.u(p,'uFiberLight',s.pFiberSheen,s.pFiberSpread);this.u(p,'uTrailLine',s.pTrailStraighten||0);
  const forces=scenePointFields(s);gl.uniform1i(this.loc(p,'uForcePasses'),3);gl.uniform1i(this.loc(p,'uForceCount'),forces.length);if(forces.length){gl.uniform4fv(this.loc(p,'uForcePoints'),forces.flatMap(f=>[f.x,f.y,f.z,f.strength]));gl.uniform2fv(this.loc(p,'uForceOptions'),forces.flatMap(f=>[f.radius,f.swirl]));}
  this.u(p,'uColor',s.pColorMode,s.pColorScatter,s.pLumaVar,s.pDepthFade);
  const reliefDepth=s.textureDepth??.35,reliefAngle=(s.textureAngle||0)*rad;
  this.u(p,'uGrainRelief',(s.textureWrinkles||0)*reliefDepth,(s.textureFolds||0)*reliefDepth,0,s.texturePatch||0);
  this.u(p,'uGrainReliefMap',s.textureScale??1,Math.cos(reliefAngle),Math.sin(reliefAngle),s.textureOrganic??.65);
  this.u(p,'uGrainReliefVariation',s.textureRandomness||0,s.textureWarp||0,s.textureLink||0,s.textureSeed||0);
  const satinAngle=(s.anisotropyAngle||0)*rad;
  this.u(p,'uGrainAnisotropy',s.pSprite<.5?s.anisotropy||0:0,Math.cos(satinAngle),Math.sin(satinAngle));
  this.u(p,'uLife',s.pLife,s.pPulse,s.pSignal,s.pPropagation);this.u(p,'uTrailPulse',s.pTrailPulse,s.pTrailPulseWidth);this.u(p,'uNetwork',s.pNeural,s.pNodes,s.pConnect,0);this.u(p,'uSymmetry',s.pSymmetry);
  this.u(p,'uMotionQuality',s.pMotionSoftness,s.pFollow);this.u(p,'uMotionSeed',s.pMotionSeed);
  this.u(p,'uOrbit',s.pOrbitOval,s.pOrbitTilt*rad,s.pOrbitPrecession,s.pOrbitSpread);this.u(p,'uDrift',s.pOrbitDrift,0,0,0);
  this.u(p,'uWander',s.pWander,s.pWanderScale,repeat(s.pWanderCycles),s.pFlowBalance);
  this.u(p,'uTentacle',s.pTentacle,s.pTentacleCount,s.pTentacleLength,s.pTentacleTaper);this.u(p,'uTentacleMotion',s.pTentacleCurl,s.pTentacleWave,repeat(s.pTentacleCycles),0);
  this.u(p,'uSpaceWarp',s.pSpaceWarp,s.pWarpScale,repeat(s.pWarpCycles),s.pWarpTwist);
  this.u(p,'uForm',s.stretchX,s.stretchY,s.stretchZ,s.volume);this.u(p,'uWarp',s.deform,s.twist,s.waves,s.waveScale);this.u(p,'uFrame',s.scale,s.positionX,s.positionY,0);this.u(p,'uRotation',s.rotateX*rad,s.rotateY*rad,s.rotateZ*rad,0);
  geometryUniforms(s,(key,...values)=>this.u(p,key,...values));
  const profileLocation=this.loc(p,'uGeometryProfiles');
  if(profileLocation){
   this.shapeProfiles??=new GeometryShapeProfiles(gl);
   this.shapeProfiles.bind(s,profileLocation,this.seedTexture);
  }
  this.u(p,'uGrainSatin',s.anisotropy||0,Math.cos(satinAngle),Math.sin(satinAngle));
  this.u(p,'uGrainCoat',s.coat||0,s.coatRoughness??.06,s.fresnel??1,s.edge||0);
  this.u(p,'uGrainMicrotexture',s.surfaceTexture||0,s.textureWear||0,s.textureRipples||0,0);
  this.u(p,'uMaterial',s.metal,s.roughness,s.gloss,s.iridescence);this.u(p,'uFinish',s.emission,s.pLighting,1-s.transparency,1.-Math.min(1,s.pSize/8));
  this.u(p,'uParticleOptical',s.refraction??1.5,s.thickness??1,s.dispersion||0,materialCavity(s));
  this.u(p,'uGrainAbsorption',s.absorption||0,s.tintStrength||0);
  this.u(p,'uFilmPattern',s.filmPattern||0,s.filmPatternScale??1.5,s.filmPatternWarp??.8,s.filmPatternDetail??.5);this.u(p,'uFilmAccent',s.filmChroma||0,s.filmDuo||0,s.filmIslands||0);
  // The shared timeline animates thinFilm. Older particle projects can
  // carry their own pFilm track, which retains its original playback.
  const coating=s.motions?.thinFilm?.enabled&&!s.motions?.pFilm?.enabled?s.thinFilm:s.pFilm;
  this.u(p,'uFilmLayer',Math.max(0,Math.min(1,coating)),s.pFilmScale,s.pFilmVariation,0);
  const filmCycles=s.perfectLoop!==false?Math.max(1,Math.round(s.filmCycles||1)):(s.filmCycles||1);
  this.u(p,'uParticleFilmMotion',phase*Math.PI*2*filmCycles,s.filmFlow||0,s.filmSwirl||0,0);
  this.u(p,'uParticleCore',s.structCoreDark||0,s.structCoreRadius??.3,Math.max(.02,s.pThickness*2)*s.stretchX,Math.max(.02,s.pThickness*2)*s.stretchY);this.u(p,'uFilmObject',s.scale,s.positionX,s.positionY,0);this.u(p,'uFilmRotation',s.rotateX*rad,s.rotateY*rad,s.rotateZ*rad);
  gl.uniform3fv(this.loc(p,'uFilmResponse'),FILM_SPECTRUM.data);gl.uniform3fv(this.loc(p,'uFilmWhite'),FILM_SPECTRUM.white);
  this.u(p,'uNacre',nacreStrength(s),s.cellFilm??CELLULAR_DEFAULTS.cellFilm,s.cellColorSpread??CELLULAR_DEFAULTS.cellColorSpread);
  this.u(p,'uPearl',s.iridShift??0,s.filmThickness??420,s.iridScale??1);this.u(p,'uShadeOrigin',s.positionX,s.positionY,0);
  this.u(p,'uEnvironment',environments.indexOf(s.environment),s.environmentAngle*rad,s.environmentPower,s.environmentRefraction||0);
  this.colorUniforms(p,s);
 }
 colorUniforms(p,s){const gl=this.gl;uploadFractalMaterial(s,(name,values)=>this.u(p,name,...values));
  this.u(p,'uKnot',s.loopBands>0?s.loopAmount||0:0,s.loopKnot||0,s.loopRadius??.8,s.loopTube??.22);
  if(s.loopAmount>0&&s.loopBands>0){
   this.u(p,'uKnotPath',s.loopFlat||0,s.loopTwist||0,s.loopWave||0,s.loopPhase||0);
   this.u(p,'uKnotPigment',s.loopBands,s.loopBandCount??6,s.loopBandAxis||0,knotTurns(s));
   this.u(p,'uKnotFrame',s.scale,s.positionX,s.positionY,0);
   this.u(p,'uKnotAxes',s.stretchX,s.stretchY,Math.max(.06,s.volume*s.stretchZ));
   this.u(p,'uKnotRotation',s.rotateX*rad,s.rotateY*rad,s.rotateZ*rad);
  }
  this.u(p,'uGradient',s.gradientAngle*rad,s.gradientScale,s.gradientOffset,1);this.u(p,'uColorSoftness',s.colorSoftness);this.u(p,'uColorLayers',s.colorLayers||0,s.colorLayerScale??1,s.colorLayerShift||0,s.colorLayerMix||0);
  this.u(p,'uColorWave',s.colorWaveAmount,s.colorWaveBands,s.colorWavePhase*Math.PI*2,0);this.u(p,'uColorWave2',s.colorWaveHeight,s.colorWaveRadius,s.colorWaveSwirl,s.colorWaveWarp);
  gl.uniform1i(this.loc(p,'uPaletteCount'),s.palette.length);gl.uniform3fv(this.loc(p,'uPalette'),s.palette.flatMap(linearRgb));
  const lights=s.lights.filter(l=>l.enabled).slice(0,8);gl.uniform1i(this.loc(p,'uLightCount'),lights.length);
  this.u(p,'uSharedLightResponse',s.lightWrap||0,s.translucency||0,s.scattering||0,s.subsurface||0);
  this.u(p,'uDiffusionPigment',...linearRgb(s.internalColor||'#ffffff'));this.u(p,'uParticleSssColor',...linearRgb(s.sssColor||'#ffffff'));this.u(p,'uDiffusionRadius',s.sssRadius??.55);
  if(lights.length&&s.lightWrap>0){
   const types={circle:0,bar:1,spot:2,diffuser:3,grid:4,ring:5,orb:6};
   gl.uniform4fv(this.loc(p,'uLightProps'),lights.flatMap(l=>[l.size,l.length,l.roll*Math.PI/180,types[l.type]??0]));
   gl.uniform4fv(this.loc(p,'uLightExtra'),lights.flatMap(l=>[l.softness,Math.tan(l.cone*Math.PI/180),l.grid,+!!l.visible]));
  }
  if(lights.length){gl.uniform1fv(this.loc(p,'uLightRanges'),lights.map(l=>l.range||0));gl.uniform4fv(this.loc(p,'uLights'),lights.flatMap(l=>[l.x,l.y,l.z,l.power]));gl.uniform3fv(this.loc(p,'uLightColors'),lights.flatMap(l=>linearRgb(l.color)));gl.uniform1fv(this.loc(p,'uLightSizes'),lights.map(l=>l.size));}
 }
 ensureTrails(s,cache=this){
  if(!visibleTrails(s))return;
  // Float trajectories are always baked before drawing: do not compile a second
  // copy of the full simulation into each of the three ribbon samples.
  cache.lines??=this.program(this.float?trailVert.replace('uBaked?texelFetch(uPaths,ivec2(j+1,row),0).xyz:trailPosition(j,r)','texelFetch(uPaths,ivec2(j+1,row),0).xyz'):trailVert,trailFrag);
  if(this.float)cache.pathProgram??=this.program(screenVert,pathFrag);
 }
 particlePose(source,phase){
  const s={...PARTICLE_DEFAULTS,...grainFrame(source,phase,sampleFrame)};
  if(s.bioTrails>0){
   s._siteTrailOpacity??=s.pTrailOpacity;
   s.pTrailOpacity*=1-s.bioTrails;
  }
  decorationOnly(s);migrateGrainSizes(s,source);
  // A fully faded, unbound weave must use the exact free cloud programs,
  // including their field coordinates and depth/occlusion path.
  if(s.pLiving>0&&s.pLiving<4&&s.pLivingBlend<=0&&!s.pSurfaceBind&&cloudBody(s))s.pLiving=0;
  return s;
 }
 frameState(source,phase,options){
  const s=this.particlePose(source,phase);
  this.configureFields(s,options);this.ensureTrails(s);
  return s;
 }
 // Link into a free parked field slot. Compute the future feature key on
 // a draft so sticky flags and the current/last-ready set never switch.
 // Web geometry and veil buffers wait their turn.
 linkJourneyFields(source,phase,options){
  if(!this.parallelExtension||!options.retainFields||!this.fieldProgramKey||this.gl.isContextLost())return false;
  const s=this.particlePose(source,phase);
  const grains=visibleGrains(s),fog=mediumAmount(s)>0&&s.pVolumeDensity!==0;
  const web=surfaceDecorationActive(s)||cloudFilamentsMayAppear(s);
  if(!grains&&!fog&&!web&&!visibleTrails(s))return false;
  const draft=Object.create(this);
  draft.guideVariant=draft.fieldProgramKey=undefined;
  draft.configureFields(s,options);
  const key=draft.fieldProgramKey,mounted=key===this.fieldProgramKey;
  const sets=this.fieldSets??=new Map();
  let slot=sets.get(key);
  if(!mounted&&!slot){
   if(sets.size>=2)return false;
   const variant=[draft.guideVariant,draft.forceVariant,draft.featureVariant,draft.featureKey];
   slot={key,variant,programs:{},passes:{},at:performance.now()};
   sets.set(key,slot);
  }
  const programs=mounted?this:slot.programs,passes=mounted?this:slot.passes;
  const before=this.pendingPrograms.size;
  if(web){
   passes.surfaceWeb??=new SurfaceWeb(this,common,trailSampling,draft);
   passes.surfaceWeb.linkWeb(s,draft);
  }
  draft.ensureTrails(s,programs);
  if(grains&&!programs.points){
   draft.points=null;
   programs.points=draft.grainProgram(this.float&&capturesSheet(s));
  }
  if(fog){
   const host=mounted||this.sharesMedium(draft.featureVariant)?this:passes;
   const medium=host.medium??=new ParticleMedium(this);
   // Share the variant cache, not the current inverse, bake or march.
   if(medium.variants.size<=9){
    const links=Object.create(medium);
    links.owner=draft;links.prepare(s,options);
   }
  }
  return this.pendingPrograms.size>before;
 }
 prepare(source,phase=0,options={}){
  if(this.gl.isContextLost())throw Error('La GPU Ã¨ stata interrotta. Ricarica Prisma.');
  const s=this.frameState(source,phase,options);
  const ready=this.prepareFrame(source,s,options);
  // Only a synchronous, one-use renderer plan can carry this sample into draw.
  // No cache survives a frame, a failed link or a change to the live controls.
  if(options.grainPlan)options.grainPlan.preparedGrains=ready?{
   source,phase,frame:s,fields:this.fieldProgramKey,attached:!!options.plannedAttachment
  }:null;
  return ready;
 }
 prepareFrame(source,s,options){
  if(this.fieldSets?.size||this.retiredFields?.length)this.tendFieldSets();
  // Queue optional geometry programs before drawing, without blocking the UI
  // on LINK_STATUS while the driver is still compiling them.
  if(s.pLiving===4){
   this.veils??=new LayeredVeils(this,common);
   // Include the source projection in the existing asynchronous link poll.
   if(s.pVeilFromForm&&!s.pVeilSourceKind&&(s.pVeilMemory>0||s.pVeilMorph<1)&&(source._veilSource||options.veilField))this.veils.prepareField();
  }
  else if(s.pLiving>0)this.living??=new LivingStructures(this,common);
  if(s.pLinks>0&&s.pLiving!==4)this.connections??=new ParticleLinks(this,common);
  const required=new Set([this.blur,this.compose]);
  if(s.pLiving===4)for(const p of this.veils.sourcePrograms(s))required.add(p);
  if(flowing(s)&&(s.ultra.rtx||currentColony(this.gl)?.picker)){
   this.traceProgram??=this.program('#version 300 es\nprecision highp float;precision highp int;\n'+grainGLSL+`
    uniform highp sampler2D uTraceSeeds;uniform bool uPickAgent;out vec4 traceA,traceB;
    void main(){
     vec4 r=grainSeed(uTraceSeeds,gl_VertexID);
     vec3 p=position(r,uPhase);ivec2 at=organism(r);
     vec3 v=texelFetch(uMotion3,at,0).xyz;
     bool valid=all(lessThan(abs(p),vec3(12.)));
     traceA=vec4(valid?p:vec3(10.),v.x);
     traceB=vec4(v.yz,fract(texelFetch(uColony,at,0).w),valid?.0003:.000001);
     if(uPickAgent){
      vec4 clip=project(p);
      traceA=vec4(clip.xyz/max(.00001,clip.w),float(at.y*1024+at.x));
      traceB=texelFetch(uColony,at,0);
     }
     gl_Position=vec4(0.,0.,0.,1.);
    }`,'#version 300 es\nprecision highp float;out vec4 col;void main(){col=vec4(0.);}', ['traceA','traceB']);
   required.add(this.traceProgram);
  }
  if(surfaceDecorationActive(s)||cloudFilamentsMayAppear(s)){this.surfaceWeb??=new SurfaceWeb(this,common,trailSampling);for(const pass of this.surfaceWeb.programs(s,options))required.add(pass);}
  const surfaceMix=visibleCloudSurfaceMix(s);
  const animatedOpacity=!!s.motions?.pOpacity?.enabled;
  const surfaceMayAppear=s._cloudSurfaceActive&&s.pCount>0&&s.pLiving!==4&&(!(s.pLiving>0)||s.pLivingBlend<1||s.motions?.pLivingBlend?.enabled)&&(
   s._cloudSurfaceMix>0&&animatedOpacity||s.motions?.sceneGrains?.enabled&&(s.pOpacity>0||animatedOpacity)
  );
  if(surfaceMix>0||surfaceMayAppear){this.cloudSurface??=new ParticleSurface(this,grainGLSL+wovenGrainGLSL);for(const p of this.cloudSurface.programs)required.add(p);}
  if(visibleGrains(s)||surfaceMix>0||surfaceMayAppear||animatedOpacity&&s.pCount>0&&s.pLiving!==4){
   required.add(this.grainProgram(this.float&&capturesSheet(s)));
   if(useFoldScatter(s,true))required.add(this.scatterProgram());
   if(Math.min(s.pCount,previewGrainLimit(options))>storedGrains)required.add(this.generatedPoints());
  }
  if(s.pLiving!==4&&mediumAmount(s)<1&&particleVolumeAmount(s)>0){this.volume??=new ParticleVolume(this,common);required.add(this.volume.program);}
  if(mediumAmount(s)>0&&s.pVolumeDensity!==0){
   this.medium??=new ParticleMedium(this);for(const p of this.medium.prepare(s,options))required.add(p);
   if(['plant','veil'].includes(mediumSource(s))||mediumSource(s)==='grains'&&s.pCount>0){
    this.cloudSurface??=new ParticleSurface(this,grainGLSL+wovenGrainGLSL);
    for(const p of this.cloudSurface.densityPasses(mediumSource(s)))required.add(p);
   }
  }
  if(usesCloudAbsorption(s,this.float)&&shadowLight(s,false)){
   this.optics??=new ParticleOptics(this);
   required.add(this.optics.prepareVolume(grainGLSL));
  }
  if(visibleTrails(s)){required.add(this.lines);if(this.pathProgram)required.add(this.pathProgram);}
  if(this.guides.program&&s.forcePaths?.some(p=>p.enabled&&p.points?.length>=2))required.add(this.guides.program);
  if(s.pLiving>0&&s.pLiving!==4)for(const p of this.living.programs(s))required.add(p);
  for(const effect of [s.pLiving===4?this.veils:null,s.pLinks>0&&s.pLiving!==4?this.connections:null])if(effect)for(const p of Object.values(effect))if(p?.uniforms instanceof Map)required.add(p);
  // An effect switched off while it compiles must not hold up the active scene.
  let ready=true;for(const p of required){if(p.ready)continue;if(this.parallelExtension&&!this.gl.getProgramParameter(p.program,this.parallelExtension.COMPLETION_STATUS_KHR)){ready=false;continue;}this.finishProgram(p);}
  // Another layer may still be linking. Only a drawn set can safely
  // replace the last program used for the live fallback.
  return ready;
 }
 grainProgram(shifted=false){
  if(!this.points){
   this.points=this.program(grainPass(pointVert),grainFragment(false,shifted));
   this.points.shifted=shifted;
  }
  return this.points;
 }
 scatterProgram(){return this.scatterPoints??=this.program(grainPass(pointVert,true),grainFragment(true,this.grainProgram().shifted));}
 generatedPoints(){return this.proceduralPoints??=this.program(grainPass(pointVert).replace('#version 300 es','#version 300 es\n#define GENERATED_GRAINS 1'),grainFragment(false,this.grainProgram().shifted));}
 async prepareAsync(s,p,o={}){let slow=false;const start=performance.now();o.onStage?.('preparing');while(!o.cancelled?.()){if(this.prepare(s,p,o)){o.onStage?.('rendering');return true;}if(!slow&&performance.now()-start>30000){slow=true;o.onStage?.('preparing-slow');}await new Promise(r=>setTimeout(r,16));}return false;}
 draw(source,phase=0,w=this.canvas.width,h=this.canvas.height,options={}){
  const gl=this.gl;if(gl.isContextLost())throw Error('La GPU Ã¨ stata interrotta. Ricarica Prisma.');
  // A changed tone source or a different body attachment needs its own variant.
  const pose=options.preparedGrains;
  const reuse=pose&&pose.frame&&pose.source===source&&pose.phase===phase&&
   pose.fields===this.fieldProgramKey&&pose.attached===!!options.studioLayer?.attachment;
  const s=reuse?pose.frame:this.frameState(source,phase,options);
  if(pose)pose.frame=null;
  if(options.preview&&!reuse&&!this.prepareFrame(source,s,options))return false;
  this.webRestSource=options.webRest||source;
  this.liveWeb=!!options.webRest;
  this.botanicalPhase=phase/(2*Math.PI);
  const adaptiveGeometry=!!options.preview&&options.quality==='fast';
  this.adaptiveGeometry=adaptiveGeometry;
  // Use coarser sprouts for live previews only. The paused refinement and an
  // explicitly detailed view must retain the small authored flowers.
  this.botanicalPreview=adaptiveGeometry&&botanicalActive(s)&&options.botanicalPreview!==false;
  this.liveBotany=this.botanicalPreview&&!!options.liveBotany;
  this.performancePlant=this.liveBotany&&options.performancePlant;
  this.botanicalData=this.liveBotany?options.botanicalData:null;
  // A rehearsed plant can write radiance and extinction in one draw.
  // Never switch attachments for the first time in the middle of a show.
  if(options.primeOpticalMRT&&this.liveBotany&&this.surfaceWeb?.botanical?.split&&this.float){
   const flower=this.surfaceWeb.botanical;
   flower.releaseLayer();flower.split=false;
  }
  if(s.perfectLoop!==false)this.botanicalPhase=((this.botanicalPhase%1)+1)%1;
  phase=grainPhaseRadians(source,phase)/(Math.PI*2);if(s.perfectLoop!==false)phase=((phase%1)+1)%1;
  if(flowing(s)){
   const energy=Math.pow(85000/Math.max(1,s.pCount),.48);
   s.pOpacity=Math.min(1,s.pOpacity*Math.min(3,Math.max(.14,energy))*1.28);
  }
  const volumeSeedCount=s.pCount;
  if(s.pLiving===4){
   // Capture the sampled controls before the generic cloud is disabled.
   // The veil pass places these grains on its own live triangles.
   const diameter=Math.min(1024,Math.max(s.pSize,s.pLargeCount>0?grainDiameters(s).large:0)*(1+s.pSizeVar*.85)*2**(s.pSizeSpread||0));
   const bound=diameter*spatialFieldScale(1,Math.max(0,s.fieldGrainSize||0))+22*Math.max(0,s.pSoftness-1)+19*(s.focusBlur||0);
   const area=s.pSize*s.pSize+Math.min(1,s.pLargeCount/Math.max(1,s.pCount))*grainDiameters(s).large**2;
   const budget=adaptiveGeometry?Math.min(Math.max(256,s.pCount*(options.geometryBudget??1)),Math.max(256,72e6/Math.max(1,area))):Infinity;
   const count=Math.round(Math.min(s.pCount,previewGrainLimit(options),budget));
   const weight=count?s.pCount/count:1;
   s._veilGrains={amount:Math.min(1,Math.max(0,s.sceneGrains??0)),count,opacity:s.pOpacity,large:Math.round(s.pLargeCount/weight),
    weight,quad:bound*h/1080>Math.min(64,this.pointSizeLimit)};
   s.pCount=0;s.pTrailCount=0;s.pLinks=0;s.pLivingBlend=1;}
  this.liveStamp=options.preview&&options.liveDynamics&&!options.beforeRead?{}:null;
  this.deferTargetChecks=!!(options.preview&&options.liveDynamics&&options.deferCompletion);this.geometryBudget=adaptiveGeometry?Math.max(1/16,Math.min(1,options.geometryBudget??1)):1;this.previewCounts=s._veilGrains?.amount>0?{points:s._veilGrains.count}:{};this.studioLayer=options.studioLayer;this.linkRestState={...s};
  const restKeys=['volume','stretchX','stretchY','stretchZ'];
  if(this.studioLayer?.attachment&&s.grainPlacementVersion===1)restKeys.push(...PLACEMENT_CELL_KEYS);
  for(const key of restKeys)this.linkRestState[key]=this.webRestSource[key]??s[key];
  const weights=livingWeights(s);
  // Preserve the artist's independent free population in a hybrid scene.
  // Above the midpoint the same count is progressively reassigned to the
  // connected geometry, instead of disappearing at "Solo struttura".
  if(s.pLiving>0&&s.pLiving<4&&s.sceneGrains!==undefined){
   const share=(s.pSkin>0||s.pThreadOpacity>0)?1-weights.core:0;
   const amount=s.pCount>0?share*s.sceneGrains:0;
   s._woven={share,amount,skin:s.pSkin,thread:s.pThreadOpacity};
   s.pOpacity*=weights.core+share;
  }else s.pOpacity*=weights.core;
  s.pTrailOpacity*=weights.core;s.pLinks*=weights.core;s.pSkin*=weights.structure;s.pThreadOpacity*=weights.structure;this.occlusion=0;
  if(s._cloudSurfaceActive){
   const mix=1-s._cloudSurfaceMix;
   s._cloudGrainOpacity=s.pOpacity;
   s._cloudGrainLinks=s.pLinks;
   s._cloudTrailOpacity=s.pTrailOpacity;
   s._visibleCloudSurfaceMix=visibleCloudSurfaceMix(s);
   if(mediumAmount(s)>0&&mediumSource(s)!=='legacy')s._visibleCloudSurfaceMix*=1-mediumAmount(s);
   const traced=cloudBody(s)&&!s.pLiving&&!mediumAmount(s)&&s.pTrailCount>0&&s.pTrailLength>0;
   // Annular cells have an authored hollow centre. Close each membrane
   // locally, keeping the space between neighbouring cells open.
   if(s.pSprite===2&&cloudBody(s)&&s.pLiving!==4)s._cellClosure=s._cloudSurfaceMix;
   else s.pOpacity*=mix;
   s.pLinks*=mix;
   if(!traced)s.pTrailOpacity*=mix;
  }
  // Keep the density support, vary the 3D grains inside the medium.
  if(mediumAmount(s)>0&&s.sceneGrains!==undefined){
   if(mediumSource(s)==='legacy')s.pFill=(s.pFill??1)*(.55+.45*s.sceneGrains);
   else s.pVolumeGrain=(s.pVolumeGrain||0)*s.sceneGrains;
   s.pVolumePorosity=(s.pVolumePorosity||0)*(.62+.38*s.sceneGrains);
  }
  if(s.filLength>0&&usesCloudFilaments(s)){
   s._trailTips=trailTips(s);
   s._filamentHostOpacity=cloudHostOpacity(s);
   const core=s.filCore??1;
   if(s._trailTips)s.pTrailOpacity*=core;
   if(s.pLiving>0){
    // Leave the attachment solve intact when hiding its visible carrier.
    s.pSkin*=core;s.pThreadOpacity*=core;s.pVeilOpacity*=core;
    if(s._woven){s._woven.skin*=core;s._woven.thread*=core;}
   }
   s.pOpacity*=core;
   if(s._cloudSurfaceActive){s._cloudGrainOpacity*=core;s._visibleCloudSurfaceMix*=core;}
  }
  if(this.seed!==s.seed)this.geometry(s.seed);this.resize(w,h);this.guides.update(s);
  if(flowing(s)&&this.traceProgram){
   const f=currentColony(gl);
   f.light.capture(this,s,phase*s.pDirection,f);
  }
  this.pollGpuTime();const query=options.trackTiming!==false&&this.timerExtension&&this.queries.length<3?gl.createQuery():null;
  if(query)gl.beginQuery(this.timerExtension.TIME_ELAPSED_EXT,query);
  const [scene,a,b]=this.targets;let sceneDrawn=false;this.webLayer=null;this.sheetResolve=null;
  const transmission=s.pLiving===4?1-s.pVeilOpacity*(1-s.transparency):s.transparency;
  const caustics=s.pCaustic>0&&transmission>0&&s.refraction>1&&s.metal<1;
  const volume=usesCloudAbsorption(s,this.float);
  const castsLight=s.pLiving>0||s._visibleCloudSurfaceMix>0||visibleGrains(s)||visibleTrails(s)||s.pLinks>0||surfaceDecorationActive(s);
  const opticalLight=castsLight&&(s.pSelfShadow>0||caustics)
   ?shadowLight(s,caustics&&!volume)||(s.pSelfShadow>0?shadowLight(s,false):null):null;
  if(this.optics){this.optics.ready=false;this.optics.volumeReady=false;this.optics.causticActive=false;}
  try{if(opticalLight){
   this.optics??=new ParticleOptics(this);this.optics.configure(s,opticalLight);
   this.optics.surfaceShadow=s.pSelfShadow>0?(volume?1-s.pVolumeShadow:1):0;
   const firstSurface=this.optics.surfaceShadow>0||caustics;
   if(s.pLiving===4&&firstSurface){this.drawGeometry(scene,s,phase,options,weights);sceneDrawn=true;this.reuseGeometry=true;}
   else if(s.pLiving>0&&s.pLiving!==4){
    this.living??=new LivingStructures(this,common);
    this.living.programs(s);this.living.sample(s,phase*s.pDirection);this.reuseGeometry=true;
   }
   if(firstSurface)this.optics.capture(s,phase,options,weights);
   if(volume){this.optics.prepareVolume(grainGLSL);this.optics.captureVolume(s,phase,options);}
  }
  if(!sceneDrawn||s.pSelfShadow>0)this.drawGeometry(scene,s,phase,options,weights);
  }finally{this.reuseGeometry=false;}
  let mist,medium;
  const continuum=mediumAmount(s);
  if(s.pLiving!==4&&continuum<1&&particleVolumeAmount(s)>0){this.volume??=new ParticleVolume(this,common);mist=this.volume.draw(s,phase*s.pDirection,w,h,options);}
  if(continuum>0&&s.pVolumeDensity!==0){
   const sourceKind=mediumSource(s),sheet=sourceKind==='veil',plant=sourceKind==='plant',sampled=plant||sheet||sourceKind==='grains';
   let grainField=null;
   if(plant||sheet){
    let densityHost;
    if(sheet&&this.veils?.mesh){
     this.veils.bindGrid();
     const mesh=this.veils.mesh;
     densityHost={sheet:mesh,texture:this.veils.grid,count:Math.min(65536,Math.max(16384,mesh.layers*4096))};
     }else if(plant&&s.pVolumeSource===3)densityHost=this.surfaceWeb?.derived;
    else if(plant&&botanicalActive(s))densityHost=this.surfaceWeb?.volumeAnchors(s,phase*s.pDirection);
    if(densityHost){
     this.cloudSurface??=new ParticleSurface(this,grainGLSL+wovenGrainGLSL);
     grainField=this.cloudSurface.draw({...s,pCount:densityHost.count,pFill:0},phase,1,{...options,densityHost},null,true);
    }
   }else if(sampled&&volumeSeedCount>0){
    this.cloudSurface??=new ParticleSurface(this,grainGLSL+wovenGrainGLSL);
    const storedLayer=this.studioLayer;
    try{
     if(options.volumeLayer)this.studioLayer=options.volumeLayer;
     const seeds=s.pLiving===4?{...s,pLiving:0,pCount:volumeSeedCount}:s;
     grainField=this.cloudSurface.captureDensity(seeds,phase*s.pDirection,options);
    }finally{this.studioLayer=storedLayer;}
   }
   if(!sampled||grainField){
    this.medium??=new ParticleMedium(this);
    medium=this.medium.draw(s,phase,w,h,options,options.volumeLayer||this.studioLayer,grainField,this.botanicalPhase);
   }
  }
  const mediumLayer=s._sceneMedium?1:this.studioLayer?.grainMix??1;
  const causticTexture=opticalLight?this.optics.drawCaustic(s):null;
  let shadowTexture=null;if(s.pShadow>0){this.shadow??=new ParticleShadow(this);shadowTexture=this.shadow.draw(s,phase,options,weights);}
  gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindVertexArray(this.empty);gl.useProgram(this.blur.program);
  for(const [dst,src,step]of [[a,scene,[2/w,0]],[b,a,[0,1/a.h]],[a,b,[1/a.w,0]]]){this.bind(dst);this.tex(this.blur,'uImage',src.texture,0);this.tex(this.blur,'uMedium',medium||scene.texture,1);this.u(this.blur,'uMediumBloom',medium&&src===scene?continuum*mediumLayer:0);this.u(this.blur,'uStep',...step);gl.drawArrays(gl.TRIANGLES,0,3);}
  this.bind(null);const c=this.compose;gl.useProgram(c.program);this.tex(c,'uImage',scene.texture,0);this.tex(c,'uBloom',a.texture,1);this.tex(c,'uShadow',shadowTexture||scene.texture,4);this.u(c,'uShadowStrength',shadowTexture?this.shadow.strength:0);this.tex(c,'uCausticMap',causticTexture||scene.texture,5);this.u(c,'uCausticOn',causticTexture?1:0);this.u(c,'uGlow',s.glow);this.u(c,'uVeilCompose',s.pLiving===4?1:0);
  this.u(c,'uGrade',s.exposure,s.brightness,s.contrast,s.saturation);this.u(c,'uPhoto',s.temperature,s.photoTint,s.gamma,s.vignette);this.u(c,'uTone',s.blacks,s.highlights,+!!s.gammaLuma,0);this.u(c,'uLens',s.lensDistortion,s.grain,s.grainSize,0);this.u(c,'uPhotoAll',+s.photoAll);
  this.u(c,'uSurfaceEdgeAA',(s._visibleCloudSurfaceMix||0)*(1-s.transparency));
  this.u(c,'uBackground',...rgb(s.background));this.u(c,'uBackground2',...rgb(s.background2));this.u(c,'uBgMode',['solid','gradient','studio','transparent'].indexOf(s.bgMode));this.u(c,'uBg',s.bgAngle*rad,s.bgHeight,s.bgSoftness,s.bgWash);
  this.tex(c,'uStudioSurface',this.studioLayer?.color||scene.texture,13);this.u(c,'uStudioComposite',this.studioLayer?.color?1:0);this.u(c,'uStudioCamera',+(!!this.studioLayer?.attachment||!!this.studioLayer?.ortho));
  this.tex(c,'uWebLayer',this.webLayer||scene.texture,7);this.u(c,'uWebActive',this.webLayer?1:0);
  this.u(c,'uWebWeight',continuum&&mediumSource(s)==='plant'?1-continuum:1);
  this.tex(c,'uSheetLayer',this.sheetResolve||scene.texture,2);this.u(c,'uSheetResolve',this.sheetResolve?Math.max(0,Math.min(1,(s.absorption-.015)/.055)):0);this.u(c,'uSheetPortion',this.sheetPortion??1);
  const dispersion=this.sheetResolve&&s.refraction>1?s.dispersion||0:0;
  let sourceX=0,sourceY=0,power=0;
  if(dispersion>0)for(const light of s.lights.filter(l=>l.enabled).slice(0,8)){
   const flux=light.power*(linearRgb(light.color).reduce((sum,value,i)=>sum+value*[.2126,.7152,.0722][i],0));
   const projection=this.studioLayer?.attachment?Math.min(w,h)/1.7:2.6*h/Math.max(2,7.5-light.z);
   sourceX+=light.x*projection/w*flux;sourceY+=light.y*projection/h*flux;power+=flux;
  }
  const split=power>0?dispersion*Math.min(1,(s.refraction-1)/.30)*this.sheetPortion:0;
  this.u(c,'uSheetPrism',split,Math.min(20.7,2.95+4.72*s.thickness)*dispersion,.5+.5*sourceX/Math.max(.001,power),.5+.5*sourceY/Math.max(.001,power));
  this.tex(c,'uMedium',medium||scene.texture,14);
  this.u(c,'uSheetFade',mediumSource(s)==='veil'&&(medium||s.pVolumeDensity===0)?continuum:0);
  this.u(c,'uMediumMix',medium||s.pVolumeDensity===0?continuum:0,medium?mediumLayer:0);
  this.u(c,'uSmokeExtinction',medium?continuum*mediumLayer*Math.max(s.pVolumeGrain||0,s.pVolumePorosity||0,s.pVolumeSmoke||0):0);
  this.tex(c,'uViewDensity',mist?.texture||scene.texture,10);this.u(c,'uViewVolume',mist?mist.amount*(1+s.transparency*.6):0,mist?mist.amount*2.3:0,mist?.width||1,mist?.height||1);
  if(mist){const light=s.lights.find(l=>l.enabled);const aim=light?[light.x-s.positionX,light.y-s.positionY,light.z]:[-.5,.6,.6],length=Math.hypot(...aim)||1;this.u(c,'uVolumeLight',...aim.map(component=>component/length));}
  this.u(c,'uBgShade',s.bgShade??.06);this.u(c,'uOutputSize',w,h);
  gl.drawArrays(gl.TRIANGLES,0,3);gl.bindVertexArray(null);
  if(query){gl.endQuery(this.timerExtension.TIME_ELAPSED_EXT);this.queries.push(query);}
  if(options.retainFields)this.readyFieldKey=this.fieldProgramKey;
  if(!options.deferCompletion){if(this.completionSync)gl.deleteSync(this.completionSync);this.completionSync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();}return true;
 }
 drawGeometry(scene,s,phase,options,weights){
  const surfaceMix=s._visibleCloudSurfaceMix||0;
  const gl=this.gl,w=this.width,h=this.height;this.bind(scene);if(!this.shadowPass&&(s.pLiving>0||surfaceMix>0)&&!scene.depth){scene.depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,scene.depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,scene.depth);}gl.depthMask(true);gl.clearDepth(1);gl.clearColor(this.shadowPass?.mode===2?1:0,this.shadowPass?.mode===2?1:0,this.shadowPass?.mode===2?1:0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,this.shadowPass?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);
  let surfaceMergedGrains=false;
  if(surfaceMix>0){
   this.cloudSurface??=new ParticleSurface(this,grainGLSL+wovenGrainGLSL);
   // The surface integrator needs this frame's anchors before sampling
   // bound seeds. Reuse that solve for the overlay and all light passes.
   const overlay=s.pLiving>0&&weights.structure>0;
   if(s.pLiving>0&&!this.reuseGeometry&&!this.shadowPass&&s.pSurfaceBind>0){
    this.living??=new LivingStructures(this,common);
    this.living.programs(s);this.living.sample(s,phase*s.pDirection);
    this.reuseGeometry=true;
    this.bind(scene);gl.viewport(0,0,w,h);
   }
   const projectGrains=this.shadowPass||overlay?null:(opacity,target)=>this.drawGrainLayer({...s,pOpacity:opacity,pLinks:s._cloudGrainLinks},phase,options,target,1-s._cloudSurfaceMix);
   const drewSurface=this.cloudSurface.draw(s,phase*s.pDirection,surfaceMix,options,projectGrains);
   surfaceMergedGrains=drewSurface&&!!projectGrains;
   // A fading free cloud must not punch holes in the independent weave.
   if(overlay&&!this.shadowPass){gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);}
  }
  if(s.pLiving===4){this.veils??=new LayeredVeils(this,common);this.veils.draw({...s,pVeilOpacity:s.pVeilOpacity*weights.structure},phase*s.pDirection,options);}
  else if(s.pLiving>0){this.living??=new LivingStructures(this,common);this.living.draw(s,phase*s.pDirection);}
  if(!this.shadowPass&&((s.pLiving>0&&s.pLiving!==4&&s.pSkin>0)||surfaceMix>0)){
   if(!this.depthCopy){const texture=gl.createTexture(),fbo=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,texture,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('ProfonditÃ  struttura non disponibile');this.depthCopy={texture,fbo};}
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,scene.fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.depthCopy.fbo);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST);this.bind(scene);
   this.occlusion=(s.pLiving>0&&weights.structure>0?s.pSkin*s.pLivingOcclusion:surfaceMix)*(1-s.transparency);
  }
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
  if(visibleTrails(s)){
   const total=Math.round(s.pTrailCount),count=options.preview&&options.quality==='fast'?Math.min(total,Math.max(128,Math.round(8000*this.geometryBudget))):total,segments=Math.round(options.preview&&options.quality==='fast'?Math.min(s.pTrailQuality,Math.max(24,Math.round(96*Math.sqrt(this.geometryBudget)/8)*8)):s.pTrailQuality);
   this.trailGeometry(segments);this.previewTrailCount=count;this.previewCounts.trails=count;
   const setup=p=>{this.settings(p,s,phase*s.pDirection);this.tex(p,'uSeeds',this.seedTexture,2);gl.uniform1i(this.loc(p,'uSegments'),segments);};
   for(let start=0;start<count;start+=1024){const batch=Math.min(1024,count-start);
    if(this.pathProgram){gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);this.bind(this.pathTarget);gl.viewport(0,0,segments+3,batch);gl.bindVertexArray(this.empty);setup(this.pathProgram);gl.uniform1i(this.loc(this.pathProgram,'uBatchStart'),start);gl.drawArrays(gl.TRIANGLES,0,3);this.storeProgram(this.pathProgram);}
    this.bind(scene);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);setup(this.lines);gl.uniform1i(this.loc(this.lines,'uBatchStart'),start);gl.uniform1i(this.loc(this.lines,'uBaked'),this.float?1:0);this.tex(this.lines,'uPaths',this.pathTarget?.texture||this.seedTexture,3);
    // Preview uses a representative subset; compensate coverage so density remains readable.
    this.u(this.lines,'uFiber',s.pTrailPersistence,s.pTrailSoftness,s.pTrailCoherence,Math.pow(trailLightCompensation(s),s.pTrailDensity*.8)*total/count);
    const dots=cloudBody(s)&&!s.pLiving&&!mediumAmount(s)&&s.pCount>0;
    const [size,dye]=hostedGrainSettings(s);
    this.u(this.lines,'uHostSize',...size);this.u(this.lines,'uHostDye',...dye);
    this.u(this.lines,'uTrailDots',dots?(s.sceneGrains??0):0,
     Math.min(256,Math.sqrt(Math.max(0,s.pCount)/total)*4.5),Math.max(.05,s.pSize*2.35));
    gl.bindVertexArray(this.lineVAO);this.opticalDrawState();
    this.u(this.lines,'uTrailFork',-1,s.pTrailForkSpread);
    gl.drawElementsInstanced(gl.TRIANGLES,segments*6,gl.UNSIGNED_SHORT,0,batch);
    if(!this.shadowPass&&picking(gl))probe(gl,()=>gl.drawElementsInstanced(gl.TRIANGLES,segments*6,gl.UNSIGNED_SHORT,0,batch));
    const forks=batch*s.pTrailFork;
    if(forks>0){
     const gcd=(a,b)=>b?gcd(b,a%b):a;
     let stride=Math.max(1,Math.floor(batch*.618));while(gcd(batch,stride)!==1)stride++;
     gl.uniform2i(this.loc(this.lines,'uForkOrder'),batch,stride);this.u(this.lines,'uTrailFork',forks,s.pTrailForkSpread);
     gl.drawElementsInstanced(gl.TRIANGLES,segments*6,gl.UNSIGNED_SHORT,0,Math.ceil(forks));
     if(!this.shadowPass&&picking(gl))probe(gl,()=>gl.drawElementsInstanced(gl.TRIANGLES,segments*6,gl.UNSIGNED_SHORT,0,Math.ceil(forks)));
    }
   }
  }else this.previewTrailCount=0;
  if(s.pLinks>0){this.connections??=new ParticleLinks(this,common);this.connections.draw(s,phase*s.pDirection);}
  if(!surfaceMergedGrains&&visibleGrains(s))this.drawGrainLayer(s,phase,options,scene);
  if(surfaceDecorationActive(s)){
   this.surfaceWeb??=new SurfaceWeb(this,common,trailSampling);
   if(!this.shadowPass)this.webLayer=this.surfaceWeb.bindLayer(w,h);
   this.surfaceWeb.draw(s,phase*s.pDirection,options.beforeRead);
   if(!this.shadowPass)this.bind(scene);
  }
 }
 drawGrainLayer(s,phase,options,scene=null,portion=1){
  const cap=this.shadowPass?storedGrains:previewGrainLimit(options);
  const count=Math.min(Math.round(s.pCount),cap,Math.max(s.pLinks>0?s.pLinkNodes:256,Math.round(s.pCount*this.geometryBudget)));
  const points={...s,pLargeCount:s.pCount>storedGrains?Math.round(s.pLargeCount*count/s.pCount):s.pLargeCount,pOpacity:s.pOpacity*Math.min(16,s.pCount/count)};
  this.previewCounts.points=count;
  const sizes=grainDiameters(s);
  const radiiScale=(1+s.pSizeVar*.85)*Math.pow(2,s.pSizeSpread||0);
  const commonSize=Math.min(1024,Math.max(s.pSize,s.pLargeCount>0?sizes.large:0)*radiiScale);
  const nodeSize=s.pLinks>0&&s.pLinkNodes>0?(sizes.node>0?Math.min(1024,sizes.node*radiiScale):commonSize):0;
  const [amount,length,target,growth]=fiberMaterialUniform(s),extent=amount*(.024+.206*length);
  const size=Math.max(commonSize*(1.+(target===0?extent:0.)),nodeSize*(1.+extent*(1.-growth)))*spatialFieldScale(1,Math.max(0,s.fieldGrainSize||0));
  const haloBlur=s.pReentry>1&&s.pCloudHalo>0?48*Math.min(1,s.pCloudRadius):0;
  const blur=22*Math.max(0,s.pSoftness-1)+haloBlur;
  const scatterStretch=s.pReentry>1&&s.pSoftness>1&&s.pSprite<.5?1+2.9*(s.anisotropy||0):1;
  const quad=Math.hypot(size,blur)*scatterStretch*(this.shadowPass?.height||this.height)/1080>Math.min(64,this.pointSizeLimit);
  this.opticalDrawState();
  const capture=!!scene&&!this.shadowPass&&this.float&&capturesSheet(s);
  const program=this.grainProgram(capture),shifted=program.shifted;
  const gl=this.gl;
  if(capture){
   // Both render paths use the window-sized optical target. The intermediate
   // reconstruction renders its grains to another FBO at the same resolution.
   const screen=this.targets[0];screen.sheetLayer??=this.target(scene.w,scene.h);
   this.bind(scene);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,screen.sheetLayer.texture,0);
   if(!shifted)gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
   this.sheetResolve=screen.sheetLayer.texture;this.sheetPortion=portion;
  }
  if(shifted){
   this.bind(scene);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,null,0);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT2,gl.TEXTURE_2D,scene.texture,0);
   gl.drawBuffers([gl.NONE,capture?gl.COLOR_ATTACHMENT1:gl.NONE,gl.COLOR_ATTACHMENT2]);
  }
  try{
   if(capture)gl.clearBufferfv(gl.COLOR,1,emptySheet);
   this.drawPoints(program,points,phase,quad,Math.min(storedGrains,count),0,0,options.beforeRead);
   if(count>storedGrains)this.drawPoints(this.generatedPoints(),points,phase,quad,count-storedGrains,storedGrains,0,options.beforeRead);
   if(count>0&&!this.shadowPass&&useFoldScatter(s)){
    const samples=Math.min(14336,Math.ceil(count*.17));
    this.drawPoints(this.scatterProgram(),points,phase,true,samples*3,0,count/samples);
   }
  }finally{
   if(shifted){
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT2,gl.TEXTURE_2D,null,0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,scene.texture,0);
   }
   if(capture||shifted)gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
   if(capture){
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,null,0);
   }
  }
 }
 drawPoints(program,s,phase,quad,count,offset,scatterWeight=0,beforeRead){
  const gl=this.gl;this.settings(program,s,phase*s.pDirection);this.u(program,'uPointQuad',quad?1:0);
  this.u(program,'uFoldScatter',scatterWeight);
  this.wovenSettings(program,s);
  this.tex(program,'uScatterSeeds',this.seedTexture,2);
  if(offset)gl.uniform1i(this.loc(program,'uSeedOffset'),offset);
  gl.bindVertexArray(offset?this.empty:quad?this.quadVAO:this.pointVAO);
  this.drawPointInstances(quad,count,program,beforeRead);
 }
 wovenSettings(program,s){
  const woven=s._woven;
  this.u(program,'uWovenGrains',woven?.share||0,woven?.skin||0,woven?.thread||0,(woven?.thread||0)*s.pWeft);
  this.u(program,'uWovenWidth',s.pThreadWidth||0);
  this.u(program,'uWovenGrid',s.pStrands,s.pSkinThickness||0,s.pPores,s.pPoreCount);
 }
 drawPointInstances(quad,count,program,beforeRead){
  const gl=this.gl;
  if(!this.shadowPass&&picking(gl))probe(gl,()=>quad?gl.drawArraysInstanced(gl.TRIANGLES,0,6,count):gl.drawArrays(gl.POINTS,0,count));
  if(quad)gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);else{gl.drawArrays(gl.POINTS,0,count);if(count>1){if(!program.stored)beforeRead?.(gl,program.program);this.storeProgram(program,true);}}
 }
 opticalDrawState(){if(this.shadowPass?.mode===2){const g=this.gl;g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(true);g.disable(g.BLEND);}}
 async drawAccumulated(s,p,w,h,o={}){if(!await this.prepareAsync(s,p,o))return false;this.draw(s,p,w,h,o);const ok=await this.waitForGpu(o);o.progress?.(1);return ok;}
 async drawTiled(...args){return this.drawAccumulated(...args);}
 pollCompletion(){if(!this.completionSync)return true;const gl=this.gl;if(gl.isContextLost()||gl.getSyncParameter(this.completionSync,gl.SYNC_STATUS)!==gl.SIGNALED)return false;gl.deleteSync(this.completionSync);this.completionSync=null;
  if(this.pendingTargets?.size){
   const prev=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
   try{
    for(const fbo of this.pendingTargets){
     gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo);
     if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Buffer grafico non disponibile.');
    }
   }finally{this.pendingTargets.clear();gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,prev);}
  }
  this.completedFrames++;return true;}
 async waitForGpu(o={}){
  const expired=gpuDeadline();let polls=0;
  while(!this.pollCompletion()){
   if(o.cancelled?.())return false;
   if(this.gl.isContextLost()||expired())throw Error('La GPU non risponde.');
   if(polls++<8&&globalThis.scheduler?.yield)await globalThis.scheduler.yield();
   else await new Promise(resolve=>setTimeout(resolve,4));
  }
  return !o.cancelled?.();
 }
 pollGpuTime(){const gl=this.gl,e=this.timerExtension;if(!e)return;const disjoint=gl.getParameter(e.GPU_DISJOINT_EXT);while(this.queries.length&&(disjoint||gl.getQueryParameter(this.queries[0],gl.QUERY_RESULT_AVAILABLE))){const q=this.queries.shift();if(!disjoint){this.gpuMilliseconds=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;this.gpuSample++;}gl.deleteQuery(q);}}
 hardwareInfo(){const gl=this.gl,e=gl.getExtension('WEBGL_debug_renderer_info'),name=gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER);return {name,software:/swiftshader|llvmpipe/i.test(name),timingAvailable:!!this.timerExtension};}
 pixels(){const gl=this.gl,{width,height}=this.canvas,a=new Uint8Array(width*height*4),out=new Uint8Array(a.length),stride=width*4;gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,a);for(let y=0;y<height;y++)out.set(a.subarray(y*stride,(y+1)*stride),(height-y-1)*stride);return out;}
 dispose({loseContext=false}={}){this.releaseFieldPrograms();const gl=this.gl;if(this.completionSync)gl.deleteSync(this.completionSync);for(const q of this.queries)gl.deleteQuery(q);this.living?.dispose();this.cloudSurface?.dispose();this.veils?.dispose();this.surfaceWeb?.dispose();this.connections?.dispose();this.guides.dispose();this.shapeProfiles?.dispose();this.optics?.dispose();this.volume?.dispose();this.medium?.dispose();this.releaseSurface();if(this.buffer)gl.deleteBuffer(this.buffer);if(this.storeBuffer)gl.deleteBuffer(this.storeBuffer);for(const v of this.storeArrays?.values()||[])gl.deleteVertexArray(v);if(this.lineIndices)gl.deleteBuffer(this.lineIndices);if(this.seedTexture)gl.deleteTexture(this.seedTexture);if(this.pathTarget){gl.deleteTexture(this.pathTarget.texture);gl.deleteFramebuffer(this.pathTarget.fbo);}for(const p of [this.traceProgram,this.points,this.scatterPoints,this.proceduralPoints,this.lines,this.pathProgram,this.blur,this.compose])if(p)gl.deleteProgram(p.program);for(const v of [this.pointVAO,this.quadVAO,this.lineVAO,this.empty])if(v)gl.deleteVertexArray(v);gl.bindVertexArray(null);if(loseContext)this.recoveryExtension?.loseContext();}
}
