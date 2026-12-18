import {growing,meshConfig} from './growth-model.js?v=1af1aacb008c';
import {livingOcclusionGLSL} from './living-composition.js?v=1af1aacb008c';
import {BOTANICAL_SPACE_GLSL} from './botanical-space.js?v=1af1aacb008c';
import {probe,picking} from './scene-pick.js?v=1af1aacb008c';
// Each bank keeps one completed graph and at most one job. Do not start a
// job at all for a scene without growth. Only changes to topology invalidate it.
const bank=new WeakMap();
export function releaseGarden(gl){
 const job=bank.get(gl);
 job?.worker?.terminate();
 job?.task?.resolve?.(false);
 job?.next?.resolve?.(false);
 bank.delete(gl);
}
// Per-context LRU for recurring sequencer steps. Keep the extra CPU copy
// bounded even for a long automation of chemical thresholds or tree angles.
function remember(job,task,mesh){
 if(job.mesh?.field&&mesh.field?.key===job.mesh.field.key)mesh.field=job.mesh.field;
 const size=[mesh.vertices,mesh.indices,mesh.normals,mesh.dust,mesh.field?.frames,mesh.field?.swarm]
  .reduce((n,a)=>n+(a?.byteLength||0),0);
 const max=32*1024*1024;
 if(size>max)return;
 while(job.cacheBytes+size>max||job.recent.size>=6){
  const first=job.recent.keys().next().value;
  job.cacheBytes-=job.recent.get(first).size;job.recent.delete(first);
 }
 job.recent.set(task.key,{mesh,size});job.cacheBytes+=size;
}
function submit(gl,job,task){
 job.task=task;
 const finish=(mesh,error)=>{
  if(bank.get(gl)!==job||job.task!==task)return;
  job.task=null;
  if(error)job.error=error;
  else if(task.key===job.desired||job.next?.family===task.family){
   remember(job,task,mesh);
   job.mesh=mesh;job.key=task.key;job.family=task.family;
  }
  task.resolve?.(!error&&task.key===job.desired);
  const next=job.next;job.next=null;
  if(next)submit(gl,job,next);
  job.invalidate?.();
 };
 const fallback=async()=>{
  job.worker?.terminate();job.worker=null;
  try{
   const {makeGrowth}=await import('./growth-mesh.js?v=1af1aacb008c');
   if(bank.get(gl)===job)finish(makeGrowth(task.config,job.cache??={}));
  }catch(error){finish(null,error)}
 };
 try{
  const w=job.worker??=new Worker(new URL('./growth-worker.js?v=1af1aacb008c',import.meta.url),{type:'module'});
  w.onmessage=e=>finish(e.data);w.onerror=fallback;w.postMessage(task.config);
 }catch{fallback()}
}
export function readyGarden(gl,s,wait=false,invalidate){
 if(!growing(s)){if(bank.has(gl))releaseGarden(gl);return true}
 const config=meshConfig(s),key=JSON.stringify(config);
 let job=bank.get(gl);
 if(!job){job={recent:new Map(),cacheBytes:0};bank.set(gl,job)}
 if(job.error)throw job.error;
 job.desired=key;job.invalidate=invalidate;
 if(job.next&&job.next.key!==key){job.next.resolve?.(false);job.next=null}
 if(job.key===key)return true;
 const family=config.on.join(',');
 const hit=job.recent.get(key);
 if(hit){
  job.recent.delete(key);job.recent.set(key,hit);
  job.key=key;job.mesh=hit.mesh;job.family=family;return true;
 }
 let request=job.task?.key===key?job.task:job.next;
 if(!request){
  request={key,config,family};
  if(job.task)job.next=request;
  else submit(gl,job,request);
 }
 // Offline frames require exact topology. A moving control keeps the last
 // compatible mesh until the worker returns, even if input outruns the worker.
 if(wait)return request.promise??=new Promise(resolve=>request.resolve=resolve);
 return !!invalidate&&job.family===family;
}


export async function captureGrowth(renderer,s,phase){
 const o={preview:true,quality:'fast'},g=renderer.gl;
 if(!growing(s))throw Error('Aumenta prima una crescita.');
 if(!await renderer.prepareAsync(s,phase,o))throw Error('Preparazione interrotta.');
 const job=bank.get(g);let output;
 job.capture=data=>output=data;
 try{renderer.draw(s,phase,renderer.canvas.width||480,renderer.canvas.height||270,o)}finally{delete job.capture}
 if(!output)throw Error('Attendi il completamento dell’anteprima e riprova.');
 return output;
}
const vertex=common=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
${common}
${BOTANICAL_SPACE_GLSL}
layout(location=0) in vec4 originKind;
layout(location=1) in vec4 trait;
layout(location=2) in vec3 normal;
out vec3 vNormal;out vec2 vUV;
uniform sampler2D uRoots;
uniform highp sampler3D uBiome;
uniform highp sampler2D uSwarm;
uniform float uStart;
uniform vec4 uSpecies,uRiver,uPose,uHabit,uBranchLife;
uniform vec2 uContact;
uniform float uDotted;
out vec3 vPosition,vDye,vBary;
out float vVisible,vKind,vLife;
void main(){
 float id=float(gl_InstanceID),kind=originKind.w;
 vec3 q=originKind.xyz,center=vec3(uFrame.yz,0.);
 float h=trait.x,theta=trait.y,t=uPose.x;
 float age=kind<1.5?uSpecies.x:kind<2.5?uSpecies.y:kind<4.5?uSpecies.z:kind<5.5?uSpecies.w:kind<6.5?max(uRiver.x,uRiver.y):uRiver.z;
 int slot=gl_InstanceID*2;
 vec4 anchor=texelFetch(uRoots,ivec2(slot,0),0);
 vec3 host=anchor.xyz;
 float bindingGain=uPose.y;
 float visible=smoothstep(0.,.04,age)*(1.-smoothstep(age,age+.07,h*.99));
 if(bindingGain>0.&&anchor.w<.5)visible*=1.-bindingGain;
 vec3 root=mix(center,host,bindingGain);
 vec3 up=rotatePlant(vec3(0,1,0)),front=rotatePlant(vec3(0,0,1));
 vec3 outward=normalize(host-center+vec3(.00001));
 vec3 axis=normalize(mix(up,outward,bindingGain)+vec3(.00001));
 vec3 side=normalize(cross(axis,abs(dot(front,axis))>.99?rotatePlant(vec3(1,0,0)):front));
 mat3 basis=mat3(side,axis,cross(side,axis));
 float clock=t+id*2.39996;
 float f=.5-.5*cos(t);
 vec3 uvw=vec3(q.xz*.84+.5+vec2(h*.32,h*.18),(.5+63.*f)/64.);
 vec4 field=texture(uBiome,uvw);
 float energy=dot(field.xy,vec2(1.,-.7))*uRiver.x;
 float wave=field.z*uRiver.y;
 float bend=sin(clock+h*4.+q.z*2.);
 if(kind<1.5){
  if(kind>.5)visible*=uBranchLife.x;
  q.xz*=.38+.62*age;
 }else if(kind<2.5){
  float roll=h*h*uHabit.x;
  q.y-=abs(roll)*(.34+.23*theta*theta);
  q.xz*=1.+roll*.76+.14*bend*h;
  q+=.018*h*sin(q.zxy*26.+clock+trait.w);
 }else if(kind<4.5){
  float y=h;
  if(kind>3.5){
   y=fract(h+clock/TAU);
   visible*=smoothstep(0.,.08,y)*(1.-smoothstep(.76,1.,y));
   q.xz*=min(4.,(.08+y)/(.08+h));
  }
  q.y=y*uHabit.y*1.65;
  q.xz=rot(2.4*y+.52*sin(clock+y*4.))*q.xz;
  q.xz+=y*(.11*sin(vec2(7.,4.)*y+clock)+.055*cos(vec2(12.,9.)*y-clock));
 }else if(kind<5.5){
  q*=.32+.68*age;
 }else if(kind<6.5){
  q=vec3(0,.44,0)+(q-vec3(0,.44,0))*(1.+.42*energy+.46*wave);
  visible*=max(uRiver.y*.18,min(.86,.018+field.x*2.4+field.y*2.));

 }else{
  vec3 flown=texture(uSwarm,vec2((float(gl_VertexID)-uStart+.5)/3800.,uvw.z)).xyz;
  q=mix(q,flown,.87);
  q.xz=rot(clock+.24*field.x+1.2*q.y)*q.xz;
  q.y+=.16*sin(theta*TAU+clock)+.18*field.y;
  q.xz+=.10*sin(q.y*9.+clock+vec2(0.,1.57));
 }
 q.xz=rot(uPose.w+h*(uWarp.y+.34*bend*uHabit.z))*q.xz;
 q.xz+=h*(.21*uHabit.z*vec2(bend,sin(clock+h*2.))+.16*vec2(energy,wave));
 q+=h*(uWarp.x*.3+uWarp.z*.15)*sin(q.yzx*uWarp.w+clock);
 vec3 local=q*plantAxes()*uFrame.x*uPose.z;
 vec3 p=root+basis*local;
 if(uForceCount>0||uDynAmount>0.||spatialWarpActive()){
  p=dynamicsForward(p+scenePointOffset(p))+(root-dynamicsForward(root+scenePointOffset(root)))*bindingGain;
 }
 vec3 nn=normal;
 nn.xz=rot(uPose.w+h*(uWarp.y+.34*bend*uHabit.z))*nn.xz;
 vNormal=basis*normalize(nn/plantAxes()+vec3(1.e-10));
 vUV=kind==1.?trait.yw:vec2(theta,h);
 // Detach tips on contact with a neighbouring anchor. The root stays pinned.
 if(uContact.x>0.&&uContact.y>1.&&bindingGain>.0){
  float gap=.18*uFrame.x*uPose.z;
  for(int j=0;j<12;j++){
   if(float(j)>=uContact.y)break;
   if(j==gl_InstanceID)continue;
   vec4 other=texelFetch(uRoots,ivec2(2*j,0),0);
   vec3 between=p-other.xyz;
   float d=length(between);
   if(other.w>.5&&d<gap)p+=between/max(d,.0001)*(gap-d)*uContact.x*bindingGain*smoothstep(0.,.26,h);
  }
 }
 vPosition=p;
 vec3 pigment=texelFetch(uRoots,ivec2(slot+1,0),0).rgb;
 vDye=prismaPaletteAt((kind==6.?field.x*1.6-field.y+trait.x*.45:trait.z)+uGradient.z+.14*energy+.12*wave+.15*q.y*uGradient.y);
 vDye=mix(vDye,pigment,.32*bindingGain*(1.-h));
 vDye=prismaKnotBands(p,prismaColorLayers(p,vDye));
 if(uSpatialAmounts.w!=0.)vDye=spatialFieldColor(vDye,particleSpatialMask(p));
 vVisible=visible;vKind=kind;vLife=h;
 vBary=gl_VertexID%3==0?vec3(1,0,0):gl_VertexID%3==1?vec3(0,1,0):vec3(0,0,1);
 gl_Position=project(p);
 gl_PointSize=clamp((kind==4.?4.+trait.w*10.:1.3)*uPoints.x*uResolution.y/540.,1.,88.);
}`;
const fragment=common=>`#version 300 es
precision highp float;precision highp int;
${common}
${livingOcclusionGLSL}
in vec3 vPosition,vDye,vBary;
in vec3 vNormal;in vec2 vUV;
vec2 cellRand(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);
}
float cellThread(vec2 uv){
 vec2 a=floor(uv),b=fract(uv);float d1=9.,d2=9.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 k=vec2(i,j);vec2 r=k+cellRand(a+k)-b;
  float d=dot(r,r);d2=min(d2,max(d1,d));d1=min(d,d1);
 }
 float x=sqrt(d2)-sqrt(d1);return 1.-smoothstep(.01,.055+min(.3,fwidth(x)),x);
}
in float vVisible,vKind,vLife;
uniform bool uStudioPick;
uniform float uBioOpacity;
uniform float uDotted;
uniform vec4 uHabit;
out vec4 color;
void main(){
 vec3 n=normalize(cross(dFdx(vPosition),dFdy(vPosition))+vec3(1.e-10));
 vec3 smoothN=normalize(vNormal+vec3(1.e-8));
 n=normalize(mix(smoothN,n*sign(dot(n,smoothN)),vKind==5.?.08:.29));
 if(n.z<0.)n=-n;
 float opacity=vVisible*uBioOpacity;
 if(uDotted>.5){
  vec2 point=gl_PointCoord*2.-1.;float r=dot(point,point);
  if(r>1.)discard;
  n=vec3(point,sqrt(1.-r));
  opacity*=(vKind==4.?.16*exp(-r*3.):1.-smoothstep(.65,1.,r))*uPoints.z;
 }else if(vKind==1.){
  float t=vUV.y;
  float blade=(1.-pow(abs(t*2.-1.),1.35))*.32;
  if(abs(vUV.x-.5-.065*sin(t*3.14))>blade)discard;
 }
 if(vKind==3.){
  vec2 uv=vec2(vUV.x*13.+vLife*4.,vLife*25.);
  float thread=cellThread(uv+.22*sin(uv.yx*2.7));
  opacity*=uHabit.w*(.036+.79*thread)*smoothstep(.0,.12,vLife)*(1.-smoothstep(.78,1.,vLife));
 }else if(uDotted<.5&&vKind==2.){
  float rib=abs(fract(vUV.x*13.+.2*sin(vLife*6.))-.5);
  opacity*=.24+.32*smoothstep(.35,.5,rib)+.42*pow(abs(vUV.x),12.);
 }
 if(uGeometryEnabled.y>0.&&geometrySection((vPosition-vec3(uFrame.yz,0.))/max(.001,uFrame.x))>0.)discard;
 opacity*=livingVisibility(vPosition.z)*uFinish.z;
 if(opacity<.0005||dynamicsBarrier(vPosition)>.0001)discard;
 if(uStudioPick){color=vec4(vPosition,8.);return;}
 vec3 light=shadeParticle(vDye,vPosition,n);
 light*=.63+.38*max(0.,dot(n,normalize(vec3(-.6,.9,.42))))+.29*pow(1.-n.z,3.);
 color=vec4(light*opacity,opacity);
}`;

export class GrowthPass{
 constructor(owner,common){
  this.o=owner;
  const g=owner.gl;
  this.program=owner.program(vertex(common),fragment(common),['vPosition','vDye','vVisible'],true);
  this.vao=g.createVertexArray();this.normal=g.createBuffer();this.vbo=g.createBuffer();this.ibo=g.createBuffer();this.texture=g.createTexture();this.swarm=g.createTexture();
 }
 upload(mesh){
  const g=this.o.gl;
  g.bindVertexArray(this.vao);
  g.bindBuffer(g.ARRAY_BUFFER,this.vbo);g.bufferData(g.ARRAY_BUFFER,mesh.vertices,g.STATIC_DRAW);
  for(let i=0;i<2;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,4,g.FLOAT,false,32,i*16)}
  g.bindBuffer(g.ARRAY_BUFFER,this.normal);g.bufferData(g.ARRAY_BUFFER,mesh.normals,g.STATIC_DRAW);g.enableVertexAttribArray(2);g.vertexAttribPointer(2,3,g.FLOAT,false,12,0);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.ibo);
  this.faces=mesh.indices.length;
  this.motes=mesh.dust.length;
  const n=mesh.vertices.length/8;
  const count=Math.min(90000,n);
  const buffer=new Uint32Array(this.faces+this.motes+count);
  buffer.set(mesh.indices);buffer.set(mesh.dust,this.faces);
  let seed=34124;
  this.beads=0;
  for(let i=0;i<n;i++){
   const k=mesh.vertices[i*8+3];
   if(k===4||k===7)continue;
   const at=this.faces+this.motes;
   const j=(seed=Math.imul(seed,1664525)+1013904223>>>0)%(this.beads+1);
   if(this.beads<count){buffer[at+this.beads]=buffer[at+j];this.beads++}
   if(j<count)buffer[at+j]=i;
  }
  this.order=buffer;g.bufferData(g.ELEMENT_ARRAY_BUFFER,buffer,g.STATIC_DRAW);
  const t=g.TEXTURE_3D,f=mesh.field;
  if(this.mesh&&this.mesh.field?.key===f?.key){
   g.bindVertexArray(null);this.mesh=mesh;return;
  }
  g.activeTexture(g.TEXTURE0+26);g.bindTexture(t,this.texture);
  for(const a of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(t,a,g.LINEAR);
  g.texImage3D(t,0,g.RGBA16F,f?.n||1,f?.n||1,f?.steps||1,0,g.RGBA,g.FLOAT,f?.frames||new Float32Array(4));
  g.activeTexture(g.TEXTURE0+27);g.bindTexture(g.TEXTURE_2D,this.swarm);
  for(const a of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,a,g.LINEAR);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,f?.swarm?3800:1,f?.swarm?f.steps:1,0,g.RGBA,g.FLOAT,f?.swarm||new Float32Array(4));
  g.activeTexture(g.TEXTURE0);g.bindVertexArray(null);this.mesh=mesh;
 }
 draw(s,phase,web){
  const o=this.o,g=o.gl,p=this.program,mesh=bank.get(g)?.mesh;
  if(!mesh)return;
  if(mesh!==this.mesh)this.upload(mesh);
  const roots=Math.min(Math.round(s.bioSites),o.studioLayer?.webAttachment||o.studioLayer?.attachment||s.pLiving?12:Math.max(1,s.pCount));
  web.resize(s,roots);web.sample(s,phase,false);
  o.settings(p,s,phase);if(s._bioOpacity!=null)o.u(p,'uPoints',s.pSize,s.pSizeVar,s._bioOpacity,s.pSoftness);o.tex(p,'uRoots',web.texture,3);o.tex(p,'uSwarm',this.swarm,27);
  o.u(p,'uStart',mesh.vertices.length/8-3800);
  g.activeTexture(g.TEXTURE0+26);g.bindTexture(g.TEXTURE_3D,this.texture);g.uniform1i(o.loc(p,'uBiome'),26);g.activeTexture(g.TEXTURE0);
  o.u(p,'uSpecies',s.bioTree,s.bioFan,s.bioSmoke,s.bioCoral);
  o.u(p,'uRiver',s.bioLenia,s.bioWater,s.bioSwarm,0);
  o.u(p,'uContact',s.bioRepel,roots);
  o.u(p,'uBranchLife',s.bioLeaves,0,0,0);
  o.u(p,'uBotMotion',0,0,0,s.pLiving===4?1:-1);
  const time=phase*Math.round(s.growthCycles||1);
  o.u(p,'uPose',Math.PI*(1-Math.cos(time))*s.bioFlow,s.bioAttach,s.bioScale,s.bioTurn*Math.PI/180);
  if(s.bioSupport===0){o.u(p,'uLivingOcclusion',0);o.u(p,'uStudioOcclusion',0)}
  o.u(p,'uHabit',s.bioFold,s.bioLift,s.bioFlex,s.bioNet);
  g.disable(g.CULL_FACE);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
  if(!o.shadowPass){g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(!s.bioSmoke&&!s.bioLenia&&!s.bioWater&&!s.bioFan)}
  o.opticalDrawState();
  g.bindVertexArray(this.vao);
  const grains=s.sceneGrains??(s.engine==='particles'&&s.grainSource==='cloud'?1:0);
  if(!o.shadowPass&&bank.get(g)?.capture){
   const job=bank.get(g),capture=job.capture;
   delete job.capture;
   o.u(p,'uDotted',0);o.u(p,'uBioOpacity',1);
   const target=g.TRANSFORM_FEEDBACK_BUFFER,buffer=g.createBuffer(),n=mesh.vertices.length/8;
   try{
    if(n*roots>3000000)throw Error('Riduci il numero di radici per esportare.');
    const data=new Float32Array(n*roots*7);
    g.bindBuffer(target,buffer);g.bufferData(target,data.byteLength,g.STREAM_READ);
    g.bindBufferBase(target,0,buffer);g.enable(g.RASTERIZER_DISCARD);
    g.beginTransformFeedback(g.POINTS);
    g.drawArraysInstanced(g.POINTS,0,n,roots);g.endTransformFeedback();
    g.getBufferSubData(target,0,data);
    capture({data,mesh,roots,grains,beads:this.beads,indices:this.order,count:Math.round(s.pCount)});
   }finally{
    g.disable(g.RASTERIZER_DISCARD);g.bindBufferBase(target,0,null);g.bindBuffer(target,null);g.deleteBuffer(buffer);
   }
  }
  const render=(dots,count,start,opacity)=>{
   if(!count||opacity<=0)return;
   o.u(p,'uDotted',dots);o.u(p,'uBioOpacity',opacity);
   const draw=()=>g.drawElementsInstanced(dots?g.POINTS:g.TRIANGLES,count,g.UNSIGNED_INT,start*4,roots);
   if(!o.shadowPass&&picking(g))probe(g,draw);draw();
  };
  render(0,this.faces,0,1-grains);
  if(!o.shadowPass)g.depthMask(false);
  render(1,Math.min(this.motes,Math.round(s.pCount)),this.faces,1);
  render(1,Math.min(this.beads,Math.round(s.pCount)),this.faces+this.motes,grains);
  g.bindVertexArray(null);
  if(!o.shadowPass)g.disable(g.DEPTH_TEST);
  g.blendFunc(g.ONE,o.shadowPass?g.ONE_MINUS_SRC_ALPHA:g.ONE);
 }
 dispose(){
  const o=this.o,g=o.gl;
  g.deleteBuffer(this.normal);g.deleteBuffer(this.vbo);g.deleteBuffer(this.ibo);g.deleteTexture(this.texture);g.deleteTexture(this.swarm);g.deleteVertexArray(this.vao);
  o.pendingPrograms.delete(this.program);g.deleteProgram(this.program.program);
 }
}
