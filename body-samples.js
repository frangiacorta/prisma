import {rng} from './particle-model.js?v=6b251bbf4cf8';
import {phraseGLSL} from './phrase-shell.js?v=6b251bbf4cf8';
// Sample the same local distance field the surface uses, before the camera
// transform. Sampling is deterministic at any phase, including export seeks.
import {BASE_FORM_GLSL} from './base-forms.js?v=6b251bbf4cf8';

export const bodyFieldGLSL = `
uniform highp sampler2D uField;
uniform vec4 uMusicShell,uFlowProfile,uShellEdge;
mat2 shellRot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
${phraseGLSL.replace('rot(', 'shellRot(')}
uniform vec4 uAtlas;
uniform vec3 uMin,uMax;
uniform vec2 uFieldWarp;
uniform float uFloat,uPrimitive,uDeferred,uCavity;
${BASE_FORM_GLSL}
vec2 sliceAt(vec2 xy,float z){
 vec2 tile=vec2(mod(z,uAtlas.y),floor(z/uAtlas.y));
 vec4 a=texture(uField,(tile*(uAtlas.x+2.)+xy+1.5)/uAtlas.z);
 if(uFloat>.5)return a.rg;
 return (vec2(dot(a.rg,vec2(1.,1./255.)),dot(a.ba,vec2(1.,1./255.)))-.5)*2.*uAtlas.w;
}
float outerDistance(vec3 p){
 if(uPrimitive>1.5)return phraseShell(p);
 if(uPrimitive>.5)return baseFormField(p);
 if(any(notEqual(uFieldWarp,vec2(0.)))){float a=uFieldWarp.x*p.y*.7+uFieldWarp.y;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;}
 vec3 clamped=clamp(p,uMin,uMax);
 vec3 index=(clamped-uMin)/(uMax-uMin)*(uAtlas.x-1.);
 float slice=floor(index.z);
 vec2 d=mix(sliceAt(index.xy,slice),sliceAt(index.xy,min(slice+1.,uAtlas.x-1.)),fract(index.z));
 return (uDeferred>.5?max(d.x,d.y):d.x)+length(clamped-p);
}
float distanceAt(vec3 p){
 float d=outerDistance(p);
 return uCavity>0.?max(d,-d-(1.-uCavity)):d;
}
`;

export function bindBodyField(gl,field,placeholder,loc,unit=0){
 gl.activeTexture(gl.TEXTURE0+unit);
 gl.bindTexture(gl.TEXTURE_2D,field?.texture||placeholder);
 gl.uniform1i(loc('uField'),unit);
 gl.uniform3fv(loc('uMin'),field?.lo||[-1,-1,-1]);gl.uniform3fv(loc('uMax'),field?.hi||[1,1,1]);
 gl.uniform4fv(loc('uAtlas'),field?.atlas||[1,1,1,1]);gl.uniform2fv(loc('uFieldWarp'),field?.warp||[0,0]);
 gl.uniform1f(loc('uFloat'),+!!field?.float);gl.uniform1f(loc('uPrimitive'),field?.shell?2:field?.sphere||field?.primitive?1:0);
 if(field?.shell){
  gl.uniform4fv(loc('uMusicShell'),field.shell[0]);gl.uniform4fv(loc('uFlowProfile'),field.shell[1]);gl.uniform4fv(loc('uShellEdge'),field.shell[2]||[0,0,0,0]);
 }
 gl.uniform1f(loc('uBaseForm'),field?.form||0);gl.uniform1f(loc('uDeferred'),+!!field?.deferred);
 gl.uniform1f(loc('uCavity'),field?.inner||0);
}

// Garden roots and attached weave anchors consume consecutive prefixes
// of the very same seed buffer. Rasterise all 20 candidate texels per seed
// at canonical pixel centres using the full lattice shader and precision.
const rootLimit=24, attempts=20;
export function rootSampleTexels(seed,count=rootLimit){
 const next=rng(seed), r=new Float32Array(4), bits=new Uint32Array(r.buffer);
 const points=new Float32Array(count*attempts*2);
 let n=0;
 for(let j=0;j<count;j++){
  for(let k=0;k<4;k++)r[k]=next();
  let h=bits[0]^Math.imul(bits[1],1664525)^bits[3];
  for(let i=0;i<attempts;i++){
   h=(Math.imul(h^(i+1),747796405)+2891336453)>>>0;
   const index=(h>>>8)%(512*192);
   points[n++]=index%512;points[n++]=Math.floor(index/512);
  }
 }
 return points;
}

const vertex = `#version 300 es
layout(location=0) in vec2 aRootTexel;
uniform bool uRootsOnly;
void main(){
 gl_PointSize=1.;
 if(uRootsOnly){gl_Position=vec4((2.*aRootTexel+1.)/vec2(512.,192.)-1.,0.,1.);return;}
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
${bodyFieldGLSL}
uniform vec2 uProfile;
out vec4 samplePoint;
uint scramble(uint x){x^=x>>16u;x*=0x7feb352du;x^=x>>15u;x*=0x846ca68bu;return x^(x>>16u);}
float random(inout uint x){x=scramble(x);return float(x>>8u)/16777216.;}
float refine(vec3 start,vec3 axis,float lo,float hi,bool inside){
 for(int i=0;i<6;i++){float mid=(lo+hi)*.5;if((distanceAt(start+axis*mid)<0.)==inside)lo=mid;else hi=mid;}
 return (lo+hi)*.5;
}
void main(){
 uint randomState=uint(int(gl_FragCoord.x)+512*int(gl_FragCoord.y))+1u;
 int normalAxis=int(floor(random(randomState)*3.));
 vec3 start=mix(uMin,uMax,vec3(random(randomState),random(randomState),random(randomState)));
 float direction=random(randomState)<.5?-1.:1.;
 vec3 axis=vec3(0.);axis[normalAxis]=direction;
 float span=uMax[normalAxis]-uMin[normalAxis];
 start[normalAxis]=direction>0.?uMin[normalAxis]:uMax[normalAxis];
 float stepSize=span/max(96.,uAtlas.x*1.4),end=0.,entry=-1.,t=0.,last=0.;
 // Skip empty space conservatively and keep sub-voxel steps near boundaries.
 // Entry and exit both contribute, so the sides of holes also seed particles.
 for(int i=0;i<300;i++){
  float d=distanceAt(start+axis*t);
  if(d<0.&&entry<0.){
   entry=refine(start,axis,last,t,false);
  }else if(d>=0.&&entry>=0.){end=refine(start,axis,last,t,true);break;}
  if(t>=span){end=t;break;}
  last=t;t=min(span,t+clamp(abs(d)*.55,stepSize,span*.15));
 }
 if(entry<0.){samplePoint=vec4(0.);return;}
 end=max(entry,end);
 float along=random(randomState),shell=along>.5?end:entry;
 float inside=mix(shell,mix(entry,end,pow(random(randomState),exp2(uProfile.y*2.))),uProfile.x);
 vec3 q=start+axis*inside;
 samplePoint=vec4(clamp((q-uMin)/(uMax-uMin),0.,1.),1.);
}`;

export const bodySampleGLSL = `
uniform highp sampler2D uStudioSamples;
uniform vec3 uStudioMin,uStudioMax;
uniform vec4 uStudioBody; // source, scatter, grain fill, radial density
uniform ivec2 uStudioSampleSize;
uniform float uStudioPerspective,uStudioInner;
vec3 studioRestPoint(vec4 r){
 if(uStudioBody.x<1.5){
  float y=1.-2.*r.y,angle=TAU*r.x,parallel=sqrt(max(0.,1.-y*y));
  float central=pow(r.z,exp2(2.*uStudioBody.w)),inner=uStudioInner*uStudioInner*uStudioInner;
  float radius=mix(1.,pow(mix(inner,1.,central),1./3.),uStudioBody.z);
  return radius*vec3(parallel*cos(angle),y,parallel*sin(angle));
 }
 vec4 v=vec4(0.);uint h=floatBitsToUint(r.x)^floatBitsToUint(r.y)*1664525u^floatBitsToUint(r.w);
 for(int i=0;i<20;i++){
  h=(h^uint(i+1))*747796405u+2891336453u;
  uint x=h>>8u;
  ivec2 at=ivec2(int(x%uint(uStudioSampleSize.x)),int((x/uint(uStudioSampleSize.x))%uint(uStudioSampleSize.y)));
  v=texelFetch(uStudioSamples,at,0);
  if(v.a>.5)return mix(uStudioMin,uStudioMax,v.xyz);
 }
 // Keep a sample that missed every interval out of the projection.
 return vec3(0.,0.,-1200.);
}
vec3 studioTransform(vec3 p){
 p*=vec3(uForm.xy,max(.06,uForm.z*uForm.w));
 p.yz=rot(-uRotation.x)*p.yz;p.xz=rot(-uRotation.y)*p.xz;p.xy=rot(-uRotation.z)*p.xy;
 return p*uFrame.x+vec3(uFrame.yz,0.);
}
`;

export class BodySamples {
 constructor(gl,sharedProgram=null){this.gl=gl;this.sharedProgram=sharedProgram;this.vao=gl.createVertexArray();this.width=512;this.height=192;this.key='';}
 prepare(){
  const gl=this.gl;
  if(this.program)return;
  if(this.sharedProgram){this.sharedProgram.prepare();this.program=this.sharedProgram.program;this.parallel=this.sharedProgram.parallel;return;}
  this.program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
   gl.attachShader(this.program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(this.program);
  this.parallel=gl.getExtension('KHR_parallel_shader_compile');
 }
 ready(){
  this.prepare();
  if(this.linked)return true;
  const gl=this.gl;
  if(this.parallel&&!gl.getProgramParameter(this.program,this.parallel.COMPLETION_STATUS_KHR))return false;
  if(!gl.getProgramParameter(this.program,gl.LINK_STATUS)){
   const error=gl.getAttachedShaders(this.program).map(s=>gl.getShaderInfoLog(s)).filter(Boolean).join('\n');
   throw Error(error||gl.getProgramInfoLog(this.program)||'Impossibile distribuire i granelli.');
  }
  this.linked=true;return true;
 }
 update(field,s,options,rootsOnly=false,webCount=0){
  if(field.sphere)return {kind:1,inner:field.inner,texture:null,lo:field.lo,hi:field.hi};
  // Quality may change drawing work, never the canonical sample IDs/positions.
  // Keep the full export lattice in preview as well; changing its height changes
  // the hash→sample mapping and makes grains jump on export or refinement.
  const gl=this.gl, height=192;
  const count=rootsOnly?Math.max(rootLimit,webCount):0;
  const key=[field.key,field.inner,s.pFill,s.pCloudCore,height,rootsOnly?'roots:'+s.seed+':'+count:'all'].join('|');
  if(this.key!==key){
   if(!this.framebuffer){this.framebuffer=gl.createFramebuffer();this.texture=gl.createTexture();}
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
   const allocate=this.height!==height||!this.allocated;
   if(allocate){
    this.height=height;
    const float=!!gl.getExtension('EXT_color_buffer_float');
    gl.texImage2D(gl.TEXTURE_2D,0,float?gl.RGBA16F:gl.RGBA8,this.width,height,0,gl.RGBA,float?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer);
   // Its only attachment is private and has fixed storage. Asking ANGLE
   // about it after each optical pass stalls the CPU until the GPU drains.
   if(allocate){
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.texture,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Buffer dei granelli non disponibile.');
    this.allocated=true;
   }
   gl.viewport(0,0,this.width,height);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
   gl.bindVertexArray(this.vao);gl.useProgram(this.program);
   const uniforms=this.uniforms??=new Map();
   const loc=name=>{
    if(!uniforms.has(name))uniforms.set(name,gl.getUniformLocation(this.program,name));
    return uniforms.get(name);
   };
   bindBodyField(gl,field,null,loc);
   gl.uniform2f(loc('uProfile'),s.pFill??0,s.pCloudCore??0);
   gl.uniform1i(loc('uRootsOnly'),+!!rootsOnly);
   if(rootsOnly){
    if(!this.rootVAO){
     this.rootVAO=gl.createVertexArray();this.rootBuffer=gl.createBuffer();
     this.rootSeed=null;
    }
    gl.bindVertexArray(this.rootVAO);
    const seed=s.seed>>>0;
    if(this.rootSeed!==seed||this.rootCount!==count){
     gl.bindBuffer(gl.ARRAY_BUFFER,this.rootBuffer);
     gl.bufferData(gl.ARRAY_BUFFER,rootSampleTexels(seed,count),gl.STATIC_DRAW);
     gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
     gl.bindBuffer(gl.ARRAY_BUFFER,null);this.rootSeed=seed;this.rootCount=count;
    }
    gl.drawArrays(gl.POINTS,0,count*attempts);
   }else gl.drawArrays(gl.TRIANGLES,0,3);
   gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   this.key=key;
  }
  return {kind:2,texture:this.texture,lo:field.lo,hi:field.hi,width:this.width,height:this.height,key};
 }
 dispose(){
  const gl=this.gl;if(this.rootVAO){gl.deleteBuffer(this.rootBuffer);gl.deleteVertexArray(this.rootVAO);}
  gl.deleteTexture(this.texture);gl.deleteFramebuffer(this.framebuffer);if(!this.sharedProgram)gl.deleteProgram(this.program);gl.deleteVertexArray(this.vao);
 }
}
