// Fade / DirectionalWipe adapted from gl-transitions (gre), MIT.
// Original shaders, license and pinned provenance: vendor/gl-transitions/.
import {Renderer} from './renderer.js?v=8c3a22f76314';
import {FLOW_MIX_STYLES} from './flow-mix-style.js?v=8c3a22f76314';
import {deckCanvasIsFloat} from './playground-deck-buffer.js?v=8c3a22f76314';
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
precision highp float;precision highp sampler2D;out vec4 frag;
uniform sampler2D signal;uniform float invert,flash,master;uniform bool keepAlpha;uniform vec2 pulse;uniform float pulseHue;
void main(){
 vec2 coord=gl_FragCoord.xy/vec2(textureSize(signal,0));
 vec4 pixel=pulse.x>0.?texture(signal,.5+(coord-.5)/(1.+pulse.x)):texelFetch(signal,ivec2(gl_FragCoord.xy),0);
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
float advance(float threshold,float softness,float t){
 return smoothstep(-softness,softness,mix(-softness,1.+softness,t)-clamp(threshold,0.,1.));
}
vec3 flowComposite(vec2 p){
 float t=flowReverse==1?1.-progress:progress;
 float angle=flowStyle.x,strength=flowStyle.y,pitch=flowStyle.z,seed=flowStyle.w;
 vec2 metric=vec2(screenAspect,1.),axis=vec2(cos(angle),sin(angle)),side=vec2(-axis.y,axis.x);
 vec2 center=mix(flowCenters.xy,flowCenters.zw,t);
 vec2 q=(p-center)*metric;
 vec2 v=vec2(dot(q,axis),dot(q,side));
 // Screen-normalized axes retain their apparent pitch on wide and tall outputs.
 float span=max(.4,abs(axis.x)*metric.x+abs(axis.y));
 float sweep=.5+v.x/span;
 float envelope=4.*t*(1.-t);
 float e=envelope*strength;
 vec3 a=outgoing(p),b=incoming(p);
 float la=luma(a),lb=luma(b),m=t;
 vec3 light=vec3(0);
 if(flowKind==1){
  // Rack focus onto the incoming subject, following the two scene positions.
  vec2 pa=flowCenters.xy+(p-center)/(1.+.21*e*t);
  vec2 pb=flowCenters.zw+(p-center)/(1.+.21*e*(1.-t));
  float radius=e*(.024+pitch*.034);
  vec2 da=radius*t*axis/metric,db=radius*(1.-t)*side/metric;
  vec2 ea=radius*t*side/metric,eb=radius*(1.-t)*axis/metric;
  a=(outgoing(pa)*3.+outgoing(pa+da)+outgoing(pa-da)+outgoing(pa+ea)+outgoing(pa-ea))/7.;
  b=(incoming(pb)*3.+incoming(pb+db)+incoming(pb-db)+incoming(pb+eb)+incoming(pb-eb))/7.;
  m=smoothstep(.04,.96,t);
 }else if(flowKind==2){
  // A low-frequency flow field stretches the ink front along the material.
  vec2 domain=v*(2.5+pitch*2.)+vec2(seed*.31,-seed*.27);
  float bend=noise2(domain+vec2(t*.48,0.));
  float dye=noise2(domain*1.9+vec2(bend*2.7,-bend*1.6));
  float front=.5+(sweep-.5)*.51+(dye-.5)*.7+(la-lb)*.14;
  m=advance(front,.075+.10*(1.-strength),t);
  vec2 shear=(side*(bend-.5)*.14+axis*(dye-.5)*.055)*e/metric;
  a=outgoing(p+shear*t);b=incoming(p-shear*(1.-t));
 }else if(flowKind==3){
  // Granules resolve inside larger patches. Fine grain is integrated below
  // pixel size so the advancing front also holds together at live resolution.
  vec2 tiles=v*(54.+pitch*82.)+seed;
  float local=hash2(floor(tiles));
  float subpixel=smoothstep(.25,1.3,max(fwidth(tiles.x),fwidth(tiles.y)));
  local=mix(local,.5,subpixel*.82);
  float cluster=noise2(v*7.7+seed*.29);
  float front=.49+(local-.5)*.40+(cluster-.5)*.37+(sweep-.5)*.29+(la-lb)*.21;
  m=advance(front,.027+.06*(1.-strength)+subpixel*.06,t);
  vec2 displacement=(axis*(local-.5)+side*(cluster-.5))*e*.047/metric;
  a=outgoing(p+displacement*t);b=incoming(p-displacement*(1.-t));
 }else if(flowKind==4){
  // Each lamella opens on a displaced copy of the other scene.
  float u=v.y*(6.+pitch*13.)+seed;
  float strip=floor(u),phase=hash2(vec2(strip,seed));
  float threshold=.5+(sweep-.5)*.59+(phase-.5)*.39;
  m=advance(threshold,.09,t);
  float fold=sin(fract(u)*3.14159265),signum=phase>.5?1.:-1.;
  vec2 offset=axis*signum*fold*e*(.06+.23*phase)/metric;
  a=outgoing(p+offset*t);b=incoming(p-offset*(1.-t));
 }else if(flowKind==5){
  // A triangular prism bends image detail on either side of the glass.
  vec2 facets=v*(3.3+pitch*4.)+seed*.17;
  vec2 cell=floor(facets),uvCell=fract(facets);
  float tri=step(1.,uvCell.x+uvCell.y),facet=hash2(cell+vec2(37.,53.)*tri);
  float front=.50+(sweep-.5)*.52+(facet-.5)*.34+(la-lb)*.15;
  m=advance(front,.13,t);
  vec2 ray=(axis*(facet-.5)+side*(tri-.5))*.14*e/metric;
  a=outgoing(p+ray*t);b=incoming(p-ray*(1.-t));
  vec2 chroma=ray*.15;
  a.r=outgoing(p+ray*t+chroma).r;b.b=incoming(p-ray*(1.-t)-chroma).b;
 }else if(flowKind==6){
  // Warp and weft exchange dominance where the two thread families cross.
  vec2 strands=(v+vec2(.045*sin(v.y*7.+seed),.065*sin(v.x*5.-seed)))*(10.+pitch*14.);
  float warp=.5+.5*cos(strands.x*6.2831853);
  float weft=.5+.5*cos(strands.y*6.2831853);
  float over=mod(floor(strands.x)+floor(strands.y),2.);
  float weave=mix(warp,weft,over);
  float front=.50+(sweep-.5)*.53+(weave-.5)*.3+(lb-la)*.12;
  m=advance(front,.057+(1.-strength)*.055,t);
  vec2 shift=mix(axis,side,over)*(weave-.5)*.055*e/metric;
  a=outgoing(p+shift*t);b=incoming(p-shift*(1.-t));
 }else if(flowKind==7){
  // The receiving image emerges along its lit contours. The glint takes
  // its hue from the pixels currently crossing the exposure threshold.
  float lit=clamp(sqrt(lb)*.65+sqrt(la)*.35,0.,1.);
  float front=.76-lit*.54+(sweep-.5)*.50+(noise2(v*3.+seed)-.5)*.09;
  m=advance(front,.105,t);
  float edge=max(0.,1.-abs(m-.5)*2.);
  light=max(a,b)*edge*edge*e*.28;
 }else if(flowKind==9){
  // Both live lenses are already moving forward. Bring the incoming detail
  // through an opening in the outgoing material. Neither UV map pulls back.
  vec2 entry=mix(flowCenters.xy,flowCenters.zw,smoothstep(0.,1.,t));
  vec2 pa=flowCenters.xy+(p-entry)/(1.+.18*t*t);
  vec2 pb=flowCenters.zw+(p-entry)*(1.+.24*(1.-t));
  a=outgoing(pa);b=incoming(pb);
  vec2 delta=(p-entry)*metric;
  float radius=length(delta)/max(.01,length(max(entry,1.-entry)*metric));
  float fibres=noise2(delta*(5.+2.*pitch)+seed*.13);
  float density=luma(a)-luma(b);
  float relief=density*.08,width=.09+.03*pitch;
  if(flowMedium==1){
   // The next layer shows through low-density pockets before the lit banks.
   relief+=(noise2(delta*3.4+1.6*fibres+seed*.32)-.5)*.41+density*.12;
   width=.25;
  }else if(flowMedium==2||flowMedium==3){
   // Open along a strand or a branch. The stationary anisotropic texture
   // tears lengthwise instead of introducing a second direction of travel.
   vec2 along=vec2(dot(delta,axis),dot(delta,side));
   vec2 weave=flowMedium==2?vec2(4.,24.):vec2(6.,12.);
   relief+=(noise2(along*weave+fibres*.7+seed*.19)-.5)*.34+density*.12;
   width=.14;
  }else if(flowMedium==4){
   // Let bright individual grains persist at the advancing edge.
   relief+=(fibres-.5)*.19+smoothstep(.2,.8,luma(a))*.22;
   width=.16;
  }
  m=advance(radius+relief*envelope,width,t);
 }else{
  // Concentric swells displace along their normals, with the wave crest
  // following the subject rather than the center of the output window.
  float r=length(q);
  float w=sin(r*(19.+17.*pitch)-t*5.+seed)*.5;
  float front=.18+.69*(1.-exp(-r*(2.8+1.6*pitch)))+w*.105+(la-lb)*.13;
  m=advance(front,.13,t);
  vec2 wave=q/max(.001,r)*w*e*.12/metric;
  a=outgoing(p+wave*t);b=incoming(p-wave*(1.-t));
 }
 // Mixing radiance keeps the energy of small bright particles and fibers.
 return sqrt(max(vec3(0),mix(a*a,b*b,m)))+light;
}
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
 else if(flowKind>0)frag=vec4(flowComposite(pixel),1.);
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
 const g=canvas.getContext('webgl2',contextOptions);
 const ext=g?.getExtension('KHR_parallel_shader_compile');
 if(!ext)return;
 const programs=[];
 try{
  for(const src of [fragment,presentationFragment])programs.push(programFor(g,src,true));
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
const contextOptions={alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'};
export class PlaygroundMixer{
 constructor(canvas){
  this.canvas=canvas;const g=this.gl=canvas.getContext('webgl2',contextOptions);if(!g)throw Error('WebGL 2 non disponibile per il mix.');
  this.floating=!!g.getExtension('EXT_color_buffer_float');this.linearFloat=!!g.getExtension('OES_texture_float_linear');
  const programs=preparedMixers.get(g);preparedMixers.delete(g);
  this.vao=g.createVertexArray();this.program=programs?.[0]??programFor(g,fragment);this.present=programs?.[1]??programFor(g,presentationFragment);
  this.u=locations(g,this.program,['sceneA','sceneB','previousA','previousB','variants','progress','kind','direction','aspects','impact','bGray','manualFiltering','flowKind','flowReverse','flowMedium','flowStyle','flowCenters','screenAspect']);
  this.presentU=locations(g,this.present,['signal','master','invert','flash','keepAlpha','pulse','pulseHue']);
  this.inputs=Array.from({length:4},()=>samplerTexture(g));this.bankSources=[];
  this.frames=0;this.aspects=[1,1];this.variantMix=[1,1];this.bGray=0;
  this.onLoss=()=>{this.bankSources=[];this.releaseMonitor();};
  canvas.addEventListener('webglcontextlost',this.onLoss,{once:true});
 }
 upload(index,canvas){
  this.setInput(index,{width:canvas.width,height:canvas.height,format:deckCanvasIsFloat(canvas)?'rgba16f':'rgba8',data:canvas});
 }
 uploadFloat(index,width,height,data){
  if(!(data instanceof Float32Array)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data.length!==width*height*4)throw RangeError('Dimensioni RGBA non valide.');
  this.setInput(index,{width,height,format:'rgba32f',data});
 }
 setInput(index,source){
  uploadSource(this.gl,index,this.inputs[index],source,this.linearFloat);
  if(index===1||index===3)this.bankSources[index]=source;
  // The actual mutation source is a live canvas: retain its previous frame
  // on the monitor GPU before the deck draws over it.
  if(index===3){
   const monitor=this.getMonitor();
   if(monitor)uploadSource(monitor.gl,1,monitor.previous,source,monitor.linearFloat);
  }
 }
 draw(c,w,h,filters={},clock=0,dt=0){
  const g=this.gl;if(g.isContextLost())return;
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
  this.programOutput=signalTarget(g,this.programOutput,w,h,this.floating);
  g.bindFramebuffer(g.FRAMEBUFFER,this.programOutput.framebuffer);g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DEPTH_TEST);g.disable(g.DITHER);
  g.viewport(0,0,w,h);g.useProgram(this.program);g.bindVertexArray(this.vao);
  this.inputs.forEach((t,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t.texture);});
  g.uniform1i(this.u.sceneA,0);g.uniform1i(this.u.sceneB,1);g.uniform1i(this.u.previousA,2);g.uniform1i(this.u.previousB,3);
  g.uniform2fv(this.u.variants,this.variantMix);g.uniform2fv(this.u.aspects,this.aspects);
  this.bGray=bDesaturationAmount(c);g.uniform1f(this.u.bGray,this.bGray);
  g.uniform1i(this.u.manualFiltering,!this.linearFloat&&this.inputs.some(t=>t.format==='rgba32f'));
  g.uniform1f(this.u.progress,c.mix);g.uniform1i(this.u.kind,['fade','wipe','luma','add','iris','swirl','zoom'].indexOf(c.transition));g.uniform1i(this.u.direction,c.direction);
  const style=c.flow?.enabled&&c.flowMixStyle;
  const flowKind=style&&flowKinds[style.id]||0;
  g.uniform1i(this.u.flowKind,flowKind);
  if(flowKind&&c.mix>0&&c.mix<1){
   g.uniform1i(this.u.flowReverse,style.reverse?1:0);
   if(style.id==='passage')g.uniform1i(this.u.flowMedium,passageMedia[style.medium]??0);
   g.uniform4f(this.u.flowStyle,style.angle,style.amount,style.pitch,style.seed);
   g.uniform4f(this.u.flowCenters,style.source[0],style.source[1],style.target[0],style.target[1]);
   g.uniform1f(this.u.screenAspect,w/h);
  }
  g.uniform1f(this.u.impact,c.impact||0);
  g.drawArrays(g.TRIANGLES,0,3);
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.useProgram(this.present);
  g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.programOutput.texture);
  g.uniform1f(this.presentU.pulseHue,c.musicHue||0);
  g.uniform2f(this.presentU.pulse,c.musicZoom||0,c.musicLight||0);
  g.uniform1i(this.presentU.signal,0);g.uniform1i(this.presentU.keepAlpha,+!!c.alphaOutput);g.uniform1f(this.presentU.master,c.blackout?0:c.master??1);
  g.uniform1f(this.presentU.invert,c.invert?1:0);g.uniform1f(this.presentU.flash,c.flash||0);
  g.drawArrays(g.TRIANGLES,0,3);
  if(!c.blackout&&Object.keys(filters).length){
   this.effects??=new Renderer(this.canvas);const phase=clock*c.bpm/60*Math.PI*2;
   this.effects.finish(filters,{preview:true,liveDynamics:true,feedbackDeltaSeconds:dt,frameInterval:Math.min(dt,.067)},phase,phase);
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
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',contextOptions);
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
  this.releaseMonitor();this.effects?.dispose({loseContext:false});
  this.inputs.forEach(t=>g.deleteTexture(t.texture));
  for(const bus of [this.programOutput,this.cueOutput])if(bus){g.deleteFramebuffer(bus.framebuffer);g.deleteTexture(bus.texture);}
  for(const p of [this.program,this.present,this.cueProgram])if(p)g.deleteProgram(p);
  g.deleteVertexArray(this.vao);g.getExtension('WEBGL_lose_context')?.loseContext();
 }
}
