import {veilDomainGLSL} from './veil-domain.js?v=45764d7bce75';
// Reconstruct a surface from the actual, immutable grain IDs. This is a finite
// 128^3 density reconstruction, not a UV envelope or a second procedural shape.
// The only GPU readback is the final min/max pair (32 bytes) used to bound the
// number of adjacent slices deposited by every grain. No grains are decimated.
const RESOLUTION=128,COLUMNS=16,ROWS=8,PITCH=RESOLUTION+2;
const screen=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const precision=`precision highp float;precision highp int;precision highp sampler2D;`;

// Read the live veil mesh before transparency sorting. Interpolate the same
// triangle as the visible layer, with the same forces, orientation and cuts.
const veilDensityFragment=common=>`#version 300 es
${precision}
${common}
uniform float uVeilMorph,uVeilSourceKind,uVeilFromForm,uHostRadius;
uniform sampler2D uSurfaceSeeds;
uniform ivec2 uSurfaceSampleSize;
uniform int uSurfaceCount;
uniform vec3 uSheetShape;
${veilDomainGLSL}
layout(location=0) out vec4 surfacePosition;
layout(location=1) out vec4 surfaceColor;
void main(){
 ivec2 pixel=ivec2(gl_FragCoord.xy);int id=pixel.x+pixel.y*uSurfaceSampleSize.x;
 surfacePosition=surfaceColor=vec4(0.);
 if(id>=uSurfaceCount)return;
 vec2 coords=fract((float(id)+.5)*vec2(.754877666,.569840296))*uSheetShape.xy;
 ivec2 a=ivec2(min(floor(coords),uSheetShape.xy-1.));
 vec2 f=coords-vec2(a);
 int layer=id%int(uSheetShape.z);
 a.y+=layer*(int(uSheetShape.y)+1);
 vec3 weights=vec3(1.-max(f.x,f.y),abs(f.x-f.y),min(f.x,f.y)),point=vec3(0.),local=vec3(0.);
 for(int i=0;i<3;i++){
  ivec2 cell=a+(i==0?ivec2(0):i==2?ivec2(1):f.x>f.y?ivec2(1,0):ivec2(0,1));
  vec3 p=texelFetch(uSurfaceSeeds,ivec2(3*cell.x,cell.y),0).xyz,section;
  point+=weights[i]*veilPoint(p,section);
  local+=weights[i]*section;
 }
 if(any(isnan(point))||any(isinf(point))||geometrySection(local)>0.)return;
 surfacePosition=vec4(point,uHostRadius*.56);
 surfaceColor=vec4(1.);
}`;
const plantFragment=`#version 300 es
${precision}
uniform sampler2D uSurfaceSeeds;
uniform ivec2 uSurfaceSampleSize;
uniform int uSurfaceCount;
uniform float uHostRadius;
layout(location=0) out vec4 surfacePosition;
layout(location=1) out vec4 surfaceColor;
void main(){
 ivec2 pixel=ivec2(gl_FragCoord.xy);int id=pixel.x+pixel.y*uSurfaceSampleSize.x;
 surfacePosition=vec4(0.);surfaceColor=vec4(0.);
 if(id>=uSurfaceCount)return;
 if(uHostRadius>0.){
  int pitch=textureSize(uSurfaceSeeds,0).x;
  ivec2 at=ivec2((2*id)%pitch,(2*id)/pitch);
  vec4 host=texelFetch(uSurfaceSeeds,at,0);
  if(host.w<=1.||any(isnan(host))||any(isinf(host)))return;
  surfacePosition=vec4(host.xyz,clamp(host.w-1.,uHostRadius*.12,uHostRadius*1.6));
  surfaceColor=vec4(texelFetch(uSurfaceSeeds,at+ivec2(1,0),0).rgb,1.);
  return;
 }
}`;
const sampleFragment=grainGLSL=>`#version 300 es
${precision}
${grainGLSL}
uniform sampler2D uSurfaceSeeds;
uniform ivec2 uSurfaceSampleSize;
uniform int uSurfaceCount;
uniform bool uSurfaceDensityOnly;
uniform float uHostRadius;
layout(location=0) out vec4 surfacePosition;
layout(location=1) out vec4 surfaceColor;
void main(){
 ivec2 pixel=ivec2(gl_FragCoord.xy);int id=pixel.x+pixel.y*uSurfaceSampleSize.x;
 surfacePosition=vec4(0.);surfaceColor=vec4(0.);
 if(id>=uSurfaceCount)return;
 vec4 seed=grainSeed(uSurfaceSeeds,id);
 vec3 p;
 if(seed.w<uWovenGrains.x){
  if(!uSurfaceDensityOnly)return;
  vec3 n;float coverage;vec2 offset;
  p=wovenGrain(seed,n,coverage,offset);
  if(coverage<=0.)return;
 }else p=attachedPosition(seed,uPhase);
 float diameter=grainDiameter(seed,id,p),trueSize=diameter*uResolution.y/1080.;
 float radius=trueSize*mix(max(2.,7.5-p.z)/(2.6*uResolution.y),1.7/min(uResolution.x,uResolution.y),uStudioPerspective);
 if(any(isnan(p))||any(isinf(p))||radius<=0.||p.z< -100.)return;
 surfacePosition=vec4(p,radius);
 surfaceColor=uSurfaceDensityOnly?vec4(1.):vec4(particleColor(seed,p)*cellLightFactor(seed),1.);
}`;

const reduceFragment=`#version 300 es
${precision}
uniform sampler2D uSurfaceLow,uSurfaceHigh;
uniform sampler2D uPreviousPositions,uPreviousColors,uCurrentColors;
uniform ivec2 uSurfaceInputSize;
uniform int uSurfaceFirst,uCompareSamples;
layout(location=0) out vec4 minimumPoint;
layout(location=1) out vec4 maximumPoint;
void main(){
 ivec2 base=ivec2(gl_FragCoord.xy)*2;
 // The minimum radius is unused. Carry an exact all-samples-equal bit in W.
 minimumPoint=vec4(vec3(1.e30),1.);maximumPoint=vec4(-1.e30);
 for(int y=0;y<2;y++)for(int x=0;x<2;x++){
  ivec2 p=base+ivec2(x,y);if(any(greaterThanEqual(p,uSurfaceInputSize)))continue;
  vec4 lo=texelFetch(uSurfaceLow,p,0),hi=uSurfaceFirst==1?lo:texelFetch(uSurfaceHigh,p,0);
  if(uSurfaceFirst==1){
   if(uCompareSamples==1){
    if(any(notEqual(lo,texelFetch(uPreviousPositions,p,0)))||
       any(notEqual(texelFetch(uCurrentColors,p,0),texelFetch(uPreviousColors,p,0))))minimumPoint.w=0.;
   }
   if(lo.w<=0.)continue;
   lo.w=1.;
  }
  minimumPoint=min(minimumPoint,lo);maximumPoint=max(maximumPoint,hi);
 }
}`;

const splatVertex=`#version 300 es
${precision}
uniform sampler2D uSurfacePositions,uSurfaceColors;
uniform ivec2 uSurfaceSampleSize;
uniform vec3 uSurfaceMin;
uniform vec4 uSurfaceGrid;
uniform int uSurfaceSliceCount,uSurfaceSliceHalf;
flat out vec3 vCenter,vPigment;
flat out float vRadius;
flat out int vSlice;
void main(){
 int id=gl_InstanceID/uSurfaceSliceCount,offset=gl_InstanceID%uSurfaceSliceCount-uSurfaceSliceHalf;
 ivec2 pixel=ivec2(id%uSurfaceSampleSize.x,id/uSurfaceSampleSize.x);
 vec4 samplePoint=texelFetch(uSurfacePositions,pixel,0);
 vCenter=(samplePoint.xyz-uSurfaceMin)/uSurfaceGrid.x;
 vRadius=max(uSurfaceGrid.y,(samplePoint.w*uSurfaceGrid.z+uSurfaceGrid.w)/uSurfaceGrid.x);
 vSlice=int(floor(vCenter.z))+offset;
 vPigment=texelFetch(uSurfaceColors,pixel,0).rgb;
 int vertex=gl_VertexID%6;
 vec2 corner=vertex==0?vec2(-1.,-1.):vertex==1?vec2(1.,-1.):vertex==2?vec2(-1.,1.):vertex==3?vec2(-1.,1.):vertex==4?vec2(1.,-1.):vec2(1.,1.);
 vec2 tile=vec2(vSlice%${COLUMNS},vSlice/${COLUMNS});
 // Grid samples occupy texel centres; one clear guard texel prevents filtering
 // between unrelated atlas slices. Slice clipping is repeated in the fragment.
 vec2 atlas=tile*${PITCH}.+vec2(1.5)+vCenter.xy+corner*(vRadius+1.);
 gl_Position=vec4(atlas/vec2(${PITCH*COLUMNS}.,${PITCH*ROWS}.)*2.-1.,0.,1.);
 if(samplePoint.w<=0.||vSlice<0||vSlice>=${RESOLUTION}||abs(float(vSlice)-vCenter.z)>vRadius)
  gl_Position=vec4(2.,2.,2.,1.);
}`;

const splatFragment=`#version 300 es
${precision}
flat in vec3 vCenter,vPigment;
flat in float vRadius;
flat in int vSlice;
uniform float uSurfaceDepositScale;
out vec4 color;
void main(){
 vec2 tile=vec2(vSlice%${COLUMNS},vSlice/${COLUMNS});
 vec2 grid=gl_FragCoord.xy-tile*${PITCH}.-vec2(1.5);
 if(any(lessThan(grid,vec2(0.)))||any(greaterThan(grid,vec2(${RESOLUTION-1}.))))discard;
 vec3 d=vec3(grid,float(vSlice))-vCenter;
 float r2=dot(d,d)/(vRadius*vRadius);if(r2>=1.)discard;
 float kernel=pow(1.-r2,3.);
 color=vec4(vPigment*kernel,kernel)*uSurfaceDepositScale;
}`;

// Filter the 3D position density before finding its surface. Smoothing normals
// alone would still leave separate bulges and gaps in the geometry.
const densityFilterFragment=`#version 300 es
${precision}
uniform sampler2D uDensitySource;
uniform ivec3 uDensityAxis;
uniform vec3 uDensityOccupancy;
uniform float uDensitySpread;
out vec4 color;
vec4 cell(ivec3 voxel){
 if(any(lessThan(voxel,ivec3(0)))||any(greaterThanEqual(voxel,ivec3(${RESOLUTION}))))return vec4(0.);
 ivec2 tile=ivec2(voxel.z%${COLUMNS},voxel.z/${COLUMNS});
 vec4 density=texelFetch(uDensitySource,tile*${PITCH}+voxel.xy+1,0);
 if(uDensityOccupancy.z<.5)return density;
 float occupancy=smoothstep(uDensityOccupancy.x,uDensityOccupancy.y,density.a);
 return vec4(density.rgb/max(1.e-20,density.a),1.)*occupancy;
}
void main(){
 ivec2 pixel=ivec2(gl_FragCoord.xy),tile=pixel/${PITCH};
 ivec3 voxel=ivec3(pixel-tile*${PITCH}-1,tile.x+tile.y*${COLUMNS});
 if(any(lessThan(voxel,ivec3(0)))||any(greaterThanEqual(voxel,ivec3(${RESOLUTION})))){color=vec4(0.);return;}
 color=cell(voxel)*.36;
 if(uDensitySpread<1.)color+=(cell(voxel-uDensityAxis)+cell(voxel+uDensityAxis))*(.22*(1.-uDensitySpread));
 color+=(cell(voxel-2*uDensityAxis)+cell(voxel+2*uDensityAxis))*mix(.10,.22,uDensitySpread);
 if(uDensitySpread>0.)color+=(cell(voxel-4*uDensityAxis)+cell(voxel+4*uDensityAxis))*(.10*uDensitySpread);
}`;

export const grainDensityFieldGLSL=linear=>`
uniform sampler2D uSurfaceDensity;
uniform vec3 uSurfaceMin;
uniform float uSurfaceVoxel;
vec4 surfaceSlice(vec2 xy,int z){
 xy=clamp(xy,vec2(0.),vec2(${RESOLUTION-1}.));z=clamp(z,0,${RESOLUTION-1});
 ivec2 tile=ivec2(z%${COLUMNS},z/${COLUMNS})*${PITCH}+ivec2(1);
 ${linear?`return texture(uSurfaceDensity,(vec2(tile)+xy+.5)/vec2(${PITCH*COLUMNS}.,${PITCH*ROWS}.));`:`ivec2 a=ivec2(floor(xy)),b=min(a+1,ivec2(${RESOLUTION-1}));vec2 f=fract(xy);
 return mix(mix(texelFetch(uSurfaceDensity,tile+a,0),texelFetch(uSurfaceDensity,tile+ivec2(b.x,a.y),0),f.x),mix(texelFetch(uSurfaceDensity,tile+ivec2(a.x,b.y),0),texelFetch(uSurfaceDensity,tile+b,0),f.x),f.y);`}
}
vec4 surfaceField(vec3 p){
 vec3 q=(p-uSurfaceMin)/uSurfaceVoxel;
 if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(${RESOLUTION-1}.))))return vec4(0.);
 int z=int(floor(q.z));return mix(surfaceSlice(q.xy,z),surfaceSlice(q.xy,z+1),fract(q.z));
}`;
const marchFragment=(grainGLSL,linear)=>`#version 300 es
${precision}
${grainGLSL}
${grainDensityFieldGLSL(linear)}
uniform sampler2D uGrainImage;
uniform vec3 uSurfaceMax;
uniform float uSurfaceAmount,uSurfaceIso,uGrainImageGain,uOpticalSheet;
uniform vec4 uSurfaceViewport;
uniform float uSurfacePass,uSurfaceShadowHeight;
uniform vec3 uSurfaceShadowLight;
out vec4 color;
bool surfaceInterval(vec3 origin,vec3 direction,vec3 low,vec3 high,out vec2 span){
 span=vec2(-1.e30,1.e30);
 for(int axis=0;axis<3;axis++){
  if(abs(direction[axis])<1.e-9){if(origin[axis]<low[axis]||origin[axis]>high[axis])return false;}
  else{vec2 t=vec2(low[axis]-origin[axis],high[axis]-origin[axis])/direction[axis];span.x=max(span.x,min(t.x,t.y));span.y=min(span.y,max(t.x,t.y));}
 }
 span.x=max(0.,span.x);return span.y>=span.x;
}
bool surfaceHit(vec3 origin,vec3 direction,vec3 low,vec3 high,out vec3 hit){
 vec2 span;if(!surfaceInterval(origin,direction,low,high,span))return false;
 // A half-voxel step resolves the compact reconstruction kernel. The longest
 // possible diagonal of this cubic atlas needs fewer than 444 steps.
 float stride=uSurfaceVoxel*.5,last=span.x,t=span.x;
 for(int i=0;i<448;i++){
  if(surfaceField(origin+direction*t).a>=uSurfaceIso){
   float a=last,b=t;for(int refine=0;refine<7;refine++){float m=(a+b)*.5;if(surfaceField(origin+direction*m).a>=uSurfaceIso)b=m;else a=m;}
   hit=origin+direction*((a+b)*.5);return true;
  }
  if(t>=span.y)break;last=t;t=min(span.y,t+stride);
 }
 return false;
}
void cameraRay(vec2 ndc,out vec3 origin,out vec3 direction){
 if(uVolumeDolly>0.){volumeCameraRay(ndc,uResolution,uVolumeCameraProjection,uVolumeDolly,origin,direction);return;}
 if(uStudioPerspective>.5){origin=vec3(ndc*uResolution/min(uResolution.x,uResolution.y)*1.7,uSurfaceMax.z+uSurfaceVoxel);direction=vec3(0.,0.,-1.);}
 else{origin=vec3(0.,0.,7.5);direction=normalize(vec3(ndc*vec2(uResolution.x/uResolution.y,1.)/2.6,-1.));}
}
bool primaryHit(vec2 ndc,out vec3 hit){
 vec3 origin,direction;cameraRay(ndc,origin,direction);
 if(uStudioPerspective>.5||uVolumeDolly>0.)return surfaceHit(origin,direction,uSurfaceMin,uSurfaceMax,hit);
 // project() has a constant-depth near segment above z5.5. Respect that exact
 // existing projection instead of dropping samples when the camera is inside.
 if(uSurfaceMax.z>5.5){
  vec3 nearOrigin=vec3(ndc*vec2(uResolution.x/uResolution.y,1.)*(2./2.6),uSurfaceMax.z+uSurfaceVoxel);
  if(surfaceHit(nearOrigin,vec3(0.,0.,-1.),vec3(uSurfaceMin.xy,max(5.5,uSurfaceMin.z)),uSurfaceMax,hit))return true;
 }
 if(uSurfaceMin.z>=5.5)return false;
 return surfaceHit(origin,direction,uSurfaceMin,vec3(uSurfaceMax.xy,min(5.5,uSurfaceMax.z)),hit);
}
void main(){
 vec2 ndc=(gl_FragCoord.xy-uSurfaceViewport.xy)/uSurfaceViewport.zw*2.-1.;vec3 hit;bool found=false;
 vec4 grains=vec4(0.);
 vec4 radiance=vec4(0.);
 if(uSurfacePass<.5&&(uGrainImageGain>0.||uOpticalSheet>0.)){
  ivec2 pixel=ivec2(gl_FragCoord.xy-uSurfaceViewport.xy);
  vec4 source=texelFetch(uGrainImage,pixel,0);
  grains=source*uGrainImageGain;
  if(uOpticalSheet>0.){
   // A screen footprint keeps sub-voxel folds and rejects isolated fringe grains.
   // Normals and depth still come from the 3D density, including at a grazing angle.
   ivec2 last=textureSize(uGrainImage,0)-1;
   int spread=max(1,int(round(uSurfaceViewport.w/540.)));
   for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec4 tap=texelFetch(uGrainImage,clamp(pixel+ivec2(x,y)*spread,ivec2(0),last),0);
    radiance+=tap*(float((3-abs(y))*(3-abs(x)))/81.);
   }
  }
 }
 if(uSurfacePass>1.5){
  vec3 origin=uOpticalOrigin+(uOpticalRight*ndc.x+uOpticalUp*ndc.y)*uOpticalView.x;
  found=surfaceHit(origin,normalize(uOpticalForward),uSurfaceMin,uSurfaceMax,hit);
 }else if(uSurfacePass>.5){
  vec3 origin,direction;cameraRay(ndc,origin,direction);
  if(abs(direction.y)<1.e-7)discard;
  float t=(uSurfaceShadowHeight-origin.y)/direction.y;if(t<=0.)discard;
  vec3 receiver=origin+direction*t,lightRay=normalize(receiver-uSurfaceShadowLight);
  found=surfaceHit(uSurfaceShadowLight,lightRay,uSurfaceMin,uSurfaceMax,hit);
  if(found&&(hit.y<=uSurfaceShadowHeight||distance(hit,uSurfaceShadowLight)>=distance(receiver,uSurfaceShadowLight)))found=false;
 }else found=primaryHit(ndc,hit);
 if(!found){
  if(uSurfacePass<.5)grains+=radiance*(1.-uGrainImageGain)*uOpticalSheet;
  if(grains.a<=0.)discard;
  color=grains;gl_FragDepth=1.;return;
 }
 float alpha=clamp(uSurfaceAmount*uFinish.z,0.,1.);
 if(uSurfacePass>1.5){
  float depth=clamp(opticalCoordinate(hit).z,0.,.999999);gl_FragDepth=depth;
  vec3 packed=fract(depth*vec3(1.,255.,65025.));packed-=packed.yzz*vec3(1./255.,1./255.,0.);
  color=vec4(packed,alpha);return;
 }
 vec4 clip=project(hit);gl_FragDepth=clamp(clip.z/clip.w*.5+.5,0.,1.);
 if(uSurfacePass>.5){float a=1.-exp(-alpha);color=vec4(vec3(a),a);return;}
 vec3 e=vec3(uSurfaceVoxel*1.45,0.,0.);
 vec3 gradient=vec3(surfaceField(hit+e.xyy).a-surfaceField(hit-e.xyy).a,surfaceField(hit+e.yxy).a-surfaceField(hit-e.yxy).a,surfaceField(hit+e.yyx).a-surfaceField(hit-e.yyx).a);
 vec3 normal=-gradient/max(1.e-10,length(gradient));
 vec4 field=surfaceField(hit);vec3 base=field.rgb/max(1.e-20,field.a);
 float facing=abs(dot(normal,normalize(vec3(0.,0.,7.5)-hit)));
 if(uGrainCoat.w>0.)alpha*=smoothstep(0.,2.*uGrainCoat.w,facing);
 alpha*=particleWallCoverage(sqrt(max(0.,1.-facing*facing)));
 vec3 shaded=shadeParticle(base,hit,normal);
 // Restore shading at real concave joins without lighting the old grain bumps.
 float nearby=surfaceField(hit+normal*uSurfaceVoxel*3.).a;
 float contact=smoothstep(uSurfaceIso*.44,uSurfaceIso,nearby);
 shaded*=1.-.20*uFinish.y*uFinish.z*contact;
 vec4 surface=vec4(shaded*alpha,alpha);
 if(uOpticalSheet>0.){
  float mass=max(0.,radiance.a);
  vec3 skin=mix(radiance.rgb,shaded*mass,.38);
  vec4 film=vec4(skin/(1.+.04*mass),mass)*(1.-uGrainImageGain);
  surface=mix(surface,film,uOpticalSheet);
  if(surface.a+grains.a<.00001)discard;
 }
 color=grains+surface;
}`;

// Pure planning helper: no camera-origin guess and no omission of distant jets.
export function particleSurfaceGrid(low,high,maxRadius,state={}){
 // Cover the luminous footprint of broad, soft sprites as well as their core.
 const footprint=Math.min(1,Math.max(0,((state.pSize??1)-8)/72));
 const radiusScale=Math.max(.01,Number(state.pSkinScale??1))*(1+footprint*.4);
 const thickness=Math.max(0,Number(state.pSkinThickness)||0)*Math.abs(Number(state.scale)||1);
 const extent=high.map((v,i)=>Math.max(1.e-7,v-low[i])),span=Math.max(1.e-5,...extent);
 const count=Math.max(1,Math.round(state.pCount||1)),fill=Math.max(0,Math.min(1,state.pFill??1));
 const axes=extent.map(v=>v*.5),power=1.6075;
 const area=4*Math.PI*Math.pow((Math.pow(axes[0]*axes[1],power)+Math.pow(axes[0]*axes[2],power)+Math.pow(axes[1]*axes[2],power))/3,1/power);
 const volume=4*Math.PI*axes[0]*axes[1]*axes[2]/3;
 const spacing=Math.sqrt(area/count)*(1-fill)+Math.cbrt(volume/count)*fill;
 const initialVoxel=Math.max((span+2*(Math.max(0,maxRadius)*radiusScale+thickness))/(RESOLUTION-5),1.e-6);
 // Reconstruction bandwidth follows the actual sample spacing. A compact
 // polynomial kernel needs twice its bandwidth as support radius. Limit only
 // this automatic cohesion, never the authored size/thickness or grain count.
 const cohesion=Math.min(10*initialVoxel,(1.6-.82*footprint)*spacing*radiusScale);
 const physical=Math.max(Math.max(0,maxRadius)*radiusScale,cohesion)+thickness;
 // Leave room for both compact filters without clipping their supports.
 const voxel=Math.max((span+2*physical)/(RESOLUTION-29),1.e-6);
 const minimumKernelVoxels=Math.max(1.6,(cohesion+thickness)/voxel);
 const support=Math.max(minimumKernelVoxels*voxel,physical),side=voxel*(RESOLUTION-1);
 const center=low.map((v,i)=>(v+high[i])*.5),minimum=center.map(v=>v-side*.5),maximum=center.map(v=>v+side*.5);
 const sliceHalf=Math.ceil(support/voxel)+1,sliceCount=Math.min(RESOLUTION,2*sliceHalf+1);
 return {minimum,maximum,voxel,support,radiusScale,thickness,sliceHalf,sliceCount,minimumKernelVoxels,spacing,cohesion};
}

export class ParticleSurface{
 constructor(owner,grainGLSL){
  this.owner=owner;this.gl=owner.gl;this.targets=[];this.reductions=[];this.samples=null;this.stats=null;this.revision=0;
  const g=this.gl;
  if(!owner.float)throw Error('La superficie dei granelli richiede buffer GPU in virgola mobile (EXT_color_buffer_float).');
  this.floatBlend=!!g.getExtension('EXT_float_blend');
  // Half-float blending is available with color-buffer-float. Normalize its
  // deposition and iso value together, avoiding overflow without removing IDs.
  // Its lower precision is reported in stats instead of pretending to be32F.
  this.linear=this.floatBlend?!!g.getExtension('OES_texture_float_linear'):true;
  this.reduceProgram=owner.program(screen,reduceFragment);
  this.splatProgram=owner.program(splatVertex,splatFragment);
  this.densityFilterProgram=owner.program(screen,densityFilterFragment);
  this.grainGLSL=grainGLSL;
 }
 get sheetProgram(){return this.sheetDensity??=this.owner.program(screen,veilDensityFragment(this.grainGLSL));}
 get sampleProgram(){return this.pointDensity??=this.owner.program(screen,sampleFragment(this.grainGLSL));}
 get plantProgram(){return this.plantDensity??=this.owner.program(screen,plantFragment);}
 densityPasses(kind){return [kind==='plant'?this.plantProgram:kind==='veil'?this.sheetProgram:this.sampleProgram,this.reduceProgram,this.splatProgram,this.densityFilterProgram];}
 get densityPrograms(){return this.densityPasses('grains');}
 get marchProgram(){return this.surfaceMarch??=this.owner.program(screen,marchFragment(this.grainGLSL,this.linear),null,true);}
 get programs(){return [...this.densityPrograms,this.marchProgram];}
 prepare(){return this.programs;}
 target(width,height,formats,linear=false){
  const g=this.gl,fbo=g.createFramebuffer(),textures=[];g.bindFramebuffer(g.FRAMEBUFFER,fbo);
  for(let i=0;i<formats.length;i++){
   const texture=g.createTexture();textures.push(texture);g.bindTexture(g.TEXTURE_2D,texture);
   const format=formats[i],type=format===g.RGBA16F?g.HALF_FLOAT:g.FLOAT;
   g.texImage2D(g.TEXTURE_2D,0,format,width,height,0,g.RGBA,type,null);
   for(const key of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,key,linear?g.LINEAR:g.NEAREST);
   for(const key of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,key,g.CLAMP_TO_EDGE);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,texture,0);
  }
  g.drawBuffers(textures.map((_,i)=>g.COLOR_ATTACHMENT0+i));
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){for(const t of textures)g.deleteTexture(t);g.deleteFramebuffer(fbo);throw Error('Buffer superficie dei granelli non disponibile.');}
  const result={fbo,textures,texture:textures[0],w:width,h:height,bytes:width*height*formats.reduce((n,f)=>n+(f===g.RGBA16F?8:16),0)};this.targets.push(result);return result;
 }
 allocate(count){
  const g=this.gl,width=Math.min(1024,g.getParameter(g.MAX_TEXTURE_SIZE)),height=Math.ceil(count/width);
  if(height>g.getParameter(g.MAX_TEXTURE_SIZE))throw Error('Troppi granelli per la memoria delle coordinate GPU.');
  if(this.sampleTarget?.w===width&&this.sampleTarget?.h===height)return;
  this.release();this.sampleTarget=this.target(width,height,[g.RGBA32F,g.RGBA16F]);
  let w=width,h=height;
  do{w=Math.max(1,Math.ceil(w/2));h=Math.max(1,Math.ceil(h/2));this.reductions.push(this.target(w,h,[g.RGBA32F,g.RGBA32F]));}while(w>1||h>1);
  this.density=this.target(PITCH*COLUMNS,PITCH*ROWS,[this.floatBlend?g.RGBA32F:g.RGBA16F],this.linear);
  this.densityScratch=this.target(PITCH*COLUMNS,PITCH*ROWS,[this.floatBlend?g.RGBA32F:g.RGBA16F],this.linear);
 }
 drawGrainImage(width,height,opacity,drawGrains){
  const o=this.owner,g=this.gl;
  this.grainImage??=this.target(width,height,[g.RGBA16F]);
  o.bind(this.grainImage);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
  g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFunc(g.ONE,g.ONE);
  drawGrains(opacity,this.grainImage);
  g.bindVertexArray(o.empty);
 }
 filterVolume(start,spread=0,occupancy=null){
  const o=this.owner,g=this.gl,p=this.densityFilterProgram;
  let input=start,output=start===this.density?this.densityScratch:this.density;
  g.disable(g.BLEND);g.useProgram(p.program);
  o.u(p,'uDensitySpread',spread);
  for(let axis=0;axis<3;axis++){
   o.bind(output);o.tex(p,'uDensitySource',input.texture,0);
   g.uniform3i(o.loc(p,'uDensityAxis'),axis===0?2:0,axis===1?2:0,axis===2?2:0);
   o.u(p,'uDensityOccupancy',occupancy?.[0]??0,occupancy?.[1]??0,occupancy&&axis===0?1:0);
   g.drawArrays(g.TRIANGLES,0,3);
   [input,output]=[output,input];
  }
  return input;
 }
 captureDensity(s,phase,options){
  if(options?.cancelled?.())return false;
  const o=this.owner,previous=this.cachedVolume;
  // On a held frame, free seeds and versioned body samples can be compared
  // without reading from the GPU. Unversioned live inputs still use the
  // exact position/radius comparison in draw().
  const held=this.capturePhase===phase;this.capturePhase=phase;
  const attachment=o.studioLayer?.attachment;
  const knownSource=!o.studioLayer||attachment?.kind===1||attachment?.kind===2&&attachment.key!=null;
  let key;
  if(!s.ultra?.enabled&&held&&knownSource&&!o.shadowPass&&!s.pLiving&&!s._dynamics&&!s._grainField&&
     !s.forcePoints?.length&&!s.forcePaths?.length&&!s.bodyForces?.length){
   const {lights,playground,audioClip,layerMemory,pVolumeDensity,fieldTint,fieldFiberLength,fieldDensity,...sampleState}=s;
   if(!s.fieldGrainSize&&!s.fieldShift&&!s.fieldTwist){
    for(const k of ['fieldPattern','fieldX','fieldY','fieldZ','fieldRadius','fieldSoftness','fieldAngle','fieldTilt','fieldSeed'])delete sampleState[k];
   }
   key=JSON.stringify([phase,o.width,o.height,attachment&&[attachment.kind,attachment.key,attachment.inner,attachment.lo,attachment.hi,attachment.width,attachment.height],sampleState]);
   if(previous?.densityOnly&&previous.inputKey===key&&previous.seeds===o.seedTexture&&previous.attachmentTexture===attachment?.texture){
    this.stats={...this.stats,reused:true,samplesReused:true,boundsReadbackMs:0};
    return previous.field;
   }
  }
  const field=this.draw(s,phase,1,options,null,true);
  if(field){this.cachedVolume.inputKey=key;this.cachedVolume.seeds=o.seedTexture;this.cachedVolume.attachmentTexture=attachment?.texture;}
  return field;
 }
 // A live deck has a GPU completion fence. Collect the 32-byte grid
 // bounds behind that fence, before the next submission. Only the padded
 // grid follows by one frame, never the positions, colour or density.
 collectBounds(){
  const g=this.gl;
  if(!this.boundsBuffer||!this.pendingPose)return;
  g.bindBuffer(g.PIXEL_PACK_BUFFER,this.boundsBuffer);
  try{
   const values=new Float32Array(8);
   g.getBufferSubData(g.PIXEL_PACK_BUFFER,0,values);
   this.lastBounds={pose:this.pendingPose,values};
  }finally{g.bindBuffer(g.PIXEL_PACK_BUFFER,null);this.pendingPose=null;}
 }
 readGrid(s,phase,count,options,low,high){
  const g=this.gl,pose=[s.seed,count,phase,s.scale,s.positionX,s.positionY,s.rotateX,s.rotateY,s.rotateZ,s.flowCameraDepth??0],
   previous=this.lastBounds,prior=previous?.pose,v=previous?.values;
  const continuous=options?.queueBounds&&prior&&prior[0]===pose[0]&&prior[1]===count&&
   Math.abs(phase-prior[2])<.08&&Math.abs(s.scale-prior[3])<.065*s.scale&&
   Math.hypot(s.positionX-prior[4],s.positionY-prior[5])<.05*s.scale&&
   Math.hypot(s.rotateX-prior[6],s.rotateY-prior[7],s.rotateZ-prior[8])<5&&
   Math.abs(pose[9]-prior[9])<.05&&v[7]>0&&v.every(Number.isFinite)&&v[0]<=v[4];
  this.lastBounds=null;this.pendingPose=null;
  if(continuous){
   const fresh=!this.boundsBuffer;
   this.boundsBuffer??=g.createBuffer();
   if(this.boundsBuffer){
    g.bindBuffer(g.PIXEL_PACK_BUFFER,this.boundsBuffer);
    try{
     if(fresh)g.bufferData(g.PIXEL_PACK_BUFFER,32,g.STREAM_READ);
     g.readBuffer(g.COLOR_ATTACHMENT0);g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,0);
     g.readBuffer(g.COLOR_ATTACHMENT1);g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,16);
    }finally{g.bindBuffer(g.PIXEL_PACK_BUFFER,null);}
    this.pendingPose=pose;options.queueBounds(this);
    low.set(v.subarray(0,4));high.set(v.subarray(4));
    low[3]=0; // the equality flag belongs to the preceding frame
    return;
   }
  }
  g.readBuffer(g.COLOR_ATTACHMENT0);g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,low);
  g.readBuffer(g.COLOR_ATTACHMENT1);g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,high);
  if(options?.queueBounds)this.lastBounds={pose,values:new Float32Array([...low,...high])};
 }
 draw(s,phase,amount,options={},drawGrains,densityOnly=false){
  const count=Math.max(0,Math.round(s.pCount||0));
  if(!(amount>0)||!count)return false;
  if(options.cancelled?.())return false;
  const o=this.owner,g=this.gl;
  // The live volume pass follows the completed geometry. Its caller rebinds
  // all blend/depth state for the next pass. Skip driver round trips while
  // the other deck is compiling. Standalone surface calls preserve all state.
  const previous=densityOnly&&options.liveDynamics?{
   draw:g.getParameter(g.DRAW_FRAMEBUFFER_BINDING),read:g.getParameter(g.READ_FRAMEBUFFER_BINDING),
   readBuffer:g.getParameter(g.READ_BUFFER),viewport:g.getParameter(g.VIEWPORT),vao:g.getParameter(g.VERTEX_ARRAY_BINDING),
   program:g.getParameter(g.CURRENT_PROGRAM),activeTexture:g.getParameter(g.ACTIVE_TEXTURE),
   depth:false,depthFunc:g.LESS,depthMask:true,blend:false,srcRGB:g.ONE,dstRGB:g.ZERO,srcAlpha:g.ONE,dstAlpha:g.ZERO,
   equationRGB:g.FUNC_ADD,equationAlpha:g.FUNC_ADD,cull:false,scissor:false,mask:[true,true,true,true]
  }:{draw:g.getParameter(g.DRAW_FRAMEBUFFER_BINDING),read:g.getParameter(g.READ_FRAMEBUFFER_BINDING),readBuffer:g.getParameter(g.READ_BUFFER),viewport:g.getParameter(g.VIEWPORT),vao:g.getParameter(g.VERTEX_ARRAY_BINDING),program:g.getParameter(g.CURRENT_PROGRAM),depth:g.isEnabled(g.DEPTH_TEST),depthFunc:g.getParameter(g.DEPTH_FUNC),depthMask:g.getParameter(g.DEPTH_WRITEMASK),blend:g.isEnabled(g.BLEND),srcRGB:g.getParameter(g.BLEND_SRC_RGB),dstRGB:g.getParameter(g.BLEND_DST_RGB),srcAlpha:g.getParameter(g.BLEND_SRC_ALPHA),dstAlpha:g.getParameter(g.BLEND_DST_ALPHA),equationRGB:g.getParameter(g.BLEND_EQUATION_RGB),equationAlpha:g.getParameter(g.BLEND_EQUATION_ALPHA),cull:g.isEnabled(g.CULL_FACE),scissor:g.isEnabled(g.SCISSOR_TEST),mask:g.getParameter(g.COLOR_WRITEMASK),activeTexture:g.getParameter(g.ACTIVE_TEXTURE)};
  const toggle=(cap,on)=>on?g.enable(cap):g.disable(cap);
  try{
   this.allocate(count);g.bindVertexArray(o.empty);g.disable(g.DEPTH_TEST);g.depthMask(false);g.disable(g.BLEND);g.disable(g.CULL_FACE);g.disable(g.SCISSOR_TEST);g.colorMask(true,true,true,true);
   const cached=this.cachedVolume;
   // Scratch atlases can be overwritten partway through either reconstruction.
   // Cache only complete work, and keep the exact sample textures it came from.
   this.cachedVolume=null;
   const last=cached?this.sampleTarget:null;
   if(last){
    this.sampleSpare??=this.target(last.w,last.h,[g.RGBA32F,g.RGBA16F]);
    [this.sampleTarget,this.sampleSpare]=[this.sampleSpare,last];
   }
   const sheet=options.densityHost?.sheet;
   const plant=options.densityHost&&!sheet;
   const sample=sheet?this.sheetProgram:plant?this.plantProgram:this.sampleProgram;
   o.bind(this.sampleTarget);
   if(plant)g.useProgram(sample.program);else o.settings(sample,s,phase);
   if(sheet){
    o.u(sample,'uSheetShape',sheet.columns,sheet.rows,sheet.layers);
    o.u(sample,'uVeilMorph',s.pVeilFromForm?s.pVeilMorph:1);
    o.u(sample,'uVeilFromForm',+!!s.pVeilFromForm);
    o.u(sample,'uVeilSourceKind',s.pVeilSourceKind||0);
   }
   if(!plant)o.wovenSettings(sample,s);
   const host=options.densityHost;
   o.tex(sample,'uSurfaceSeeds',host?.texture||o.seedTexture,2);
   o.u(sample,'uHostRadius',host?Math.max(.0005,(s.scale||1)*.052):0);
   g.uniform1i(o.loc(sample,'uSurfaceDensityOnly'),+densityOnly);
   g.uniform2i(o.loc(sample,'uSurfaceSampleSize'),this.sampleTarget.w,this.sampleTarget.h);g.uniform1i(o.loc(sample,'uSurfaceCount'),count);g.drawArrays(g.TRIANGLES,0,3);
   let input=this.sampleTarget;
   const reduce=this.reduceProgram;g.useProgram(reduce.program);
   g.uniform1i(o.loc(reduce,'uCompareSamples'),+!!last);
   o.tex(reduce,'uPreviousPositions',(last||input).texture,2);
   o.tex(reduce,'uPreviousColors',(last||input).textures[1],3);
   o.tex(reduce,'uCurrentColors',input.textures[1],4);
   for(let i=0;i<this.reductions.length;i++){
    const output=this.reductions[i];o.bind(output);o.tex(reduce,'uSurfaceLow',input.textures[0],0);o.tex(reduce,'uSurfaceHigh',input.textures[i===0?0:1],1);
    g.uniform2i(o.loc(reduce,'uSurfaceInputSize'),input.w,input.h);g.uniform1i(o.loc(reduce,'uSurfaceFirst'),i===0?1:0);g.drawArrays(g.TRIANGLES,0,3);input=output;
   }
   options?.beforeRead?.(g,'density');
   const low=new Float32Array(4),high=new Float32Array(4),readStart=performance.now();
   g.bindFramebuffer(g.READ_FRAMEBUFFER,input.fbo);this.readGrid(s,phase,count,densityOnly?options:null,low,high);
   const boundsReadbackMs=performance.now()-readStart;
   this.samples={positionTexture:this.sampleTarget.textures[0],colorTexture:this.sampleTarget.textures[1],width:this.sampleTarget.w,height:this.sampleTarget.h,count,bounds:null};
   if(!low.every(Number.isFinite)||!high.every(Number.isFinite))throw Error('Coordinate non finite nella superficie dei granelli.');
   if(high[3]<=0.||low[0]>high[0])return false;
   const grid=particleSurfaceGrid(Array.from(low.slice(0,3)),Array.from(high.slice(0,3)),high[3],s);this.samples.bounds={lo:grid.minimum,hi:grid.maximum,centersLo:Array.from(low.slice(0,3)),centersHi:Array.from(high.slice(0,3))};
   const depositScale=this.floatBlend?1:1/Math.max(1,count);
   const grainImageGain=drawGrains&&s._cloudGrainOpacity>0?1-s._cloudSurfaceMix:0;
   // Optical integration for dense, soft layers only. Hard sprites and
   // sparse clouds retain the compact volume reconstruction.
   const ramp=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
   const opticalSheet=drawGrains&&s._cloudGrainOpacity>0&&!o.shadowPass?
    ramp((count-180000)/370000)*ramp(((s.pSoftness??1)-1)/.7)*ramp((.55-(s.pFill??1))/.30):0;
   if(grainImageGain>0||opticalSheet>0)this.drawGrainImage(previous.viewport[2],previous.viewport[3],s._cloudGrainOpacity,drawGrains);
   this.stats={count,gridResolution:RESOLUTION,slicesPerGrain:grid.sliceCount,boundsReadbackMs,allocatedBytes:this.targets.reduce((sum,t)=>sum+t.bytes,0),voxelSize:grid.voxel,minimumKernelVoxels:grid.minimumKernelVoxels,estimatedSpacing:grid.spacing,cohesion:grid.cohesion,densityFormat:this.floatBlend?'RGBA32F':'RGBA16F',depositScale,decimated:false};
   if(options.cancelled?.())return false;
   const fill=Math.max(0,Math.min(1,s.pFill??1));
   const reusable=!s.ultra?.enabled&&cached&&low[3]===1&&cached.densityOnly===densityOnly&&cached.count===count&&
    cached.radiusScale===grid.radiusScale&&cached.thickness===grid.thickness&&cached.fill===fill;
   this.stats.reused=!!reusable;this.stats.samplesReused=false;
   if(!reusable){
    o.bind(this.density);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFunc(g.ONE,g.ONE);
    const splat=this.splatProgram;g.useProgram(splat.program);o.tex(splat,'uSurfacePositions',this.samples.positionTexture,0);o.tex(splat,'uSurfaceColors',this.samples.colorTexture,1);
    g.uniform2i(o.loc(splat,'uSurfaceSampleSize'),this.samples.width,this.samples.height);o.u(splat,'uSurfaceMin',...grid.minimum);o.u(splat,'uSurfaceGrid',grid.voxel,grid.minimumKernelVoxels,grid.radiusScale,grid.thickness);
    g.uniform1i(o.loc(splat,'uSurfaceSliceCount'),grid.sliceCount);g.uniform1i(o.loc(splat,'uSurfaceSliceHalf'),grid.sliceHalf);
    o.u(splat,'uSurfaceDepositScale',depositScale);
    g.drawArraysInstanced(g.TRIANGLES,0,6,count*grid.sliceCount);
    const density=this.filterVolume(this.density);
    // Regularize the complete 3D boundary after making the occupancy field.
    const result=densityOnly?density:this.filterVolume(density,fill,[.22*depositScale,.80*depositScale]);
    this.cachedVolume={densityOnly,count,radiusScale:grid.radiusScale,thickness:grid.thickness,fill,
     field:{texture:result.texture,lo:grid.minimum,hi:grid.maximum,voxel:grid.voxel,depositScale,revision:++this.revision}};
   }else this.cachedVolume=cached;
   const surface=this.cachedVolume.field;
   if(densityOnly)return surface;
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,previous.draw);g.viewport(...previous.viewport);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(true);g.disable(g.BLEND);
   const march=this.marchProgram;
   o.settings(march,s,phase);
   o.tex(march,'uSurfaceDensity',surface.texture,3);
   o.u(march,'uSurfaceMin',...grid.minimum);o.u(march,'uSurfaceMax',...grid.maximum);
   o.u(march,'uSurfaceVoxel',grid.voxel);o.u(march,'uSurfaceAmount',amount);
   // Sparse large grains need the outer level set of each kernel.
   // The high fill threshold belongs to dense clouds with overlapping deposits.
   const sparse=Math.min(1,Math.max(0,(grid.spacing/grid.voxel-2)/4));
   o.u(march,'uSurfaceIso',Math.min(.85,(.22+fill*.27)*(1-.86*sparse)+.45*Math.max(0,Math.min(1,(count-180000)/550000))));
   o.u(march,'uSurfaceViewport',...previous.viewport);
   o.u(march,'uSurfacePass',o.shadowPass?(o.shadowPass.mode||1):0);o.u(march,'uSurfaceShadowHeight',s.pShadowHeight??-1.6);const light=o.shadowPass?.light;o.u(march,'uSurfaceShadowLight',light?.x||0,light?.y||0,light?.z||0);
   o.tex(march,'uGrainImage',this.grainImage?.texture||this.density.texture,0);
   o.u(march,'uGrainImageGain',grainImageGain);o.u(march,'uOpticalSheet',opticalSheet);
   g.drawArrays(g.TRIANGLES,0,3);return true;
  }finally{
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,previous.draw);g.bindFramebuffer(g.READ_FRAMEBUFFER,previous.read);g.readBuffer(previous.readBuffer);g.viewport(...previous.viewport);g.bindVertexArray(previous.vao);g.useProgram(previous.program);toggle(g.DEPTH_TEST,previous.depth);g.depthFunc(previous.depthFunc);g.depthMask(previous.depthMask);toggle(g.BLEND,previous.blend);g.blendFuncSeparate(previous.srcRGB,previous.dstRGB,previous.srcAlpha,previous.dstAlpha);g.blendEquationSeparate(previous.equationRGB,previous.equationAlpha);toggle(g.CULL_FACE,previous.cull);toggle(g.SCISSOR_TEST,previous.scissor);g.colorMask(...previous.mask);g.activeTexture(previous.activeTexture);
  }
 }
 release(){const g=this.gl;
  if(this.boundsBuffer)g.deleteBuffer(this.boundsBuffer);
  this.boundsBuffer=this.pendingPose=this.lastBounds=null;
  for(const target of this.targets){for(const t of target.textures)g.deleteTexture(t);g.deleteFramebuffer(target.fbo);}this.targets=[];this.reductions=[];this.sampleTarget=this.sampleSpare=this.density=this.densityScratch=this.samples=this.grainImage=this.cachedVolume=null;}
 dispose(){this.release();for(const p of [this.pointDensity,this.plantDensity,this.reduceProgram,this.splatProgram,this.densityFilterProgram,this.surfaceMarch,this.sheetDensity].filter(Boolean)){this.owner.pendingPrograms.delete(p);this.gl.deleteProgram(p.program);}}
}
