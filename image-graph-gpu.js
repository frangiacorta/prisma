import {canvasColorFormat} from './playground-deck-buffer.js?v=d005e4a1d5ec';
// All intermediate images contain premultiplied color. This also makes GPU
// linear filtering correct across transparent edges. Prisma's canvas is straight RGBA.
const vertex=`#version 300 es
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;

const fragment=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D imageA,imageB;
uniform vec2 size;
uniform int op,mode;
uniform vec4 param;
out vec4 color;
vec3 straight(vec4 c){return c.a>0.?c.rgb/c.a:vec3(0.);}
vec2 hash2(ivec2 cell,uint seed){
 uvec2 h=uvec2(cell)*uvec2(1597334677u,3812015801u);
 uint n=(h.x^h.y^seed)*2246822519u;
 uvec2 v=uvec2(n,n^2654435769u);
 v=(v^(v>>16u))*3266489917u;
 return vec2(v^(v>>13u))*(1./4294967296.);
}
vec2 lattice(vec2 p,uint seed){
 ivec2 c=ivec2(floor(p));
 vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(hash2(c,seed),hash2(c+ivec2(1,0),seed),f.x),
            mix(hash2(c+ivec2(0,1),seed),hash2(c+ivec2(1),seed),f.x),f.y);
}
vec2 edgeValue(vec2 uv){
 vec4 c=texture(imageA,uv);
 return vec2(dot(c.rgb,vec3(.2126,.7152,.0722)),c.a);
}
void main(){
 vec2 uv=gl_FragCoord.xy/size;
 if(op==7){
  vec2 p=gl_FragCoord.xy/min(size.x,size.y)*param.x;
  vec2 orbit=vec2(cos(param.y)-1.,sin(param.y));
  uint seed=uint(param.z);
  vec2 n=(lattice(p+orbit*.74,seed)*.68+
          lattice(p*2.03-orbit*1.14+vec2(3.2,9.7),seed+11u)*.23+
          lattice(p*4.11+orbit*.54+vec2(7.5,2.1),seed+23u)*.09);
  color=vec4(n,(n.x+n.y)*.5,1.);return;
 }
 if(op==8){
  vec2 p=(uv-vec2(param.x,1.-param.y))*size/min(size.x,size.y);
  float v=mode==1?length(p)/param.z:.5+dot(p,vec2(cos(param.w),-sin(param.w)))/param.z;
  color=vec4(vec3(clamp(v,0.,1.)),1.);return;
 }
 if(op==9){
  vec2 q=(gl_FragCoord.xy-size*.5-vec2(param.x,-param.y))/param.w;
  float c=cos(param.z),s=sin(param.z);
  vec2 p=(mat2(c,s,-s,c)*q)/size+.5;
  if(mode==0&&(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))))){color=vec4(0.);return;}
  if(mode==2)p=1.-abs(mod(p,2.)-1.);
  if(mode==3)p=fract(p);
  color=texture(imageA,p);return;
 }
 vec4 a=texture(imageA,uv);
 if(op==10){
  vec4 map=texture(imageB,uv);
  float value=mode==1?map.a:mode==2?map.r:mode==3?map.g:mode==4?map.b:dot(map.rgb,vec3(.2126,.7152,.0722));
  float coverage=param.y==param.x?step(param.x,value):clamp((value-param.x)/(param.y-param.x),0.,1.);
  color=a*mix(1.,coverage,param.z);return;
 }
 if(op==0){color=vec4(a.rgb*a.a,a.a);return;}
 if(op==1){color=vec4(straight(a),a.a);return;}
 if(op==2){
  vec4 b=texture(imageB,uv);
  vec3 base=straight(a),layer=straight(b),blend=layer;
  if(mode==1)blend=min(vec3(1.),base+layer);
  if(mode==2)blend=base+layer-base*layer;
  if(mode==3)blend=base*layer;
  if(mode==4)blend=abs(base-layer);
  float alpha=b.a*param.x;
  color=vec4(a.rgb*(1.-alpha)+alpha*((1.-a.a)*layer+a.a*blend),alpha+a.a*(1.-alpha));return;
 }
 if(op==3){
  // Pair adjacent taps using linear texture filtering. The weights and the
  // support are constant for every pixel of a pass.
  float radius=param.z,stride=max(1.,radius/64.);
  float sigma=max(.1,radius*.37)/stride,limit=ceil(radius/stride);
  vec2 stepUV=param.xy*stride/size;
  vec4 sum=a;float norm=1.;
  for(int i=1;i<=64;i+=2){
   float x=float(i);if(x>limit)break;
   vec2 tap=vec2(x,x+1.);
   vec2 weight=exp(-.5*tap*tap/(sigma*sigma));
   if(tap.y>limit)weight.y=0.;
   float pair=weight.x+weight.y;if(pair<1.e-9)break;
   vec2 offset=stepUV*(x+weight.y/pair);
   sum+=(texture(imageA,uv+offset)+texture(imageA,uv-offset))*pair;
   norm+=2.*pair;
  }
  color=sum/norm;return;
 }
 if(op==4){
  vec4 map=texture(imageB,uv);
  vec2 signedMap=clamp(2.*(straight(map).rg-param.z),-1.,1.);
  // Both nearest 8-bit encodings of middle gray are neutral.
  signedMap=sign(signedMap)*max(vec2(0.),abs(signedMap)-1.001/255.)/(1.-1.001/255.);
  vec2 offset=signedMap*map.a*param.xy/size;
  color=texture(imageA,uv+vec2(-offset.x,offset.y));return;
 }
 if(op==5){
  color=vec4(pow(max(vec3(0.),straight(a)*exp2(param.x)),vec3(1./param.y))*a.a,a.a);return;
 }
 vec2 dx=vec2(1./size.x,0.),dy=vec2(0.,1./size.y);
 vec2 tl=edgeValue(uv-dx+dy),tr=edgeValue(uv+dx+dy),bl=edgeValue(uv-dx-dy),br=edgeValue(uv+dx-dy);
 vec2 gx=tr+br-tl-bl+2.*(edgeValue(uv+dx)-edgeValue(uv-dx));
 vec2 gy=tl+tr-bl-br+2.*(edgeValue(uv+dy)-edgeValue(uv-dy));
 float line=.25*max(length(vec2(gx.x,gy.x)),length(vec2(gx.y,gy.y)));
 color=vec4(mix(a.rgb,vec3(min(1.,line*max(1.,param.x))*a.a),min(1.,param.x)),a.a);
}`;

const modes=['normal','add','screen','multiply','difference'];
const loop=2*Math.PI;

// Keep the last static result before each live input, rather than a texture
// for every intermediate. A scene input, animated source or driver is live
// even if its sampled value happens to match the previous frame.
function planBranchCache(nodes,output,slots,cache){
 const entries=new Map(),canonical=new Map(),signatures=new Map(),previous=cache.signatures;
 const boundaries=new Set(),owners=new Map();
 const resolve=id=>canonical.get(id)??id;
 for(const node of nodes){
  const inputs=node.inputs.map(resolve),op=node.op,p=node.params||{};
  const identity=inputs.length&&(!node.enabled||op==='blur'&&p.radius===0||op==='edge'&&p.strength===0||
   (op==='composite'||op==='matte')&&p.mix===0||op==='level'&&p.exposure===0&&p.gamma===1||
   op==='displace'&&!p.amountX&&!p.amountY||op==='transform'&&p.zoom===1&&!p.angle&&!p.x&&!p.y);
  if(identity){canonical.set(node.id,inputs[0]);continue;}
  const parents=inputs.map(id=>entries.get(id));
  const isStatic=node.enabled&&(!inputs.length?op==='ramp'||op==='noise'&&!p.cycles:parents.every(n=>n?.stamp))&&
   !Object.values(node.tracks||{}).some(t=>t.enabled)&&!Object.values(node.drivers||{}).some(d=>d.depth);
  const cost=op==='blur'?2:1,entry={inputs,op,cost,stamp:0,weight:cost};
  if(isStatic){
   // Integer stamps keep keys bounded even for a densely connected DAG.
   const key=JSON.stringify([op,p,...parents.map(n=>n.stamp)]);
   entry.stamp=signatures.get(key)??previous.get(key)??++cache.serial;
   signatures.set(key,entry.stamp);
   if(owners.has(entry.stamp)){canonical.set(node.id,owners.get(entry.stamp));continue;}
   owners.set(entry.stamp,node.id);
   entry.weight+=parents.reduce((total,n)=>total+n.weight,0);
  }else for(const id of inputs)boundaries.add(id);
  entries.set(node.id,entry);
 }
 cache.signatures=signatures;
 output=resolve(output);boundaries.add(output);
 const candidates=[...boundaries].map(id=>entries.get(id)).filter(n=>n?.stamp)
  .sort((a,b)=>b.weight-a.weight);
 const wanted=new Set(candidates.slice(0,slots).map(n=>n.stamp));
 for(const [stamp,target] of cache.still){
  if(!wanted.has(stamp)){target.pinned=false;cache.still.delete(stamp);}
 }
 // Only count live consumers. An already cooked endpoint owns its pixels
 // and must not keep any of its upstream render targets alive.
 const remaining=new Map(),hits=new Map();
 function need(id){
  remaining.set(id,(remaining.get(id)||0)+1);
  const n=entries.get(id);
  if(remaining.get(id)>1||!n)return;
  const hit=cache.still.get(n.stamp);
  if(hit){hits.set(id,hit);return;}
  n.inputs.forEach(need);
 }
 need(output);
 return {entries,remaining,hits,wanted,output,canonical};
}

function makeProgram(gl){
 const program=gl.createProgram();
 try{
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);
   gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
 }catch(error){gl.deleteProgram(program);throw error;}
}

export class ImageGraphGPU{
 constructor(gl,{cacheBytes=48*1024*1024,defer=false}={}){
  this.gl=gl;this.program=makeProgram(gl);this.vao=gl.createVertexArray();this.pool=[];this.still=new Map();
  this.cacheBytes=cacheBytes;this.signatures=new Map();this.serial=0;
  this.format=gl.getExtension('EXT_color_buffer_float')?gl.RGBA16F:gl.RGBA8;
  this.parallel=gl.getExtension('KHR_parallel_shader_compile');
  if(!defer)this.ready(true);
 }
 ready(block=false){
  if(this.u)return true;
  const gl=this.gl,program=this.program;
  if(!block&&this.parallel&&!gl.getProgramParameter(program,this.parallel.COMPLETION_STATUS_KHR))return false;
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
   const shaders=gl.getAttachedShaders(program)||[];
   throw Error(shaders.map(s=>gl.getShaderInfoLog(s)).filter(Boolean).join('\n')||gl.getProgramInfoLog(program));
  }
  this.u=Object.fromEntries(['imageA','imageB','size','op','mode','param'].map(key=>[key,gl.getUniformLocation(this.program,key)]));
  return true;
 }
 // Size the first scratch pool before submitting the scene. Creating an
 // attachment and querying its status afterwards can stall the entire live
 // mixer until all preceding draws, including the driver's first JIT, finish.
 reserve(graph,w,h,deferCheck=false){
  if(!graph?.nodes.length||!w||!h||this.width===w&&this.height===h)return;
  this.ready(true);
  this.release();this.width=w;this.height=h;
  const g=this.gl,draw=g.getParameter(g.DRAW_FRAMEBUFFER_BINDING),tex=g.getParameter(g.TEXTURE_BINDING_2D);
  const bytes=w*h*(this.format===g.RGBA16F?8:4);
  const plan=planBranchCache(graph.nodes,graph.output,Math.min(4,Math.floor(this.cacheBytes/bytes)),this);
  const {remaining,entries,wanted}=plan;
  let live=+remaining.has('scene'),peak=live;
  for(const [id,entry] of entries){
   if(!remaining.has(id))continue;
   peak=Math.max(peak,live+entry.cost);live++;
   for(const input of entry.inputs){
    const left=remaining.get(input)-1;remaining.set(input,left);
    if(!left&&!wanted.has(entries.get(input)?.stamp))live--;
   }
  }
  try{for(let i=0;i<peak;i++)this.acquire(deferCheck);}
  finally{
   for(const item of this.pool)item.refs=0;
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,draw);g.bindTexture(g.TEXTURE_2D,tex);
  }
 }
 texture(format,w=this.width,h=this.height){
  const g=this.gl,t=g.createTexture();
  g.bindTexture(g.TEXTURE_2D,t);g.texStorage2D(g.TEXTURE_2D,1,format,w,h);
  for(const key of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,key,g.LINEAR);
  for(const key of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,key,g.CLAMP_TO_EDGE);
  return t;
 }
 acquire(deferCheck=false){
  const free=this.pool.find(t=>!t.pinned&&t.refs===0);
  if(free){free.refs=1;free.used=true;return free;}
  const g=this.gl,texture=this.texture(this.format),fbo=g.createFramebuffer();
  g.bindFramebuffer(g.DRAW_FRAMEBUFFER,fbo);g.framebufferTexture2D(g.DRAW_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,texture,0);
  if(!deferCheck&&g.checkFramebufferStatus(g.DRAW_FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){
   g.deleteTexture(texture);g.deleteFramebuffer(fbo);throw Error('Buffer del compositore GPU non disponibile.');
  }
  const result={texture,fbo,refs:1,used:true,unchecked:deferCheck};this.pool.push(result);return result;
 }
 pass(op,a,b,target,params=[0,0,0,0],mode=0){
  const g=this.gl,u=this.u;
  g.bindFramebuffer(g.DRAW_FRAMEBUFFER,target?.fbo||null);
  g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,a?.texture||this.black);
  g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,b?.texture||a?.texture||this.black);
  g.uniform1i(u.op,op);g.uniform1i(u.mode,mode);g.uniform4fv(u.param,params);
  g.drawArrays(g.TRIANGLES,0,3);this.stats.drawCalls++;
 }
 draw(graph,w,h,{phase=0,scenePass=false}={}){
  this.ready(true);
  this.stats={drawCalls:0,sceneCopies:0,noiseCooks:0,noiseHits:0,cacheHits:0,savedCalls:0,cacheBytes:0,targets:0,bytes:0,nodes:[]};
  if(!graph||w<1||h<1)return false;
  const g=this.gl,nodes=graph.nodes||[];
  const draw=g.getParameter(g.DRAW_FRAMEBUFFER_BINDING);
  if(graph.output==='scene'&&!draw)return false;
  const read=g.getParameter(g.READ_FRAMEBUFFER_BINDING),viewport=g.getParameter(g.VIEWPORT);
  const active=g.getParameter(g.ACTIVE_TEXTURE),program=g.getParameter(g.CURRENT_PROGRAM),vao=g.getParameter(g.VERTEX_ARRAY_BINDING);
  // All Prisma scene and finishing passes restore RGBA writes. Reading the
  // mask back here can synchronously wait for a shader on the other deck.
  const mask=scenePass?[true,true,true,true]:g.getParameter(g.COLOR_WRITEMASK),units=[];
  const flags=[g.BLEND,g.DEPTH_TEST,g.CULL_FACE,g.SCISSOR_TEST,g.STENCIL_TEST,g.DITHER,g.RASTERIZER_DISCARD];
  const enabled=flags.map(flag=>g.isEnabled(flag));
  for(const unit of [0,1]){
   g.activeTexture(g.TEXTURE0+unit);units.push([g.getParameter(g.TEXTURE_BINDING_2D),g.getParameter(g.SAMPLER_BINDING)]);
   g.bindSampler(unit,null);
  }
  try{
   if(this.width!==w||this.height!==h){this.release();this.width=w;this.height=h;}
   // A live reserve can overlap the other bank's first draw. Resolve
   // status at the scene fence, before the first graph pass or publication.
   for(const t of this.pool)if(t.unchecked){
    g.bindFramebuffer(g.DRAW_FRAMEBUFFER,t.fbo);
    if(g.checkFramebufferStatus(g.DRAW_FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){
     this.release();throw Error('Buffer del compositore GPU non disponibile.');
    }
    t.unchecked=false;
   }
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,draw);
   this.black??=this.texture(g.RGBA8,1,1);
   const bytesPerTarget=w*h*(this.format===g.RGBA16F?8:4);
   const slots=Math.max(0,Math.min(4,Math.floor(this.cacheBytes/bytesPerTarget)));
   const plan=planBranchCache(nodes,graph.output,slots,this);
   for(const t of this.pool)t.used=false;
   for(const flag of flags)g.disable(flag);
   g.colorMask(true,true,true,true);g.viewport(0,0,w,h);g.bindVertexArray(this.vao);g.useProgram(this.program);
   g.uniform1i(this.u.imageA,0);g.uniform1i(this.u.imageB,1);g.uniform2f(this.u.size,w,h);
   const remaining=plan.remaining,images=new Map(),scale=Math.min(w,h)/1080;
   if(remaining.has('scene')){
    const format=draw?(g.getFramebufferAttachmentParameter(g.DRAW_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)===g.FLOAT?g.RGBA16F:g.RGBA8):canvasColorFormat(g);
    if(this.raw?.format!==format){if(this.raw)g.deleteTexture(this.raw.texture);this.raw={texture:this.texture(format),format};};
    g.bindTexture(g.TEXTURE_2D,this.raw.texture);g.bindFramebuffer(g.READ_FRAMEBUFFER,draw);
    g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,w,h);this.stats.sceneCopies++;
    const scene=this.acquire();this.pass(0,this.raw,null,scene);images.set('scene',scene);
   }
   for(const node of nodes){
    const callsBefore=this.stats.drawCalls;
    const entry=plan.entries.get(node.id),cached=plan.hits.get(node.id);
    if(!entry||!remaining.has(node.id)){
     const saved=entry?.cost??(node.op==='blur'?2:1);
     this.stats.nodes.push({id:node.id,op:node.op,calls:0,skipped:true,reused:false,savedCalls:saved});
     this.stats.savedCalls+=saved;continue;
    }
    const [first,second]=entry.inputs.map(id=>images.get(id));
    const p=node.params||{},op=node.op;
    let result;
    if(cached){
     result=cached;result.refs++;result.used=true;this.stats.cacheHits++;
     this.stats.savedCalls+=entry.cost;if(op==='noise')this.stats.noiseHits++;
    }else if(op==='blur'){
     const temp=this.acquire(),radius=p.radius*scale;
     this.pass(3,first,null,temp,[1,0,radius,0]);
     result=this.acquire();this.pass(3,temp,null,result,[0,1,radius,0]);temp.refs--;
    }else{
     result=this.acquire();
     if(op==='noise'&&node.enabled){
      const angle=Math.round(p.cycles||0)*(((phase%loop)+loop)%loop);
      this.pass(7,null,null,result,[p.scale,angle,p.seed,0]);this.stats.noiseCooks++;
     }else if(op==='composite')this.pass(2,first,second,result,[p.mix,0,0,0],modes.indexOf(p.mode));
     else if(op==='displace')this.pass(4,first,second,result,[p.amountX*scale,p.amountY*scale,p.neutral??.5,0]);
     else if(op==='level')this.pass(5,first,null,result,[p.exposure,p.gamma,0,0]);
     else if(op==='ramp')this.pass(8,null,null,result,[p.centerX,p.centerY,p.width,p.angle*Math.PI/180],p.shape==='radial'?1:0);
     else if(op==='transform')this.pass(9,first,null,result,[p.x*scale,p.y*scale,p.angle*Math.PI/180,p.zoom],
      ['transparent','hold','mirror','repeat'].indexOf(p.border));
     else if(op==='matte')this.pass(10,first,second,result,[p.low,p.high,p.mix,0],['luma','alpha','red','green','blue'].indexOf(p.channel));
     else if(op==='edge')this.pass(6,first,null,result,[p.strength,0,0,0]);
     else{g.bindFramebuffer(g.DRAW_FRAMEBUFFER,result.fbo);g.clearBufferfv(g.COLOR,0,[0,0,0,0]);}
    }
    if(!cached&&plan.wanted.has(entry.stamp)){result.pinned=true;this.still.set(entry.stamp,result);}
    images.set(node.id,result);
    this.stats.nodes.push({id:node.id,op:node.op,calls:this.stats.drawCalls-callsBefore,reused:!!cached,savedCalls:cached?entry.cost:0});
    for(const id of cached?[]:entry.inputs){
     const left=remaining.get(id)-1;remaining.set(id,left);
     if(!left){images.get(id).refs--;images.delete(id);}
    }
   }
   const output=images.get(plan.output);
   if(!output)return false;
   this.pass(1,output,null,null);
   this.pool=this.pool.filter(t=>{
    if(t.used||t.pinned)return true;
    g.deleteTexture(t.texture);g.deleteFramebuffer(t.fbo);return false;
   });
   this.stats.targets=this.pool.length;
   this.stats.cacheBytes=this.still.size*bytesPerTarget;
   this.stats.bytes=this.pool.length*bytesPerTarget+(this.raw?w*h*4:0)+4;
   return true;
  }finally{
   for(const target of this.pool)target.refs=0;
   for(let i=0;i<units.length;i++){g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,units[i][0]);g.bindSampler(i,units[i][1]);}
   g.activeTexture(active);g.bindVertexArray(vao);g.useProgram(program);
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,draw);g.bindFramebuffer(g.READ_FRAMEBUFFER,read);
   g.viewport(...viewport);g.colorMask(...mask);for(let i=0;i<flags.length;i++)if(enabled[i])g.enable(flags[i]);else g.disable(flags[i]);
  }
 }
 release(){
  const g=this.gl;for(const t of this.pool){g.deleteFramebuffer(t.fbo);g.deleteTexture(t.texture);}
  if(this.raw)g.deleteTexture(this.raw.texture);
  if(this.black)g.deleteTexture(this.black);
  this.raw=this.black=null;this.pool=[];this.still.clear();this.signatures.clear();this.serial=0;this.width=0;this.height=0;
 }
 dispose(){this.release();this.gl.deleteProgram(this.program);this.gl.deleteVertexArray(this.vao);}
}
