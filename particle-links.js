import {DYNAMICS_GLSL} from './dynamics.js?v=6f2653f3fda9';
import {livingOcclusionGLSL,livingAttachmentGLSL} from './living-composition.js?v=6f2653f3fda9';
import {buildLinks3D,makeLinkBuffers} from './vendor/particle-hero/links-3d.js?v=6f2653f3fda9';
import {guideGLSL} from './particle-path-field.js?v=6f2653f3fda9';
import {forceBarrierGLSL} from './particle-forces.js?v=6f2653f3fda9';

// Stable topology in the nucleus rest configuration. Movement, fields and
// materials are evaluated by the same GLSL as the visible particles each frame.
const GRAPH_KEYS=['pGrainSpacing','pGroupSpacing','pDistributionCells','seed','pLinkNodes','pLinkReach','pLinkMinReach','pLinkNeighbors','pOpening','pThickness','pFill','pClumps','pLobes','pLobeDepth','pNeural','pNodes','pConnect','stretchX','stretchY','stretchZ','volume'];
export const PLACEMENT_CELL_KEYS=['pCellAmount','pCellDensity','pCellSize','pCellVariation','pCellAspect','pCellRelief'];
export class ParticleLinks {
 constructor(owner,common){
  this.owner=owner;this.gl=owner.gl;this.count=0;this.builds=0;this.key='';
  const gl=this.gl;
  this.capture=owner.program(`#version 300 es
precision highp float;layout(location=0) in vec4 aRandom;
${common}
out vec3 linkRest;
void main(){linkRest=restPoint(aRandom)*vec3(uForm.xy,uForm.z*uForm.w);gl_Position=vec4(0.,0.,0.,1.);}`,`#version 300 es
precision highp float;out vec4 color;void main(){color=vec4(0.);}`,['linkRest']);
  this.program=owner.program(`#version 300 es
precision highp float;precision highp sampler2D;
layout(location=0) in vec3 aPair;
${common}
${livingAttachmentGLSL}
uniform sampler2D uSeeds;uniform int uLinkEndpoints;uniform float uLinkSegments;uniform vec4 uLinks;uniform vec2 uLinkPath;uniform vec3 uShadeOrigin;
out vec3 vColor,vPosition;flat out vec4 vForceSeed;out float vOpacity,vSide;
vec4 seedAt(int i){return texelFetch(uSeeds,ivec2(i%1024,i/1024),0);}
vec3 bodyArc(vec3 a,vec3 b,float t){
 if(t<=0.)return a;if(t>=1.)return b;
 vec3 da=a-uShadeOrigin,db=b-uShadeOrigin;
 float ra=length(da),rb=length(db);
 if(min(ra,rb)<.0001)return mix(a,b,t);
 vec3 axis=da/ra,next=db/rb;
 float alignment=clamp(dot(axis,next),-1.,1.);
 vec3 tangent=next-axis*alignment;
 if(length(tangent)<.0001)tangent=cross(axis,abs(axis.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.));
 float angle=t*(acos(alignment)+uLinkPath.y*TAU);
 return uShadeOrigin+mix(ra,rb,t)*(axis*cos(angle)+normalize(tangent)*sin(angle));
}
void main(){
 // Eight short ribbons per connection, with endpoints exactly on the particles.
 int triangle=gl_VertexID%6,segment=gl_VertexID/6;
 bool endPoint=triangle==1||triangle==2||triangle==4;
 float t=(float(segment)+(endPoint?1.:0.))/uLinkSegments;
 float side=(triangle==0||triangle==1||triangle==3)?-1.:1.;
 vec4 ra=seedAt(int(aPair.x)),rb=seedAt(int(aPair.y));
 // One field call site: endpoints plus three samples of the material path.
 // Integer turns preserve both exact endpoint identities, including at the seam.
 vec3 endpoints[5];for(int k=0;k<uLinkEndpoints;k++){
  vec4 seed=k==0?ra:rb;
  if(k>=2){float q=clamp(t+(k==3?.001:k==4?-.001:0.),0.,1.);seed=mix(ra,rb,q);float dx=rb.x-ra.x;dx-=floor(dx+.5);seed.x=fract(ra.x+(dx+uLinkPath.y)*q);}
  endpoints[k]=attachedPosition(seed,uPhase);
  if(spatialWarpActive())endpoints[k]=flowWarpInverse(endpoints[k]);
 }
 vec3 a=endpoints[0],b=endpoints[1],delta=b-a;
 float len=length(delta),reference=max(.001,aPair.z*uFrame.x);
 vec3 outward=(a+b)*.5-uShadeOrigin;
 vec3 bend=outward-delta*dot(outward,delta)/max(.000001,dot(delta,delta));
 bend=normalize(bend+vec3(.00001))*len*uLinks.z;
 vec3 p=mix(a,b,t)+bend*(4.*t*(1.-t));
 vec3 tangent=delta+bend*(4.-8.*t);
 if(uLinkPath.x>0.){
  float left=max(0.,t-.001),right=min(1.,t+.001);
  if(uStudioBody.x>0.){
   p=mix(p,bodyArc(a,b,t),uLinkPath.x);
   tangent=mix(tangent,(bodyArc(a,b,right)-bodyArc(a,b,left))/(right-left),uLinkPath.x);
  }else{
   p=mix(p,endpoints[2],uLinkPath.x);
   tangent=mix(tangent,(endpoints[3]-endpoints[4])/(right-left),uLinkPath.x);
  }
 }
 if(spatialWarpActive()){
  // Lay out the whole connection on the original support, then carry every
  // segment and its direction through the field, including long surface arcs.
  vec3 dummyNormal=vec3(0.,0.,1.);flowWarpFrame(p,dummyNormal,tangent);
  p=flowWarpForward(p);
 }
 p=dynamicsContact(sceneBarriers(p,ra,uPhase));vPosition=p;vForceSeed=ra;
 vec4 clip=project(p);vec2 line=(clipNdc(project(p+tangent*.01))-clipNdc(project(p-tangent*.01)))*uResolution;
 vec2 normal=vec2(-line.y,line.x)/max(.00001,length(line));
 float width=uLinks.y*uResolution.y/1080.;
 clip.xy+=normal*side*max(1.,width)*clip.w/uResolution;gl_Position=clip;vSide=side;
 vec3 base=mix(particleColor(ra,a),particleColor(rb,b),t);
 vColor=shadeFibre(base,p,normalize(p-uShadeOrigin+vec3(.00001)),tangent)*mix(cellLightFactor(ra),cellLightFactor(rb),t);
 float tension=1.-smoothstep(uLinks.w*.7,uLinks.w,len/reference);
 vOpacity=uLinks.x*min(1.,width)*tension*particleWallCoverage(.35);
}`,`#version 300 es
precision highp float;in vec3 vColor,vPosition;flat in vec4 vForceSeed;in float vOpacity,vSide;out vec4 color;
${forceBarrierGLSL}
${guideGLSL}
${DYNAMICS_GLSL}
uniform float uPhase;
${livingOcclusionGLSL}
void main(){vec3 barrierPoint=guidePixelPosition(gl_FragCoord.xy,vPosition);if(dynamicsBarrier(barrierPoint)>.0001||insideForceCore(barrierPoint)||insideGuideCore(barrierPoint,vForceSeed,uPhase)||outsideGuidePixel(gl_FragCoord.xy,vPosition,vForceSeed,uPhase))discard;float a=livingVisibility(vPosition.z)*vOpacity*(1.-smoothstep(.1,1.,abs(vSide)));color=vec4(vColor*a,a);}`);
  this.feedback=gl.createTransformFeedback();this.captureBuffer=gl.createBuffer();
  this.buffer=gl.createBuffer();this.vao=gl.createVertexArray();
  gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(0,1);gl.bindVertexArray(null);
  this.links=makeLinkBuffers(48000);
 }
 prepare(s){
  s=this.owner.linkRestState||s;
  const attachment=this.owner.studioLayer?.attachment;
  const keys=attachment&&s.grainPlacementVersion===1?GRAPH_KEYS.concat(PLACEMENT_CELL_KEYS):GRAPH_KEYS;
  const key=JSON.stringify([attachment?.kind||0,...keys.map(k=>s[k])]);if(key===this.key)return;
  const start=performance.now(),o=this.owner,gl=this.gl,n=Math.max(2,Math.min(4000,Math.round(s.pLinkNodes)));
  o.settings(this.capture,{...s,dynAmount:0,_dynamics:null},0);
  gl.bindVertexArray(o.pointVAO);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,this.feedback);
  gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,this.captureBuffer);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,n*12,gl.DYNAMIC_READ);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,this.captureBuffer);gl.enable(gl.RASTERIZER_DISCARD);
  gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,n);gl.endTransformFeedback();gl.disable(gl.RASTERIZER_DISCARD);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);
  const xyz=new Float32Array(n*3);gl.bindBuffer(gl.ARRAY_BUFFER,this.captureBuffer);gl.getBufferSubData(gl.ARRAY_BUFFER,0,xyz);
  const x=new Float32Array(n),y=new Float32Array(n),z=new Float32Array(n);
  for(let i=0;i<n;i++){x[i]=xyz[i*3];y[i]=xyz[i*3+1];z[i]=xyz[i*3+2];}
  buildLinks3D(x,y,z,n,s.pLinkReach,s.pLinkNeighbors,this.links,s.pLinkMinReach||0);
  const pairs=new Float32Array(this.links.m*3);
  for(let i=0;i<this.links.m;i++)pairs.set([this.links.pairs[i*2],this.links.pairs[i*2+1],this.links.dists[i]],i*3);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,pairs,gl.STATIC_DRAW);gl.bindVertexArray(null);
  this.count=this.links.m;this.key=key;this.builds++;this.buildMilliseconds=performance.now()-start;
 }
 draw(s,phase){
  if(!(s.pLinks>0))return;
  this.prepare(s);if(!this.count)return;
  const o=this.owner,gl=this.gl,p=this.program;o.settings(p,s,phase);o.tex(p,'uSeeds',o.seedTexture,2);
  const surface=s.pLinkSurface||0,turns=Math.round(s.pLinkTurns||0);
  gl.uniform1i(o.loc(p,'uLinkEndpoints'),surface>0&&!o.studioLayer?.attachment?5:2);o.u(p,'uLinkPath',surface,turns);o.u(p,'uLinks',s.pLinks,s.pLinkWidth,s.pLinkCurve,s.pLinkStretch);const resolution=surface>0?Math.min(192,48*(1+Math.abs(turns))):8,segments=Math.max(2,Math.round(resolution*Math.sqrt(o.geometryBudget??1)));o.u(p,'uLinkSegments',segments);
  gl.bindVertexArray(this.vao);o.opticalDrawState?.();gl.drawArraysInstanced(gl.TRIANGLES,0,segments*6,this.count);
 }
 dispose(){const gl=this.gl;gl.deleteProgram(this.program.program);gl.deleteProgram(this.capture.program);gl.deleteTransformFeedback(this.feedback);gl.deleteBuffer(this.captureBuffer);gl.deleteBuffer(this.buffer);gl.deleteVertexArray(this.vao);}
}
