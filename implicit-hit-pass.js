// Exact primary intersections, isolated from lighting and refraction shaders.
// Marching, root refinement and normal differences share one field callsite;
// the driver never has to inline the complete procedural form at each stage.
export const IMPLICIT_HIT_MAIN=`
uniform vec4 uHitBudget;
uniform vec2 uHitJitter;
uniform sampler2D uHitPrevious,uHitResume0,uHitResume1,uHitResume2,uHitResume3;
uniform float uHitContinue;
uniform int uHitCount;
// x: steps after which an unfinished ray leaves a record (0 = never),
// y: number of output layers. The record takes the last one.
uniform vec2 uHitPause;
layout(location=1) out vec4 hitLayer1;
layout(location=2) out vec4 hitLayer2;
layout(location=3) out vec4 hitLayer3;
void main(){
 vec4 hits[4];for(int i=0;i<4;i++)hits[i]=vec4(0.,0.,1.,-1.);
 vec2 originalUV=(gl_FragCoord.xy+uHitJitter-.5*uResolution)/min(uResolution.x,uResolution.y)*3.4;
 vec2 uv=originalUV*(1.+uPhoto2.w*dot(originalUV,originalUV)*.18);
 vec3 origin,direction;solidCameraRay(uv,origin,direction);
 vec2 interval=objectInterval(origin,direction);
 float t=max(0.,interval.x),end=min(40.,interval.y),epsilon=uHitBudget.z;
 float previousT=t,previousD=0.,a=t,b=t,da=0.,db=0.,hitT=t,hitD=0.,rejectUntil=-1.,closest=10.;
 bool awaitExit=false,sawInside=false,settled=false;
 int mode=0,refinement=0,normalSample=0,layer=0,spent=0,budget=int(uHitBudget.x),recordSlot=int(uHitPause.y)-1;
 if(uHitContinue>1.5){
  // A ray that ran out of steps in an earlier pass carries on from its
  // record. The layers it had already found are copied through.
  ivec2 pixel=ivec2(gl_FragCoord.xy);
  vec4 r0=texelFetch(uHitResume0,pixel,0),r1=texelFetch(uHitResume1,pixel,0),r2=texelFetch(uHitResume2,pixel,0),r3=texelFetch(uHitResume3,pixel,0);
  vec4 record=recordSlot>0?r3:r0;
  if(record.w>-1000000.){hits[0]=r0;hits[1]=r1;hits[2]=r2;hits[3]=r3;settled=true;t=end+1.;}
  else{
   if(recordSlot>0&&r0.w>=0.){hits[0]=r0;layer=1;if(r1.w>=0.){hits[1]=r1;layer=2;if(r2.w>=0.){hits[2]=r2;layer=3;}}}
   float code=-record.w-1048576.,flags=floor(code/8192.);
   spent=int(code-flags*8192.);awaitExit=mod(flags,2.)>.5;sawInside=flags>1.5;
   t=record.x;rejectUntil=record.y;closest=record.z;
  }
 }else if(uHitContinue>.5){float last=texelFetch(uHitPrevious,ivec2(gl_FragCoord.xy),0).w;if(last<0.)t=end+1.;else{t=max(t,last+epsilon*.5);awaitExit=true;}}
 vec3 samplePoint=origin+direction*t,gradient=vec3(0.),entryNormal=vec3(0.,0.,1.);
 bool previousValid=false;
 // A pass stops at its own limit only between two surfaces, never inside
 // the refinement of one. The ray's whole budget stays the hard limit.
 int pauseAt=uHitPause.x>0.?min(budget,int(uHitPause.x)):budget;
 for(int step=spent;step<pauseAt||(mode!=0&&step<budget);step++){
  spent=step+1;
  if(t>end||layer>=uHitCount)break;
#ifdef WEAVE_HIT_TAG
  weaveSurface=vec3(0.);weaveFacing=0.;weaveContactShade=0.;weaveBudIndex=-1;weaveBudImpact=-1.;
  weaveEvaluateMaterial=mode==3;
#endif
  float distance=field(samplePoint);
  if(mode==0){
   closest=min(closest,abs(distance));
   if(awaitExit){
    if(distance<-epsilon*.1)sawInside=true;
    if(sawInside&&distance>epsilon*.1){awaitExit=false;previousValid=false;}
    else{t+=clamp(abs(distance)*uHitBudget.y,epsilon*.6,.12*uFrame.x);samplePoint=origin+direction*t;continue;}
   }
   if(previousValid&&previousD*distance<0.){
    if(previousD<0.){t+=epsilon*8.;rejectUntil=t+epsilon*3.;previousValid=false;samplePoint=origin+direction*t;continue;}
    a=previousT;b=t;da=previousD;db=distance;refinement=0;mode=1;
    t=.5*(a+b);samplePoint=origin+direction*t;continue;
   }
   if(abs(distance)<epsilon&&t>rejectUntil){
    hitT=t;hitD=distance;gradient=vec3(0.);normalSample=0;mode=2;
    samplePoint=origin+direction*hitT+vec3(uHitBudget.w,0.,0.);continue;
   }
   previousT=t;previousD=distance;previousValid=true;
   t+=clamp(abs(distance)*uHitBudget.y,epsilon*.6,.12*uFrame.x);
   samplePoint=origin+direction*t;
  }else if(mode==1){
   if(da*distance<=0.){b=t;db=distance;}else{a=t;da=distance;}
   refinement++;
   if(refinement>=9||b-a<epsilon){
    hitT=mix(a,b,clamp(da/(da-db),0.,1.));hitD=0.;t=hitT;
    gradient=vec3(0.);normalSample=0;mode=2;
    samplePoint=origin+direction*hitT+vec3(uHitBudget.w,0.,0.);
   }else{t=.5*(a+b);samplePoint=origin+direction*t;}
  }else if(mode==2){
   int axis=normalSample/2;float sign=normalSample%2==0?1.:-1.;
   gradient[axis]+=distance*sign;normalSample++;
   if(normalSample>=6){
    vec3 normal=length(gradient)>.00000001?normalize(gradient):vec3(0.,0.,1.);
    if(dot(normal,direction)<0.){
     float derivative=max(.002,-dot(gradient,direction)/(2.*uHitBudget.w));
     float correction=max(0.,hitD)/derivative;hitT+=correction;entryNormal=normal;
     t=hitT+clamp(epsilon*2./derivative,epsilon*8.,.02*uFrame.x);mode=3;
     samplePoint=origin+direction*t;
    }else{t=hitT+epsilon*8.;rejectUntil=t+epsilon*3.;previousValid=false;mode=0;samplePoint=origin+direction*t;}
   }else{
    vec3 offset=vec3(0.);offset[normalSample/2]=(normalSample%2==0?1.:-1.)*uHitBudget.w;
    samplePoint=origin+direction*hitT+offset;
   }
  }else{
   // A near-zero distance alone is insufficient: a shallow field can stay
   // in that tolerance band for many steps on the same sheet. Confirm an
   // actual interior, then ignore all candidates until its next exit.
   if(distance<-epsilon*.1){
#ifdef WEAVE_HIT_TAG
    // Entry normals face the camera. Store their octahedral coordinates
    // beside a 4-bit surface tag and two 10-bit material coordinates.
    vec2 oct=entryNormal.xy/dot(abs(entryNormal),vec3(1.));
    vec2 terminal=floor(weaveSurface.yz*1023.+.5);
    float packed=weaveSurface.x*1048576.+terminal.x*1024.+terminal.y;
    // An optional 8-bit silk coverage shares a float with a 16-bit
    // normal coordinate. The remaining material coordinates stay intact.
    if(weaveFacing>.002)oct.x=2.+floor((oct.x*.5+.5)*65535.+.5)+65536.*floor(254.*clamp(weaveFacing,0.,1.)+.5);
    if(weaveContactShade>.002)oct.y=2.+floor((oct.y*.5+.5)*65535.+.5)+65536.*floor(254.*clamp(weaveContactShade,0.,1.)+.5);
    // On a fruit, retain its identity and projected core offset alongside
    // a 10-bit normal. Their combined integer is exactly representable.
    if(weaveBudIndex>=0&&weaveSurface.x>=12.){
     float impact=weaveBudImpact<0.?511.:floor(clamp(weaveBudImpact/1.35,0.,1.)*510.+.5);
     oct.y=-2.-floor((oct.y*.5+.5)*1023.+.5)-1024.*(impact+512.*float(weaveBudIndex));
    }
    vec4 entry=vec4(oct,packed,hitT);
#else
    vec4 entry=vec4(entryNormal,hitT);
#endif
    if(layer==0)hits[0]=entry;else if(layer==1)hits[1]=entry;else if(layer==2)hits[2]=entry;else hits[3]=entry;
    layer++;awaitExit=true;sawInside=true;
   }
   rejectUntil=t+epsilon*3.;previousValid=false;mode=0;samplePoint=origin+direction*t;
  }
 }
 if(!settled){
  if(hits[0].w<0.)hits[0].w=-1.-closest;
  if(uHitPause.x>0.&&mode==0&&spent>=pauseAt&&spent<budget&&t<=end&&layer<uHitCount){
   // The last accepted sample is evaluated again on resumption, which
   // restores the pair of distances that brackets the next surface.
   bool replay=previousValid&&!awaitExit;
   vec4 resume=vec4(replay?previousT:t,rejectUntil,closest,-1048576.-(awaitExit?8192.:0.)-(sawInside?16384.:0.)-float(replay?spent-1:spent));
   if(recordSlot==0)hits[0]=resume;else hits[3]=resume;
  }
 }
 fragColor=hits[0];hitLayer1=hits[1];hitLayer2=hits[2];hitLayer3=hits[3];
}
`;

// Rays that need many steps are few and scattered, yet the GPU shades
// neighbouring pixels together and waits for the slowest of each group.
// These two small programs let the unfinished rays alone be drawn again.
const PAUSE_MARK=`#version 300 es
precision highp float;
uniform sampler2D uRecord;
void main(){if(texelFetch(uRecord,ivec2(gl_FragCoord.xy),0).w>-1000000.)discard;}`;
// Its outputs take the same places as the layers of the main program.
const pauseMerge=(layers,first)=>`#version 300 es
precision highp float;
uniform sampler2D uLayer0,uLayer1,uLayer2,uLayer3;
layout(location=${first}) out vec4 layer0;
${layers>1?`layout(location=${first+1}) out vec4 layer1;layout(location=${first+2}) out vec4 layer2;layout(location=${first+3}) out vec4 layer3;`:''}
void main(){
 ivec2 pixel=ivec2(gl_FragCoord.xy);layer0=texelFetch(uLayer0,pixel,0);
 ${layers>1?'layer1=texelFetch(uLayer1,pixel,0);layer2=texelFetch(uLayer2,pixel,0);layer3=texelFetch(uLayer3,pixel,0);':''}
}`;

// Opaque fractal intersections use true sign brackets, including an inside
// camera, and retain the marching state until every primary ray is complete.
export const FRACTAL_HIT_MAIN=`
uniform vec4 uHitBudget;
uniform vec2 uHitJitter;
uniform sampler2D uHitPrevious,uHitStatePrevious;
uniform float uHitContinue;
uniform int uHitCount;
layout(location=1) out vec4 hitLayer1;
layout(location=2) out vec4 hitLayer2;
layout(location=3) out vec4 hitLayer3;
void main(){
 vec4 result=vec4(0.,0.,1.,-1.);
 vec2 originalUV=(gl_FragCoord.xy+uHitJitter-.5*uResolution)/min(uResolution.x,uResolution.y)*3.4;
 vec2 uv=originalUV*(1.+uPhoto2.w*dot(originalUV,originalUV)*.18);
 vec3 origin,direction;solidCameraRay(uv,origin,direction);
 vec2 interval=objectInterval(origin,direction);
 float t=max(0.,interval.x),end=min(40.,interval.y),a=t,b=t,da=0.,db=0.,hitT=t,closest=10.;
 vec3 gradient=vec3(0.);
 int mode=0,refinement=0,normalSample=0;bool previousValid=false;

 if(uHitContinue>.5){
  vec4 previous=texelFetch(uHitPrevious,ivec2(gl_FragCoord.xy),0);
  if(previous.w>-100.){fragColor=previous;hitLayer1=texelFetch(uHitStatePrevious,ivec2(gl_FragCoord.xy),0);hitLayer2=vec4(1.,1.,1.,-1.);hitLayer3=vec4(0.);return;}
  vec4 carry=texelFetch(uHitStatePrevious,ivec2(gl_FragCoord.xy),0);
  t=carry.x;a=carry.y;da=carry.z;closest=carry.w;previousValid=true;
 }
 vec3 samplePoint=origin+direction*t;int used=0;
 // Finish a bracket/normal once started, then yield only between ray steps.
 for(int step=0;step<int(uHitBudget.x)+32;step++){
  if(step>=int(uHitBudget.x)&&mode==0)break;used=step+1;
  if(t>end)break;
  float d=field(samplePoint);
  if(mode==0){
   closest=min(closest,abs(d));
   if(previousValid&&da*d<=0.&&da!=0.){b=t;db=d;mode=1;refinement=0;t=.5*(a+b);samplePoint=origin+direction*t;continue;}
   a=t;da=d;previousValid=true;
   // The next representable travel grows with distance, particularly when
   // the camera is inside a magnified structure. A fixed minimum can stall.
   t+=clamp(abs(d)*uHitBudget.y,max(.00000035,abs(t)*.00000013),.02*uFrame.x);
   samplePoint=origin+direction*t;
  }else if(mode==1){
   if(da*d<=0.){b=t;db=d;}else{a=t;da=d;}
   float next=.5*(a+b);refinement++;
   if(refinement>=20||next==a||next==b){
    hitT=mix(a,b,clamp(da/(da-db),0.,1.));t=hitT;
    gradient=vec3(0.);normalSample=0;mode=2;
    samplePoint=origin+direction*hitT+vec3(uHitBudget.w,0.,0.);
   }else{t=next;samplePoint=origin+direction*t;}
  }else{
   gradient[normalSample/2]+=d*(normalSample%2==0?1.:-1.);normalSample++;
   if(normalSample>=6){result=vec4(length(gradient)>.00000001?normalize(gradient):vec3(0.,0.,1.),hitT);break;}
   vec3 offset=vec3(0.);offset[normalSample/2]=(normalSample%2==0?1.:-1.)*uHitBudget.w;
   samplePoint=origin+direction*hitT+offset;
  }
 }

 bool pending=result.w<0.&&t<=end;
 if(result.w<0.)result.w=pending?-101.:-1.-closest;
 fragColor=result;hitLayer1=vec4(t,a,da,closest);
 hitLayer2=vec4(1.,1.,1.,pending?-101.:-1.);hitLayer3=vec4(float(used),float(mode),end-t,float(pending));
}`;

const VERTEX=`#version 300 es
layout(location=0) in vec2 aPosition;
void main(){gl_Position=vec4(aPosition,0.,1.);}`;

// Secondary layers can only exist where the preceding fourth layer exists.
// Each pair of triangles conservatively covers an occupied tile. The same
// fragment shader still evaluates the surface, normals and material.
const TILED_VERTEX=`#version 300 es
precision highp float;precision highp int;
uniform highp sampler2D uHitPrevious;
uniform int uTileColumns;
void main(){
 if(uTileColumns==0){
  gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);return;
 }
 ivec2 origin=ivec2(gl_InstanceID%uTileColumns,gl_InstanceID/uTileColumns)*4;
 ivec2 size=textureSize(uHitPrevious,0);
 bool valid=false;
 for(int y=0;y<4;y++)for(int x=0;x<4;x++){
  ivec2 pixel=origin+ivec2(x,y);
  if(all(lessThan(pixel,size))&&texelFetch(uHitPrevious,pixel,0).w>=0.)valid=true;
 }
 vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1);
 vec2 ndc=(vec2(origin)+corner*4.)*2./vec2(size)-1.;
 gl_Position=valid?vec4(ndc,0.,1.):vec4(3.,3.,0.,1.);
}`;
const missedFirst=new Float32Array([0,0,1,-11]),missedNext=new Float32Array([0,0,1,-1]);
export class ImplicitHitPass{
 constructor(gl,source,single=false){
  this.layers=single?1:4;
  if(single)source=source.replace(/layout\(location=[123]\) out vec4 hitLayer[123];/g,'')
   .replace('hitLayer1=hits[1];hitLayer2=hits[2];hitLayer3=hits[3];','');
  // Direct3D compiles a linked fragment shader for the output in place 0
  // alone, on a worker, then a second time inside the first draw, because
  // four targets are bound. With an unused output in that place the link
  // has almost nothing to compile. The four layers use places 1 to 4.
  this.first=single||Math.min(gl.getParameter(gl.MAX_DRAW_BUFFERS),gl.getParameter(gl.MAX_COLOR_ATTACHMENTS))<5?0:1;
  if(this.first)source=source.replace(/layout\(location=([123])\) out vec4 hitLayer\1;/g,(_,n)=>`layout(location=${+n+1}) out vec4 hitLayer${n};`)
   .replace(/void main\(\)\{/,'void main(){hitLinkOnly=vec4(0.);');
  this.gl=gl;this.source=source.replace(/(?:layout\s*\(\s*location\s*=\s*0\s*\)\s*)?out vec4 fragColor;/,this.first?'layout(location=0) out vec4 hitLinkOnly;layout(location=1) out vec4 fragColor;':'layout(location=0) out vec4 fragColor;');this.extension=gl.getExtension('KHR_parallel_shader_compile');
  if(!gl.getExtension('EXT_color_buffer_float'))throw new Error('Le superfici esatte richiedono destinazioni colore in virgola mobile.');
  const shader=(kind,text)=>{const handle=gl.createShader(kind);gl.shaderSource(handle,text);gl.compileShader(handle);return handle;};
  this.tiled=ImplicitHitPass.testTiles===true&&!single&&this.source.includes('uHitPause')&&this.source.includes('#define WEAVE_HIT_TAG');
  this.vertex=shader(gl.VERTEX_SHADER,this.tiled?TILED_VERTEX:VERTEX);this.fragment=shader(gl.FRAGMENT_SHADER,this.source);this.program=gl.createProgram();
  gl.attachShader(this.program,this.vertex);gl.attachShader(this.program,this.fragment);gl.linkProgram(this.program);
  const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  this.vao=gl.createVertexArray();this.vertices=gl.createBuffer();
  gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.vertices);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  this.banks=[{framebuffer:gl.createFramebuffer(),textures:[],width:0,height:0},{framebuffer:gl.createFramebuffer(),textures:[],width:0,height:0}];
  this.framebuffer=this.banks[0].framebuffer;this.textures=this.banks[0].textures;this.width=0;this.height=0;
  this.scratch={framebuffer:null,textures:[],width:0,height:0};
  if(this.source.includes('uHitPause')){
   const link=text=>{const program=gl.createProgram(),a=shader(gl.VERTEX_SHADER,VERTEX),b=shader(gl.FRAGMENT_SHADER,text);gl.attachShader(program,a);gl.attachShader(program,b);gl.linkProgram(program);gl.deleteShader(a);gl.deleteShader(b);return program;};
   this.markProgram=link(PAUSE_MARK);this.mergeProgram=link(pauseMerge(this.layers,this.first));
  }
 }
 // Resuming is an optimisation: without its two small programs the pass
 // simply runs every ray to the end, as it always did.
 pauseReady(){
  if(this.pauseState!==undefined)return this.pauseState;
  const g=this.gl;
  if(!this.markProgram||!this.locations?.uHitPause)return this.pauseState=false;
  if(this.extension&&!(g.getProgramParameter(this.markProgram,this.extension.COMPLETION_STATUS_KHR)&&g.getProgramParameter(this.mergeProgram,this.extension.COMPLETION_STATUS_KHR)))return false;
  this.pauseState=!!(g.getProgramParameter(this.markProgram,g.LINK_STATUS)&&g.getProgramParameter(this.mergeProgram,g.LINK_STATUS));
  if(this.pauseState){
   const program=g.getParameter(g.CURRENT_PROGRAM);
   g.useProgram(this.markProgram);g.uniform1i(g.getUniformLocation(this.markProgram,'uRecord'),25);
   g.useProgram(this.mergeProgram);for(let i=0;i<4;i++)g.uniform1i(g.getUniformLocation(this.mergeProgram,'uLayer'+i),25+i);
   g.useProgram(program);
  }
  return this.pauseState;
 }
 pauseTargets(bank,width,height){
  const g=this.gl;
  if(!this.pauseDepth||this.pauseWidth!==width||this.pauseHeight!==height){
   if(this.pauseDepth)g.deleteRenderbuffer(this.pauseDepth);
   this.pauseDepth=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,this.pauseDepth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,width,height);g.bindRenderbuffer(g.RENDERBUFFER,null);
   this.pauseWidth=width;this.pauseHeight=height;
   if(!this.markFramebuffer)this.markFramebuffer=g.createFramebuffer();
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.markFramebuffer);g.framebufferRenderbuffer(g.DRAW_FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,this.pauseDepth);g.drawBuffers([g.NONE]);
   // Checked once per size, like the layers themselves.
   if(g.checkFramebufferStatus(g.DRAW_FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){this.pauseState=false;return false;}
  }
  this.allocate(this.scratch,width,height);
  for(const target of [bank,this.scratch])if(target.depth!==this.pauseDepth){
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,target.framebuffer);g.framebufferRenderbuffer(g.DRAW_FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,this.pauseDepth);target.depth=this.pauseDepth;
  }
  g.bindFramebuffer(g.DRAW_FRAMEBUFFER,bank.framebuffer);return true;
 }
 resume(bank,rounds){
  const g=this.gl,last=this.layers-1;
  const state={test:g.isEnabled(g.DEPTH_TEST),func:g.getParameter(g.DEPTH_FUNC),mask:g.getParameter(g.DEPTH_WRITEMASK),color:g.getParameter(g.COLOR_WRITEMASK),clear:g.getParameter(g.DEPTH_CLEAR_VALUE)};
  g.enable(g.DEPTH_TEST);g.clearDepth(1);
  for(let round=0;round<rounds.length;round++){
   // Depth marks the pixels whose ray left a record...
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.markFramebuffer);g.depthMask(true);g.clear(g.DEPTH_BUFFER_BIT);g.depthFunc(g.ALWAYS);
   g.useProgram(this.markProgram);g.activeTexture(g.TEXTURE25);g.bindTexture(g.TEXTURE_2D,bank.textures[last]);g.drawArrays(g.TRIANGLES,0,3);
   // ...only those are shaded again, each from its record...
   g.depthMask(false);g.depthFunc(g.EQUAL);
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.scratch.framebuffer);g.useProgram(this.program);
   for(let i=0;i<4;i++){g.activeTexture(g.TEXTURE25+i);g.bindTexture(g.TEXTURE_2D,bank.textures[Math.min(i,last)]);}
   g.uniform1f(this.locations.uHitContinue,2);g.uniform2f(this.locations.uHitPause,rounds[round+1]||0,this.layers);
   g.drawArrays(g.TRIANGLES,0,3);
   // ...and their layers, or their next record, return to the bank.
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,bank.framebuffer);g.useProgram(this.mergeProgram);
   for(let i=0;i<4;i++){g.activeTexture(g.TEXTURE25+i);g.bindTexture(g.TEXTURE_2D,this.scratch.textures[Math.min(i,last)]);}
   g.drawArrays(g.TRIANGLES,0,3);
  }
  for(let i=0;i<4;i++){g.activeTexture(g.TEXTURE25+i);g.bindTexture(g.TEXTURE_2D,null);}
  g.useProgram(this.program);g[state.test?'enable':'disable'](g.DEPTH_TEST);g.depthFunc(state.func);g.depthMask(state.mask);g.colorMask(...state.color);g.clearDepth(state.clear);
 }
 ready(){
  const g=this.gl;if(this.locations)return true;
  if(this.extension&&!g.getProgramParameter(this.program,this.extension.COMPLETION_STATUS_KHR))return false;
  for(const shader of [this.vertex,this.fragment])if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(shader)||'Preparazione della superficie non riuscita.');
  if(!g.getProgramParameter(this.program,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(this.program)||'Preparazione della superficie non riuscita.');
  this.locations={};for(let i=0;i<g.getProgramParameter(this.program,g.ACTIVE_UNIFORMS);i++){const uniform=g.getActiveUniform(this.program,i);this.locations[uniform.name.replace('[0]','')]=g.getUniformLocation(this.program,uniform.name);}
  g.deleteShader(this.vertex);g.deleteShader(this.fragment);this.vertex=null;this.fragment=null;return true;
 }
 async prepare(options={}){
  while(!this.ready()){if(options.cancelled?.())return false;if(this.gl.isContextLost())throw new Error('La grafica è temporaneamente sospesa.');await new Promise(resolve=>setTimeout(resolve,16));}return true;
 }
 allocate(bank,width,height){
  const g=this.gl;
  if(!bank.framebuffer)bank.framebuffer=g.createFramebuffer();
  g.bindFramebuffer(g.DRAW_FRAMEBUFFER,bank.framebuffer);g.activeTexture(g.TEXTURE0);
   if(width!==bank.width||height!==bank.height||!bank.textures.length){
    for(const texture of bank.textures)g.deleteTexture(texture);
    bank.textures=[];bank.width=0;bank.height=0;
    if(bank.depth){g.framebufferRenderbuffer(g.DRAW_FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,null);bank.depth=null;}
    for(let layer=0;layer<this.layers;layer++){
     const texture=g.createTexture();g.bindTexture(g.TEXTURE_2D,texture);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA32F,width,height);
     g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
     g.framebufferTexture2D(g.DRAW_FRAMEBUFFER,g.COLOR_ATTACHMENT0+this.first+layer,g.TEXTURE_2D,texture,0);bank.textures.push(texture);
    }
    // Draw buffer routing is stored on the framebuffer. Only a change to
    // these attachments requires revalidating it with a synchronous GL query.
    g.drawBuffers(this.layers===1?[g.COLOR_ATTACHMENT0]:this.first?[g.NONE,g.COLOR_ATTACHMENT1,g.COLOR_ATTACHMENT2,g.COLOR_ATTACHMENT3,g.COLOR_ATTACHMENT4]:[g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1,g.COLOR_ATTACHMENT2,g.COLOR_ATTACHMENT3]);
    if(g.checkFramebufferStatus(g.DRAW_FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw new Error('Impossibile preparare gli strati della superficie.');
    bank.width=width;bank.height=height;
   }
 }
 draw(width,height,{upload,tiles=false,budget=1600,safety=.42,epsilon=.00004,normalOffset=.00024,featureSize=Infinity,jitter=[0,0],startTexture=null,maxLayers=4,store=null,preallocatePair=false,pause=null}={}){
  if(!this.ready())return false;
  // Normal differences and the confirming interior probe must fit inside
  // the smallest sheet. Otherwise a compressed membrane is sampled only
  // on its two outside faces and a valid entry is discarded.
  if(Number.isFinite(featureSize)&&featureSize>0){epsilon=Math.min(epsilon,Math.max(.0000006,featureSize*.04));normalOffset=Math.min(normalOffset,Math.max(.0000012,featureSize*.35));}
  const g=this.gl,previous={framebuffer:g.getParameter(g.DRAW_FRAMEBUFFER_BINDING),program:g.getParameter(g.CURRENT_PROGRAM),vao:g.getParameter(g.VERTEX_ARRAY_BINDING),viewport:g.getParameter(g.VIEWPORT),active:g.getParameter(g.ACTIVE_TEXTURE),blend:g.isEnabled(g.BLEND),scissor:g.isEnabled(g.SCISSOR_TEST),dither:g.isEnabled(g.DITHER)};
  const bank=this.banks[startTexture&&this.banks[0].textures.includes(startTexture)?1:0];
  try{
   // Validate all required MRT attachments before any costly geometry runs.
   // Checking bank 2 after issuing bank 1 blocks JS on the driver on D3D11.
   if(preallocatePair&&!startTexture){
    const other=this.banks[1];
    if(width!==other.width||height!==other.height||!other.textures.length)this.allocate(other,width,height);
   }
   this.allocate(bank,width,height);
   let rounds=pause&&this.pauseReady()?pause.filter(limit=>limit>0&&limit<budget):[];
   if(rounds.length&&!this.pauseTargets(bank,width,height))rounds=[];
   this.framebuffer=bank.framebuffer;this.textures=bank.textures;
   this.width=width;this.height=height;
   g.viewport(0,0,width,height);g.disable(g.SCISSOR_TEST);g.disable(g.BLEND);g.disable(g.DITHER);g.bindVertexArray(this.vao);g.useProgram(this.program);
   upload?.(g,this.locations,this.program);
   g.uniform4fv(this.locations.uHitBudget,[budget,safety,epsilon,normalOffset]);g.uniform2fv(this.locations.uHitJitter,jitter);
   g.uniform1i(this.locations.uHitCount,Math.max(1,Math.min(this.layers,Math.round(maxLayers))));
   g.activeTexture(g.TEXTURE13);
   if(!this.emptyTexture){this.emptyTexture=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.emptyTexture);g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,1,1,0,g.RGBA,g.FLOAT,new Float32Array([0,0,1,-1]));g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);}
   g.bindTexture(g.TEXTURE_2D,startTexture||this.emptyTexture);g.uniform1i(this.locations.uHitPrevious,13);g.uniform1f(this.locations.uHitContinue,startTexture?1:0);
   if(this.locations.uHitPause){
    for(let i=0;i<4;i++){g.activeTexture(g.TEXTURE25+i);g.bindTexture(g.TEXTURE_2D,this.emptyTexture);g.uniform1i(this.locations['uHitResume'+i],25+i);}
    g.uniform2f(this.locations.uHitPause,rounds[0]||0,this.layers);
   }
   g.activeTexture(g.TEXTURE0);
   if(this.tiled&&startTexture&&tiles){
    for(let i=0;i<4;i++)g.clearBufferfv(g.COLOR,this.first+i,i?missedNext:missedFirst);
    const cols=Math.ceil(width/4);
    g.uniform1i(this.locations.uTileColumns,cols);
    g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,cols*Math.ceil(height/4));
    g.uniform1i(this.locations.uTileColumns,0);
    this.tilePasses=(this.tilePasses||0)+1;
   }else g.drawArrays(g.TRIANGLES,0,3);
   if(rounds.length)this.resume(bank,rounds);
   store?.();return {textures:this.textures,width,height,layers:this.layers};
  }finally{
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,previous.framebuffer);g.viewport(...previous.viewport);g.bindVertexArray(previous.vao);g.useProgram(previous.program);g.activeTexture(previous.active);
   for(const key of ['blend','scissor','dither'])g[previous[key]?'enable':'disable'](g[key.toUpperCase()==='SCISSOR'?'SCISSOR_TEST':key.toUpperCase()]);
  }
 }
 releaseTargets(){
  this.networkSignature=null;
  const g=this.gl;for(const bank of [...this.banks,this.scratch]){for(const texture of bank.textures)g.deleteTexture(texture);if(bank.framebuffer)g.deleteFramebuffer(bank.framebuffer);bank.textures=[];bank.framebuffer=null;bank.width=0;bank.height=0;bank.depth=null;}
  if(this.pauseDepth)g.deleteRenderbuffer(this.pauseDepth);if(this.markFramebuffer)g.deleteFramebuffer(this.markFramebuffer);this.pauseDepth=null;this.markFramebuffer=null;
  if(this.emptyTexture)g.deleteTexture(this.emptyTexture);this.emptyTexture=null;this.framebuffer=null;this.textures=[];this.width=0;this.height=0;
 }
 dispose(){const g=this.gl;this.releaseTargets();if(this.vertex)g.deleteShader(this.vertex);if(this.fragment)g.deleteShader(this.fragment);g.deleteProgram(this.program);if(this.markProgram){g.deleteProgram(this.markProgram);g.deleteProgram(this.mergeProgram);}g.deleteVertexArray(this.vao);g.deleteBuffer(this.vertices);this.banks=[];}
}
