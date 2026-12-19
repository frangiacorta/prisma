// Fade / DirectionalWipe adapted from gl-transitions (gre), MIT.
// Original shaders, license and pinned provenance: vendor/gl-transitions/.
import {transportFragment,transportComposite} from './flow-transport.js?v=8ebd98b0900c';
import {Renderer,studioContext} from './renderer.js?v=8ebd98b0900c';
import {FLOW_MIX_STYLES,FLOW_GESTURES} from './flow-mix-style.js?v=8ebd98b0900c';
import {deckCanvasIsFloat} from './playground-deck-buffer.js?v=8ebd98b0900c';
const flowKinds=Object.fromEntries(FLOW_MIX_STYLES.map(({id},index)=>[id,index+1]));
flowKinds.passage=9;
const passageMedia={cavity:0,smoke:1,fibres:2,canopy:3,grains:4};
const vertex=`#version 300 es
precision highp float;out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
export function bDesaturationAmount(c){
 const dose=Math.max(0,Math.min(1,c.bDesaturation??0));
 return dose*Math.max(0,Math.min(1,((c.bSignal??1)+1)*.5));
}
const bankSampling=`
uniform float bGray;
uniform bool manualFiltering;
vec2 fit(vec2 p,float r){return (p-.5)/vec2(min(1.,r),min(1.,1./r))+.5;}
bool outside(vec2 p){return any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1)));}
vec4 sampleBank(sampler2D source,vec2 p){
 if(!manualFiltering)return texture(source,p);
 ivec2 size=textureSize(source,0),last=size-1;
 vec2 point=p*vec2(size)-.5,f=fract(point);ivec2 lo=ivec2(floor(point)),hi=lo+1;
 lo=clamp(lo,ivec2(0),last);hi=clamp(hi,ivec2(0),last);
 return mix(mix(texelFetch(source,lo,0),texelFetch(source,ivec2(hi.x,lo.y),0),f.x),
            mix(texelFetch(source,ivec2(lo.x,hi.y),0),texelFetch(source,hi,0),f.x),f.y);
}
vec4 deckColor(sampler2D current,sampler2D previous,vec2 p,float amount){
 if(outside(p))return vec4(0);
 vec4 live=sampleBank(current,p);
 return amount>=1.?live:mix(sampleBank(previous,p),live,amount);
}
vec4 monochromeB(vec4 b){
 if(bGray<=0.)return b;
 // Monochrome TOP bounds its luminance even for floating-point inputs.
 float gray=clamp(dot(b.rgb,vec3(.2126,.7152,.0722)),0.,1.);
 return vec4(mix(b.rgb,vec3(gray),bGray),b.a);
}`;
const bankFragment=`#version 300 es
precision highp float;precision highp sampler2D;in vec2 uv;out vec4 frag;
uniform sampler2D sceneB,previousB;uniform float aspect,variant;uniform bool monitor;
${bankSampling}
void main(){vec4 b=monochromeB(deckColor(sceneB,previousB,fit(uv,aspect),variant));frag=monitor?vec4(b.rgb*b.a,1.):b;}`;
const presentationFragment=`#version 300 es
precision highp float;precision highp sampler2D;in vec2 uv;out vec4 frag;
uniform sampler2D signal;uniform float invert,flash,master;uniform bool keepAlpha;uniform vec2 pulse;uniform float pulseHue;
uniform int directDeck;
void main(){
 vec4 pixel;
 if(directDeck!=0){
  // Match the exact interpolation and centre transform of the mix program.
  vec2 p=(uv-.5)+.5;
  pixel=texture(signal,(p-.5)+.5);
  if(directDeck==2){frag=pixel;return;}
 }else{
  vec2 coord=gl_FragCoord.xy/vec2(textureSize(signal,0));
  pixel=pulse.x>0.?texture(signal,.5+(coord-.5)/(1.+pulse.x)):texelFetch(signal,ivec2(gl_FragCoord.xy),0);
 }
 if(pulse.y>0.)pixel.rgb=mix(vec3(dot(pixel.rgb,vec3(.2126,.7152,.0722))),pixel.rgb,1.+pulse.y*.58)*(1.+pulse.y);
 if(pulseHue!=0.){
  float t=radians(pulseHue),a=cos(t),b=sin(t);
  vec3 axis=vec3(.577350269);
  pixel.rgb=max(vec3(0.),pixel.rgb*a+cross(axis,pixel.rgb)*b+axis*dot(axis,pixel.rgb)*(1.-a));
 }
 vec3 c=pixel.rgb*(keepAlpha?1.:pixel.a);
 frag=vec4(mix(mix(c,1.-c,invert),vec3(1.),flash)*master,keepAlpha?mix(pixel.a,1.,flash):1.);
}`;
const fragment=`#version 300 es
precision highp float;precision highp sampler2D;in vec2 uv;out vec4 frag;
uniform sampler2D sceneA,sceneB,previousA,previousB;uniform float progress,impact;uniform int kind,direction;uniform vec2 aspects,variants;
uniform int flowKind,flowReverse,flowMedium;
uniform vec4 flowStyle,flowCenters;
uniform float screenAspect;
${bankSampling}
vec4 getFromColor(vec2 p){return deckColor(sceneA,previousA,fit(p,aspects.x),variants.x);}
vec4 getToColor(vec2 p){return monochromeB(deckColor(sceneB,previousB,fit(p,aspects.y),variants.y));}
// Displacement may reach past the frame. Extend its edge color; a bright
// full-bleed scene should never sprout a black rectangle during a lens move.
vec3 outgoing(vec2 p){p=clamp(p,0.,1.);vec4 c=flowReverse==1?getToColor(p):getFromColor(p);return c.rgb*c.a;}
vec3 incoming(vec2 p){p=clamp(p,0.,1.);vec4 c=flowReverse==1?getFromColor(p):getToColor(p);return c.rgb*c.a;}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hash2(vec2 p){
 vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash2(i),hash2(i+vec2(1,0)),u.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),u.x),u.y);
}
${transportComposite}
vec4 standardMix(vec2 pixel){vec4 a=getFromColor(pixel),b=getToColor(pixel);float m=progress;
 if(progress>0.&&progress<1.){
  if(kind==1){vec2 d=direction==0?vec2(1,0):direction==1?vec2(0,1):direction==2?vec2(-1,0):vec2(0,-1);vec2 v=normalize(d);v/=abs(v.x)+abs(v.y);float center=dot(v,vec2(.5));m=1.-smoothstep(-.12,0.,dot(v,uv)-(center-.5+progress*1.12));}
  if(kind==4){float radius=length((uv-.5)*vec2(aspects.x,1.))/(.5*length(vec2(aspects.x,1.)));float edge=direction>1?1.-radius:radius;m=smoothstep(edge-.08,edge+.08,progress*1.16-.08);}
  if(kind==5){float bell=sin(progress*3.14159265),spin=(direction>1?-1.:1.)*bell*.42;mat2 rot=mat2(cos(spin),-sin(spin),sin(spin),cos(spin));a=getFromColor(rot*(pixel-.5)*(1.+bell*.12)+.5);b=getToColor(transpose(rot)*(pixel-.5)*(1.+bell*.12)+.5);m=smoothstep(0.,1.,progress);}
  if(kind==6){float bell=sin(progress*3.14159265);a=getFromColor((pixel-.5)*(1.-bell*.12)+.5);b=getToColor((pixel-.5)*(1.+(1.-progress)*.18)+.5);m=smoothstep(0.,1.,progress);}
  if(kind==2){float lum=luma(b.rgb*b.a);float threshold=1.08-1.16*progress;m=smoothstep(threshold-.08,threshold+.08,lum);}
 }
 vec4 c=mix(a,b,m);if(kind==3&&progress>0.&&progress<1.)c.rgb=min(vec3(1),c.rgb+min(a.rgb,b.rgb)*sin(progress*3.14159265));
 return c;
}
void main(){
 vec2 pixel=(uv-.5)/(1.+impact)+.5;
 if(progress<=0.)frag=getFromColor(pixel);
 else if(progress>=1.)frag=getToColor(pixel);
 else if(flowKind>0)frag=flowComposite(pixel);
 else frag=standardMix(pixel);
}`;
function programFor(gl,fragmentSource,parallel=false){
 const program=gl.createProgram();
 try{
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragmentSource]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
   if(!parallel&&!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  }
  gl.linkProgram(program);
  if(!parallel&&!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  return program;
 }catch(err){gl.deleteProgram(program);throw err;}
}
// Keep the editor running while the driver links the mixer on a fresh context.
const preparedMixers=new WeakMap();
export async function prepareMixer(canvas){
 const g=studioContext(canvas);
 const ext=g?.getExtension('KHR_parallel_shader_compile');
 if(!ext)return;
 const programs=[];
 try{
  for(const src of [fragment,presentationFragment,transportFragment])programs.push(programFor(g,src,true));
  g.flush();
  const start=performance.now();
  while(programs.some(p=>!g.getProgramParameter(p,ext.COMPLETION_STATUS_KHR))){
   if(g.isContextLost()||performance.now()-start>60000)throw Error('Preparazione del mixer interrotta. Riprova.');
   await new Promise(resolve=>setTimeout(resolve,16));
  }
  for(const p of programs)if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p)||'Mixer non disponibile.');
  preparedMixers.set(g,programs);
 }catch(e){for(const p of programs)g.deleteProgram(p);throw e;}
}
const locations=(gl,program,names)=>Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(program,name)]));
function samplerTexture(gl){
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
 return {texture,width:1,height:1,format:'rgba8'};
}
function uploadSource(g,slot,storage,source,linearFloat){
 const {width,height,format,data}=source,typed=format==='rgba32f';
 const type=typed?g.FLOAT:format==='rgba16f'?g.HALF_FLOAT:g.UNSIGNED_BYTE;
 const internal=typed?g.RGBA32F:format==='rgba16f'?g.RGBA16F:g.RGBA8;
 g.activeTexture(g.TEXTURE0+slot);g.bindTexture(g.TEXTURE_2D,storage.texture);
 g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);
 g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,!typed);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 const allocate=storage.width!==width||storage.height!==height||storage.format!==format;
 if(allocate){
  const filter=typed&&!linearFloat?g.NEAREST:g.LINEAR;
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,filter);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,filter);
  g.texImage2D(g.TEXTURE_2D,0,internal,width,height,0,g.RGBA,type,null);
  Object.assign(storage,{width,height,format});
 }
 if(typed)g.texSubImage2D(g.TEXTURE_2D,0,0,0,width,height,g.RGBA,type,data);
 else g.texSubImage2D(g.TEXTURE_2D,0,0,0,g.RGBA,type,data);
}
function signalTarget(gl,old,width,height,floating){
 if(old?.width===width&&old.height===height)return old;
 const framebuffer=old?.framebuffer??gl.createFramebuffer();
 if(old)gl.deleteTexture(old.texture);
 const texture=gl.createTexture();
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 for(const format of floating?['rgba32f','rgba8']:['rgba8']){
  const fp=format==='rgba32f';
  gl.texImage2D(gl.TEXTURE_2D,0,fp?gl.RGBA32F:gl.RGBA8,width,height,0,gl.RGBA,fp?gl.FLOAT:gl.UNSIGNED_BYTE,null);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE)return {framebuffer,texture,width,height,format};
 }
 gl.deleteTexture(texture);gl.deleteFramebuffer(framebuffer);
 throw Error('Memoria grafica insufficiente per il mix.');
}
const bankUniforms=['sceneB','previousB','aspect','variant','bGray','monitor','manualFiltering'];
function renderBank(g,program,u,vao,current,previous,aspect,variant,amount,monitor,linearFloat){
 g.useProgram(program);g.bindVertexArray(vao);
 g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,current.texture);
 g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,previous.texture);
 g.uniform1i(u.sceneB,0);g.uniform1i(u.previousB,1);g.uniform1i(u.monitor,monitor);
 g.uniform1i(u.manualFiltering,!linearFloat&&(current.format==='rgba32f'||previous.format==='rgba32f'));
 g.uniform1f(u.aspect,aspect);g.uniform1f(u.variant,variant);g.uniform1f(u.bGray,amount);
 g.drawArrays(g.TRIANGLES,0,3);
}

export class PlaygroundMixer{
 constructor(canvas){
  this.canvas=canvas;const g=this.gl=studioContext(canvas);if(!g)throw Error('WebGL 2 non disponibile per il mix.');
  this.floating=!!g.getExtension('EXT_color_buffer_float');this.linearFloat=!!g.getExtension('OES_texture_float_linear');
  const programs=preparedMixers.get(g);preparedMixers.delete(g);
  this.vao=g.createVertexArray();this.program=programs?.[0]??programFor(g,fragment);this.present=programs?.[1]??programFor(g,presentationFragment);
  this.transport=programs?.[2]??programFor(g,transportFragment);
  this.registrationU=locations(g,this.transport,['first','second','aspects','aspect']);
  this.u=locations(g,this.program,['sceneA','sceneB','previousA','previousB','variants','progress','kind','direction','aspects','impact','bGray','manualFiltering','flowKind','flowReverse','flowMedium','flowStyle','flowCenters','flowPhrase','screenAspect','registration','liveSound']);
  this.presentU=locations(g,this.present,['signal','master','invert','flash','keepAlpha','pulse','pulseHue','directDeck']);
  this.inputs=Array.from({length:4},()=>samplerTexture(g));this.bankSources=[];
  this.frames=0;this.aspects=[1,1];this.variantMix=[1,1];this.bGray=0;
  this.onLoss=()=>{this.bankSources=[];this.releaseMonitor();};
  canvas.addEventListener('webglcontextlost',this.onLoss,{once:true});
 }
 // Only poll completed commands. Blocking to reclaim a texture would stop
 // Chrome from presenting the previous frame while either deck is busy.
 saturated(){
  const g=this.gl,q=this.outputQueue;
  if(!q||g.isContextLost())return false;
  while(q.length){
   const fence=q[0];
   // Poll without waiting for the driver. markOutput already flushed.
   // WAIT_FAILED must retire the fence too, or a stale pair freezes the desk.
   if(g.clientWaitSync(fence,0,0)===g.TIMEOUT_EXPIRED)break;
   g.deleteSync(fence);q.shift();
  }
  return q.length>=2;
 }
 markOutput(){
  const g=this.gl;
  if(g.isContextLost())return;
  const fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(fence){(this.outputQueue??=[]).push(fence);g.flush();}
 }
 upload(index,canvas){
  this.setInput(index,{width:canvas.width,height:canvas.height,format:deckCanvasIsFloat(canvas)?'rgba16f':'rgba8',data:canvas});
 }
 uploadFloat(index,width,height,data){
  if(!(data instanceof Float32Array)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data.length!==width*height*4)throw RangeError('Dimensioni RGBA non valide.');
  this.setInput(index,{width,height,format:'rgba32f',data});
 }
 setInput(index,source){
  // A diagnostic may request the pre-master bus between an upload and a
  // draw. Keep the last presented texture intact without another GPU copy.
  if(this.directSource===this.inputs[index]){
   this.inputs[index]=this.spareInput??samplerTexture(this.gl);
   this.spareInput=this.directSource;
  }
  uploadSource(this.gl,index,this.inputs[index],source,this.linearFloat);
  if(index===1||index===3)this.bankSources[index]=source;
  // The actual mutation source is a live canvas: retain its previous frame
  // on the monitor GPU before the deck draws over it.
  if(index===3){
   const monitor=this.getMonitor();
   if(monitor)uploadSource(monitor.gl,1,monitor.previous,source,monitor.linearFloat);
  }
 }
 align(w,h,reverse=false){
  const g=this.gl,u=this.registrationU,scale=Math.min(1,256/Math.max(w,h));
  const map=this.field=signalTarget(g,this.field,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),false);
  g.bindFramebuffer(g.FRAMEBUFFER,map.framebuffer);g.viewport(0,0,map.width,map.height);
  // Register from outgoing to incoming *before* rounding the field to RGBA8.
  // Negating it after quantization biases the reversed route by one code.
  const first=reverse?1:0,second=1-first;
  g.useProgram(this.transport);g.uniform1i(u.first,first);g.uniform1i(u.second,second);
  g.uniform2f(u.aspects,this.aspects[first],this.aspects[second]);g.uniform1f(u.aspect,w/h);
  g.drawArrays(g.TRIANGLES,0,3);
  g.bindFramebuffer(g.FRAMEBUFFER,this.mixTarget.framebuffer);g.viewport(0,0,w,h);g.useProgram(this.program);
  g.bindTexture(g.TEXTURE_2D,map.texture);
  if(!map.filter){g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);map.filter=true;}
 }
 // Normally only the displayed image is consumed. Export tools and the
 // colour inspector can still request the exact floating-point bus; once
 // exposed, keep its framebuffer current even for callers holding a reference.
 get programOutput(){
  if(this.busObserved||!this.directSource&&!this.mixTarget)return this.mixTarget;
  // The desk asks for the format when it refreshes its status. Looking at
  // metadata alone should never pin an extra full-resolution pass.
  const mixer=this;
  return this.busInfo??={
   get format(){return mixer.directSource?'rgba32f':mixer.mixTarget.format;},
   get width(){return mixer.canvas.width;},
   get height(){return mixer.canvas.height;},
   get texture(){return mixer.resolveBus().texture;},
   get framebuffer(){return mixer.resolveBus().framebuffer;}
  };
 }
 resolveBus(){
  const g=this.gl,source=this.directSource;
  if(source&&!g.isContextLost()){
   const {width:w,height:h}=this.canvas;
   this.mixTarget=signalTarget(g,this.mixTarget,w,h,this.floating);
   g.bindFramebuffer(g.FRAMEBUFFER,this.mixTarget.framebuffer);
   g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DEPTH_TEST);g.disable(g.DITHER);
   g.viewport(0,0,w,h);g.useProgram(this.present);g.bindVertexArray(this.vao);
   g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,source.texture);
   g.uniform1i(this.presentU.signal,0);g.uniform1i(this.presentU.directDeck,2);
   g.drawArrays(g.TRIANGLES,0,3);
   g.bindFramebuffer(g.FRAMEBUFFER,null);
   this.directSource=null;
  }
  if(this.mixTarget)this.busObserved=true;
  return this.mixTarget;
 }
 mixSignal(c,w,h){
  const g=this.gl;
  this.mixTarget=signalTarget(g,this.mixTarget,w,h,this.floating);
  g.bindFramebuffer(g.FRAMEBUFFER,this.mixTarget.framebuffer);
  g.viewport(0,0,w,h);g.useProgram(this.program);g.bindVertexArray(this.vao);
  this.inputs.forEach((t,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t.texture);});
  g.uniform1i(this.u.sceneA,0);g.uniform1i(this.u.sceneB,1);g.uniform1i(this.u.previousA,2);g.uniform1i(this.u.previousB,3);
  g.uniform2fv(this.u.variants,this.variantMix);g.uniform2fv(this.u.aspects,this.aspects);
  g.uniform1f(this.u.bGray,this.bGray);
  g.uniform1i(this.u.manualFiltering,!this.linearFloat&&this.inputs.some(t=>t.format==='rgba32f'));
  g.uniform1f(this.u.progress,c.mix);g.uniform1i(this.u.kind,['fade','wipe','luma','add','iris','swirl','zoom'].indexOf(c.transition));g.uniform1i(this.u.direction,c.direction);
  const recall=!c.flow?.enabled&&c.recalledMix?.style?.id===c.transition?c.recalledMix:null;
  const directed=c.flow?.enabled||!!recall;
  const style=c.flow?.enabled?c.flowMixStyle:recall?recall.style:flowKinds[c.transition]?{
   id:c.transition,angle:.76,amount:.65,pitch:.6,seed:3.74,source:[.5,.5],target:[.5,.5]
  }:null;
  const flowKind=style&&flowKinds[style.id]||0;
  g.uniform1i(this.u.flowKind,flowKind);
  const playing=flowKind&&c.mix>0&&c.mix<1;
  g.activeTexture(g.TEXTURE4);g.uniform1i(this.u.registration,4);
  // Keep the sampler complete even on a manual-only mixer.
  g.bindTexture(g.TEXTURE_2D,this.inputs[0].texture);
  if(playing){
   this.align(w,h,style.reverse);
   const p=c.flowSignal||recall?.signal;
   const band=(...keys)=>Math.min(1,Math.max(0,...keys.map(k=>Number.isFinite(p?.[k])?p[k]:0)));
   g.uniform3f(this.u.liveSound,band('low','kick'),band('high','hat'),band('accent','onset','drop'));
   g.uniform1i(this.u.flowReverse,style.reverse?1:0);
   const gesture=directed?FLOW_GESTURES.indexOf(style.gesture)+1:0;
   g.uniform4f(this.u.flowPhrase,gesture*(style.direction===-1?-1:1),style.level??0,style.motif??0,style.accent??0);
   if(style.id==='passage')g.uniform1i(this.u.flowMedium,passageMedia[style.medium]??0);
   g.uniform4f(this.u.flowStyle,style.angle,Math.min(1.2,style.amount*(directed?(recall?.force??c.flow?.mixForce??.65)/.55:1)),style.pitch,style.seed);
   g.uniform4f(this.u.flowCenters,style.source[0],style.source[1],style.target[0],style.target[1]);
   g.uniform1f(this.u.screenAspect,w/h);
  }
  g.uniform1f(this.u.impact,c.impact||0);
  g.drawArrays(g.TRIANGLES,0,3);
  return this.mixTarget;
 }
 draw(c,w,h,filters={},clock=0,dt=0,initialEcho){
  const g=this.gl;if(g.isContextLost())return;
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
  g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DEPTH_TEST);g.disable(g.DITHER);
  this.bGray=bDesaturationAmount(c);
  // At a solo endpoint there is no transition, previous frame or colour
  // conversion. Skip writing and then reading 16 bytes per output pixel.
  // The float requirement preserves the rounding of the RGBA8 fallback.
  const i=c.mix===0?0:c.mix===1?1:-1;
  const direct=this.floating&&!this.busObserved&&c.flow?.enabled&&c.flow.mode==='single'&&i>=0&&
   this.aspects[i]===1&&this.variantMix[i]>=1&&(!i||!this.bGray)&&!c.impact&&!c.musicZoom&&
   (this.linearFloat||!this.inputs.some(t=>t.format==='rgba32f'));
  this.directSource=direct?this.inputs[i]:null;
  const signal=this.directSource||this.mixSignal(c,w,h);
  g.viewport(0,0,w,h);g.bindVertexArray(this.vao);
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.useProgram(this.present);
  g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,signal.texture);
  g.uniform1i(this.presentU.directDeck,direct?1:0);
  g.uniform1f(this.presentU.pulseHue,c.musicHue||0);
  g.uniform2f(this.presentU.pulse,c.musicZoom||0,c.musicLight||0);
  g.uniform1i(this.presentU.signal,0);g.uniform1i(this.presentU.keepAlpha,+!!c.alphaOutput);g.uniform1f(this.presentU.master,c.blackout?0:c.master??1);
  g.uniform1f(this.presentU.invert,c.invert?1:0);g.uniform1f(this.presentU.flash,c.flash||0);
  g.drawArrays(g.TRIANGLES,0,3);
  if(!c.blackout&&Object.keys(filters).length){
   this.effects??=new Renderer(this.canvas);const phase=clock*c.bpm/60*Math.PI*2;
   this.effects.finish(filters,{initialEcho,preview:true,liveDynamics:true,feedbackDeltaSeconds:dt,frameInterval:Math.min(dt,.067)},phase,phase);
  }else this.effects?.feedbackFinishing?.release();
  this.frames++;
 }
 // Both buses are GPU textures in the mixer's context. Drawing the cue
 // never writes to the framebuffer used by projection or captureStream().
 drawCue(width=this.canvas.width,height=this.canvas.height){
  const g=this.gl;if(g.isContextLost())return null;
  if(!this.cueProgram){this.cueProgram=programFor(g,bankFragment);this.cueU=locations(g,this.cueProgram,bankUniforms);}
  const output=this.cueOutput=signalTarget(g,this.cueOutput,width,height,this.floating),b=this.inputs[1];
  g.bindFramebuffer(g.FRAMEBUFFER,output.framebuffer);g.viewport(0,0,width,height);
  g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DEPTH_TEST);g.disable(g.DITHER);
  renderBank(g,this.cueProgram,this.cueU,this.vao,b,this.inputs[3],(b.width/b.height)/(width/height),this.variantMix[1],this.bGray,false,this.linearFloat);
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,this.canvas.width,this.canvas.height);
  return output;
 }
 getMonitor(){
  if(this.monitor&&!this.monitor.gl.isContextLost())return this.monitor;
  const canvas=document.createElement('canvas'),gl=studioContext(canvas);
  if(!gl)return null;
  gl.disable(gl.DITHER);const program=programFor(gl,bankFragment);
  this.monitor={gl,canvas,program,u:locations(gl,program,bankUniforms),vao:gl.createVertexArray(),
   current:samplerTexture(gl),previous:samplerTexture(gl),linearFloat:!!gl.getExtension('OES_texture_float_linear')};
  return this.monitor;
 }
 drawDeckB(target,amount=this.bGray,refinedSource){
  const source=refinedSource?{data:refinedSource,width:refinedSource.width,height:refinedSource.height,format:deckCanvasIsFloat(refinedSource)?'rgba16f':'rgba8'}:this.bankSources[1];
  if(!source||!source.width||!source.height||!target.width||!target.height)return false;
  const ctx=target.getContext('2d'),width=target.width,height=target.height;
  const variant=this.variantMix[1];
  const monitor=amount>0||variant<1||source.format!=='rgba8'?this.getMonitor():null;
  if(monitor){
   const {gl,canvas}=monitor;
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
   if(monitor.source!==source||refinedSource){
    uploadSource(gl,0,monitor.current,source,monitor.linearFloat);monitor.source=source;
   }
   gl.viewport(0,0,width,height);
   renderBank(gl,monitor.program,monitor.u,monitor.vao,monitor.current,monitor.previous,(source.width/source.height)/(width/height),variant,amount,true,monitor.linearFloat);
   ctx.drawImage(canvas,0,0);return true;
  }
  if(source.format==='rgba32f')return false;
  const fit=Math.min(width/source.width,height/source.height),w=source.width*fit,h=source.height*fit;
  ctx.save();ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);
  if(amount)ctx.filter='grayscale('+amount+')';
  ctx.drawImage(source.data,(width-w)/2,(height-h)/2,w,h);ctx.restore();return true;
 }
 releaseMonitor(){
  const m=this.monitor;if(!m)return;
  m.gl.deleteTexture(m.current.texture);m.gl.deleteTexture(m.previous.texture);
  m.gl.deleteProgram(m.program);m.gl.deleteVertexArray(m.vao);
  m.gl.getExtension('WEBGL_lose_context')?.loseContext();this.monitor=null;
 }
 dispose(){
  const g=this.gl;
  this.canvas.removeEventListener('webglcontextlost',this.onLoss);
  for(const fence of this.outputQueue||[])g.deleteSync(fence);this.outputQueue=[];
  this.releaseMonitor();this.effects?.dispose({loseContext:false});
  this.inputs.forEach(t=>g.deleteTexture(t.texture));
  if(this.spareInput)g.deleteTexture(this.spareInput.texture);
  for(const bus of [this.mixTarget,this.cueOutput,this.field])if(bus){g.deleteFramebuffer(bus.framebuffer);g.deleteTexture(bus.texture);}
  for(const p of [this.program,this.present,this.cueProgram,this.transport])if(p)g.deleteProgram(p);
  g.deleteVertexArray(this.vao);g.getExtension('WEBGL_lose_context')?.loseContext();
 }
}
