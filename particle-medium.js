import {advectGLSL} from './optical-colony.js?v=2e60925ea907';
import {flowing,currentColony} from './colony.js?v=2e60925ea907';
import {plantMedium} from './surface-web-model.js?v=2e60925ea907';
import {hostedGrainGLSL,hostedGrainSettings} from './hosted-grains.js?v=2e60925ea907';
import {probe,picking} from './scene-pick.js?v=2e60925ea907';
import {bodyFieldGLSL,bindBodyField} from './body-samples.js?v=2e60925ea907';
import {prismaPaletteGLSL,reflectedEnvironmentGLSL} from './particle-shading.js?v=2e60925ea907';
import {simplex3DGLSL} from './vendor/webgl-noise/simplex-3d.js?v=2e60925ea907';
import {hasMotionPoints} from './motion-keyframes.js?v=2e60925ea907';
import {grainDensityFieldGLSL} from './particle-surface.js?v=2e60925ea907';
import {cloudBody} from './body-layers.js?v=2e60925ea907';
import {LIGHT_RANGE_GLSL} from './surface-light.js?v=2e60925ea907';
import {activeVolumeTravel,volumeCameraGLSL} from './volume-camera.js?v=2e60925ea907';
import {pleatCoordinatesGLSL,volumePleatsGLSL} from './volume-pleats.js?v=2e60925ea907';
import {volumeRollGLSL} from './volume-roll.js?v=2e60925ea907';
import {bindDeformationStack,deformationActive,deformationRows} from './deformation-stack.js?v=2e60925ea907';
import {FLOW_WARP_GLSL,flowWarpBound,flowWarpUniforms} from './flow-warp.js?v=2e60925ea907';
import {spatialFieldGLSL,setSpatialFieldUniforms} from './spatial-field.js?v=2e60925ea907';
import {bindSpatialDeformation,spatialDeformationActive,spatialDeformationVariant,spatialDeformationDefines} from './spatial-deformation.js?v=2e60925ea907';
import {POINT_SCULPT_GLSL,activeSculptPoints,bindPointSculpt} from './solid-forces.js?v=2e60925ea907';

const header=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 color;
`;
const vertex=`#version 300 es
in vec2 aStore;out vec2 uv,vStore;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vStore=aStore;gl_Position=vec4(uv*2.-1.,0.,1.);}`;
const bounds=`
uniform vec3 uFogMin,uFogMax;
uniform vec4 uFogAtlas;
`;
const ringField=`
vec2 closedFlow(vec3 p,float time,float contraction){
 vec2 plane=vec2(p.x,p.y*1.1);
 float angle=atan(plane.y,plane.x+1.e-8);
 float radius=(.51+.05*cos(angle*3.+time)+.045*sin(angle*2.-time))*(1.-contraction*.27);
 return vec2(length(plane)-radius,p.z+.13*cos(angle*2.+time)+.05*sin(angle*3.-time));
}
`;

// Bake the moving, three-dimensional density once per scene sample. View and
// light rays then reuse the same density, so shadows follow the smoke detail.
const bake=header+bounds+bodyFieldGLSL+grainDensityFieldGLSL(false)+simplex3DGLSL+ringField+FLOW_WARP_GLSL+`
${POINT_SCULPT_GLSL}
uniform mat3 uPointBasis;
uniform vec3 uPointAxes;
uniform vec2 uPointCenter;
uniform vec4 uFogShape,uFogMotion,uFogPattern,uFogLight;
uniform vec4 uSmokeMaterial,uGrainDomain;
uniform float uFogSeed;
uniform vec4 uMatrixShape;
uniform vec2 uMatrixFlow;
// Keep eight taps in a real loop on ANGLE. Unrolling every voxel lookup
// inside the integrator stalls the D3D driver on first use.
uniform int uVolumeTaps;
// Evaluate a continuous network in material space. Its centre lines are
// where three cells meet. The fourth neighbour locates a junction.
// Voxel footprint softens the isosurfaces at low interactive resolutions.
float scaffold(vec3 bend,float d,float occupancy,float old){
 float skin=uMatrixShape.x,lace=uMatrixShape.y,drops=uMatrixShape.z;
 if(max(skin,max(lace,drops))<=0.)return old;
 float join=uMatrixFlow.x;
 float pixel=max(uFogMax.x-uFogMin.x,max(uFogMax.y-uFogMin.y,uFogMax.z-uFogMin.z))/uFogAtlas.x;
 float shell=1.-smoothstep(.013,.065+1.6*pixel,abs(d));
 float inside=1.-smoothstep(-pixel,.016+pixel,d);
 float bank=mix(inside,shell,skin*.91);
 float amount=old*(1.-skin)+.72*occupancy*shell*skin;
 if(max(lace,drops)<=0.)return amount;
 float k=3.35/uMatrixShape.w;
 vec3 q=k*bend+uFogSeed*vec3(.11,.23,.49);
 q+=.19*sin(1.47*q.zxy+1.1*sin(.89*q.yzx));
 // Jittered body-centred cubic cells. Keep the four closest sites,
 // ordered without branches. Shared faces, triple lines and nodes
 // advect with the same coordinate, regardless of view and frame rate.
 vec4 near4=vec4(80.);
 for(int grid=0;grid<2;grid++){
  vec3 base=floor(q-.5*float(grid))+.5*float(grid);
  for(int j=0;j<uVolumeTaps;j++){
   vec3 cell=base+vec3(j&1,(j>>1)&1,(j>>2)&1);
   vec3 hash=fract(cell*vec3(.1031,.11369,.13787)+.37);
   hash+=dot(hash,hash.yzx+19.19);
   vec3 r=cell+.19*(fract((hash.xxy+hash.yzz)*hash.zyx)-.5)-q;
   float d2=dot(r,r);
   near4=min(near4,max(vec4(d2),vec4(0.,near4.xyz)));
  }
 }
 near4=sqrt(near4);
 float aa=clamp(pixel*k*.65,.014,.105);
 float radius=.021+.108*join;
 float wire=1.-smoothstep(max(.0,radius-aa*.58),radius+aa,near4.z-near4.x);
 // A Euclidean core at the BCC junction prevents diamond-shaped beads.
 vec3 local=abs(fract(q+.5)-.5);
 float hi=max(local.x,max(local.y,local.z)),lo=min(local.x,min(local.y,local.z));
 float delta=length(vec3(hi-.5,local.x+local.y+local.z-hi-lo-.25,lo));
 float size=.083+.095*join+.021*sin(dot(2.*q,vec3(.6,.81,1.3)));
 float node=1.-smoothstep(size-.45*aa,size+.65*aa,.91*delta+.055*(near4.w-near4.x));
 float junction=wire*lace+1.9*node*drops;
 float structure=1.-(1.-lace)*(1.-drops);
 return amount*(1.-structure)+occupancy*bank*(junction*1.95);
}
uniform float uGrainWeight,uSmokeAngle,uAdvectDensity;
${advectGLSL}
uniform vec2 uFogCut;
uniform float uFogContraction,uFogCounterflow;
uniform float uHasBody;
uniform float uFogPleat,uVolumeRoll;
float cloudDistance(vec3 p){
 float d=length(p)-uFogShape.y;
 float hole=uFogShape.x;
 if(hole>.001){
  vec2 q=vec2(length(p.xz)-(.64+.33*hole)*uFogShape.y,p.y);
  d=mix(d,length(q)-max(.09,.56-.37*hole)*uFogShape.y,smoothstep(0.,.92,hole));
 }
 return d;
}
// Match cloud Fill support without reinterpreting attached-body sampling.
float cloudFillSupport(float surfaceDistance){
 if(uHasBody>.5||uGrainWeight>0.||uFogPattern.w>=1.)return 1.;
 float opened=smoothstep(0.,.92,uFogShape.x);
 float minorRadius=max(.09,.56-.37*uFogShape.x)*uFogShape.y;
 float radius=mix(uFogShape.y,minorRadius,opened);
 float reconstruction=max(.004,2.*uFogShape.y/max(32.,uFogAtlas.x));
 float depth=max(reconstruction*.5,radius*clamp(uFogPattern.w,0.,1.));
 float innerRadius=radius*(1.-clamp(uFogPattern.w,0.,1.));
 return mix(1.,smoothstep(-reconstruction,reconstruction,surfaceDistance+depth),smoothstep(0.,reconstruction,innerRadius));
}
// Three Fourier modes with transverse velocity. The field bends strands
// coherently without creating sharp local compression at individual cells.
vec3 coherentFlow(vec3 p,float time){
 vec3 k1=vec3(2.3,-1.7,1.2),k2=vec3(-1.1,2.8,1.7),k3=vec3(1.5,1.1,-3.1);
 return vec3(0.,k1.z,-k1.y)*sin(dot(p,k1)+time)*.32+
  vec3(k2.z,0.,-k2.x)*cos(dot(p,k2)-time)*.27+
  vec3(k3.y,-k3.x,0.)*sin(dot(p,k3)+2.*time)*.22;
}
// Inverse-map two sheet roll-ups at different scales. Rotation tapers away
// from each vortex in its cross section; axial shear breaks concentric rings.
vec2 rollSmoke(vec2 plane,float axial,float phase){
 float turns=(1.16+.42*sin(axial+phase))/(.48+dot(plane,plane));
 float c=cos(turns),s=sin(turns);
 return mat2(c,s,-s,c)*plane;
}
vec4 smokeDensity(vec3 p,vec3 bend,float sourceDistance,float occupancy){
 float porous=uSmokeMaterial.x,grit=uSmokeMaterial.y,frequency=uFogPattern.z*uSmokeMaterial.z;
 float turbulence=uFogPattern.x,filaments=uFogPattern.y;
 vec3 seed=vec3(uFogSeed*.83,uFogSeed,-uFogSeed*.65);
 float rhythm=.5-.5*cos(uFogMotion.x*uFogLight.x);
 float breath=uFogContraction>=0.?uFogContraction:uFogShape.w*rhythm;
 vec3 materialPoint=bend*(1.+.18*breath);
 vec3 coord=materialPoint*frequency+seed;
 float swell=snoise(coord*.40);
 vec3 drift=vec3(swell,snoise(coord*.43+vec3(11.,5.,8.)),snoise(coord*.39-vec3(3.,11.,4.)));
 vec3 rolled=materialPoint*frequency+drift*(.29+1.12*turbulence);
 vec2 centre=vec2(.52*sin(rolled.y*.53+uFogSeed),.52*cos(rolled.y*.63+uFogSeed));
 rolled.xz=mix(rolled.xz,centre+rollSmoke(rolled.xz-centre,rolled.y,.47),turbulence);
 float bendPhase=snoise(rolled*.82+seed+vec3(.3,1.9,-2.5));
 // Shearing successive octaves stretches the small eddies along their
 // parent fold. Isotropic grain noise alone would read as a solid clump.
 vec3 shear=vec3(rolled.x*.68,rolled.y*1.14,rolled.z*.82);
 shear.y+=.86*bendPhase;
 shear.yz=mix(shear.yz,rollSmoke(shear.yz,shear.x,.91),.55*turbulence);
 float eddy=snoise(shear*1.49+seed);
 vec3 folded=shear+vec3(.17,-.41,.24)*eddy;
 float fray=snoise(folded*vec3(2.85,3.8,2.1));
 float grain=snoise(folded*vec3(6.6,8.4,5.9)+vec3(1.,-.7,2.)*fray*.29);
 float displaced=sourceDistance+turbulence*(.42*swell+.22*bendPhase+.078*eddy+.033*fray);
 float band=max(.012,1.6*max(uFogMax.x-uFogMin.x,max(uFogMax.y-uFogMin.y,uFogMax.z-uFogMin.z))/uFogAtlas.x);
 float edge=1.-smoothstep(-.095-band,.048+band,displaced);
 float skin=1.-smoothstep(.0,.32+band,abs(displaced+.035));
 float chamber=.60*swell+.29*bendPhase+.19*eddy+.09*fray;
 float bank=smoothstep(-.23,.38,chamber+.16);
 bank=mix(bank,bank*bank*(2.-bank),uFogShape.z);
 // Large channels extend along the local flow. Slicing these from the
 // whole bank opens air through it, rather than stacking independent
 // transparent holes that average out along the line of sight.
 vec3 channelCoord=materialPoint*frequency*.46;
 channelCoord.z=.33*channelCoord.z+.17*channelCoord.y;
 channelCoord.xy+=vec2(.31*swell,-.21*swell+.11*bendPhase);
 float passage=snoise(channelCoord+.73*seed+vec3(3.1,-.63,1.7))+.13*bendPhase;
 float islands=smoothstep(-.13,.14,passage);
 float crust=exp(-abs(displaced+.055)/(.087+band*.6));
 float body=bank*bank*islands*(.075+.64*crust);
 float mass=edge*mix(.72,body,porous)*mix(1.,.55+.67*bank,turbulence);
 // A signed material surface folded through the bank. Samples close to
 // either side of the sheet give it a soft core and a thin denser ridge.
 float layer=bendPhase+.60*eddy+.21*fray+.048*grain;
 float sheetWidth=.10+band*frequency;
 float sheet=exp(-abs(layer)/sheetWidth);
 float outer=1.-smoothstep(.0,.30+band,displaced);
 float rim=exp(-abs(displaced+.012)/(.024+band*.68));
 float openPores=mix(1.,islands,porous);
 float billow=outer*sheet*mix(.13,1.,smoothstep(-.42,.23,chamber));
 billow*=mix(1.,.09+.91*crust,porous)*openPores;
 float frayed=exp(-abs(displaced-.11-.17*swell)/(.018+band*.49));
 frayed*=smoothstep(.10,.51,eddy+.37*swell)*sheet;
 float foldDensity=billow*(.46*porous+(.35+1.15*porous)*filaments)
   +rim*(.23*porous+.49*filaments)*(.28+.72*bank)*openPores
   +frayed*(.15+.62*filaments)*porous;
 // Suspended folds continue behind the eroded outer bank. Keep their broad
 // channels open so a camera can pass from dense soot into illuminated air.
 float interior=smoothstep(.04,.40,-displaced)*openPores;
 float innerFold=exp(-abs(layer+.31*eddy+.19)/(.16+band*frequency));
 float stratum=shear.y-.42*shear.x+.34*shear.z+1.10*eddy+.35*fray;
 float signedLayer=sin(stratum*2.15+.41*layer)+.38*bendPhase;
 float laminated=exp(-abs(signedLayer)/(.115+band*frequency*.38));
 float suspension=interior*porous*bank*(.036+.22*innerFold+.79*laminated*(.24+.76*filaments));
 float density=(mass+foldDensity+suspension)*mix(1.,.52+1.18*smoothstep(-.63,.65,grain),grit);
 density*=cloudFillSupport(displaced)*occupancy;
 float core=length(p)/max(.06,uFogCut.y);
 float hollow=1.-uFogCut.x*(1.-smoothstep(.12,1.,core));
 float lobe=eddy+.34*fray;
 float strandMask=outer*(.12+.88*skin)*(.18+.82*bank)*(.25+.75*porous)*openPores*occupancy;
 return vec4(clamp(density*hollow,0.,1.),clamp(.5+.5*layer,0.,1.),clamp(.5+.5*lobe,0.,1.),strandMask*hollow);
}
${volumePleatsGLSL}
${volumeRollGLSL}
uniform bool uOrganDye;
vec3 organDye=vec3(0.);
void bakeMaterial(){
 float n=uFogAtlas.x,cell=n+2.;
 vec2 pixel=floor(gl_FragCoord.xy),tile=floor(pixel/cell);
 float layer=tile.x+tile.y*uFogAtlas.y;
 if(layer>=n){color=vec4(0.);return;}
 vec3 voxel=vec3(clamp(pixel-tile*cell-1.,0.,n-1.),layer);
 vec3 p=mix(uFogMin,uFogMax,voxel/(n-1.));
 if(uAdvectDensity>.5)p=advectCoordinates(p);
 // Sculpt the density once per voxel. All camera, light and normal rays
 // then share that result. Deposited grains already include the field.
 if(uSculptPointCount>0){
  vec3 center=vec3(uPointCenter,0.),world=center+uPointBasis*(p*uPointAxes);
  float barrier;vec3 mapped=sculptMap(world,barrier);
  if(barrier>0.){color=vec4(0.,.5,.5,0.);return;}
  p+=transpose(uPointBasis)*(mapped-world)/uPointAxes;
 }
 if(abs(uVolumeRoll)>.0001){
  vec3 unit=(p-uGrainDomain.xyz)*uGrainDomain.w;
  p=uGrainDomain.xyz+rollVolumeDomain(unit,uVolumeRoll,uSmokeAngle,uSmokeMaterial.w,uFogSeed)/uGrainDomain.w;
 }
 float occupancy=1.;
 float d;
 if(uGrainWeight>0.){
  if(uOrganDye&&uSmokeMaterial.w>.001){
   vec3 q=(p-uGrainDomain.xyz)*uGrainDomain.w*8.;
   p+=(.7+.9*uFogPattern.x)*uSmokeMaterial.w*uSurfaceVoxel*vec3(snoise(q),snoise(q.yzx+17.),snoise(q.zxy-7.));
  }
  vec4 source=surfaceField(p);
  organDye=source.rgb/max(1.e-12,source.a);
  float deposited=source.a*uGrainWeight;
  if(deposited<.00015){color=vec4(0.,.5,.5,0.);return;}
  occupancy=1.-exp(-deposited*2.7);
  // The atlas stores world-space grains. Shape edits and field paths have
  // already been applied when calculating their positions.
  p=(flowWarpInverse(p)-uGrainDomain.xyz)*uGrainDomain.w;
  d=-.03-.35*occupancy;
 }else d=uHasBody>.5?distanceAt(p):cloudDistance(p);
 float turbulence=uFogPattern.x,web=uFogPattern.y,frequency=uFogPattern.z;
 if(d>mix(.055,.25,turbulence)+web*.76+uSmokeMaterial.x*.27){color=vec4(0.,.5,.5,0.);return;}
 float time=uFogMotion.x;
 vec2 orbit=vec2(cos(time),sin(time));
 vec3 bend=p+vec3(orbit.y,orbit.x,orbit.x-orbit.y)*uFogMotion.y*.21;
 float turn=uFogMotion.z*(p.y*.52+orbit.y*.2);
 if(uFogContraction>=0.)turn+=uFogCounterflow*orbit.y*(smoothstep(.15,uFogShape.y,length(p))-.5)*.44;
 bend.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*bend.xz;
 vec3 smokeFlow=vec3(0.);
 if(uSmokeMaterial.w>0.){
  smokeFlow=coherentFlow(p*1.15,uSmokeAngle);
  if(uMatrixFlow.y>0.){
   // A causal, periodic approximation to drag. Sampling the flow at
   // earlier angles keeps seeks and offline frame exports reproducible.
   float lag=.83*uMatrixFlow.y;
   smokeFlow=mix(smokeFlow,.49*coherentFlow(p*1.15,uSmokeAngle-lag)+.32*coherentFlow(p*1.15,uSmokeAngle-2.*lag)+.19*coherentFlow(p*1.15,uSmokeAngle-3.*lag),uMatrixFlow.y);
  }
  smokeFlow*=uSmokeMaterial.w;
  bend+=smokeFlow*.43;
 }
 // Porosity exposes the folded banks. Grain size and motion only change
 // the fine detail and transport, including when there are no open pores.
 vec4 pleated=vec4(0.);
 #ifdef PRISMA_MEDIUM_PLEATS
 if(uFogPleat>0.){
  pleated=volumePleats(p,bend,d,occupancy);
  pleated.r=scaffold(bend,d,occupancy,pleated.r);
  if(uFogPleat>=1.){color=pleated;return;}
 }
 #endif
 float shaped=smoothstep(0.,.55,uSmokeMaterial.x);
 vec4 advected=vec4(0.);
 if(shaped>0.){advected=smokeDensity(p,bend,d,occupancy);advected.r=scaffold(bend,d,occupancy,advected.r);}
 #ifdef PRISMA_MEDIUM_DENSE
 color=mix(advected,pleated,uFogPleat);return;
 #else
 if(shaped>=1.){color=mix(advected,pleated,uFogPleat);return;}
 vec3 q=bend*(frequency*uSmokeMaterial.z)+vec3(uFogSeed*.83,uFogSeed,-uFogSeed*.65);
 vec3 curl=vec3(snoise(q*.5),snoise(q*.5+vec3(13.,7.,3.)),snoise(q*.5+vec3(2.,15.,5.)));
 q+=curl*(.33+turbulence*.78);
 float coarse=snoise(q),fold=snoise(q*2.14+vec3(1.7,3.2,-8.1));
 float detail=turbulence>.05?snoise(q*4.2):0.;
 float erosion=(.56*coarse+.29*fold+.15*detail)*turbulence;
 float pocketDepth=uFogCut.x*(1.-web);
 if(pocketDepth>.001){
  vec3 recession=p-vec3(.08,-.03,.61);
  float indentation=uFogCut.y*.72-length(recession*vec3(1.1,.9,.58))+erosion*.19;
  d=mix(d,max(d,indentation),pocketDepth);
 }
 float shell=1.-smoothstep(-.018-turbulence*.012,.008,d+erosion*.045);
 float pocket=abs(snoise(q*.85+vec3(11.,-7.,-2.)));
 float plume=1.-smoothstep(.34,.89,pocket+turbulence*.3*fold);
 float cloud=shell*cloudFillSupport(d+erosion*.045)*mix(.66,smoothstep(-.28,.44,.025+erosion+.24*coarse)*plume,turbulence);
 float weather=snoise(bend*2.22+vec3(uFogSeed,3.,13.));
 cloud*=1.-turbulence*.84*smoothstep(.02,.56,weather)*smoothstep(-.97,-.08,-d);
 if(uSmokeMaterial.y>0.){
  float granule=snoise(q*5.7+curl*.74);
  cloud*=mix(1.,.13+1.93*smoothstep(-.52,.47,granule),uSmokeMaterial.y);
 }
 if(uSmokeMaterial.w>0.){
  float vapour=1.-smoothstep(.06,.59,abs(fold+.31*coarse));
  cloud*=mix(1.,.3+1.5*vapour,uSmokeMaterial.w*.84);
 }
 float ridge=0.;vec3 strands=vec3(.5,.5,0.);
 if(web>.001){
  float rhythm=time*uFogLight.x-1.7+sin(time-.5)*uFogLight.z*2.3;
  float localPhase=rhythm-sin(rhythm)*(.21+.65*uFogLight.w);
  float swell=pow(.5+.5*cos(localPhase-.29),2.35)*min(1.,uFogShape.w*3.);
  swell*=1.-uFogLight.z*.8*(1.-pow(.5+.5*cos(time),.7));
  bool authoredContraction=uFogContraction>=0.;
  if(authoredContraction)swell=uFogContraction;
  vec3 center=vec3(orbit.y*.46+.16*sin(time*2.),orbit.x*.43+.13*sin(time*3.),orbit.y*.23)*(.36+.64*uFogMotion.w);
  vec3 axis=normalize(vec3(.57+orbit.y*.55,-.63+.23*orbit.x,.34));
  vec3 offset=p-center,along=axis*dot(offset,axis),across=offset-along;
  vec3 current=bend-center+coherentFlow(bend,time)*(.27+turbulence*.37);
  if(authoredContraction){
   // Shrink the same domain along all three axes, with more room for the
   // outflow along its long axis. Local curl and shell continue to move.
   current*=1.+swell*.75;
   current+=across*(swell*.52)-along*(.12+.18*orbit.x);
   current+=coherentFlow(bend*2.45,time*3.)*turbulence*.12;
  }else current+=across*(swell*2.3)-along*(.12+.18*orbit.x);
  vec3 cells=current*vec3(.88,.95,1.19)*(.85+frequency*.62)+curl*(.12+.23*turbulence);
  cells+=vec3(uFogSeed*.85,-uFogSeed*.28,uFogSeed*.63);
  // Signed fields retain their zero crossings under atlas interpolation.
  // Their intersection defines a filament; a third field forks the second
  // surface so the same continuous network contains branch junctions.
  float lineA=snoise(cells*.81)+.055*snoise(cells*2.11+vec3(7.,3.,11.));
  float branchA=snoise(cells*.91+vec3(19.,3.,5.));
  float branchB=snoise(cells*1.53+vec3(-7.,13.,31.));
  float lineB=branchA*branchB/max(.12,length(vec2(branchA,branchB)));
  if(authoredContraction){
   float fork=smoothstep(.05,.55,snoise(cells*.39+vec3(13.,-5.,2.)));
   lineB=mix(branchA,lineB,fork*.34);
  }
  float closure=authoredContraction&&uHasBody<.5?smoothstep(.12,.86,uFogShape.x):0.;
  vec2 ring=vec2(0.);
  if(closure>0.){
   ring=closedFlow(p-center,time,swell);
   lineA=mix(lineA,ring.x*2.35,closure);
   lineB=mix(lineB,ring.y*2.35,closure);
  }
  float filament=exp(-length(vec2(lineA,lineB))*24.);
  float haze=exp(-length(vec2(lineA,lineB))*7.);
  float contraction=length(across)*swell*1.8;
  vec3 shape=current+coherentFlow(current*.83,time)*(.11+.28*turbulence);
  float freeSpace=length(shape*vec3(.78,1.02,1.28))-uFogShape.y*.78;
  freeSpace+=coarse*.25+fold*.11-.24*abs(dot(shape,axis));
  float supportDistance=mix(d+contraction,freeSpace,.46+.53*turbulence);
  float envelope=(1.-smoothstep(-.19,.19,supportDistance))*cloudFillSupport(supportDistance);
  if(uHasBody>.5)envelope*=1.-smoothstep(-.025,.1,d);
  if(authoredContraction){
   vec3 lip=normalize(vec3(.24+orbit.y*.39,.9,orbit.x*.36));
   float lifted=smoothstep(-.025,.042,dot(offset,lip)+.08);
   envelope*=mix(1.,lifted,smoothstep(.17,.67,swell)*(.93-closure*.75));
  }
  float cluster=smoothstep(-.2,.62,.35+fold*.4+coarse*.58);
  float clusterWeight=mix(.36+.64*cluster,.04+.96*pow(cluster,2.2),uFogShape.z);
  float band=exp(-pow((p.z-center.z-curl.z*.21)*mix(2.8,1.02,uFogPattern.w),2.));
  if(authoredContraction){
   float membrane=offset.z-.29*coarse-.17*fold;
   band*=.12+.88*exp(-pow(membrane*mix(5.7,2.8,swell),2.));
  }
  if(closure>0.){
   envelope=mix(envelope,exp(-8.*dot(ring,ring)),closure);
   clusterWeight=mix(clusterWeight,1.,closure);
   band=mix(band,1.,closure);
  }
  ridge=web*envelope*filament*clusterWeight*band;
  strands=vec3(lineA*.5+.5,lineB*.5+.5,envelope*clusterWeight*band);
  cloud=mix(cloud,.0015*cloud+envelope*haze*.009*band+ridge*.012,web);
 }
 float core=length(p)/max(.06,uFogCut.y);
 float hollow=1.-uFogCut.x*(1.-smoothstep(.13,1.,core));
 float edge=exp(-abs(d)*7.);
 color=vec4(clamp(scaffold(bend,d,occupancy,(cloud*hollow*(.65+uFogPattern.w*.5)+edge*ridge*.025)*occupancy),0.,1.),strands.xy,strands.z*hollow*occupancy);
 color=mix(color,advected,shaped);
 if(uFogPleat>0.)color=mix(color,pleated,uFogPleat);
 #endif
}
void main(){
 bakeMaterial();
 if(uOrganDye)color.gba=organDye*color.r;
}`;

const march=header+bounds+prismaPaletteGLSL+simplex3DGLSL+ringField+FLOW_WARP_GLSL+spatialFieldGLSL+`
in vec2 uv;
uniform sampler2D uDensity,uSurfaceDepth;
uniform int uSteps,uLightCount,uNormalProbes,uVolumeTaps;
uniform vec2 uOutputSize;
uniform vec3 uObjectPosition,uObjectTurn,uObjectScale;
uniform float uFogWarpExcursion;
uniform bool uFogGrains,uOrganDye;
uniform vec4 uMediumFieldFrame;
uniform vec3 uMediumFieldAngles;
mat3 mediumFieldBasis;
vec3 mediumFieldOrigin;
float mediumFieldMask(vec3 p){
 vec3 local=mediumFieldBasis*(p-mediumFieldOrigin);
 #ifdef PRISMA_MEDIUM_NOISE
 return spatialFieldValue(local);
 #else
 vec3 q=(local-uSpatialCenterRadius.xyz)/uSpatialCenterRadius.w;
 float soft=max(.0001,uSpatialShape.y);
 return uSpatialShape.x<.5?1.-smoothstep(1.-soft,1.,length(q)):smoothstep(-soft,soft,dot(q,spatialBasis()[0]));
 #endif
}
mat3 fogWorldToLocal,fogLocalToWorld;
vec3 fogWarpPadding;
vec3 fogMaterialPoint(vec3 p){
 if(!spatialWarpActive())return p;
 if(uFogGrains)return flowWarpInverse(p);
 vec3 world=uObjectPosition+fogLocalToWorld*p;
 return fogWorldToLocal*(flowWarpInverse(world)-uObjectPosition);
}
uniform vec4 uFogMaterial,uFogOptics,uSmokeMaterial;
uniform bool uStudioPick;
uniform vec4 uDiffusion;
uniform vec4 uPleatDetail;
uniform vec4 uRollDomain;
uniform float uVolumeRoll;
${pleatCoordinatesGLSL}
${volumeRollGLSL}
uniform vec4 uLights[8];uniform vec3 uLightColors[8];uniform float uLightSizes[8];
${LIGHT_RANGE_GLSL}
uniform float uOrthographic,uSurface,uPerspectiveCloud,uFogWeb,uFogSourceDensity,uDensityContinuity;
uniform float uVolumeDolly;
${volumeCameraGLSL}
uniform vec4 uFogFlare;uniform vec2 uFogWave,uFogCoreLight;
uniform vec3 uFogClosure;
uniform vec4 uSmokeDomain;
${hostedGrainGLSL}
uniform vec3 uMistSites;
uniform float uSmokeAngle;
float grainCoverage(vec3 p,vec2 fold,float segment){
 // Evaluate the fine material in true object coordinates, even inside one
 // atlas voxel. The folded fields anchor the smaller eddies to their bank.
 vec3 local=(p-uSmokeDomain.xyz)*uSmokeDomain.w;
 local+=.042*uSmokeMaterial.w*vec3(sin(2.4*local.y+uSmokeAngle),
     cos(2.7*local.z-uSmokeAngle),sin(2.1*local.x+uSmokeAngle));
 float frequency=20.+12.*uSmokeMaterial.z;
 vec3 v=mat3(.8,.36,-.48,-.6,.48,-.64,0.,.8,.6)*local*frequency;
 vec3 crease=vec3(13.*fold.x+.21*v.x,7.*fold.y+.18*v.y,.50*v.z);
 v=mix(v,crease,uFogWeb*.78);
 float roll=snoise(v*vec3(.70,1.08,.56));
 vec3 fine=2.74*v+vec3(.7,-.3,1.16)*roll;
 // Average features smaller than the ray segment. Changing preview
 // resolution must never slide the texture across the cloud.
 float footprint=segment*uSmokeDomain.w*frequency;
 float fineWeight=.39*(1.-smoothstep(.40,1.75,footprint));
 float grain=(1.-fineWeight)*roll+fineWeight*snoise(fine);
 return mix(smoothstep(-.40,.43,grain),.5,smoothstep(1.7,3.8,footprint));
}
vec4 tileField(vec3 p){
 // Grain density is deposited at already deformed positions. Other
 // sources retain their original density atlas across animated frames.
 vec3 fieldPoint=p;
 if(!uFogGrains)p=fogMaterialPoint(p);
 vec3 outside=max(uFogMin-p,p-uFogMax);
 if(max(outside.x,max(outside.y,outside.z))>0.)return vec4(0.,.5,.5,0.);
 vec3 q=(p-uFogMin)/(uFogMax-uFogMin)*(uFogAtlas.x-1.);
 float z=floor(q.z),next=min(z+1.,uFogAtlas.x-1.);
 vec2 offset=q.xy+1.5;
 vec2 a=vec2(mod(z,uFogAtlas.y),floor(z/uFogAtlas.y));
 vec2 b=vec2(mod(next,uFogAtlas.y),floor(next/uFogAtlas.y));
 vec4 bank=mix(texture(uDensity,(a*(uFogAtlas.x+2.)+offset)/uFogAtlas.zw),
  texture(uDensity,(b*(uFogAtlas.x+2.)+offset)/uFogAtlas.zw),fract(q.z));
 // Merge density across the weak outskirts of the same volume at the
 // surface end. Preserve zero and keep strand distance channels untouched.
 bank.r=mix(bank.r,bank.r*(1.9-.9*bank.r),uDensityContinuity);
 // Camera, shadow and normal probes see the same extinction. Green and blue
 // store signed distances to strand centres and must keep their zero crossings.
 if(uSpatialAmounts.z!=0.){
  float factor=spatialFieldScale(mediumFieldMask(fieldPoint),uSpatialAmounts.z);
  if(uOrganDye)bank*=factor;else bank.ra*=factor;
 }
 return bank;
}
// Integrate a voxel footprint when the camera is inside a plant or zoomed
// past the source atlas. Only the primary, occupied ray samples need this.
vec4 organSample(vec3 p,vec4 center){
 if(!uOrganDye||center.r<=.00005)return center;
 vec3 h=.62*(uFogMax-uFogMin)/(uFogAtlas.x-1.);
 vec4 sum=center*.20;
 for(int i=0;i<uVolumeTaps;i++){
  vec3 direction=vec3(float(i&1),float((i>>1)&1),float((i>>2)&1))*2.-1.;
  sum+=.1*tileField(p+h*direction);
 }
 return sum;
}
float erfApprox(float value){
 float x=abs(value),t=1./(1.+.3275911*x);
 float p=((1.061405429*t-1.453152027)*t+1.421413741)*t;
 return sign(value)*(1.-((p-.284496736)*t+.254829592)*t*exp(-x*x));
}
// Integrate a narrow Gaussian around the signed-field intersection. Unlike
// point samples, a ray segment cannot miss a strand between two atlas slices.
float strandIntegral(vec2 a,vec2 b){
 float inverseWidth=uFogCoreLight.y>0.?22.:18.;
 vec2 delta=(b-a)*inverseWidth; a*=inverseWidth;
 float span=length(delta);
 if(span<.0001)return exp(-dot(a,a));
 float along=dot(a,delta)/span;
 float across=max(0.,dot(a,a)-along*along);
 return exp(-across)*.886226925*(erfApprox(along+span)-erfApprox(along))/span;
}
mat2 turn(float theta){return mat2(cos(theta),-sin(theta),sin(theta),cos(theta));}
vec3 toLocal(vec3 p){
 if(uPerspectiveCloud>.5){
  p.xz=turn(-uObjectTurn.y)*p.xz;p.yz=turn(-uObjectTurn.x)*p.yz;p.xy=turn(-uObjectTurn.z)*p.xy;
 }else{
  p.xy=turn(uObjectTurn.z)*p.xy;p.xz=turn(uObjectTurn.y)*p.xz;p.yz=turn(uObjectTurn.x)*p.yz;
 }
 return p/uObjectScale;
}
// Four symmetric atlas probes recover the outward gradient at the same
// resolution as the density. A soft threshold leaves diffuse gas isotropic.
vec4 densityInterface(vec3 p,vec3 voxel,float amount){
 if(amount<=0.)return vec4(0.);
 // Keep one copy of the atlas lookup in ANGLE. Four taps in the original order.
 const vec3 taps[4]=vec3[4](vec3(1.,-1.,-1.),vec3(-1.,1.,-1.),vec3(-1.,-1.,1.),vec3(1.));
 vec3 grad=vec3(0.);
 for(int i=0;i<uNormalProbes;++i){
  vec3 dir=taps[i];
  grad+=dir*tileField(p+dir*voxel).r;
 }
 grad=-grad/(4.*voxel);
 float magnitude=length(grad/uObjectScale);
 return vec4(grad/max(.0001,magnitude),amount*smoothstep(.35,3.8,magnitude));
}
vec2 intersectBox(vec3 o,vec3 v){
 vec3 reciprocal=sign(v+vec3(1e-9))/max(abs(v),vec3(1e-7));
 vec3 a=(uFogMin-fogWarpPadding-o)*reciprocal,b=(uFogMax+fogWarpPadding-o)*reciprocal;
 vec3 lo=min(a,b),hi=max(a,b);
 return vec2(max(lo.x,max(lo.y,lo.z)),min(hi.x,min(hi.y,hi.z)));
}
float lightThrough(vec3 p,vec3 toLight,float emitterDistance,float smoke){
 if(uFogOptics.y<.001)return 1.;
 // Integrate to the medium boundary: short fixed taps let side lights leak
 // through the far half of a hollow or folded volume.
 float distanceToEdge=min(emitterDistance,max(0.,intersectBox(p,toLight).y));
 float stepSize=distanceToEdge/8.,mass=0.,start=0.;
 // The two distributions share one density lookup. Near-sample spacing
 // in smoke gives close folds more weight without shortening the ray.
 for(int i=1;i<=uVolumeTaps;i++){
  float u=float(i)/8.,end=distanceToEdge*u*(.48+.52*u);
  float t=smoke<=0.?(float(i)-.5)*stepSize:.5*(start+end);
  vec4 bank=tileField(p+toLight*t);
  float thinFold=bank.a*exp(-abs(2.*bank.g-1.)*10.);
  mass+=smoke<=0.?bank.r*stepSize:(bank.r+.13*uFogWeb*thinFold)*(end-start);
  start=end;
 }
 if(smoke<=0.)return exp(-mass*uFogOptics.y*uFogMaterial.x*2.1);
 float opticalDepth=mass*uFogOptics.y*uFogMaterial.x*(1.8+.9*uFogOptics.x);
 // Single scattering carries the directional shadows. A smaller,
 // broad multiple-scattering lobe carries the same lamp's colour into
 // adjacent folds. An extinguished lamp contributes to neither term.
 float bounce=.16/(1.+2.7*uFogOptics.x);
 return mix(exp(-opticalDepth),exp(-.30*opticalDepth),bounce);
}
// A small radiance volume shares the density domain and object pose.
// First inject attenuated area light. Ping-pong the outgoing flux through
// six adjacent cells to include occluded second and third bounces.
uniform sampler2D uIncident;
uniform int uScatterPass;
uniform float uIllumSize;
uniform vec3 uSkyPose;
uniform vec4 uEnvironment;
${reflectedEnvironmentGLSL}
vec2 illumUV(vec3 q){
 return (vec2(mod(q.z,8.),floor(q.z/8.))*uIllumSize+q.xy+.5)/vec2(8.*uIllumSize,ceil(uIllumSize/8.)*uIllumSize);
}
vec3 incident(vec3 cell){
 if(any(lessThan(cell,vec3(0.)))||any(greaterThan(cell,vec3(uIllumSize-1.))))return vec3(0.);
 float z=floor(cell.z);
 return mix(texture(uIncident,illumUV(vec3(cell.xy,z))).rgb,texture(uIncident,illumUV(vec3(cell.xy,min(z+1.,uIllumSize-1.)))).rgb,cell.z-z);
}
vec4 scatterCell(){
 vec2 tile=floor(gl_FragCoord.xy/uIllumSize);
 vec3 cell=vec3(mod(floor(gl_FragCoord.xy),uIllumSize),tile.x+tile.y*8.);
 vec3 p=mix(uFogMin,uFogMax,cell/(uIllumSize-1.));
 if(uScatterPass>1){
  vec4 c=texture(uIncident,illumUV(cell));
  vec3 e=vec3(1.,0.,0.);
  vec3 side=incident(cell+e)+incident(cell-e)+incident(cell+e.yxz)+incident(cell-e.yxz)+incident(cell+e.zyx)+incident(cell-e.zyx);
  // A bounded stencil loses energy to both absorption and empty space.
  float scatter=exp(-.85*uFogOptics.x)*(.32+.53*c.a);
  return vec4(.53*c.rgb+(.44+.28*scatter)*side/6.,c.a);
 }
 vec4 bank=tileField(p);
 vec3 stepSize=(uFogMax-uFogMin)*uObjectScale/(uIllumSize-1.);
 float depth=1.-exp(-bank.r*uFogMaterial.x*length(stepSize));
 vec3 outgoing=vec3(0.);
 if(depth>.0001||(!uOrganDye&&bank.b>.0001)){
  mat3 basis=mat3(toLocal(vec3(1,0,0)),toLocal(vec3(0,1,0)),toLocal(vec3(0,0,1)));
  vec3 world=uObjectPosition+inverse(basis)*p;
  for(int l=0;l<uLightCount;l++){
   vec3 d=uLights[l].xyz-world;
   float atten=lightWindow(l,d)*uLights[l].w;
   if(atten<=0.)continue;
   vec3 local=basis*d;
   float dist=max(.001,length(local)),r=.16+.72*uLightSizes[l];
   float trans=lightThrough(p,local/dist,dist,uSmokeMaterial.x);
   outgoing+=uLightColors[l]*atten*trans/(.24+r*r+dot(d,d));
  }
  outgoing=uOrganDye?outgoing*depth*mix(vec3(1.),bank.gba/max(.001,bank.r),.7):outgoing*depth+bank.b*uPalette[uPaletteCount/2]*(.15*uFogOptics.w+uFogCoreLight.x*.014);
 }
 return vec4(outgoing,depth);
}
vec3 environmentReflection(vec3 n,vec3 ray,float rough){
 vec3 r=reflect(normalize(ray),n);
 r.xz=turn(uSkyPose.x)*r.xz;
 float bank=max(0.,dot(r,normalize(vec3(.74,.52,.24))));
 float strip=exp(-abs(r.x-.31)*mix(29.,3.,rough))*smoothstep(-.4,.72,r.y);
 float sky=.26+.74*smoothstep(-.5,.9,r.y);
 return reflectedEnvironment(reflect(normalize(ray),n),rough)*mix(1.72,1.14,rough)*sky*
  (.13+pow(bank,mix(86.,4.,rough))*2.+strip*(1.9-rough));
}
void main(){
 vec2 screen=uv*2.-1.;
 if(uSpatialAmounts.z!=0.||uSpatialAmounts.w!=0.){
  if(uFogGrains){
   // The grain atlas is in world space. Build the inverse pose once per ray.
   vec3 angles=uMediumFieldAngles;float size=uMediumFieldFrame.x;bool cloud=uMediumFieldFrame.w>.5;
   mediumFieldOrigin=vec3(uMediumFieldFrame.yz,0.);
   mediumFieldBasis=mat3(spatialFieldLocalFromWorld(vec3(1.,0.,0.),angles,vec3(0.),size,cloud),
    spatialFieldLocalFromWorld(vec3(0.,1.,0.),angles,vec3(0.),size,cloud),
    spatialFieldLocalFromWorld(vec3(0.,0.,1.),angles,vec3(0.),size,cloud));
  }else{
   // Body and procedural cloud atlases already have their pose and stretch removed.
   mediumFieldOrigin=vec3(0.);
   vec3 axes=uObjectScale/uMediumFieldFrame.x;
   mediumFieldBasis=mat3(axes.x,0.,0.,0.,axes.y,0.,0.,0.,axes.z);
  }
 }
 vec3 worldOrigin,worldRay;
 volumeCameraRay(screen,uOutputSize,uOrthographic,uVolumeDolly,worldOrigin,worldRay);
 fogWarpPadding=vec3(0.);
 // The environment and lamp directions are in world space. A local
 // gradient is a covector, so use the transpose of the world-to-grid map
 // for lighting even when the visible geometry has no spatial warp.
 fogWorldToLocal=mat3(toLocal(vec3(1.,0.,0.)),toLocal(vec3(0.,1.,0.)),toLocal(vec3(0.,0.,1.)));
 if(spatialWarpActive()&&!uFogGrains){
  fogLocalToWorld=inverse(fogWorldToLocal);
  fogWarpPadding=(abs(fogWorldToLocal[0])+abs(fogWorldToLocal[1])+abs(fogWorldToLocal[2]))*uFogWarpExcursion;
 }
 if(uScatterPass>0){color=scatterCell();return;}
 vec3 origin=toLocal(worldOrigin-uObjectPosition),ray=toLocal(worldRay);
 vec2 span=intersectBox(origin,ray);span.x=max(0.,span.x);
 if(span.y<=span.x){color=vec4(0.);return;}
 vec4 surface=uSurface>.5?texture(uSurfaceDepth,uv):vec4(0.);
 float nearSurface=16.-32.*dot(surface.rg,vec2(1.,1./255.));
 if(uVolumeDolly>0.&&nearSurface>=worldOrigin.z-.002)surface.b=0.;
 vec3 toLights[8];
 for(int light=0;light<uLightCount;light++)toLights[light]=toLocal(uLights[light].xyz-uObjectPosition);
 float stride=(span.y-span.x)/float(uSteps),transmission=1.;vec3 peakPosition=vec3(0.);float peak=0.;
 // Offset the quadrature within each ray segment. The seed is fixed in
 // screen space, so it cannot flicker on stills or introduce a loop seam.
 float nearBank=smoothstep(.45,.90,uVolumeDolly);
 float dither=mix(.78,.13,nearBank)*max(uSmokeMaterial.x,uSmokeMaterial.y)*(1.-.65*uPleatDetail.x);
 float rayOffset=.5+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*dither;
 vec3 normalVoxel=max(vec3(.0001),.68*(uFogMax-uFogMin)/(uFogAtlas.x-1.));
 float localStep=length(ray)*stride;
 float smoke=smoothstep(0.,.55,max(uSmokeMaterial.x,max(uSmokeMaterial.y,uSmokeMaterial.w)));
 vec3 radiance=vec3(0.),filterPath=vec3(1.);
 vec4 previous=tileField(origin+span.x*ray);
 for(int index=0;index<uSteps;index++){
  float t=span.x+(float(index)+rayOffset)*stride;
  vec3 p=origin+t*ray;
  vec3 density,organTint=vec3(0.);
  vec2 fold=vec2(0.);
  float coreEmission=0.,rimEmission=0.,rimHalo=0.,sheet=0.,grain=1.,stratum=0.;
  if(uFogWeb>.001){
   vec4 next=tileField(p+ray*stride*.5),average=(previous+next)*.5;
   fold=average.gb*2.-1.;
   sheet=exp(-abs(fold.x)*7.)*uFogWeb;
   float filament=strandIntegral(previous.gb*2.-1.,next.gb*2.-1.)*average.a*uFogWeb*3.5;
   vec3 mediumPoint=fogMaterialPoint(p);
   float radius=length((mediumPoint-uFogFlare.xyz)*vec3(1.,1.13,.88));
   float front=exp(-abs(radius-uFogWave.x)*14.);
   float illumination=.045+uFogFlare.w*mix(exp(-radius*9.),front,uFogWave.y*.82);
   density=vec3(average.r,filament,filament*illumination);
   if(uFogCoreLight.x>0.){
    vec3 delta=(mediumPoint-uFogFlare.xyz)*vec3(1.12,.92,1.3);
    float size=uFogCoreLight.y;
    float distance=dot(delta,delta)/(size*size);
    float support=exp(-distance)*filament*(.38+.62*smoothstep(.01,.22,filament));
    coreEmission=support*uFogCoreLight.x*(1.-uFogClosure.x*.96);
    if(uFogClosure.x>0.){
     vec3 local=mediumPoint-uFogFlare.xyz;
     vec2 ring=closedFlow(local,uFogClosure.y,uFogClosure.z);
     float square=dot(ring,ring),azimuth=atan(local.y,local.x+1.e-8);
     float arc=.44+.56*pow(.5+.5*cos(azimuth*2.+uFogClosure.y),2.);
     rimEmission=exp(-square*1900.)*arc*uFogClosure.x*(.055*uFogCoreLight.x);
     rimHalo=exp(-square*205.)*uFogClosure.x*(.004*uFogCoreLight.x);
    }
   }
   previous=next;
  }else{
   vec4 layer=organSample(p,tileField(p));
   density=vec3(layer.r,0.,0.);
   if(uOrganDye)organTint=layer.gba/max(layer.r,.0001);
  }
  if(density.r<.001&&density.g<.001&&coreEmission+rimEmission+rimHalo<.001)continue;
  vec3 restPoint=fogMaterialPoint(p);
  if(uSmokeMaterial.y>.001){
   if(uPleatDetail.x<1.)grain=grainCoverage(restPoint,fold,localStep);
   #ifdef PRISMA_MEDIUM_PLEATS
   if(uPleatDetail.x>0.){
    // Narrow, directional striations in the same rotating material frame as
    // the density. A finite sample damps unresolved grooves during a dolly.
    vec3 materialPoint=restPoint;
    if(abs(uVolumeRoll)>.0001){
     vec3 unit=(restPoint-uRollDomain.xyz)*uRollDomain.w;
     materialPoint=uRollDomain.xyz+rollVolumeDomain(unit,uVolumeRoll,uSmokeAngle,uSmokeMaterial.w,uPleatDetail.y)/uRollDomain.w;
    }
    vec3 detailSpace=(materialPoint-uSmokeDomain.xyz)*uSmokeDomain.w*uPleatDetail.w;
    float patternPhase=uPleatDetail.y*.37;
    vec3 q=pleatCoordinates(detailSpace,patternPhase,uSmokeAngle,uSmokeMaterial.w,uPleatDetail.z);
    float ridge=pleatLevel(q,patternPhase)+.07*sin(5.1*q.z+2.7*q.x);
    float fibre=snoise(vec3(q.x*2.7,q.z*5.2,ridge*18.));
    float frequency=93.*uPleatDetail.w;
    float signal=cos(ridge*93.+fibre*2.6);
    float band=1./(1.+localStep*localStep*frequency*frequency*.29);
    float grainAlong=.66+(.50*signal+.32*fibre)*band;
    grain=mix(grain,grainAlong,uPleatDetail.x);
   }
   #endif
   density.r*=mix(1.,.38+1.43*grain,uSmokeMaterial.y);
  }
  // Resolve narrower folds within the bank represented by the bake. Vary
  // both extinction and albedo, so details disappear with the incident light.
  // The atlas describes the large folds. Resolve their granular
  // scattering in material space, without baking the atlas again or
  // depositing an unrelated free point cloud through its empty regions.
  vec3 siteDye=vec3(1.);
  if(uMistSites.x>0.){
   vec3 c=(restPoint-uSmokeDomain.xyz)*uSmokeDomain.w*uMistSites.y+vec3(8.37,11.27,5.83);
   // Rotate the basis and bend it through the moving folds. Centring
   // the modulation on a soft kernel prevents cubic seams in macro.
   c=mat3(.8,.36,-.48,-.6,.48,-.64,0.,.8,.6)*c;
   c+=.36*sin(1.48*c.yzx+vec3(fold,.5)*1.17);
   vec3 site=hostHash(floor(c));
   float r=hostRadius(site,uMistSites.z);
   vec3 delta=fract(c)-.5-(site-.5)*.24;
   float footprint=localStep*uSmokeDomain.w*uMistSites.y;
   float aa=clamp(.06+.08*uHostSize.w+.18*footprint,.05,.33);
   float solid=1.-smoothstep(r-aa,r+aa,length(delta));
   float detail=inversesqrt(1.+.38*footprint*footprint);
   float cover=mix(clamp(3.75*r*r*r,.03,1.),solid,detail);
   vec3 cellDistance=abs(fract(c)-.5);
   float mask=1.-smoothstep(.26,.50,max(cellDistance.x,max(cellDistance.y,cellDistance.z)));
   float gain=mask*(cover-.29)*.88;
   float deposit=1.+uMistSites.x*gain;
   density*=deposit;
   siteDye=mix(vec3(1.),hostTint(site)*(.71+.55*cover),mask*uMistSites.x*detail);
  }
  float layers=uFogWeb*uSmokeMaterial.x;
  if(layers>0.){
   vec3 q=(restPoint-uSmokeDomain.xyz)*uSmokeDomain.w*(5.2*uSmokeMaterial.z);
   float flow=fold.x*2.15+fold.y*.78;
   float sheetCoord=dot(q,vec3(.57,-1.23,.33))+flow;
   float folds=snoise(q*vec3(.52,.92,.41)+vec3(.48,-.31,.40)*flow);
   float warped=sin(2.55*sheetCoord+2.55*folds+.32*(grain-.5))+.55*fold.y+.14*fold.x;
   float width=.23+.07*folds+.40*min(.60,localStep*uSmokeDomain.w*5.2);
   stratum=exp(-abs(warped)/width)*(.51+.49*smoothstep(-.55,.38,folds+.48*fold.y));
   density.r*=mix(1.,.54+1.84*stratum,layers);
  }
  vec3 world=worldOrigin+worldRay*t;
  float visible=1.-surface.b*smoothstep(.004,.04,nearSurface-world.z);
  if(visible<.001)continue;
  vec4 boundary=densityInterface(p,normalVoxel,max(uDiffusion.y,max(uSmokeMaterial.x,uSmokeMaterial.y)));
  vec3 n=normalize(boundary.xyz+vec3(1.e-6));
  vec3 worldN=normalize(transpose(fogWorldToLocal)*boundary.xyz+vec3(1e-8));
  float backlight=0.;
  if(uDiffusion.x>0.){
   // Estimate thickness in optical space rather than blurring the output.
   float nearby=tileField(p-n*normalVoxel*2.7).r;
   float farSide=tileField(p+n*normalVoxel*4.8).r;
   backlight=uDiffusion.x*(1.-exp(-.51*uFogMaterial.x*(.52*nearby+.31*density.r)))*exp(-2.2*farSide);
  }
  float grazing=1.-clamp(abs(dot(boundary.xyz,ray)),0.,1.);
  // Veining follows the rotating material, including the depth of a fold.
  // Leave the original world gradient untouched at zero layering.
  vec3 dye=world;
  if(uColorLayers.x>0.){
   vec3 anchor=(restPoint-uSmokeDomain.xyz)*uSmokeDomain.w;
   vec3 warped=anchor+.21*sin(3.35*anchor.zxy+1.5*anchor.yzx+fold.x)
                  +.29*anchor.yzx*anchor.zxy+.08*n*boundary.w;
   dye=mix(world,warped,uColorLayers.x);
  }
  vec3 pigment=siteDye*prismaKnotBands(world,prismaColorLayersAt(dye,prismaPaletteBase(dye,uPalette[0]),restPoint,uOrthographic>.5));
  if(uOrganDye){
   vec3 tint=prismaKnotBands(world,prismaColorLayersAt(dye,organTint,restPoint,false));
   pigment=mix(pigment,siteDye*tint,.68);
  }
  if(uSpatialAmounts.w!=0.)pigment=spatialFieldColor(pigment,mediumFieldMask(p));
  vec3 irradiance=vec3(.045*(1.-smoke)+.28*uFogMaterial.y);
  if(uDiffusion.x>0.){
   // Soft sky and floor response on the extinction gradient, with a
   // cooler rim. A disabled environment contributes no light.
   vec3 cell=(p-uFogMin)/(uFogMax-uFogMin)*(uIllumSize-1.);
   vec3 returned=incident(cell);
   irradiance+=returned*uDiffusion.x*(.97+.62*uDiffusion.w)*mix(sqrt(pigment+.02),vec3(1.),.43);
   vec3 reflected=environmentReflection(worldN,worldRay,uDiffusion.z);
   irradiance+=uDiffusion.x*boundary.w*reflected*(.15+.92*pow(grazing,3.))*(.6+uSkyPose.y);
   float sky=smoothstep(-.76,.86,worldN.y);
   vec3 probe=reflectedEnvironment(worldN,1.)*mix(.72,1.1,sky);
   irradiance+=probe*uDiffusion.x*boundary.w*(.22+.58*grazing*grazing);
  }
  for(int light=0;light<uLightCount;light++){
   vec3 offset=uLights[light].xyz-world;
   float window=lightWindow(light,offset);
   if(window<=0.||uLights[light].w<=0.)continue;
   float actualDistanceSquared=dot(offset,offset),distanceSquared=max(.16,actualDistanceSquared);
   float phase=dot(worldRay,offset)*inversesqrt(distanceSquared);
   float g=uFogOptics.z;
   // Average the incident direction over the emitter's angular extent.
   // As it surrounds a sample, even forward-scattering soot receives light
   // from many directions. A broad source gives a softer, lower peak.
   float emitterRadius=.16+.72*uLightSizes[light],radiusSquared=emitterRadius*emitterRadius;
   phase=mix(phase,dot(worldRay,offset)*inversesqrt(max(.000001,actualDistanceSquared)),smoke);
   g*=mix(1.,sqrt(actualDistanceSquared/(actualDistanceSquared+radiusSquared)),smoke);
   float scatter=(1.-g*g)/pow(max(.15,1.+g*g-2.*g*phase),1.5);
   vec3 localOffset=toLights[light]-p;
   vec3 lightDir=normalize(localOffset+vec3(1e-7));
   // A local source inside the medium sees the material between the sample
   // and the emitter. Density behind it cannot cast a shadow on that ray.
   float emitterDistance=length(localOffset);
   float incidence=clamp(dot(boundary.xyz,localOffset)*inversesqrt(max(.00001,dot(offset,offset))),-1.,1.);
   float wrap=clamp((incidence+.18)/1.18,0.,1.);
   float surfaceResponse=mix(1.,.17+1.58*wrap+2.35*grazing*grazing*sqrt(wrap),boundary.w);
   // A gas has no opaque surface normal. Bent strata receive diffuse
   // light on either side, with a narrow rim when viewed against a lamp.
   float rim=grazing*grazing*sqrt(wrap);
   float gasResponse=mix(.72,.12+1.74*wrap+(1.70+1.1*smoothstep(-.25,.85,phase))*rim,boundary.w);
   surfaceResponse=mix(surfaceResponse,gasResponse,smoke);
   float falloff=mix(1./(.85+distanceSquared),.64/(actualDistanceSquared+radiusSquared),smoke);
   vec3 source=uLightColors[light]*uLights[light].w*window*falloff;
   float shadow=lightThrough(p,lightDir,emitterDistance,smoke);
   irradiance+=source*shadow*mix(1.,scatter,.68)*surfaceResponse*1.9;
   if(backlight>0.)irradiance+=source*sqrt(pigment+.012)*backlight*(.26+1.4*max(.0,-incidence)+.42*grazing)*(.42+.58*sqrt(shadow));
   if(uDiffusion.y>0.){
    vec3 halfVector=normalize(offset*inversesqrt(max(1e-9,actualDistanceSquared))-normalize(worldRay)+vec3(1e-6));
    float spec=pow(max(0.,dot(worldN,halfVector)),mix(57.,5.,uDiffusion.z));
    vec3 nacre=.58+.42*cos(vec3(.4,2.4,4.7)+grazing*12.+fold.x*2.);
    irradiance+=source*shadow*uDiffusion.y*boundary.w*(spec*(19.-13.*uDiffusion.z)+2.4*grazing*grazing)*mix(vec3(1.),nacre*1.75,uDiffusion.w);
   }
  }
  float depth=density.r*localStep*uFogMaterial.x;
  // Absorption acts along the entire path to the eye. A per-sample
  // tint would vanish as the step size tends to zero in a macro export.
  vec3 differential=uFogOptics.x*(1.-clamp(pigment,0.,1.))*visible;
  vec3 spectral=exp(-differential*(depth+smoke*localStep*density.g*.18*uFogMaterial.x));
  vec3 tint=vec3(1.);
  float absorption=uFogOptics.x*(1.-clamp(dot(pigment,vec3(.2126,.7152,.0722)),0.,1.)*.72);
  // The atlas already includes the folded cloud. Its sub-voxel strands
  // only add optical depth missed by the coarser density samples.
  float gasDepth=(depth+localStep*density.g*.18*uFogMaterial.x)*(1.+absorption);
  float opacity=(1.-exp(-mix(depth,gasDepth,smoke)))*visible;
  // Packed soot and fine ash have different scattering albedos. The folded
  // material coordinate and band-limited grains also vary its reflected
  // radiance in optically thick regions where alpha alone would saturate.
  if(uStudioPick&&transmission*opacity>peak){peak=transmission*opacity;peakPosition=world;}
  float veil=mix(1.,.24+2.38*pow(sheet,1.15),uFogWeb);
  float ash=veil*mix(1.,.30+1.48*grain,uSmokeMaterial.y)*mix(1.,.79+.96*stratum,layers);
  tint=mix(tint,vec3(ash/(1.+absorption)),smoke);
  float heat=1.-exp(-density.b*3.8);
  vec3 hotPigment=mix(vec3(1.),normalize(pigment+vec3(.1)),.28);
  if(uFogCoreLight.y>0.)hotPigment=mix(uPalette[uPaletteCount/2],hotPigment,.44);
  vec3 emissionColor=mix(pigment,hotPigment,heat);
  vec3 glow=emissionColor*localStep*(density.g*uFogMaterial.w+density.b*uFogOptics.w);
  // Passive ash scatters the incident light like the rest of the medium.
  // Keep the separately authored internal signal as real light emission.
  float driven=max(0.,density.b-density.g*.045);
  glow=mix(glow,emissionColor*localStep*driven*uFogOptics.w,smoke);
  if(coreEmission>.001){
   vec3 sourceTint=mix(pigment,uPalette[uPaletteCount/2],.74);
   vec3 sourceLight=mix(sourceTint,vec3(1.),.83*(1.-exp(-coreEmission*.09)));
   glow+=sourceLight*localStep*coreEmission;
  }
  if(rimEmission+rimHalo>.001){
   vec3 rose=mix(uPalette[0],uPalette[uPaletteCount/2],.54);
   glow+=localStep*(mix(rose,vec3(1.,.93,.83),.72)*rimEmission+rose*rimHalo);
  }
  float emissionWeight=min(1.,uFogSourceDensity);
  // Integrate an internal lamp over its segment instead of placing
  // all its radiance in front of the absorbing fold.
  float tau=mix(depth,gasDepth,smoke);
  float selfWeight=tau>.001?(1.-exp(-tau))/tau:1.-.5*tau;
  radiance+=filterPath*sqrt(spectral)*transmission*(pigment*tint*(irradiance+uFogMaterial.z)*opacity+glow*emissionWeight*visible*selfWeight);
  filterPath*=spectral;
  transmission*=1.-mix(max(opacity,min(.9,localStep*density.g*.36*emissionWeight)*visible),opacity,smoke);
  if(transmission<.009)break;
 }
 if(uStudioPick){if(peak<.0002)discard;color=vec4(peakPosition,10.);return;}
 color=vec4(radiance,1.-transmission);
}`;

const degrees=Math.PI/180;
// Inverse of toLocal for a solid source. GLSL matrices are column-major.
export function mediumPointBasis(s){
 const result=[];
 for(const axis of [[1,0,0],[0,1,0],[0,0,1]]){
  for(const [a,b,angle] of [[1,2,s.rotateX],[0,2,s.rotateY],[0,1,s.rotateZ]]){
   if(!angle)continue;
   const c=Math.cos(angle*degrees),t=Math.sin(angle*degrees),x=axis[a],y=axis[b];
   axis[a]=c*x-t*y;axis[b]=t*x+c*y;
  }
  result.push(...axis);
 }
 return result;
}
const unwarpedDomain='bool spatialWarpActive(){return false;} vec3 flowWarpInverse(vec3 p){return p;}';
export const mediumAmount=s=>s.pVolumeContinuity||0;
export function mediumSource(s){
 if(s.pVolumeSource===3)return 'plant';
 if(s.pLiving===4&&!s.pVolumeSource)return 'veil';
 if(plantMedium(s))return 'plant';
 if(s.pVolumeSource===1)return 'body';
 if(s.pVolumeSource===2)return 'grains';
 if(!cloudBody(s))return 'body';
 return (s.volumeSourceVersion===1||s.pVolumePorosity||s.pVolumeGrain||s.pVolumeSmoke||s.pVolumePleat||s.pVolumeRoll||(s.pVolumeScale??1)!==1||(s.pVolumeDensity??1)!==1)?'grains':'legacy';
}

// One inverse transport per cell instead of one per ray, normal and shadow tap.
// The exact integrator remains in the full-quality and export programs.
const warpAtlasWrite=header+FLOW_WARP_GLSL+`
uniform vec4 uFieldCube;
void main(){
 vec2 tile=floor(gl_FragCoord.xy/64.);
 vec3 cell=vec3(mod(gl_FragCoord.xy,64.)-.5,tile.x+tile.y*8.);
 vec3 w=uFieldCube.xyz+(cell/63.-.5)*uFieldCube.w;
 color=vec4(flowWarpInverse(w)-w,1.);
}`;
const warpAtlasRead=`
uniform sampler2D uInverseAtlas;
uniform vec4 uFieldCube;
bool spatialWarpActive(){return uFieldCube.w>0.;}
vec3 warpSlice(vec2 xy,float z){
 vec2 at=vec2(mod(z,8.),floor(z/8.))*64.+xy+.5;
 return texture(uInverseAtlas,at/512.).xyz;
}
vec3 flowWarpInverse(vec3 w){
 vec3 q=clamp(((w-uFieldCube.xyz)/uFieldCube.w+.5)*63.,vec3(0.),vec3(63.));
 float z=floor(q.z);
 return w+mix(warpSlice(q.xy,z),warpSlice(q.xy,min(z+1.,63.)),fract(q.z));
}`;
export class ParticleMedium{
 constructor(owner){this.owner=owner;this.variants=new Map();}
 prepare(s,options={}){
  // Shadow rays and gradient probes repeatedly evaluate the inverse warp.
  // Leave the entire chain out of an untouched scene's driver compilation.
  // An authored or routed warp can take over without losing the density atlas.
  this.spatialRequested=spatialDeformationVariant(s);
  this.warpRequested=!!(s.flowWarpAmount||s.motions?.flowWarpAmount?.enabled||deformationActive(s)||this.spatialRequested);
  const cachedWarp=!!(this.spatialRequested&&this.owner.float&&options.preview&&options.quality==='fast');
  // The field texture is only sampled for nonzero displacement. Keep
  // the march program hot from the first frame; on initial drag only
  // the small inverse map needs to be linked. Exports retain exact rays.
  const shareMarch=cachedWarp||(!this.warpRequested&&this.owner.float&&options.preview&&options.quality==='fast');
  const deposited=['grains','plant','veil'].includes(mediumSource(s));
  const warpBake=this.warpRequested&&deposited;
  const mayUse=key=>!!(s[key]||s.motions?.[key]?.enabled||s._matrixMotion&&(key==='pVolumeRoll'||key==='pVolumePleat'));
  const pleats=mayUse('pVolumePleat'),roll=mayUse('pVolumeRoll'),web=mayUse('pVolumeFilaments');
  // The dense bake only omits the fallback for a fully porous field.
  // Live matrix automation crosses .55, so retain both branches throughout.
  const dense=!s._matrixMotion&&s.pVolumePorosity>=.55&&!s.motions?.pVolumePorosity?.enabled;
  const variant=(name,source,warped)=>{
   const spatial=warped?this.spatialRequested:0;
   const stackOnly=warped&&!spatial&&!s.flowWarpAmount&&!s.motions?.flowWarpAmount?.enabled;
   const rows=stackOnly?deformationRows(s):[];
   const reuse=name==='march'&&shareMarch;
   // Avoid evaluating the eight noise corners inside every shadow and normal tap
   // for radial or planar fields. Keep those two analytical masks immediately live.
   const noisyMask=name==='march'&&(mayUse('fieldDensity')||mayUse('fieldTint'))&&
    (s.fieldPattern>=1.5||s.motions?.fieldPattern?.enabled);
   const organs=mediumSource(s)==='plant';
   const key=[name,deposited,organs,!!noisyMask,reuse?'atlas':!!warped,reuse?0:spatial,stackOnly,rows.map(r=>r[0]).join(''),pleats,roll,web,name==='bake'&&dense].join('/');
   if(!this.variants.has(key)){
    // A deposited pass is only drawn when the grain field exists. Drop
    // the unrelated analytic SDF and camera paths before ANGLE inlines them.
    if(deposited)source=source.replaceAll('uGrainWeight>0.','true')
     .replace('uniform bool uFogGrains,uOrganDye;','const bool uFogGrains=true;uniform bool uOrganDye;');
    if(!organs)source=source.replace('uniform bool uOrganDye;','const bool uOrganDye=false;')
     .replace('uniform bool uFogGrains,uOrganDye;','uniform bool uFogGrains;const bool uOrganDye=false;');
    if(reuse)source=source.replace(FLOW_WARP_GLSL,warpAtlasRead);
    else if(!warped)source=source.replace(FLOW_WARP_GLSL,unwarpedDomain);
    else if(stackOnly){
     // Axis and type are discrete, while gain, width and centre stay live.
     // Avoid expanding all possible inverses inside every shadow sample.
     const calls=rows.map(([code],i)=>'p=deformStage(p,vec4('+code+'.0,uDeformRows['+i+'].yzw),true);').reverse().join('\n');
     source=source.replace(FLOW_WARP_GLSL,FLOW_WARP_GLSL.split('vec3 deformStack(')[0]+
      'uniform vec3 uFlowWarpCenter;bool spatialWarpActive(){return uDeformCount>0;}vec3 flowWarpInverse(vec3 w){vec3 p=w-uFlowWarpCenter;'+calls+'return p+uFlowWarpCenter;}');
    }
    if(!roll)source=source.replace('uniform float uFogPleat,uVolumeRoll;','uniform float uFogPleat;const float uVolumeRoll=0.;')
     .replace('uniform float uVolumeRoll;','const float uVolumeRoll=0.;');
    if(!web)source=source.replace('uFogPattern.y,frequency=', '0.,frequency=')
     .replace('uniform float uOrthographic,uSurface,uPerspectiveCloud,uFogWeb,uFogSourceDensity,uDensityContinuity;',
      'uniform float uOrthographic,uSurface,uPerspectiveCloud,uFogSourceDensity,uDensityContinuity;const float uFogWeb=0.;');
    const defines='\n'+spatialDeformationDefines(spatial)+(noisyMask?'\n#define PRISMA_MEDIUM_NOISE':'')+
     (pleats?'\n#define PRISMA_MEDIUM_PLEATS':'')+(dense?'\n#define PRISMA_MEDIUM_DENSE':'');
    this.variants.set(key,this.owner.program(vertex,source.replace('#version 300 es','#version 300 es'+defines)));
    if(this.variants.size>12){
     const [old,program]=[...this.variants].find(([id,p])=>id!==key&&p!==this.bake&&p!==this.march&&p!==this.inverse);
     this.variants.delete(old);this.owner.pendingPrograms.delete(program);this.owner.gl.deleteProgram(program.program);
    }
   }
   return this.variants.get(key);
  };
  this.bake=variant('bake',bake,warpBake);
  this.inverse=cachedWarp?variant('inverse',warpAtlasWrite,true):null;
  this.march=variant('march',march,this.warpRequested);
  return this.programs;
 }
 get programs(){return [this.bake,this.march,this.inverse].filter(Boolean);}
 prepareTargets(s,w,h,options){
  const fast=options.preview&&options.quality==='fast';
  const interactiveScale=fast?Math.max(.7,Math.cbrt(Math.min(1,options.geometryBudget??1))):1;
  const web=s.pVolumeFilaments||0;
  const granularity=s.pVolumeGrain||0,detail=Math.max(web,granularity*.82);
  const pleat=s.pVolumePleat||0,roll=s.pVolumeRoll||0;
  const mesh=!!(s.pVolumeSkin||s.pVolumeLattice||s.pVolumeDroplets);
  const sculpted=mesh?1:Math.max(s.pVolumePorosity||0,granularity,pleat,Math.abs(roll));
  let resolution=mesh?(fast?Math.round(96*interactiveScale):options.preview?124:182):fast?Math.round((48+40*detail+30*sculpted)*interactiveScale):options.preview?Math.round(72+24*detail+26*sculpted):Math.round(128+32*detail+24*sculpted);
  // Audio and Flow often change porosity by <1% on every tick. Keep the
  // same targets until detail exceeds their capacity or drops considerably.
  // Round up only for live frames. Export always uses the exact requested grid.
  const live=fast&&options.liveDynamics;
  if(live){
   if(!this.liveGrid||resolution>this.liveGrid||resolution<this.liveGrid*.82)
    this.liveGrid=Math.min(120,Math.ceil(resolution/6)*6);
   resolution=this.liveGrid;
  }
  const columns=Math.ceil(Math.sqrt(resolution)),rows=Math.ceil(resolution/columns),cell=resolution+2;
  const atlas=[resolution,columns,cell*columns,cell*rows];
  const screenScale=Math.min(1,(fast?(320+160*web+160*sculpted)*interactiveScale:options.preview?520+240*sculpted:1080+540*sculpted)/Math.max(w,h));
  let width=Math.max(1,Math.round(w*screenScale)),height=Math.max(1,Math.round(h*screenScale));
  if(live){
   const ratio=w/h,old=this.liveImage;
   if(!old||Math.abs(old.ratio-ratio)>.004||old.width<width||old.height<height||width<old.width*.81){
    const size=Math.ceil(Math.max(width,height)/32)*32;
    this.liveImage={ratio,width:Math.min(w,Math.ceil(size*Math.min(1,ratio))),height:Math.min(h,Math.ceil(size*Math.min(1,1/ratio)))};
   }
   ({width,height}=this.liveImage);
  }
  if(s.pVolumeBounce>0){
   const n=fast?24:options.preview?32:48;
   for(const name of ['fluxA','fluxB'])this.updateTarget(name,n*8,n*Math.ceil(n/8));
  }
  this.updateTarget('density',atlas[2],atlas[3]);this.updateTarget('image',width,height);
  return {atlas,interactiveScale,width,height};
 }
 draw(s,phase,w,h,options,layer,grainField,scenePhase=phase){
  this.prepare(s,options);
  const o=this.owner,g=o.gl,field=grainField?null:layer?.field,fast=options.preview&&options.quality==='fast';
  const {atlas,interactiveScale,width,height}=this.prepareTargets(s,w,h,options),resolution=atlas[0];
  const web=s.pVolumeFilaments||0,granularity=s.pVolumeGrain||0,pleat=s.pVolumePleat||0,roll=s.pVolumeRoll||0;
  const extent=(s.pCloudRadius||1)+s.pCloudHalo*.42,padding=.09+s.pVolumeTurbulence*.16+web*.58+(s.pVolumePorosity||0)*.24;
  const low=grainField?.lo||(field?.lo||[-extent,-extent,-extent]).map(v=>v-padding);
  const high=grainField?.hi||(field?.hi||[extent,extent,extent]).map(v=>v+padding);
  const frequency=Math.min(8,1.7+s.pFrequency*.7),speed=s.perfectLoop===false?s.pCycles:Math.round(s.pCycles);
  const angle=phase*(Math.PI*2)*Math.max(1,speed)*(s.pDirection||1)+((s.pMotionSeed??417)-417)*.013;
  const motion=[s.pTravel>0||Math.abs(s.pVortex)>0||s.pVolumeFilaments*s.pSignal>0?angle:0,s.pTravel,s.pVortex,s.pPropagation];
  const contraction=hasMotionPoints(s.motions?.pBreath)?s.pBreath:-1;
  const smoke=[s.pVolumePorosity||0,granularity,s.pVolumeScale??1,s.pVolumeSmoke||0];
  const domainCenter=low.map((v,i)=>(v+high[i])*.5),domainScale=2/Math.max(.0001,...high.map((v,i)=>v-low[i]));
  const smokeAngle=scenePhase*2*Math.PI*Math.max(1,speed)*(s.pDirection||1);
  const warp=flowWarpUniforms(s),deformations=deformationRows(s);
  const sourceTexture=grainField?.texture||field?.texture;
  const materialWarp=grainField&&(warp[0]||deformations.length)?[...warp,...deformations.flat(),s.positionX||0,s.positionY||0]:[];
  const points=field?activeSculptPoints(s):[];
  if(points.length)materialWarp.push('points',s.scale,s.stretchX,s.stretchY,s.stretchZ,s.volume,s.positionX,s.positionY,s.rotateX,s.rotateY,s.rotateZ,
   ...points.flatMap(p=>[p.x,p.y,p.z,p.radius,p.strength,p.swirl]));
  if(grainField&&spatialDeformationActive(s))materialWarp.push(s.fieldShift,s.fieldTwist,s.fieldPattern,JSON.stringify(s.fieldStrokes||[]),
   s.fieldRadius,s.fieldSoftness,s.fieldX,s.fieldY,s.fieldZ,s.fieldAngle,s.fieldTilt,s.fieldSeed,
   s.scale,s.rotateX,s.rotateY,s.rotateZ,s.positionX,s.positionY);
  const structure=[s.pVolumeSkin||0,s.pVolumeLattice||0,s.pVolumeDroplets||0,s.pVolumePitch||1];
  const organDye=!!grainField&&mediumSource(s)==='plant'&&web<=.001;
  const colony=!grainField&&flowing(s)?currentColony(g):null;
  const warpMap=colony?.warp?.[0];
  const key=[!!warpMap,colony?.key,colony?.count,colony?.tick,colony?.step,colony?.frame?.bind,colony?.frame?.mix,colony?.frame?.turn,colony?.frame?.back,organDye,...structure,s.pVolumeCohesion,s.pVolumeViscosity,resolution,!!field,field?.key,field?.inner,field?.atlas,field?.warp,field?.float,field?.sphere,field?.primitive,field?.form,field?.deferred,
   !!grainField,grainField?.revision,grainField?.voxel,grainField?.depositScale,...materialWarp,...low,...high,extent,s.seed,...motion,...smoke,pleat,roll,smoke[3]?smokeAngle:0,
   s.pOpening,s.pFill,s.pClumps,s.pBreath,contraction,contraction>=0?s.pCounterflow:0,s.pVolumeTurbulence,s.pVolumeFilaments,frequency,s.pPulse,s.pSignal,s.pSpeedSpread,s.pRhythm,s.structCoreDark,s.structCoreRadius].join('|');
  g.disable(g.DEPTH_TEST);g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.bindVertexArray(o.empty);
  const common=p=>{
   g.uniform1i(o.loc(p,'uVolumeTaps'),8);
   g.uniform1i(o.loc(p,'uOrganDye'),+organDye);
   o.u(p,'uFogAtlas',...atlas);o.u(p,'uFogMin',...low);o.u(p,'uFogMax',...high);
   bindDeformationStack(g,p.program,s,deformations);o.u(p,'uFlowWarp',...warp);o.u(p,'uFlowWarpCenter',s.positionX||0,s.positionY||0,0);
   if(this.spatialRequested)bindSpatialDeformation(g,p.program,s,grainField?cloudBody(s):!field&&!layer?.attachment);
  };
  if(this.key!==key||this.sourceTexture!==sourceTexture||(grainField&&grainField.revision==null)||(field?.texture&&field.key==null)){
   const p=this.bake;o.bind(this.density);g.useProgram(p.program);common(p);
   o.tex(p,'uAgentWarp',warpMap||o.seedTexture,23);
   o.u(p,'uAdvectDensity',warpMap?1:0);
   bindPointSculpt(g,k=>o.loc(p,k),points);
   if(points.length){
    o.u(p,'uPointCenter',s.positionX,s.positionY);
    o.u(p,'uPointAxes',s.stretchX*s.scale,s.stretchY*s.scale,Math.max(.06,s.stretchZ*s.volume)*s.scale);
    g.uniformMatrix3fv(o.loc(p,'uPointBasis'),false,mediumPointBasis(s));
   }
   bindBodyField(g,field,o.seedTexture,k=>o.loc(p,k));
   o.tex(p,'uSurfaceDensity',grainField?.texture||o.seedTexture,1);o.u(p,'uSurfaceMin',...low);
   o.u(p,'uSurfaceVoxel',grainField?.voxel||1);o.u(p,'uGrainWeight',grainField?1/grainField.depositScale:0);
   o.u(p,'uGrainDomain',...domainCenter,domainScale);
   o.u(p,'uSmokeAngle',smokeAngle);o.u(p,'uSmokeMaterial',...smoke);
   o.u(p,'uFogPleat',pleat);o.u(p,'uVolumeRoll',roll);
   o.u(p,'uMatrixShape',...structure);o.u(p,'uMatrixFlow',s.pVolumeCohesion||0,s.pVolumeViscosity||0);
   o.u(p,'uHasBody',+!!field);o.u(p,'uFogShape',s.pOpening,extent,s.pClumps||0,s.pBreath||0);
   o.u(p,'uFogPattern',s.pVolumeTurbulence,s.pVolumeFilaments,frequency,s.pFill);
   o.u(p,'uFogSeed',(s.seed%1601)*.013);o.u(p,'uFogMotion',...motion);
   o.u(p,'uFogCut',s.structCoreDark||0,s.structCoreRadius??.3);
   o.u(p,'uFogContraction',contraction);
   o.u(p,'uFogCounterflow',s.pCounterflow||0);
   o.u(p,'uFogLight',Math.max(1,Math.round(s.pPulse||1)),s.pSignal||0,s.pSpeedSpread||0,s.pRhythm||0);
   g.drawArrays(g.TRIANGLES,0,3);o.storeProgram(p);this.key=key;this.sourceTexture=sourceTexture;
  }
  let cube;
  if(this.inverse){
   const radius=Math.max(...high.map((x,i)=>Math.max(Math.abs(x),Math.abs(low[i]))));
   cube=[s.positionX||0,s.positionY||0,0,2.1*(flowWarpBound(s)+radius*(grainField?1:Math.max(s.stretchX,s.stretchY,s.stretchZ*s.volume,1)*s.scale))];
   this.updateTarget('inverseAtlas',512,512);
   const v=this.inverse;o.bind(this.inverseAtlas);g.useProgram(v.program);common(v);
   o.u(v,'uFieldCube',...cube);g.drawArrays(g.TRIANGLES,0,3);
  }
  const p=this.march;o.bind(this.image);g.useProgram(p.program);common(p);
  if(this.inverse){o.tex(p,'uInverseAtlas',this.inverseAtlas.texture,7);o.u(p,'uFieldCube',...cube);}
  else if(o.loc(p,'uInverseAtlas')!==null){o.tex(p,'uInverseAtlas',this.density.texture,7);o.u(p,'uFieldCube',0,0,0,0);}
  g.uniform1i(o.loc(p,'uNormalProbes'),4);
  setSpatialFieldUniforms(g,p.program,s);
  if(s.fieldDensity||s.fieldTint){
   o.u(p,'uMediumFieldFrame',Math.max(.0001,s.scale),s.positionX,s.positionY,layer?.attachment?.kind?0:1);
   if(grainField)o.u(p,'uMediumFieldAngles',s.rotateX*degrees,s.rotateY*degrees,s.rotateZ*degrees);
  }
  o.u(p,'uSmokeMaterial',...smoke);
  // A deposited point field already has its own distribution.
  const [sizes,dyes]=hostedGrainSettings(s);
  o.u(p,'uHostSize',...sizes);o.u(p,'uHostDye',...dyes);
  o.u(p,'uMistSites',grainField||!s.pCount?0:(s.sceneGrains??0),
   9+Math.cbrt(Math.max(0,s.pCount||0))*.56,Math.min(.92,.48*Math.pow(Math.max(.01,s.pSize??1.1)/1.1,.30)));
  const materialCenter=grainField?domainCenter:[0,0,0];
  o.u(p,'uSmokeDomain',...materialCenter,grainField?domainScale:1);
  o.u(p,'uVolumeRoll',roll);o.u(p,'uRollDomain',...domainCenter,domainScale);
  o.u(p,'uSmokeAngle',smokeAngle);
  o.u(p,'uPleatDetail',pleat,(s.seed%1601)*.013,s.pVolumeTurbulence,smoke[2]*(.81+.044*frequency));
  o.colorUniforms(p,s);
  o.tex(p,'uDensity',this.density.texture,0);o.tex(p,'uSurfaceDepth',layer?.depth||o.seedTexture,1);
  o.u(p,'uSurface',+!!layer?.depth);o.u(p,'uOrthographic',+(!!field||!!layer?.attachment||!!layer?.ortho));o.u(p,'uPerspectiveCloud',+!field);
  o.u(p,'uDiffusion',s.pVolumeBounce||0,Math.max(...structure.slice(0,3)),s.roughness??.38,s.iridescence||0);
  o.u(p,'uFogWeb',web);
  o.u(p,'uDensityContinuity',!s.pCount&&s.sceneGrains!=null?1-s.sceneGrains:0);
  o.u(p,'uVolumeDolly',activeVolumeTravel(s));
  o.u(p,'uFogSourceDensity',s.pVolumeDensity??1);
  const rhythm=angle*Math.max(1,Math.round(s.pPulse||1))-1.7+Math.sin(angle-.5)*(s.pSpeedSpread||0)*2.3;
  const localPhase=rhythm-Math.sin(rhythm)*(.21+.65*(s.pRhythm||0));
  const variation=1-(s.pLumaVar||0)*(.82-.82*Math.pow(.5+.5*Math.cos(angle),.7));
  const authoredFlash=hasMotionPoints(s.motions?.pSignal);
  const flare=authoredFlash?s.pSignal:Math.pow(.5+.5*Math.cos(localPhase),9.5)*(s.pSignal||0)*variation;
  const centerScale=.36+.64*s.pPropagation;
  o.u(p,'uFogFlare',(Math.sin(angle)*.46+.16*Math.sin(angle*2))*centerScale,(Math.cos(angle)*.43+.13*Math.sin(angle*3))*centerScale,Math.sin(angle)*.23*centerScale,flare*(authoredFlash?16:70));
  o.u(p,'uFogCoreLight',authoredFlash?Math.pow(flare,1.7)*950:0,authoredFlash?.105+.30*s.pPropagation+.075*Math.max(0,contraction):0);
  const opening=Math.max(0,Math.min(1,(s.pOpening-.12)/.74));
  o.u(p,'uFogClosure',contraction>=0&&!field?opening*opening*(3-2*opening):0,angle,Math.max(0,contraction));
  const authoredFront=authoredFlash&&hasMotionPoints(s.motions?.pPropagation);
  o.u(p,'uFogWave',authoredFront?.06+.5*s.pPropagation:.06+(.25+.25*Math.sin(localPhase))*(s.pPropagation||0),s.pPropagation||0);
  o.u(p,'uOutputSize',w,h);
  o.u(p,'uObjectPosition',grainField?0:s.positionX,grainField?0:s.positionY,0);
  o.u(p,'uObjectTurn',...(grainField?[0,0,0]:[s.rotateX*degrees,s.rotateY*degrees,s.rotateZ*degrees]));
  const objectScale=grainField?[1,1,1]:[s.scale*s.stretchX,s.scale*s.stretchY,s.scale*Math.max(.06,s.stretchZ*s.volume)];
  o.u(p,'uObjectScale',...objectScale);
  const excursion=grainField?0:flowWarpBound(s);
  o.u(p,'uFogWarpExcursion',excursion);
  g.uniform1i(o.loc(p,'uFogGrains'),+!!grainField);
  o.u(p,'uFogMaterial',(s.pVolumeDensity??1)*(.65+8*s.scattering+2*s.subsurface+1.7*s.translucency)*Math.sqrt(s.thickness??1),s.environmentPower,s.emission*.16,authoredFlash?.55+s.glow*1.45:.9+s.glow*1.85);
  o.u(p,'uFogOptics',s.absorption,s.pVolumeShadow,s.scatterDirection,9+s.emission*17);
  const detail=Math.max(web,...structure.slice(0,3));
  const steps=fast?(48+48*detail)*interactiveScale:options.preview?72+56*detail:128+64*detail;
  const shortestSide=Math.max(.001,Math.min(...high.map((v,i)=>(v-low[i])*objectScale[i])));
  g.uniform1i(o.loc(p,'uSteps'),Math.round(steps*(1+Math.min(fast?.35:1,2*excursion/shortestSide))));
  o.u(p,'uEnvironment',['studio','sunset','neon','sky','aquarium','aurora','city'].indexOf(s.environment),(s.environmentAngle||0)*degrees,s.environmentPower,0);
  o.u(p,'uSkyPose',(s.environmentAngle||0)*degrees,s.metal||0,0);
  const n=fast?24:options.preview?32:48;
  o.u(p,'uIllumSize',n);
  let illumination=this.density.texture;
  if(s.pVolumeBounce>0){
   // Sampling at grid centres avoids leaking radiance across slice edges.
   const iterations=fast?3:5;
   for(let i=1;i<=iterations;i++){
    const name=i%2?'fluxA':'fluxB';
    o.bind(this[name]);o.tex(p,'uDensity',this.density.texture,0);
    o.tex(p,'uIncident',illumination,6);g.uniform1i(o.loc(p,'uScatterPass'),i);
    g.drawArrays(g.TRIANGLES,0,3);illumination=this[name].texture;
   }
   o.bind(this.image);
  }
  g.uniform1i(o.loc(p,'uScatterPass'),0);o.tex(p,'uIncident',illumination,6);
  if(picking(g))probe(g,()=>g.drawArrays(g.TRIANGLES,0,3));g.drawArrays(g.TRIANGLES,0,3);o.storeProgram(p);g.bindVertexArray(null);
  return this.image.texture;
 }
 updateTarget(name,w,h){
  const old=this[name];if(old?.w===w&&old.h===h)return;
  this.dropTarget(name);this[name]=this.owner.target(w,h);
 }
 dropTarget(name){
  const t=this[name];if(!t)return;
  const g=this.owner.gl;g.deleteTexture(t.texture);g.deleteFramebuffer(t.fbo);this[name]=null;
 }
 release(){this.liveGrid=0;this.liveImage=null;this.dropTarget('fluxA');this.dropTarget('fluxB');this.dropTarget('inverseAtlas');this.dropTarget('image');this.dropTarget('density');this.key='';this.sourceTexture=null;}
 dispose(){
  this.release();
  for(const p of this.variants.values()){this.owner.pendingPrograms.delete(p);this.owner.gl.deleteProgram(p.program);}
 }
}
