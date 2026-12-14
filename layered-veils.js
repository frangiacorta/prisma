import {grainSizingGLSL} from './particle-field.js?v=66d46fc88ddb';
import {LivingStructures} from './living-structures.js?v=66d46fc88ddb';
import {veilFieldVertex,veilFieldFragment,readVeilField,VEIL_SOURCE_KEYS,extractVeilSource,makeSourceVeilMesh,updateSourceVeilMesh,sampleLivingVeilSource} from './veil-source.js?v=66d46fc88ddb';
import {makeVeilMesh,updateVeilMesh} from './veil-geometry.js?v=66d46fc88ddb';
import {probe,picking} from './scene-pick.js?v=66d46fc88ddb';
// Weighted transparency on the actual warped fragments. Accumulate colour
// and transmittance separately so an intersecting fold never swaps an
// entire triangle's opacity when its centroid passes another triangle.
const resolveVertex=`#version 300 es
void main(){
 vec2 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const resolveFragment=`#version 300 es
precision highp float;
uniform highp sampler2D uTint,uWeight;
out vec4 color;
void main(){
 ivec2 xy=ivec2(gl_FragCoord.xy);
 vec4 value=texelFetch(uTint,xy,0);
 float mass=texelFetch(uWeight,xy,0).r;
 float a=clamp(1.-value.a,0.,1.);
 color=vec4(value.rgb*(a/max(.000001,mass)),a);
}`;
const clearTint=new Float32Array([0,0,0,1]),clearWeight=new Float32Array(4);
export class LayeredVeils{
 constructor(owner,common){this.common=common;this.owner=owner;const gl=this.gl=owner.gl;if(owner.float)this.resolve=owner.program(resolveVertex,resolveFragment);this.program=owner.program(`#version 300 es
precision highp float;precision highp int;
${common}
${grainSizingGLSL}
layout(location=0) in vec3 aPosition;layout(location=1) in vec3 aNormal;layout(location=2) in vec3 aUV;layout(location=3) in float aValid;
out vec3 vPosition,vNormal,vUV;out float vValid;uniform float uVeilMorph;uniform float uVeilSourceKind;
uniform float uVeilFromForm;out vec3 vSection;
// The generated sheets and their source use different Euler conventions.
// Undo the convention that actually generated each grid, in reverse order.
vec3 veilLocal(vec3 p){
 vec3 q=(p-vec3(uFrame.yz,0.))/max(.001,uFrame.x);
 q.xy=rot(uRotation.z)*q.xy;
 q.xz=rot((uVeilSourceKind>0.||uVeilFromForm<.5?-1.:1.)*uRotation.y)*q.xz;
 q.yz=rot(uRotation.x)*q.yz;
 vec3 size=vec3(uForm.xy,max(.06,uForm.z*uForm.w));
 if(uVeilSourceKind>0.||uVeilFromForm<.5)size=vec3(uForm.xy,uForm.z)*pow(max(.001,uForm.w),1./3.);
 return q/max(size,vec3(.001));
}
vec3 veilPoint(vec3 p,out vec3 local){
 float morph=uVeilSourceKind>0.?smoothstep(0.,1.,uVeilMorph):uVeilMorph;
 bool world=uVeilSourceKind>0.||uVeilFromForm<.5;
 local=veilLocal(p);
 vec3 target=connectedProfile(geometryWarp(geometryProfile(local),uWarp,uSeed));
 vec3 size=world?vec3(uForm.xy,uForm.z)*pow(max(.001,uForm.w),1./3.):vec3(uForm.xy,max(.06,uForm.z*uForm.w));
 vec3 delta=(target-local)*size*uFrame.x;
 delta.yz=rot(-uRotation.x)*delta.yz;
 delta.xz=rot((world?1.:-1.)*uRotation.y)*delta.xz;
 delta.xy=rot(-uRotation.z)*delta.xy;
 local=mix(local,target,morph);
 vec3 moved=p+morph*delta;
 // The projected source already includes its own displacement. Hand over
 // to the live field in the same proportion as the new sheet unfolds.
 vec4 guideSeed=vec4(.5);
 vec3 field=guidePosition(moved+scenePointOffset(moved),guideSeed,uPhase);
 return constrainedDynamics(mix(moved,field,morph),guideSeed,uPhase);
}
// Shade the same triangular patch in both representations. Coordinates
// are independent of mesh resolution, animation time and triangle sorting.
uniform highp sampler2D uVeilMesh;
uniform vec4 uVeilGrid; // columns, rows, layers, motion amplitude
uniform vec2 uVeilMix;  // representation, point pass
flat out vec2 vFootprint;flat out vec4 vPigment;out vec2 vQuad;uniform vec2 uVeilSampling;
vec3 meshValue(ivec2 cell,int component){
 return texelFetch(uVeilMesh,ivec2(3*cell.x+component,cell.y),0).xyz;
}
void main(){
 vValid=aValid;vUV=aUV;
 vFootprint=vec2(1.);vQuad=vec2(0.);
 vec4 seed=vec4(0.);
 vec3 weights=vec3(1.,0.,0.);
 bool point=uVeilMix.y>.5;
 bool warp=uDynAmount>0.||spatialWarpActive()||uGeometryEnabled.w>.5||uGeometryEnabled.x>.5||
  dot(abs(uWarp.xyz),vec3(1.))>0.||uForceCount>0||uGuideCount>0;
 ivec2 cells[3];cells[0]=ivec2(0);cells[1]=ivec2(0);cells[2]=ivec2(0);
 if(point){
  int index=uVeilSampling.x>.5?gl_InstanceID:gl_VertexID;
  seed=generatedGrain(index);
  float layer=floor(fract(seed.z+seed.w)*uVeilGrid.z);
  vec2 uv=seed.xy;
  vec2 angle=TAU*vec2(seed.w,seed.z)+clockAt(uPhase*uClock.x);
  uv+=uv*(1.-uv)*uVeilGrid.w*vec2(sin(angle.x),cos(angle.y));
  vec2 grid=uv*uVeilGrid.xy;
  ivec2 a=ivec2(min(floor(grid),uVeilGrid.xy-1.));
  vec2 f=grid-vec2(a);
  a.y+=int(layer)*(int(uVeilGrid.y)+1);
  cells[0]=a;cells[1]=a+(f.x>f.y?ivec2(1,0):ivec2(0,1));cells[2]=a+ivec2(1,1);
  weights=vec3(1.-max(f.x,f.y),abs(f.x-f.y),min(f.x,f.y));
  vUV=vec3(uv,layer/max(1.,uVeilGrid.z-1.));vValid=1.;
 }
 vec3 pos[3],n=vec3(0.),local;
 vPosition=vec3(0.);vSection=vec3(0.);
 // Keep one compiled instance of the warp and guide stack per vertex.
 for(int i=0;i<(point||warp?3:1);i++){
  vec3 at=aPosition;
  if(point)at=meshValue(cells[i],0);
  else if(i!=0){
   vec3 tangent=cross(abs(aNormal.y)<.9?vec3(0,1,0):vec3(1,0,0),aNormal);
   tangent/=max(.00001,length(tangent));
   at+=.002*(i==1?tangent:cross(aNormal,tangent));
  }
  pos[i]=veilPoint(at,local);
  float w=i==0?weights.x:i==1?weights.y:weights.z;
  vPosition+=w*pos[i];vSection+=w*local;
  n+=w*(point?meshValue(cells[i],1):aNormal);
 }
 if(warp){
  vec3 face=cross(pos[1]-pos[0],pos[2]-pos[0]);
  if(dot(face,face)>1.e-16)n=face;
 }
 vNormal=dot(n,n)>1.e-12?normalize(n):vec3(0.,0.,1.);
 gl_Position=project(vPosition);
 vec2 original=vPosition.xy*min(uResolution.x,uResolution.y)/uResolution/1.7;
 if(uShadowPass<.5&&uVolumeDolly<=0.)gl_Position.xy=mix(original,gl_Position.xy,uVeilSourceKind>0.?1.:uVeilMorph);
 gl_PointSize=1.;vPigment=seed;
 if(uVeilMix.y>.5){
  int index=uVeilSampling.x>.5?gl_InstanceID:gl_VertexID;
  float diameter=grainDiameter(seed,index,vPosition)*uResolution.y/1080.;
  if(uVolumeDolly>0.)diameter*=max(2.,7.5-vPosition.z)/2.6*volumeCameraNdcScale(vPosition,uResolution,uVolumeCameraProjection,uVolumeDolly).y;
  float blur=particleDefocus(vPosition)+max(0.,uPoints.w-1.)*22.*uResolution.y/1080.;
  float footprint=max(2.,sqrt(diameter*diameter+blur*blur));
  if(uVeilSampling.x>.5){
   vQuad=vec2((gl_VertexID&1)==0?-1.:1.,gl_VertexID<2?-1.:1.);
   gl_Position.xy+=vQuad*footprint/uResolution*gl_Position.w;
  }else gl_PointSize=footprint;
  vFootprint=vec2(footprint,min(1.,diameter*diameter/(footprint*footprint)));
 }
}`,`#version 300 es
precision highp float;precision highp int;
${common}
in vec3 vPosition,vNormal,vUV,vSection;in float vValid;uniform bool uStudioPick;
layout(location=0) out vec4 color;
layout(location=1) out float weightSum;
uniform float uVeilAccum;
void deposit(vec3 lit,float alpha){
 float a=clamp(alpha,0.,1.);
 float bias=exp2(clamp(2.4*vPosition.z/max(1.,uFrame.x),-6.,6.));
 float mass=a*mix(1.,bias*(.22+.78*a),uVeilAccum);
 color=vec4(lit*mass,a);
 weightSum=mass;
}
uniform float uVeilMorph;
uniform float uVeilDetails,uSprite;uniform vec2 uVeilMix;flat in vec2 vFootprint;flat in vec4 vPigment;in vec2 vQuad;uniform vec2 uVeilSampling;
uniform vec4 uVeilMaterial;uniform vec4 uVeilColor;
void main(){
 weightSum=0.;
 if(dynamicsBarrier(vPosition)>.0001)discard;
 float section=geometrySection(vSection);
 float aa=max(.00001,fwidth(section));
 float cutFeather=max(uGeometryHole.x,uGeometryCut.x)>.001?.24*uGeometryDetail.y:0.;
 float sectionAlpha=1.-smoothstep(-aa,aa+cutFeather,section);
 if(sectionAlpha<=0.)discard;
 if(vUV.z<0.){if(uVeilColor.z<=0.)discard;float a=uVeilColor.z*(1.-uVeilMix.x)*sectionAlpha;float shade=.012+.012*abs(normalize(vNormal).z);deposit(vec3(shade),a);return;}
 float radial=1.-vUV.y,side=min(radial,min(vUV.x,1.-vUV.x));float border=mix(side,radial,1.-abs(uVeilColor.x-1.));
 float feather=max(fwidth(border),uVeilMaterial.z),coverage=smoothstep(0.,feather,border);
 coverage=mix(1.,coverage,uVeilMorph);
 vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
 float grazing=pow(1.-abs(dot(n,normalize(vec3(0,0,7.5)-vPosition))),2.);
 float rim=exp(-border*80.);
 float density=uVeilMaterial.x*(1.+uVeilMaterial.y*(grazing*1.2+rim*2.));
 float core=uVeilColor.w>0.?1.-smoothstep(0.,uVeilColor.w*2.,vUV.y):0.;
 float alpha=clamp(density+core*uVeilColor.z*.85,0.,.98)*coverage*uFinish.z;
 float handover=smoothstep(.15,.8,uVeilMorph);
 float surface=vValid<-.5?1.:0.;
 float weight=uVeilDetails>.5?mix(handover,1.-handover,surface):1.;
 alpha=mix(uFinish.z,alpha,uVeilMorph)*mix(abs(vValid),1.,uVeilMorph)*weight;
 if(uVeilMix.y>.5){
  vec2 q=uVeilSampling.x>.5?vQuad:vec2(gl_PointCoord.x,1.-gl_PointCoord.y)*2.-1.;
  float r=length(q);
  if(r>=1.)discard;
  float pointAA=min(.9,1.35/vFootprint.x);
  float cover=1.-smoothstep(1.-pointAA,1.,r);
  float soft=clamp(uPoints.w,0.,1.);
  if(uSprite>1.5&&uSprite<2.5)cover*=smoothstep(.42-pointAA*.42,.6+pointAA*.16,r);
  if(uSprite>2.5)cover*=exp(-min(abs(q.x),abs(q.y))*12.);
  cover*=uSprite<.5?exp(-r*r*mix(.2,3.,soft)):mix(1.,exp(-r*r*3.),soft);
  if(n.z<0.)n=-n;
  vec3 cap=vec3(q,sqrt(max(0.,1.-r*r)));
  n=normalize(mix(n,cap,smoothstep(1.,5.,vFootprint.x)*(uSprite>.5&&uSprite<1.5?.92:.52)));
  // Integrate unresolved grains instead of clipping the centre of each
  // sprite. At two pixels this tent sums to one across the four samples.
  if(uSprite<.5){
   vec2 kernel=max(vec2(0.),1.-abs(q));
   cover=mix(4.*kernel.x*kernel.y,cover,smoothstep(2.,3.2,vFootprint.x));
  }
  float tau=alpha*uPoints.z*uVeilMix.x*cover*vFootprint.y;
  alpha=1.-exp(-3.*tau);
  if(uVeilSampling.y>1.)alpha=1.-pow(max(0.,1.-alpha),uVeilSampling.y);
 }else alpha*=1.-uVeilMix.x;
 vec3 coord=vec3((vUV.y-.5)*4.+vUV.z*uVeilColor.y,0.,0.);
 if(uVeilMix.y>.5){
  if(uColor.x>2.5)coord=vPosition;
  else if(uColor.x>1.5)coord=vec3((vUV.z-.5)*4.5,0.,0.);
  else if(uColor.x>.5)coord=vec3((vPigment.z-.5)*4.5,0.,0.);
 }
 vec3 base=prismaPalette(coord,vec3(1.));base*=1.-core*uVeilColor.z*.995*uVeilMorph;
 base=mix(prismaPalette(vPosition,vec3(1.)),base,uVeilMorph);
 if(uVeilMix.y>.5){
  base=mix(base,prismaPalette(vec3((vPigment.w-.5)*5.,0.,0.),vec3(1.)),uColor.y);
  base*=mix(1.,.25+vPigment.w*1.5,uColor.z)*mix(1.,.2+.8*smoothstep(-2.,2.,vPosition.z),uColor.w);
 }
 if(uSpatialAmounts.w!=0.)base=spatialFieldColor(base,particleSpatialMask(vPosition));
 vec3 lit=shadeParticle(base,vPosition,n)*(1.-uVeilMaterial.y*rim*.3);
 alpha*=sectionAlpha;
 if(uStudioPick){if(alpha<.005)discard;color=vec4(vPosition,uVeilMix.y>.5?2.:11.);return;}deposit(lit,alpha);
}`,null,true);this.vao=gl.createVertexArray();this.buffer=gl.createBuffer();this.indices=gl.createBuffer();this.validBuffer=gl.createBuffer();gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);for(let k=0;k<3;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,36,k*12);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.indices);gl.bindVertexArray(null);}
 draw(s,phase,options={}){const gl=this.gl,o=this.owner,p=this.program,layers=Math.round(s.pVeilLayers),start=performance.now();if(!o.shadowPass&&!o.reuseGeometry){const low=options.preview&&Math.min(o.width,o.height)<700,columns=low?64:96,rows=low?28:40;if(!s.pVeilFromForm&&(this.mesh?.source||this.mesh?.layers!==layers||this.mesh?.columns!==columns)){this.mesh=makeVeilMesh(layers,columns,rows);this.key='';}
 // At the end of a zero-memory morph no source sample can contribute.
 // Keep the source coordinate convention, without cooking a hidden body.
 if(s._veilSource&&s.pVeilFromForm&&s.pVeilMorph>=1&&s.pVeilMemory===0){
  if(this.plain?.layers!==layers||this.plain?.columns!==columns){
   const m=this.plain=makeVeilMesh(layers,columns,rows);
   m.source=true;m.valid=new Float32Array(m.coords.length/3).fill(1);
   m.origins=new Float32Array(m.coords.length);
  }
  if(this.mesh!==this.plain)this.key='';
  this.mesh=this.plain;
 }else if(s.pVeilFromForm&&s.pVeilSourceKind>0){this.sourceLiving??=new LivingStructures(o,this.common);const base={...s,pCount:s._veilSource?.pCount??s.pCount,pLiving:s.pVeilSourceKind===4?0:s.pVeilSourceKind};
 if(s._veilSource&&s.pVeilSourceKind===4)Object.assign(base,{pSkinOpening:0,pSkinScale:1,pSkinOffset:0,pSkinFollow:0,pFoldDepth:0,pInflate:0,pContract:0,pBundleAmount:0,pBundleDelay:0,pFray:0,pSelfContact:0,pVolumeHold:0,pElastic:0,pBend:0});
 for(const k of Object.keys(base))if(k.startsWith('pVeil'))delete base[k];this.sourceLiving.sample({...base,dynAmount:0,flowWarpAmount:0,_undeformedSource:true,_dynamics:null},phase);if(!this.liveMesh||this.liveMesh.layers!==layers||this.liveMesh.columns!==columns){this.liveMesh=makeVeilMesh(layers,columns,rows);this.liveMesh.source=true;this.liveMesh.origins=new Float32Array(this.liveMesh.coords.length);this.liveMesh.valid=new Float32Array(this.liveMesh.coords.length/3).fill(1);}sampleLivingVeilSource(this.liveMesh,this.sourceLiving);this.mesh=this.liveMesh;this.key='';}

 else if(s.pVeilFromForm){
  const field=options.veilField,details=!field&&s.pVeilMorph<.8;
  const sourceKey=field?JSON.stringify(['field',field.key||'sphere',!!options.preview]):JSON.stringify([!!options.preview,...VEIL_SOURCE_KEYS.map(k=>s[k])]);
  if(sourceKey!==this.sourceKey){if(field){
    this.fieldProgram??=o.program(veilFieldVertex,veilFieldFragment);
    this.fieldTarget??={fbo:gl.createFramebuffer(),texture:gl.createTexture()};
    this.source=readVeilField(o,this.fieldProgram,field,options.preview?32:48,this.fieldTarget);
   }else this.source=extractVeilSource(s,options.preview?24:40);this.sourceKey=sourceKey;this.sourceMeshes=new Map();}
  const meshKey=[layers,columns,rows,details].join(':');
  if(!this.sourceMeshes.has(meshKey)){if(this.sourceMeshes.size>=4)this.sourceMeshes.delete(this.sourceMeshes.keys().next().value);this.sourceMeshes.set(meshKey,makeSourceVeilMesh(this.source,layers,s.pVeilStyle,columns,rows,details));}
  const next=this.sourceMeshes.get(meshKey);if(this.mesh!==next)this.key='';this.mesh=next;
 }

 const clock=s._veilPhase??phase,sheetClock=s.perfectLoop!==false?((clock%1)+1)%1:clock;
 const key=JSON.stringify([sheetClock,s.pVeilFromForm?this.sourceKey:'',...Object.entries(s).filter(([k])=>k.startsWith('pVeil')||['scale','volume','stretchX','stretchY','stretchZ','positionX','positionY','rotateX','rotateY','rotateZ'].includes(k))]);
 gl.bindVertexArray(this.vao);if(s.pVeilFromForm){gl.enableVertexAttribArray(3);gl.bindBuffer(gl.ARRAY_BUFFER,this.validBuffer);if(this.validMesh!==this.mesh){gl.bufferData(gl.ARRAY_BUFFER,this.mesh.valid,gl.STATIC_DRAW);this.validMesh=this.mesh;}gl.vertexAttribPointer(3,1,gl.FLOAT,false,4,0);}else{gl.disableVertexAttribArray(3);gl.vertexAttrib1f(3,1);}
 if(key!==this.key){this.revision=(this.revision||0)+1;if(s.pVeilFromForm)updateSourceVeilMesh(this.mesh,s,sheetClock,!this.resolve);else updateVeilMesh(this.mesh,s,sheetClock,!this.resolve);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,this.mesh.vertices,gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.indices);if(!this.resolve||this.indexMesh!==this.mesh){
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,this.resolve?this.mesh.triangles:this.mesh.indices,this.resolve?gl.STATIC_DRAW:gl.DYNAMIC_DRAW);
  this.indexMesh=this.mesh;
 }this.key=key;}
 }
 const g=this.gl,mesh=this.mesh,blend=s._veilGrains;
 // Archived films with no grain population retain their continuous surface.
 const amount=blend?.count>0?blend.amount:0;
 const drawPoints=amount>0&&blend.opacity>0;
 const material={...s,transparency:0,pOpacity:blend?.opacity??0,pLargeCount:blend?.large??0};
 const accumulate=!!this.resolve&&!o.shadowPass;
 if(accumulate)this.prepareBlend();
 gl.bindVertexArray(this.vao);
 o.settings(p,material,phase);
 o.u(p,'uVeilAccum',accumulate?1:0);
 o.u(p,'uVeilSampling',blend?.quad?1:0,blend?.weight||1);
 o.u(p,'uVeilFromForm',s.pVeilFromForm?1:0);
 o.u(p,'uVeilDetails',mesh.detailStart!==undefined?1:0);
 o.u(p,'uVeilSourceKind',s.pVeilSourceKind||0);
 o.u(p,'uVeilMorph',s.pVeilFromForm?s.pVeilMorph:1);
 o.u(p,'uVeilMaterial',s.pVeilOpacity,s.pVeilEdge,s.pVeilFeather,0);
 o.u(p,'uVeilColor',s.pVeilStyle,s.pVeilLayerColor,s.pVeilCoreRadius>0?s.pVeilCoreDark:0,s.pVeilCoreRadius);
 o.u(p,'uVeilGrid',mesh.columns,mesh.rows,mesh.layers,Math.min(1,Math.max(0,s.grainDispersal||0)));
 if(drawPoints)this.bindGrid();
 o.tex(p,'uVeilMesh',drawPoints?this.grid:o.seedTexture,2);
 gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);
 gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 o.opticalDrawState?.();
 const draw=()=>{
  if(amount<1){
   gl.bindVertexArray(this.vao);o.u(p,'uVeilMix',amount,0);
   gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_INT,0);
  }
  if(drawPoints){
   this.pointVao??=g.createVertexArray();
   gl.bindVertexArray(this.pointVao);o.u(p,'uVeilMix',amount,1);
   if(blend.quad)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,blend.count);
   else gl.drawArrays(gl.POINTS,0,blend.count);
  }
 };
 if(picking(gl)&&!o.shadowPass)probe(gl,draw);
 if(accumulate){
  o.bind(this.blend);
  gl.clearBufferfv(gl.COLOR,0,clearTint);gl.clearBufferfv(gl.COLOR,1,clearWeight);
  gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
 }
 draw();
 if(accumulate){
  o.bind(o.targets[0]);
  const q=this.resolve;gl.useProgram(q.program);gl.bindVertexArray(o.empty);
  o.tex(q,'uTint',this.blend.texture,0);o.tex(q,'uWeight',this.mass,1);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.TRIANGLES,0,3);
 }
 gl.depthMask(true);gl.blendFunc(gl.ONE,o.shadowPass?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);
 this.milliseconds=performance.now()-start;
 }
 prepareBlend(){
  const o=this.owner,gl=this.gl;
  if(this.blend&&this.blend.w===o.width&&this.blend.h===o.height)return;
  this.releaseBlend();
  this.blend=o.target(o.width,o.height);
  o.bind(this.blend);
  this.mass=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.mass);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.R16F,o.width,o.height);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,this.mass,0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  o.bind(o.targets[0]);
 }
 releaseBlend(){
  if(!this.blend)return;
  const g=this.gl;
  this.owner.pendingTargets?.delete(this.blend.fbo);
  g.deleteTexture(this.mass);g.deleteTexture(this.blend.texture);
  g.deleteFramebuffer(this.blend.fbo);this.blend=this.mass=null;
 }
 bindGrid(){
  const gl=this.gl,mesh=this.mesh;
  if(this.gridMesh===mesh&&this.gridKey===this.key&&this.gridRevision===this.revision)return;
  // Three RGB texels per vertex in unsorted mesh order. The extra source
  // detail triangles are not part of the parametrised grid.
  const width=3*(mesh.columns+1),height=mesh.layers*(mesh.rows+1);
  gl.activeTexture(gl.TEXTURE2);
  if(!this.grid||this.gridWidth!==width||this.gridHeight!==height){
   if(this.grid)gl.deleteTexture(this.grid);
   this.grid=gl.createTexture();this.gridWidth=width;this.gridHeight=height;
   gl.bindTexture(gl.TEXTURE_2D,this.grid);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGB32F,width,height);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  }else gl.bindTexture(gl.TEXTURE_2D,this.grid);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGB,gl.FLOAT,mesh.vertices.subarray(0,width*height*3));
  this.gridKey=this.key;this.gridMesh=mesh;this.gridRevision=this.revision;
 }
 dispose(){this.releaseBlend();if(this.resolve)this.gl.deleteProgram(this.resolve.program);this.sourceLiving?.dispose();const g=this.gl;if(this.grid)g.deleteTexture(this.grid);if(this.pointVao)g.deleteVertexArray(this.pointVao);if(this.fieldTarget){g.deleteFramebuffer(this.fieldTarget.fbo);g.deleteTexture(this.fieldTarget.texture);}if(this.fieldProgram)g.deleteProgram(this.fieldProgram.program);g.deleteProgram(this.program.program);g.deleteBuffer(this.buffer);g.deleteBuffer(this.indices);g.deleteBuffer(this.validBuffer);g.deleteVertexArray(this.vao);}
}
