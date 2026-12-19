import {GrowthPass,SiteStream,Attachments} from './growth-pass.js?v=8ebd98b0900c';
import {growing,emitters,followsStructure,structureVolume} from './growth-model.js?v=8ebd98b0900c';
import {strandSitesGLSL,strandSites} from './hosted-grains.js?v=8ebd98b0900c';
import {probe,picking} from './scene-pick.js?v=8ebd98b0900c';
import {bodyFieldGLSL,bindBodyField} from './body-samples.js?v=8ebd98b0900c';
import {livingAttachmentGLSL,livingOcclusionGLSL} from './living-composition.js?v=8ebd98b0900c';
import {plantMedium,surfaceWebAnchorCount,surfaceWebGraph,surfaceWebWeights,usesBotanicalWeb,usesCloudFilaments,cloudFilamentsMayAppear,trailTips} from './surface-web-model.js?v=8ebd98b0900c';
import {grainSizingGLSL} from './particle-field.js?v=8ebd98b0900c';
import {BotanicalPass} from './botanical-renderer.js?v=8ebd98b0900c';
import {botanicalActive} from './botanical-model.js?v=8ebd98b0900c';
import {BotanicalWebAnchors} from './botanical-web-anchors.js?v=8ebd98b0900c';
import {AnchoredFilaments} from './anchored-filaments.js?v=8ebd98b0900c';
import {BOTANICAL_SPACE_GLSL,BOTANICAL_SECTION_GLSL,BOTANICAL_TANGENT_GLSL,bindBotanicalSpace,botanicalRootCount} from './botanical-space.js?v=8ebd98b0900c';

// Three fibres meet on one actual surface patch. Sampling the same stable
// anchor IDs for membranes, stalks and fruit keeps the junctions sewn in motion.
const capture=(common,trail='')=>`#version 300 es
precision highp float;precision highp int;
${common}
${livingAttachmentGLSL}
${grainSizingGLSL}
${trail}
layout(location=0) in vec4 aSeed;layout(location=1) in vec4 aVeil;
uniform int uRest,uWebSource;
uniform bool uCloudFilamentAnchors;
out vec4 point;out vec4 pigment;
void main(){
 vec3 p;
 ${trail?`if(uWebSource==3){
  // Select a real point on the very same sampled curve, not a second cloud.
  vec4 pathSeed=fiberSeed(seedAt(gl_VertexID%max(1,uBatchStart)));
  int j=int(floor(fract(float(gl_VertexID)*.618034)*float(uSegments+1)));
  p=trailPosition(j,pathSeed);
 }else`:''}
 if(uWebSource==2)p=dynamicsForward(aVeil.xyz);
 else p=attachedPosition(aSeed,uPhase);
 bool valid=uWebSource==2?aVeil.w>=0.:p.z> -100.;
 if(uRest==1){
  if(uWebSource>0)p=vec3(.67*cos(TAU*aSeed.x),aSeed.y*1.8,.67*sin(TAU*aSeed.x)+max(0.,aVeil.w)*3.);
  else p=restPoint(aSeed)*vec3(uForm.xy,uForm.z*uForm.w);
 }
 float radius=0.;
 if(uCloudFilamentAnchors&&valid&&uWebSource==0){
  float projection=mix(2.6/max(2.,7.5-p.z),min(uResolution.x,uResolution.y)/(1.7*uResolution.y),uStudioPerspective);
  radius=grainDiameter(aSeed,gl_VertexID,p)/(1080.*max(.0001,projection));
 }
 point=vec4(p,valid?1.+radius:0.);pigment=vec4(particlePigment(aSeed,p,false),aSeed.w);
 gl_Position=vec4(0.,0.,0.,1.);
}`;
// Project only samples that enter the supporting body. The net may bridge
// empty space (including a hole) and its stitches keep their authored lift.
const supportField=bodyFieldGLSL+`
uniform float uWebContact;
vec3 webLocal(vec3 world){
 vec3 q=(dynamicsInverse(world)-vec3(uFrame.yz,0.))/uFrame.x;
 q.xy=rot(uRotation.z)*q.xy;q.xz=rot(uRotation.y)*q.xz;q.yz=rot(uRotation.x)*q.yz;
 return q/vec3(uForm.xy,max(.06,uForm.z*uForm.w));
}
`;
const contactVertex=`
vec3 outsideSupport(vec3 world){
 if(uWebContact==0.)return world;
 vec3 q=webLocal(world);
 // Unchanged arches avoid any projection work beyond this first lookup.
 float d=distanceAt(q);
 if(d>=0.)return world;
 if(uPrimitive>.5&&uCavity<=0.){
  // For convex primitives, a ray from the centre gives a continuous path
  // around a sharp edge. Nearest-face projection would jump between faces.
  vec3 outward=normalize(q+vec3(.000001));
  q+=outward*(.002-d)/max(.04,dot(baseFormGradient(q),outward));
 }else{
  float h=clamp(length(uMax-uMin)/max(12.,uAtlas.x)*.18,.001,.015);
  vec2 e=vec2(h,0.);
  for(int step=0;step<4;step++){
   vec3 gradient=vec3(distanceAt(q+e.xyy)-distanceAt(q-e.xyy),
                      distanceAt(q+e.yxy)-distanceAt(q-e.yxy),
                      distanceAt(q+e.yyx)-distanceAt(q-e.yyx))/(2.*h);
   float length2=dot(gradient,gradient);
   if(length2<.0001)break;
   q+=gradient*min(.32/sqrt(length2),(.002-d)/length2);
   d=distanceAt(q);if(d>=-.0002)break;
  }
 }
 return dynamicsForward(studioTransform(q));
}
`;
const vertex=(common,body)=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
${common}
${body?supportField+contactVertex:'vec3 outsideSupport(vec3 p){return p;}'}
layout(location=0) in vec4 aIds;layout(location=1) in vec3 aCoord;
${BOTANICAL_TANGENT_GLSL}
out vec4 sitePose,sitePigment;
uniform sampler2D uAnchors;uniform vec4 uNet,uYarn,uStalk,uBranch,uBend,uGerm;
uniform bool uPlantWeb;
uniform vec3 uRear;uniform float uSceneTime,uVeilCamera,uBranching;uniform int uDrawKind;
out vec3 vPosition,vDye,vNormal,vBary,vSiteCoord;out vec2 vBall;out float vSeed,vCoverage,vGrowth,vPixel,vRadius;
// Apply the same orientation as each geometry source to its growth directions.
vec3 webAxis(vec3 v){
 if(uVeilCamera>=0.||uStudioPerspective>.5){
  v.yz=rot(-uRotation.x)*v.yz;
  v.xz=rot(uVeilCamera>=0.?uRotation.y:-uRotation.y)*v.xz;
  v.xy=rot(-uRotation.z)*v.xy;
 }else{
  v.xy=rot(uRotation.z)*v.xy;v.yz=rot(uRotation.x)*v.yz;v.xz=rot(uRotation.y)*v.xz;
 }
 return v;
}
struct Anchor{vec3 p;vec3 dye;vec3 outward;vec3 tip;vec3 side;float seed;float radius;float growth;float valid;};
Anchor sampleAnchor(float index,mat3 axes){
 int x=int(index)*2;vec4 location=texelFetch(uAnchors,ivec2(x,0),0),colour=texelFetch(uAnchors,ivec2(x+1,0),0);
 Anchor a;a.p=location.xyz;a.seed=uPlantWeb?fract(sin(index*127.1+13.2)*43758.5453):colour.w;a.dye=colour.rgb;a.valid=location.w;
 if(uSpatialAmounts.w!=0.)a.dye=spatialFieldColor(a.dye,particleSpatialMask(a.p));
 vec3 origin=vec3(uFrame.yz,0.);
 a.outward=uPlantWeb?botanicalAnchorTangent(colour.w):normalize(a.p-origin+vec3(.00001));
 float order=clamp(.5+.43*dot(a.outward,axes[1])+.14*(a.seed-.5),0.,1.);
 float lag=uGerm.z*(order-uGerm.y);
 a.growth=clamp(uStalk.x*(1.-lag),0.,1.);
 vec3 reference=abs(dot(a.outward,axes[1]))<.93?axes[1]:axes[0];
 vec3 sideways=normalize(cross(a.outward,reference)),crosswise=cross(a.outward,sideways);
 // Fan each tip along its own tangent, not farther along the same stalk.
 a.side=cos(TAU*a.seed)*sideways+sin(TAU*a.seed)*crosswise;
 float sway=uBend.y*sin(uSceneTime+index*2.39996);
 float rear=smoothstep(.1,.9,-dot(a.outward,axes[2]));
 float reach=a.growth*uStalk.y*uFrame.x;
 a.radius=uNet.w*uFrame.x*uStalk.z*(.65+.35*sqrt(uNet.y))*mix(1.,.45+1.1*a.seed,uYarn.z)*mix(1.,.35+1.25*order,uBranch.w);
 float fan=(uGerm.x-1.)*1.16;
 a.tip=a.p+a.outward*a.radius*.40*(uNet.y+.28*uNet.x)+reach*(
   .25*(a.outward*cos(fan)+a.side*sin(fan))+a.side*(.13*uBend.w+.10*sway)
   +crosswise*.11*uBend.x+rear*.20*(axes[0]*uRear.x+axes[1]*uRear.y));
 return a;
}
vec4 webProject(vec3 p){vec4 clip=project(p);if(uVeilCamera>=0.&&uVolumeDolly<=0.)clip.xy=mix(p.xy*min(uResolution.x,uResolution.y)/uResolution/1.7,clip.xy,uVeilCamera);return clip;}
void main(){
 sitePose=vec4(0.);sitePigment=vec4(0.);
 float presence=aIds.w<0.?1.:clamp(3.*(uBranching-aIds.w),0.,1.);
 if(presence<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 mat3 axes=mat3(webAxis(vec3(1,0,0)),webAxis(vec3(0,1,0)),webAxis(vec3(0,0,1)));
 Anchor a=sampleAnchor(aIds.x,axes),b=sampleAnchor(aIds.y,axes),c=sampleAnchor(aIds.z,axes);
 float scale=uFrame.x;vBall=vec2(0.);vBary=aCoord;vSiteCoord=aCoord;vNormal=a.outward;vDye=a.dye;vSeed=a.seed;vGrowth=a.growth;vCoverage=1.;vPixel=1.;vRadius=a.radius;
 if(min(a.valid,min(b.valid,c.valid))<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(uDrawKind==1){
  float open=a.growth*uStalk.w,extent=fiberGrainExtent()*fiberGrowthWeight(a.growth);
  vec2 spread=vec2(1.+.47*open*uGerm.w,1.-.24*open);
  vec2 axis=normalize(a.outward.xy+vec2(.00001)),lateral=vec2(axis.y,-axis.x);
  float r=a.radius*(1.+extent);vec2 uv=aCoord.xy*(1.+extent);
  vBall=uv.x*lateral+uv.y*axis;
  sitePose=vec4(a.tip,1.+max(.004,a.radius));sitePigment=vec4(a.dye,a.seed);
  vPosition=a.tip;vPosition.xy+=a.radius*(uv.x*lateral*spread.x+uv.y*axis*spread.y);
  float px=abs(clipNdc(webProject(a.tip+vec3(r,0,0))).x-clipNdc(webProject(a.tip)).x)*uResolution.x*.5;
  vPixel=1./max(.5,px);vCoverage=uNet.y;gl_Position=webProject(vPosition);return;
 }
 float t=aCoord.x;
 if(uDrawKind>=2){
  bool stalk=uDrawKind==3;vec3 from=stalk?a.p:a.tip,to=stalk?a.tip:b.tip;
  vec3 axis=to-from;vec3 outward=normalize(a.outward+(stalk?a.outward:b.outward)+vec3(.00001));
  vec3 slopeAxis=normalize(cross(axis,outward)+vec3(.00001));
  float len=length(axis);
  float bridge=stalk?0.:.035+.12*(1.-uYarn.w)+.16*uBend.x+.065*uBend.y*sin(uSceneTime+a.seed*TAU);
  vec3 bend=(outward*bridge+slopeAxis*uRear.z*.22)*len;
  vPosition=mix(from,to,t)+bend*4.*t*(1.-t);
  vec3 tangent=axis+bend*4.*(1.-2.*t);
  if(stalk){
   // Independent basal and distal bends with stationary attachment points.
   float q=1.-t;
   vPosition+=a.side*len*3.*t*q*(q*uBend.z-t*uBend.w);
   tangent+=a.side*len*3.*(q*(1.-3.*t)*uBend.z+t*(3.*t-2.)*uBend.w);
  }
  if(t>0.&&t<1.)vPosition=outsideSupport(vPosition);
  vec4 clip=webProject(vPosition);vec2 screen=(clipNdc(webProject(vPosition+tangent*.01))-clipNdc(clip))*uResolution;
  vec2 normal=normalize(vec2(-screen.y,screen.x)+vec2(.000001));
  float width=uNet.w*scale*(stalk?.45:.10)*(.35+1.75*uYarn.y)*abs(clipNdc(webProject(vPosition+vec3(1,0,0))).x-clipNdc(clip).x)*uResolution.x;
  if(!stalk)width*=1.-.78*uBranch.x;
  clip.xy+=normal*aCoord.y*max(1.15,width)*clip.w/uResolution;
  vBall.y=aCoord.y;vPixel=max(1.,width);vNormal=outward;vBary=tangent;
  vDye=mix(a.dye,stalk?a.dye:b.dye,t);
  sitePose=vec4(vPosition,1.+max(.002,uFrame.x*.022*presence));sitePigment=vec4(vDye,a.seed);
  vCoverage=presence*(stalk?a.growth*uNet.y:uNet.x*(1.-.82*uBranch.x))*min(1.,width);gl_Position=clip;return;
 }
 vec3 weights=aCoord,normal=cross(b.tip-a.tip,c.tip-a.tip);
 vNormal=normalize(normal+vec3(.00001));
 vec3 outward=normalize(a.outward*weights.x+b.outward*weights.y+c.outward*weights.z+vec3(.00001));
 float span=min(length(b.tip-a.tip),min(length(c.tip-b.tip),length(a.tip-c.tip)));
 float pocket=27.*weights.x*weights.y*weights.z;
 vPosition=a.tip*weights.x+b.tip*weights.y+c.tip*weights.z;
 // Lift the chord of a convex surface back outside its body. The open
 // centre bows under its load while the three attachment points stay fixed.
 float sag=(.21+.16*uBend.x-.09*uYarn.w+.09*uBend.y*sin(uSceneTime+a.seed*TAU));
 vPosition+=outward*span*sag*(1.-dot(weights,weights));
 vPosition+=normalize(cross(b.tip-a.tip,outward)+vec3(.00001))*span*.25*uRear.z*pocket;
 if(max(weights.x,max(weights.y,weights.z))<1.)vPosition=outsideSupport(vPosition);
 sitePose=vec4(vPosition,1.+max(.002,uFrame.x*.018*presence));sitePigment=vec4(vDye,a.seed);
 vDye=a.dye*weights.x+b.dye*weights.y+c.dye*weights.z;vSeed=fract(a.seed+b.seed*.43+c.seed*.27);
 vCoverage=presence*(1.-uBranch.x)*(1.-.18*pocket);gl_Position=webProject(vPosition);
}`;
const fragment=(common,body)=>`#version 300 es
precision highp float;precision highp int;
${common}
${livingOcclusionGLSL}
${body?supportField:''}
${BOTANICAL_SPACE_GLSL}
${BOTANICAL_SECTION_GLSL}
uniform bool uPlantWeb;
uniform int uDrawKind;uniform vec4 uNet,uYarn,uStalk,uBranch,uGerm;
${strandSitesGLSL}
in vec3 vPosition,vDye,vNormal,vBary,vSiteCoord;in vec2 vBall;in float vSeed,vCoverage,vGrowth,vPixel,vRadius;uniform bool uStudioPick;out vec4 color;
float filament(float phase,float width){
 float aa=max(.001,fwidth(phase));float d=abs(fract(phase+.5)-.5);
 return mix(1.-smoothstep(max(0.,width-aa*.65),width+aa*.65,d),min(.88,2.*width),smoothstep(.2,.8,aa));
}
// A fibre follows a line of constant phase across the triangular membrane.
// Lift that direction into the deformed patch so the sheen follows its warp.
vec3 yarnDirection(vec3 dx,vec3 dy,float phase){
 vec3 along=dx*dFdy(phase)-dy*dFdx(phase);
 return along*inversesqrt(max(1.e-24,dot(along,along)));
}
void main(){
 float alpha=vCoverage;vec3 n=normalize(vNormal),light;float depth=vPosition.z;
 bool clipped=alpha<=0.||dynamicsBarrier(vPosition)>.0001;
 // The rasterizer interpolates between projected vertices. Clip residual
 // crossings at sharp creases, including interior walls of cut-out solids.
 ${body?'if(!clipped&&uWebContact>.5&&uDrawKind!=1)clipped=distanceAt(webLocal(vPosition))<-.004;':''}
 // Keep neighbouring membrane samples alive for the derivatives of the
 // yarn phases, including when a cut or a supporting body clips an edge.
 if(uDrawKind!=0&&clipped)discard;
 if(uDrawKind==1){
  float radius=length(vBall),extent=fiberGrainExtent()*fiberGrowthWeight(vGrowth);
  float z=sqrt(max(.0001,1.-min(1.,radius*radius)));
  vec3 outer=vec3(vBall,z),cutCentre=n*.60;
  float opening=vGrowth*uStalk.w,innerRadius=.23+.65*opening,pit=0.;
  n=normalize(outer);
  if(opening>.001&&length(outer-cutCentre)<innerRadius){
   vec2 ray=vBall-cutCentre.xy;z=cutCentre.z-sqrt(max(0.,innerRadius*innerRadius-dot(ray,ray)));
   if(z< -outer.z)discard;
   n=normalize(cutCentre-vec3(vBall,z));pit=clamp((outer.z-z)/max(.001,innerRadius),0.,1.);
  }
  depth+=z*vRadius;
  vec3 coord=fiberGrainLocal(n)+vec3(2.7,4.1,1.3)*vSeed;
  float signal=extent>0.?fiberThreads(coord,vPixel):0.;
  alpha*=fiberEdgeOpacity(radius,extent,signal,max(vPixel*.64,.001));
  light=shadeNoduleSample(vDye,vec3(vPosition.xy,depth),n,signal,vGrowth);
  light*=1.-pit*.68;
  // Light intercepted by the wall reaches its shadowed side and the inner
  // lip. Re-evaluating the whole material here would also amplify emission.
  if(uBranch.z>0.&&uFinish.y>0.){
   vec3 position=vec3(vPosition.xy,depth),transport=vec3(0.);
   for(int i=0;i<uLightCount;i++){
    vec3 offset=uLights[i].xyz-position;float d2=max(.01,dot(offset,offset));
    vec3 incident=offset*inversesqrt(d2);
    float exposure=clamp(.55+.45*dot(vNormal,incident),0.,1.);
    float through=.22+.78*max(0.,-dot(n,incident));
    transport+=uLightColors[i]*uLights[i].w*lightWindow(i,offset)/(1.+d2*.045)*opticalVisibility(position,i)*exposure*through;
   }
   light+=vDye*transport*uFinish.y*uFinish.z*uBranch.z*(.13+.75*opening*pit)*(.28+.72*(1.-z));
  }
 }else if(uDrawKind>=2){
  alpha*=1.-smoothstep(.12,1.,abs(vBall.y));
  light=shadeFibre(vDye,vPosition,n,vBary);
 }else{
  float f=3.2+uYarn.x*4.;vec2 uv=vBary.xy;
  vec2 warp=vec2(sin(4.7*uv.y+6.28*vSeed),sin(6.3*uv.x+3.2*vSeed))*(.07+.19*uYarn.z);
  vec2 q=uv+warp;float bundle=filament((q.x+.34*q.y)*f,.045+.039*uYarn.y);
  float weft=filament((q.y-.62*q.x)*f*(1.-.30*uBranch.y),.035+.024*uYarn.y);
  float freePhase=(q.x+.42*q.y)*f*3.+.49*sin(f*q.y*2.);
  float fine=filament(freePhase,.042),membraneFine=fine,membranePhase=freePhase;
  if(uNet.z>0.&&(uBranch.y>0.||uYarn.y!=.32)){
   // Lines of constant barycentric Y run along the bridge from A to C.
   // Gather the aligned strands into wider visible bundles while retaining
   // the sub-pixel average of each filament. The film itself stays intact.
   float along=(uv.y+.12*warp.y)*f;
   float alignedPhase=along*3.+.12*sin(f*q.x*2.);
   float width=.042+(uYarn.y-.32)*.12;
   float concentration=mix(1.,1.+.58*cos(6.283185*along),uBranch.y);
   membranePhase=mix(freePhase,alignedPhase,uBranch.y);
   membraneFine=concentration*filament(membranePhase,width);
  }
  float tension=clamp(1.6*min(vBary.x,min(vBary.y,vBary.z)),0.,1.);
  float gather=mix(1.,.35+.65*smoothstep(.25,.94,sin(19.*q.x+6.*q.y+3.9*vSeed)*.5+.5),tension);
  float depth=gather*(uNet.x*(.64*bundle+.55*weft*(1.-.80*uBranch.y)+.32*fine)+uNet.z*(.11+.25*membraneFine));
  alpha*=1.-exp(-depth);if(n.z<0.)n=-n;
  vec3 direction=vec3(0.);
  if(uFiberLight.x>0.){
   vec3 dx=dFdx(vPosition),dy=dFdy(vPosition);
   vec3 warpDir=yarnDirection(dx,dy,q.x+.34*q.y);
   vec3 weftDir=yarnDirection(dx,dy,q.y-.62*q.x);
   vec3 fineDir=yarnDirection(dx,dy,membranePhase);
   // The axis is unoriented. Put opposing axes in the same hemisphere
   // before blending by their visible coverage at each crossing.
   if(dot(warpDir,weftDir)<0.)weftDir=-weftDir;
   if(dot(warpDir,fineDir)<0.)fineDir=-fineDir;
   direction=uNet.x*(.64*bundle*warpDir+.55*weft*(1.-.80*uBranch.y)*weftDir)
            +(uNet.x*.32*fine+uNet.z*(.11+.25*membraneFine))*fineDir;
  }
  if(clipped)discard;
  light=shadeFibre(vDye,vPosition,n,direction);
 }
 if(uStrandSites.x>0.){
  if(uDrawKind>=2)alpha*=yarnSites(vSiteCoord.x,vSeed,light);
  else{
   vec3 at=(uDrawKind==1?fiberGrainLocal(n)*.15:vSiteCoord)*uStrandSites.y+vec3(19.2,5.1,14.7)*vSeed;
   vec3 site;float edge;
   alpha*=hostRelief(at,uStrandSites.z*1.6,length(fwidth(at)),uStrandSites.x,light,site,edge);
  }
 }
 if(uGeometryEnabled.y>0.){
  vec3 hit=vec3(vPosition.xy,depth);
  if(uPlantWeb)alpha*=botanicalSectionOpacity(plantLocal(hit));
  else{
   vec3 q=(hit-vec3(uFrame.yz,0.))/max(.001,uFrame.x);
   if(uStudioPerspective>.5){
    q.xy=rot(uRotation.z)*q.xy;q.xz=rot(uRotation.y)*q.xz;q.yz=rot(uRotation.x)*q.yz;
   }else{
    q.xz=rot(-uRotation.y)*q.xz;q.yz=rot(-uRotation.x)*q.yz;q.xy=rot(-uRotation.z)*q.xy;
   }
   alpha*=botanicalSectionOpacity(q/plantAxes());
  }
 }
 alpha=clamp(alpha*livingVisibility(depth)*uFinish.z,0.,.995);if(alpha<.001)discard;
 if(uStudioPick){color=vec4(vPosition.xy,depth,uDrawKind==0?7.:uDrawKind==1?8.:9.);return;}
 color=vec4(light*alpha,alpha);
}`;

const emptyFragment='#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}';
function patchCoordinates(){
 const triangles=[],n=4;
 const put=(x,y)=>triangles.push(x/n,y/n,1-(x+y)/n);
 for(let x=0;x<n;x++)for(let y=0;y<n-x;y++){
  put(x,y);put(x+1,y);put(x,y+1);
  if(x+y+2<=n){put(x+1,y);put(x+1,y+1);put(x,y+1);}
 }
 return triangles;
}
const ribbon=[];
for(let i=0;i<5;i++){const a=i/5,b=(i+1)/5;ribbon.push(a,-1,0,b,-1,0,b,1,0,a,-1,0,b,1,0,a,1,0);}
const quad=[-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0];
const graphKeys=['seed','baseForm','pLiving','pFamily','pTarget','pMorph','pOpening','pThickness','pFill','pClumps','pGrainSpacing','pGroupSpacing','pVeilLayers','volume','stretchX','stretchY','stretchZ'];
const plantSupportKeys=[...graphKeys,'pLobeDepth','pOrganic','pWarp','pSymmetry','pOuter','pRandom'];
// Build neighbourhoods in the authored rest pose. During playback the same
// material anchors follow the sampled pose without reconnecting each frame.
const plantPoseKeys=['botSpread','structWeaveReach','stretchX','stretchY','stretchZ','volume','stemBend',
 'botStemLength','botStemDirection','botStemAzimuth','botStemVariation',
 'botBranchLength','botBranchBend','botBranchDirection','botBranchAzimuth','botBranchVariation'];

export class SurfaceWeb{
 constructor(owner,common,trail,linkOwner=null){
  this.trail=trail;
  this.owner=owner;this.gl=owner.gl;
  // A parked field can link against its future variant without binding
  // buffers. The real owner takes over when that field is mounted.
  const compiler=linkOwner||owner;
  this.capture=compiler.program(capture(common),emptyFragment,['point','pigment']);
  this.bodyProjection=!!compiler.featureVariant?.body;
  this.common=common;this.key='';
  if(!linkOwner)this.prepareGeometry();
 }
 prepareGeometry(){
  const gl=this.gl;
  this.feedback=gl.createTransformFeedback();this.positions=gl.createBuffer();
  this.texture=gl.createTexture();this.captureVAO=gl.createVertexArray();this.veilBuffer=gl.createBuffer();
  this.meshes=[patchCoordinates(),quad,ribbon].map(coords=>{
   const vao=gl.createVertexArray(),buffer=gl.createBuffer(),instances=gl.createBuffer();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(0,1);
   return {vao,buffer,instances,vertices:coords.length/3,count:0};
  });
  this.stems={...this.meshes[2],vao:gl.createVertexArray()};
  gl.bindVertexArray(this.stems.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.stems.buffer);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.meshes[1].instances);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(0,1);gl.bindVertexArray(null);
 }
 linkWeb(s,compiler=this.owner){
  if(!surfaceWebWeights(s).some(value=>value>0))return false;
  this.render??=compiler.program(vertex(this.common,this.bodyProjection),fragment(this.common,this.bodyProjection),['sitePose','sitePigment'],true);
  return true;
 }
 programs(s,options){
  if(!this.meshes)this.prepareGeometry();
  const required=[];
  const web=this.linkWeb(s),onPlant=usesBotanicalWeb(s);
  const plantFilaments=onPlant&&(s.filLength>0||s.motions?.filLength?.enabled);
  const cloudFilaments=cloudFilamentsMayAppear(s);
  if(web){
   required.push(this.render);
   if(!onPlant)required.push(this.capture);
  }
  if(followsStructure(s))required.push(this.capture);
  if(emitters(s)){
   this.children??=new Attachments(this.owner,this.common);
   required.push(this.children.program,this.children.probe);
  }
  if(onPlant&&(web||plantFilaments||plantMedium(s))||botanicalActive(s)&&followsStructure(s)){
   this.plantAnchors??=new BotanicalWebAnchors(this.owner,this.common);
   required.push(this.plantAnchors.program);
  }
  if(plantFilaments||cloudFilaments){
   this.filaments??=new AnchoredFilaments(this.owner,this.common);
   required.push(this.filaments.program);
   if(cloudFilaments&&!trailTips(s)&&!web)required.push(this.capture);
  }
  // With only trails visible the host of a derived volume or an emitter
  // is the trail tip, even on a deck without any attached filaments.
  if((cloudFilaments||followsStructure(s))&&trailTips(s)){
   this.pathCapture??=this.owner.program(capture(this.common,this.trail),emptyFragment,['point','pigment']);
   required.push(this.pathCapture);
  }
  if(growing(s)){
   this.garden??=new GrowthPass(this.owner,this.common);
   required.push(this.capture,this.garden.program);
  }else if(this.garden&&options&&!options.retainFields){
   // A live deck alternates the incoming web and the outgoing garden on
   // this same field set. Keep its one growth pass until the set retires.
   // Otherwise every poll deletes the only linked stand-in (or the next
   // garden while it is still linking in the reverse direction).
   this.garden.dispose();this.garden=null;
  }
  if(botanicalActive(s)){
   this.botanical??=new BotanicalPass(this.owner,this.common);
   required.push(this.botanical.program);
   if(this.botanical.resolve)required.push(this.botanical.resolve);
   if((s.botAttach??1)>0)required.push(this.capture);
  }
  return required;
 }
 bindLayer(w,h){
  const gl=this.gl,o=this.owner;
  if(!this.layer||this.layer.w!==w||this.layer.h!==h){
   this.releaseLayer();this.layer=o.target(w,h);
   this.layer.depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,this.layer.depth);
   gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.layer.depth);
  }
  o.bind(this.layer);gl.depthMask(true);gl.clearDepth(1.);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.depthMask(false);
  return this.layer.texture;
 }
 releaseLayer(){
  this.botanical?.releaseLayer();
  if(!this.layer)return;const gl=this.gl;this.owner.pendingTargets?.delete(this.layer.fbo);gl.deleteRenderbuffer(this.layer.depth);gl.deleteTexture(this.layer.texture);gl.deleteFramebuffer(this.layer.fbo);this.layer=null;
 }
 resize(s,n){
  const gl=this.gl,o=this.owner;
  if(n!==this.capacity){
   gl.bindBuffer(gl.ARRAY_BUFFER,this.positions);gl.bufferData(gl.ARRAY_BUFFER,n*32,gl.DYNAMIC_COPY);
   gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,n*2,1,0,gl.RGBA,gl.FLOAT,null);
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
   this.veilData=new Float32Array(n*4);this.capacity=n;
  }
  gl.bindVertexArray(this.captureVAO);gl.bindBuffer(gl.ARRAY_BUFFER,o.buffer);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
  const mesh=s.pLiving===4?o.veils?.mesh:null;
  if(mesh){
   for(let i=0;i<n;i++){
    const x=Math.round(o.random[i*4]*mesh.columns),y=Math.round(o.random[i*4+1]*mesh.rows),layer=Math.min(mesh.layers-1,Math.floor(o.random[i*4+2]*mesh.layers));
    const id=(layer*(mesh.rows+1)+y)*(mesh.columns+1)+x,at=id*9;
    this.veilData.set(mesh.vertices.subarray(at,at+3),i*4);this.veilData[i*4+3]=mesh.valid&&Math.abs(mesh.valid[id])<.01?-1:layer;
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,this.veilBuffer);gl.bufferData(gl.ARRAY_BUFFER,this.veilData,gl.DYNAMIC_DRAW);
   gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0);
  }else{gl.disableVertexAttribArray(1);gl.vertexAttrib4f(1,0,0,0,0);}
  gl.bindVertexArray(null);
 }
 sample(s,phase,rest,cloudFilaments=false,reference=rest,beforeRead){
  if(rest&&beforeRead?.captured?.has(this.positions))return beforeRead.captured.get(this.positions);
  const path=cloudFilaments&&trailTips(s);
  if(path&&!this.pathCapture)this.programs(s);
  const gl=this.gl,o=this.owner,p=path?this.pathCapture:this.capture,layer=o.studioLayer,attachment=(reference&&layer?.webRestAttachment)||layer?.webAttachment;
  // Grain fill may reach the centre of the body. The jacket has its own
  // surface-only sample texture; never mutate or redistribute the grains.
  if(attachment)o.studioLayer={...layer,attachment};
  try{o.settings(p,s,phase);}finally{o.studioLayer=layer;}
  if(attachment)o.u(p,'uStudioBody',attachment.kind,s.grainDispersal||0,0,s.pCloudCore||0);
  if(s.pLiving>0&&s.pLiving!==4&&o.living?.texture)o.u(p,'uSurfaceBind',1);
  gl.uniform1i(o.loc(p,'uRest'),rest?1:0);gl.uniform1i(o.loc(p,'uWebSource'),path?3:s.pLiving===4?2:s.pLiving>0?1:0);
  if(path){
   o.tex(p,'uSeeds',o.seedTexture,2);
   gl.uniform1i(o.loc(p,'uBatchStart'),Math.max(1,Math.round(s.pTrailCount)));
   gl.uniform1i(o.loc(p,'uSegments'),Math.max(1,Math.round(s.pTrailQuality)));
  }
  gl.uniform1i(o.loc(p,'uCloudFilamentAnchors'),cloudFilaments?1:0);
  gl.bindVertexArray(this.captureVAO);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,this.feedback);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,this.positions);gl.enable(gl.RASTERIZER_DISCARD);
  gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,this.capacity);gl.endTransformFeedback();
  gl.disable(gl.RASTERIZER_DISCARD);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);gl.bindVertexArray(null);
  if(rest){
   // During off-air preparation, yield the first transform feedback to
   // the mixer before synchronously reading the neighbourhood positions.
   const buffer=this.positions,read=()=>{
    const data=new Float32Array(this.capacity*8);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    try{gl.getBufferSubData(gl.ARRAY_BUFFER,0,data);}finally{gl.bindBuffer(gl.ARRAY_BUFFER,null);}
    return data;
   };
   beforeRead?.(gl,buffer,()=>beforeRead.captured.set(buffer,read()));
   return read();
  }
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,this.positions);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,this.capacity*2,1,gl.RGBA,gl.FLOAT,0);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
 }
 uploadGraph(key,coords,count,pitch,connect){
  const gl=this.gl,graph=surfaceWebGraph(coords,count,pitch,connect);
  [graph.faces,graph.points,graph.edges].forEach((ids,i)=>{
   gl.bindBuffer(gl.ARRAY_BUFFER,this.meshes[i].instances);
   gl.bufferData(gl.ARRAY_BUFFER,ids,gl.STATIC_DRAW);
   this.meshes[i].count=ids.length/4;
  });
  this.stems.count=this.meshes[1].count;
  this.key=key;
 }
 botanicalRoots(s,phase,reference=false){
  const count=botanicalRootCount(this.owner,s);
  if(!count)return this.owner.seedTexture;
  this.resize(s,count);
  this.sample(s,phase,false,false,reference);
  return this.texture;
 }
 botanicalAnchors(s,phase,count,pitch,connect,roots,beforeRead){
  const shoots=Math.max(1,Math.min(12,Math.round(s.botShoots??1)));
  const o=this.owner,base=o.webRestSource||s,attach=base.botAttach??1;
  const depth=base.motions?.botBranchDepth?.enabled?3:base.botBranchDepth;
  this.plantAnchors.configure(this.botanical.graph,s.seed,shoots,count,depth);
  const reference=o.studioLayer?.webRestAttachment||o.studioLayer?.webAttachment;
  const rootCount=botanicalRootCount(o,base);
  const support=attach>0?[rootCount,o.liveWeb?reference?.kind:reference?.key||reference?.kind||'cloud',...plantSupportKeys.map(k=>base[k])]:null;
  const key=JSON.stringify(['botanical',this.plantAnchors.key,pitch,connect,attach,support,...plantPoseKeys.map(k=>base[k])]);
  if(this.key!==key){
   // Select neighbours in a mature rest pose. Growth, wind and moving roots
   // subsequently move those material points without reconnecting the net.
   const rest={...s,...base,botShoots:shoots,botBranchDepth:depth,botAttach:rootCount?attach:0,filWind:0,
    botBranching:1,botBloom:1,botLeaves:1,botBloomDelay:0,flowWarpAmount:0,_undeformedSource:true,_dynamics:null,bodyForces:[],forcePoints:[],
    hole:0,cut:0,structSlices:0,structRadial:0,structLayers:0,structFibres:0};
   const restRoots=this.botanicalRoots(rest,0,true);
   const coords=this.plantAnchors.sample(rest,0,restRoots,{rest:true,beforeRead});
   this.uploadGraph(key,coords,this.plantAnchors.count,pitch,connect);
   if(attach>0)roots=this.botanicalRoots(s,phase);
  }
  return this.plantAnchors.sample(s,phase,roots);
 }
 volumeAnchors(s,phase){
  if(!this.botanical?.graph||!this.plantAnchors)return null;
  this.mistAnchors??=new BotanicalWebAnchors(this.owner,this.common,this.plantAnchors.program);
  const shoots=Math.max(1,Math.min(12,Math.round(s.botShoots??1)));
  const count=Math.floor(Math.min(8192,this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE)/2)/shoots)*shoots;
  const depth=s.motions?.botBranchDepth?.enabled?3:s.botBranchDepth;
  this.mistAnchors.configure(this.botanical.graph,s.seed,shoots,count,depth,this.botanical.leaves);
  const roots=this.botanicalRoots(s,phase);
  return {texture:this.mistAnchors.sample(s,phase,roots),count:this.mistAnchors.count*this.mistAnchors.multiplicity};
 }
 botanicalFilaments(s,phase,roots){
  this.filamentAnchors??=new BotanicalWebAnchors(this.owner,this.common,this.plantAnchors.program);
  const shoots=Math.max(1,Math.min(12,Math.round(s.botShoots??1)));
  const base=this.owner.webRestSource||s,depth=base.motions?.botBranchDepth?.enabled?3:base.botBranchDepth;
  this.filamentAnchors.configure(this.botanical.graph,s.seed,shoots,384,depth);
  const texture=this.filamentAnchors.sample(s,phase,roots);
  this.filaments.draw(s,phase,texture,this.filamentAnchors.count);
 }
 follow(s,phase){
  if(!followsStructure(s))return;
  const deposit=structureVolume(s)||emitters(s);
  // One direction per frame avoids a feedback loop. If a scaffold vanishes,
  // derive directly from its parent and never reuse a previous scene's atlas.
  let stream=this.strandSites;
  if(!stream&&botanicalActive(s))stream=this.volumeAnchors(s,phase);
  if(growing(s)){
   this.garden??=new GrowthPass(this.owner,this.common);
   stream=this.garden.draw(s,phase,this,stream,deposit)||stream;
  }
  if(!deposit)return;
  if(!stream){
   const n=Math.max(1,Math.min(4096,Math.round(s.pCount)||2048));
   this.resize(s,n);this.sample(s,phase,false,true);
   stream={texture:this.texture,count:n};
  }
  if(emitters(s)){
   this.children??=new Attachments(this.owner,this.common);
   this.children.draw(s,phase,stream);
  }
  if(!this.owner.shadowPass)this.derived=stream;
 }
 draw(s,phase,beforeRead){
  if(!this.meshes)this.prepareGeometry();
  this.strandSites=null;this.derived=null;
  const gl=this.gl,o=this.owner,[web,nodes,sheet]=surfaceWebWeights(s);
  if(s.pLiving===4&&!o.veils?.mesh)return;
  if(growing(s)&&!followsStructure(s)){this.garden??=new GrowthPass(this.owner,this.common);this.garden.draw(s,phase,this);}
  const plants=botanicalActive(s);
  const onPlant=usesBotanicalWeb(s),filaments=onPlant&&(s.filLength||0)>0;
  const cloudFilaments=s.filLength>0&&usesCloudFilaments(s);
  const cloudAnchorCount=cloudFilaments?(s.pLiving>0||trailTips(s)?384:Math.min(384,Math.round(s.pCount))):0;
  if((plants&&!this.botanical)||((web||nodes||sheet)&&!this.render)||(filaments||cloudFilaments)&&!this.filaments)this.programs(s);
  if(Math.max(web,nodes,sheet)<=.00001){
   if(cloudFilaments){
    this.resize(s,cloudAnchorCount);
    this.sample(s,phase,false,true);
    this.filaments.draw(s,phase,this.texture,cloudAnchorCount,false);
   }
   // Flower gather shares the layer depth buffer. Draw the inserts first
   // so foreground petals cover them and rear petals remain occluded.
   const first=plants&&s.bioCubes>0&&!o.shadowPass;
   if(first){this.botanical.prepareHost(s);this.follow(s,phase);}
   if(plants){
    const roots=this.botanicalRoots(s,phase);
    this.botanical.draw(s,phase,roots,filaments?s.filCore??1:1);
    if(filaments)this.botanicalFilaments(s,phase,roots);
   }
   if(!first)this.follow(s,phase);
   return;
  }
  // Topology belongs to the rest scene. Pitch, stem direction and lights
  // may move every frame without a blocking GPU-to-CPU graph download.
  const pitch=(o.liveWeb&&!o.webRestSource?.motions?.structWeavePitch?.enabled?
   o.webRestSource?.structWeavePitch:s.structWeavePitch)??1;
  const attached=!!o.studioLayer?.webAttachment;
  if(onPlant&&!plants||!onPlant&&!attached&&!(s.pLiving>0)&&!(s.pCount>0))return this.follow(s,phase);
  // Map the full density slider to a bounded number of material anchors.
  const target=surfaceWebAnchorCount(s);
  const connect=web>0||sheet>0;
  const n=Math.max(1,Math.min(650,target,onPlant||attached||s.pLiving>0?650:s.pCount),plants?botanicalRootCount(o,s):0);
  const beforeWeb=s.bioCubes>0&&!o.shadowPass&&!growing(s);
  let anchors,roots;
  if(onPlant){
   if(!this.plantAnchors)this.programs(s);
   roots=this.botanicalRoots(s,phase);
   if(beforeWeb)this.botanical.prepareHost(s);
   else this.botanical.draw(s,phase,roots,filaments?s.filCore??1:1);
   anchors=this.botanicalAnchors(s,phase,n,pitch,connect,roots,beforeRead);
  }else{
   this.resize(s,Math.max(n,cloudAnchorCount));
   const reference=o.studioLayer?.webRestAttachment||o.studioLayer?.webAttachment,base=o.webRestSource||s;
   const key=JSON.stringify([n,attached,o.liveWeb?reference?.kind:reference?.key||reference?.kind,pitch,connect,...graphKeys.map(k=>base[k])]);
   if(this.key!==key)this.uploadGraph(key,this.sample({...s,...base},0,true,false,true,beforeRead),n,pitch,connect);
   this.sample(s,phase,false,cloudFilaments&&!trailTips(s));
   anchors=this.texture;
  }
  const p=this.render;
  const setup=()=>{
   o.settings(p,s,phase);o.tex(p,'uAnchors',anchors,3);
   gl.uniform1i(o.loc(p,'uPlantWeb'),onPlant?1:0);
   if(onPlant)bindBotanicalSpace(o,p,s);
   if(this.bodyProjection){
    const field=!onPlant&&attached&&!s.pLiving&&!(s.grainDispersal>0)?o.studioLayer.field:null;
    if(field)bindBodyField(gl,field,o.seedTexture,key=>o.loc(p,key),2);
    o.u(p,'uWebContact',field?1:0);
   }
   const radius=.057*Math.pow(118/n,.38);
   strandSites(s,(k,...v)=>o.u(p,k,...v));
   o.u(p,'uNet',web,nodes,sheet,radius);
   o.u(p,'uBranching',s.structWeaveBranching||0);
   o.u(p,'uYarn',s.structWeaveFinesse??1,s.structThreadWidth??.32,s.structWeaveVariation||0,s.structWeaveTension||0);
   o.u(p,'uStalk',s.structWeaveGrowth||0,s.structWeaveReach??1,s.structWeaveCupSize??1,s.structWeaveCup??.65);
   o.u(p,'uBranch',s.structWeaveRelease||0,s.structWeaveAlignment||0,s.structWeaveCupLight||0,s.structWeaveHierarchy||0);
   o.u(p,'uBend',s.structWeaveArch||0,s.structWeaveFlex||0,s.structWeaveRootBend||0,s.structWeaveTipBend||0);
   o.u(p,'uGerm',s.structWeaveSpread??1,s.structWeaveFront??.5,s.structDelay??.35,s.structWeaveFlare??1);
   o.u(p,'uRear',s.structWeaveRearX||0,s.structWeaveRearY||0,s.structWeaveSlope||0);
   o.u(p,'uSceneTime',2*Math.PI*(phase+(s.structFlowPhase||0)));
   o.u(p,'uVeilCamera',s.pLiving===4?(s.pVeilFromForm&&!s.pVeilSourceKind?s.pVeilMorph:1):-1);
   gl.enable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);o.opticalDrawState();
  };
  setup();
  const parts=[[0,this.meshes[0],sheet||web],[2,this.meshes[2],web],[3,this.stems,nodes&&s.structWeaveGrowth],[1,this.meshes[1],nodes]];
  if(followsStructure(s)){
   for(const [kind,mesh,enabled] of parts){
    if(!enabled||!mesh.count||!(kind===2||kind===0&&!web||kind===1&&!this.meshes[2].count))continue;
    gl.uniform1i(o.loc(p,'uDrawKind'),kind);gl.bindVertexArray(mesh.vao);
    this.stream??=new SiteStream(gl);
    const count=Math.min(mesh.count,Math.floor(65536/mesh.vertices));
    this.strandSites=this.stream.sample(count*mesh.vertices,()=>gl.drawArraysInstanced(gl.POINTS,0,mesh.vertices,count));
    break;
   }
  }
  // Sample the deformed web once, then let translucent fibres and petals
  // depth-test against the inserts irrespective of the selected preset.
  const early=beforeWeb&&!!this.strandSites;
  if(early){
   this.follow(s,phase);
   setup();
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(false);
  }
  for(const [kind,mesh,enabled] of parts){
   if(!enabled||!mesh.count)continue;
   if(!o.shadowPass&&kind===1){gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);}
   gl.uniform1i(o.loc(p,'uDrawKind'),kind);gl.bindVertexArray(mesh.vao);if(!o.shadowPass&&picking(gl))probe(gl,()=>gl.drawArraysInstanced(gl.TRIANGLES,0,mesh.vertices,mesh.count));gl.drawArraysInstanced(gl.TRIANGLES,0,mesh.vertices,mesh.count);
  }
  if(!o.shadowPass){gl.disable(gl.DEPTH_TEST);gl.depthMask(false);}
  gl.bindVertexArray(null);gl.blendFunc(gl.ONE,o.shadowPass?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);
  if(beforeWeb&&onPlant)this.botanical.draw(s,phase,roots,filaments?s.filCore??1:1);
  if(filaments)this.botanicalFilaments(s,phase,roots);
  if(cloudFilaments&&!trailTips(s))this.filaments.draw(s,phase,this.texture,cloudAnchorCount,false);
  if(plants&&!onPlant)this.botanical.draw(s,phase,this.texture);
  if(cloudFilaments&&trailTips(s)){
   this.sample(s,phase,false,true);
   this.filaments.draw(s,phase,this.texture,cloudAnchorCount,false);
  }
  if(!early)this.follow(s,phase);
 }
 dispose(){
  this.stream?.dispose();this.children?.dispose();
  this.garden?.dispose();
  const gl=this.gl;this.releaseLayer();for(const p of [this.capture,this.pathCapture,this.render])if(p)gl.deleteProgram(p.program);
  if(this.botanical){this.owner.pendingPrograms.delete(this.botanical.program);this.botanical.dispose();}
  this.plantAnchors?.dispose();
  this.mistAnchors?.dispose();this.filamentAnchors?.dispose();this.filaments?.dispose();
  if(!this.meshes)return;
  for(const mesh of this.meshes){gl.deleteVertexArray(mesh.vao);gl.deleteBuffer(mesh.buffer);gl.deleteBuffer(mesh.instances);}
  gl.deleteVertexArray(this.stems.vao);gl.deleteVertexArray(this.captureVAO);gl.deleteBuffer(this.positions);gl.deleteBuffer(this.veilBuffer);gl.deleteTransformFeedback(this.feedback);gl.deleteTexture(this.texture);
 }
}
