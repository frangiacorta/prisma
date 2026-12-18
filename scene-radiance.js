import {canvasColorFormat} from './playground-deck-buffer.js?v=5d53bcb22216';

// Screen-space complement to the light probes inside volumes and the
// per-surface BRDF. The pyramid carries linear outgoing colour, weighted
// by coverage. No temporal history can leak between projects or decks.
const vertex=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
uniform sampler2D uScene,uFlux;
uniform vec4 uOptics;
uniform vec3 uReturn;
uniform vec3 uBackground;
uniform int uPass,uCount;
out vec4 color;
vec3 linearLight(vec3 c){return mix(c/12.92,pow(max(vec3(0.),(c+.055)/1.055),vec3(2.4)),step(.04045,c));}
vec3 displayLight(vec3 c){return mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
float cover(vec4 s){
 vec3 d=abs(s.rgb-uBackground);
 return s.a*mix(1.,smoothstep(.006,.095,max(d.r,max(d.g,d.b))),uReturn.z);
}
vec4 emitAt(vec2 st){
 vec4 s=textureLod(uScene,st,0.);
 float m=cover(s);
 return vec4(linearLight(s.rgb)*m,m);
}
void main(){
 vec2 size=vec2(textureSize(uScene,0)),pixel=1./size;
 if(uPass==0){
  vec2 a=pixel*.5;
  color=.25*(emitAt(uv-a)+emitAt(uv+a)+emitAt(uv+vec2(a.x,-a.y))+emitAt(uv+vec2(-a.x,a.y)));
  return;
 }
 vec4 s=textureLod(uScene,uv,0.);
 float receiver=cover(s);
 vec3 l=linearLight(s.rgb);
 float rough=uOptics.x,metal=uOptics.y,glass=uOptics.z,scatter=uOptics.w;
 float reach=max(2.,min(size.x,size.y)*(.024+.048*scatter+.026*glass));
 vec3 base=vec3(0.),directional=vec3(0.);
 float weight=0.;
 // Derive a dominant reflected direction from the local irradiance slope.
 vec2 d=vec2(dFdx(dot(l,vec3(.2126,.7152,.0722))),dFdy(dot(l,vec3(.2126,.7152,.0722))));
 if(receiver<.001){color=s;return;}
 vec2 normal=d*inversesqrt(dot(d,d)+.0001);
 vec2 dir=vec2(.92388,.3826834);
 for(int i=0;i<24;i++){
  if(i>=uCount)break;
  float t=(float(i)+.5)/float(uCount);
  float r=reach*(.07+.93*t*t);
  vec2 p=uv+r*pixel*dir;
  vec4 sampleLight=textureLod(uFlux,p,max(0.,log2(r*(.18+.28*rough))));
  vec3 incoming=max(vec3(0.),sampleLight.rgb-l*sampleLight.a);
  float weightHere=(1.-.67*t)*step(0.,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
  base+=incoming*weightHere;
  directional+=incoming*weightHere*pow(max(0.,dot(dir,normal)),mix(5.,1.,rough));
  weight+=weightHere;
  dir=mat2(-.7373689,.6754903,-.6754903,-.7373689)*dir;
 }
 vec3 tint=mix(vec3(1.),sqrt(l/(.015+max(l.r,max(l.g,l.b)))),.38);
 float reflective=(metal+.58*glass+.25*uReturn.y)*(1.-rough*.77);
 vec3 energy=(base*tint*(.62+scatter+.63*glass)*(1.-.66*metal)+directional*reflective*2.35)/max(.001,weight);
 vec3 gain=(1.-min(l,vec3(1.)))*(1.-exp(-energy*(2.3*uReturn.x)));
 color=vec4(displayLight(l+gain*receiver),s.a);
}`;
export class SceneRadiance {
 constructor(g,defer=false){
  this.g=g;this.vao=g.createVertexArray();this.p=g.createProgram();
  try{
   for(const [kind,text] of [[g.VERTEX_SHADER,vertex],[g.FRAGMENT_SHADER,fragment]]){
    const shader=g.createShader(kind);g.shaderSource(shader,text);g.compileShader(shader);
    g.attachShader(this.p,shader);g.deleteShader(shader);
   }
   g.linkProgram(this.p);
   this.parallel=g.getExtension('KHR_parallel_shader_compile');
   if(!defer)this.ready(true);
  }catch(err){this.dispose();throw err;}
 }
 ready(force=false){
   const g=this.g;
   if(this.loc)return true;
   if(!force&&this.parallel&&!g.getProgramParameter(this.p,this.parallel.COMPLETION_STATUS_KHR))return false;
   if(!g.getProgramParameter(this.p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(this.p));
   this.loc=Object.fromEntries(['uScene','uFlux','uPass','uCount','uOptics','uReturn','uBackground'].map(k=>[k,g.getUniformLocation(this.p,k)]));
   return true;
 }
 allocate(w,h){
  const g=this.g;
  if(this.w===w&&this.h===h)return;
  this.release();
  const tw=Math.ceil(w/2),th=Math.ceil(h/2),levels=1+Math.floor(Math.log2(Math.max(tw,th)));
  const make=(i,fmt,width,height,n)=>{
   const tex=g.createTexture();g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,tex);
   g.texStorage2D(g.TEXTURE_2D,n,fmt,width,height);
   for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,n>1?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
   return tex;
  };
  this.input=make(0,canvasColorFormat(g),w,h,1);
  this.flux=make(1,g.getExtension('EXT_color_buffer_float')?g.RGBA16F:g.RGBA8,tw,th,levels);
  this.fbo=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);
  g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.flux,0);
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){this.release();throw Error('Luce indiretta non disponibile');}
  this.w=w;this.h=h;
 }
 draw(s,w,h,live){
  this.ready(true);
  const g=this.g,L=this.loc;
  this.allocate(w,h);
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.input);
  g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,w,h);
  for(const flag of [g.DEPTH_TEST,g.BLEND,g.SCISSOR_TEST,g.CULL_FACE])g.disable(flag);
  g.useProgram(this.p);g.bindVertexArray(this.vao);
  g.uniform1i(L.uScene,0);g.uniform1i(L.uFlux,0);
  g.uniform3f(L.uBackground,...[1,3,5].map(i=>parseInt((s.background||'#000000').slice(i,i+2),16)/255));
  g.uniform4f(L.uOptics,s.roughness??.5,s.metal||0,s.transparency||0,Math.min(1,(s.scattering||0)+(s.translucency||0)+(s.subsurface||0)));
  g.uniform3f(L.uReturn,s.lightBounce,s.gloss||0,+(s.bgMode==='solid'&&!s.photoAll));
  g.uniform1i(L.uPass,0);g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.viewport(0,0,Math.ceil(w/2),Math.ceil(h/2));g.drawArrays(g.TRIANGLES,0,3);
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,w,h);
  g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.flux);g.generateMipmap(g.TEXTURE_2D);
  g.uniform1i(L.uFlux,1);g.uniform1i(L.uPass,1);g.uniform1i(L.uCount,live?9:24);
  g.drawArrays(g.TRIANGLES,0,3);g.activeTexture(g.TEXTURE0);g.bindVertexArray(null);
 }
 release(){
  if(!this.input)return;
  this.g.deleteTexture(this.input);this.g.deleteTexture(this.flux);this.g.deleteFramebuffer(this.fbo);
  this.w=this.h=0;this.input=null;
 }
 dispose(){this.release();this.g.deleteProgram(this.p);this.g.deleteVertexArray(this.vao);}
}
