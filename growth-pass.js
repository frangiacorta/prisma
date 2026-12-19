import {linearRgb} from './material-color.js?v=8ebd98b0900c';
import {growing,meshConfig} from './growth-model.js?v=8ebd98b0900c';
import {livingOcclusionGLSL} from './living-composition.js?v=8ebd98b0900c';
import {BOTANICAL_SPACE_GLSL} from './botanical-space.js?v=8ebd98b0900c';
import {probe,picking} from './scene-pick.js?v=8ebd98b0900c';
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
   const {makeGrowth}=await import('./growth-mesh.js?v=8ebd98b0900c');
   if(bank.get(gl)===job)finish(makeGrowth(task.config,job.cache??={}));
  }catch(error){finish(null,error)}
 };
 try{
  const w=job.worker??=new Worker(new URL('./growth-worker.js?v=8ebd98b0900c',import.meta.url),{type:'module'});
  w.onmessage=e=>finish(e.data);w.onerror=fallback;w.postMessage(task.config);
 }catch{fallback()}
}
export function readyGarden(gl,s,wait=false,invalidate,standIn=false,keepDisplayed=false){
 // While a new family is being built, drawing the previous frame must
 // never replace the requested geometry or terminate the worker.
 if(standIn&&!wait){
  if(!growing(s))return true;
  const job=bank.get(gl);
  const family=meshConfig(s).on.join(',');
  if(!job)return false;
  job.useDisplayed=!!job.displayed&&family===job.displayedFamily;
  return job.useDisplayed||!!job.mesh&&job.family===family;
 }
 if(!growing(s)){if(!keepDisplayed&&bank.has(gl))releaseGarden(gl);return true}
 const config=meshConfig(s),key=JSON.stringify(config);
 let job=bank.get(gl);
 if(!job){job={recent:new Map(),cacheBytes:0};bank.set(gl,job)}
 job.useDisplayed=false;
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
// Two RGBA texels per point. Positions stay on the GPU, in the same frame
// and projection as the original mesh. A zero W marks an invisible site.
export class SiteStream {
 constructor(gl){
  this.gl=gl;this.buffer=gl.createBuffer();this.texture=gl.createTexture();
 }
 sample(count,draw){
  if(!count)return null;
  const g=this.gl,w=2048,h=Math.ceil(count*2/w);
  const target=g.TRANSFORM_FEEDBACK_BUFFER;
  const old=g.getParameter(g.TEXTURE_BINDING_2D);
  g.bindBuffer(target,this.buffer);
  if(this.height!==h){
   g.bufferData(target,w*h*16,g.DYNAMIC_COPY);
   g.bindTexture(g.TEXTURE_2D,this.texture);
   for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,w,h,0,g.RGBA,g.FLOAT,null);
   g.bindTexture(g.TEXTURE_2D,old);this.height=h;
  }
  g.bindBufferBase(target,0,this.buffer);
  g.enable(g.RASTERIZER_DISCARD);g.beginTransformFeedback(g.POINTS);
  try{draw()}finally{
   g.endTransformFeedback();g.disable(g.RASTERIZER_DISCARD);
   g.bindBufferBase(target,0,null);g.bindBuffer(target,null);
  }
  g.bindBuffer(g.PIXEL_UNPACK_BUFFER,this.buffer);g.bindTexture(g.TEXTURE_2D,this.texture);
  g.texSubImage2D(g.TEXTURE_2D,0,0,0,w,h,g.RGBA,g.FLOAT,0);
  g.bindBuffer(g.PIXEL_UNPACK_BUFFER,null);g.bindTexture(g.TEXTURE_2D,old);
  return {texture:this.texture,count};
 }
 dispose(){this.gl.deleteBuffer(this.buffer);this.gl.deleteTexture(this.texture);}
}

const lookup=`
uniform highp sampler2D uParentSites;
uniform vec2 uTransfer;
vec4 growthSite(int index,out vec3 dye){
 int width=textureSize(uParentSites,0).x;
 int n=max(1,int(uTransfer.x));
 vec4 a=vec4(0.);dye=vec3(0.);
 // Keep a stable identity as density and visibility change.
 int cursor=int(fract(.381966*float(index)+.1273)*float(n));
 for(int j=0;j<12;j++){
  int x=2*cursor;
  ivec2 at=ivec2(x%width,x/width);
  a=texelFetch(uParentSites,at,0);
  if(a.w>.5){
   dye=texelFetch(uParentSites,at+ivec2(1,0),0).rgb;
   break;
  }
  cursor=(cursor+max(1,n/13)+7)%n;
 }
 return a;
}
`;

const vertex=common=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
${common}
${BOTANICAL_SPACE_GLSL}
layout(location=0) in vec4 originKind;
layout(location=1) in vec4 trait;
layout(location=2) in vec3 normal;
layout(location=3) in float siteIndex;
out vec3 vNormal;out vec2 vUV;
uniform sampler2D uRoots;
${lookup}
out vec4 sitePose,sitePigment;
vec4 rootAt(int slot,out vec3 dye){
 vec4 home=texelFetch(uRoots,ivec2(slot,0),0);
 dye=texelFetch(uRoots,ivec2(slot+1,0),0).rgb;
 if(uTransfer.y>0.){
  vec3 pigment;vec4 site=growthSite(slot/2,pigment);
  if(site.w>.5){home=mix(home,site,uTransfer.y);dye=mix(dye,pigment,uTransfer.y);}
 }
 return home;
}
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
 vec3 pigment;vec4 anchor=rootAt(slot,pigment);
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
  vec3 flown=texture(uSwarm,vec2(((siteIndex>0.?siteIndex-1.:float(gl_VertexID))-uStart+.5)/3800.,uvw.z)).xyz;
  q=mix(q,flown,.87);
  q.xz=rot(clock+.24*field.x+1.2*q.y)*q.xz;
  q.y+=.16*sin(theta*TAU+clock)+.18*field.y;
  q.xz+=.10*sin(q.y*9.+clock+vec2(0.,1.57));
 }
 q.xz=rot(uPose.w+h*(uWarp.y+.34*bend*uHabit.z))*q.xz;
 q.xz+=h*(.21*uHabit.z*vec2(bend,sin(clock+h*2.))+.16*vec2(energy,wave));
 q+=h*(uWarp.x*.3+uWarp.z*.15)*sin(q.yzx*uWarp.w+clock);
 // Vary azimuth on each additional shoot, preserving the original root.
 if(id>0.){
  float turn=id*2.399963;
  q.xz=rot(turn)*q.xz;

 }
 vec3 local=q*plantAxes()*uFrame.x*uPose.z;
 vec3 p=root+basis*local;
 if(uForceCount>0||uDynAmount>0.||spatialWarpActive()){
  p=dynamicsForward(p+scenePointOffset(p))+(root-dynamicsForward(root+scenePointOffset(root)))*bindingGain;
 }
 vec3 nn=normal;
 if(id>0.)nn.xz=rot(id*2.399963)*nn.xz;
 nn.xz=rot(uPose.w+h*(uWarp.y+.34*bend*uHabit.z))*nn.xz;
 vNormal=basis*normalize(nn/plantAxes()+vec3(1.e-10));
 vUV=kind==1.?trait.yw:vec2(theta,h);
 // Detach tips on contact with a neighbouring anchor. The root stays pinned.
 if(uContact.x>0.&&uContact.y>1.&&bindingGain>.0){
  float gap=.18*uFrame.x*uPose.z;
  for(int j=0;j<24;j++){
   if(float(j)>=uContact.y)break;
   if(j==gl_InstanceID)continue;
   vec3 ignored;vec4 other=rootAt(2*j,ignored);
   vec3 between=p-other.xyz;
   float d=length(between);
   if(other.w>.5&&d<gap)p+=between/max(d,.0001)*(gap-d)*uContact.x*bindingGain*smoothstep(0.,.26,h);
  }
 }
 vPosition=p;

 vDye=prismaPaletteAt((kind==6.?field.x*1.6-field.y+trait.x*.45:trait.z)+uGradient.z+.14*energy+.12*wave+.15*q.y*uGradient.y);
 vDye=mix(vDye,pigment,.32*bindingGain*(1.-h));
 vDye=prismaKnotBands(p,prismaColorLayers(p,vDye));
 if(uSpatialAmounts.w!=0.)vDye=spatialFieldColor(vDye,particleSpatialMask(p));
 vVisible=visible;vKind=kind;vLife=h;
 sitePose=vec4(p,visible>.001?1.+max(.002,uFrame.x*.022*visible):0.);
 sitePigment=vec4(vDye,visible);
 vBary=gl_VertexID%3==0?vec3(1,0,0):gl_VertexID%3==1?vec3(0,1,0):vec3(0,0,1);
 gl_Position=project(p);
 gl_PointSize=clamp((kind==4.?4.+trait.w*10.:1.3)*uPoints.x*uResolution.y/540.,1.,88.);
}`;
const fragment=(common,inlay=false)=>`#version 300 es
${inlay?'#define PRISMA_INLAY 1':''}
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
#ifdef PRISMA_INLAY
uniform vec4 uFacets; // rounding, self-shadow, light pass, instance count
in vec3 vBoxX,vBoxY,vBoxCenter,vIrradiance;
in vec2 vBoxScale;
in vec4 vHorizon;
flat in vec2 vProbeTile;
uniform highp sampler2D uLocalEnvironment;
uniform vec3 uCastEye;
vec4 hostRadiance(vec3 dir,float lod){
 vec3 d=dir/max(.000001,dot(abs(dir),vec3(1.)));
 vec2 octant=d.z<0.?(1.-abs(d.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),d.xy)):d.xy;
 vec4 sky=textureLod(uLocalEnvironment,(vProbeTile+.5+.4*octant)/vec2(4.,3.),lod);
 return vec4(sky.rgb/max(sky.a,.0001),1.-exp(-sky.a*1.35));
}
float mineralNoise(vec3 v){
 // Band-limited relief pinned to the crystal as the branch moves.
 vec3 grid=floor(v),f=fract(v);f=f*f*(3.-2.*f);
 vec4 d=dot(grid,vec3(1.,57.,131.))+vec4(0.,1.,57.,58.);
 vec4 z=mix(fract(sin(d)*43758.54),fract(sin(d+131.)*43758.54),f.z);
 return mix(mix(z.x,z.y,f.x),mix(z.z,z.w,f.x),f.y);
}
void inlay(){
 mat3 basis=mat3(vBoxX,vBoxY,cross(vBoxX,vBoxY));
 float size=max(.000001,vBoxScale.x),px=max(.00001,vBoxScale.y);
 vec3 eye=normalize(mix(vec3(0.,0.,7.5)-vPosition,vec3(0.,0.,7.5),uStudioPerspective));
 if(uVolumeDolly>0.)eye=volumeViewDirection(vPosition,uResolution,uVolumeCameraProjection,uVolumeDolly);
 if(uFacets.z>.5)eye=normalize(uCastEye-vPosition);
 if(dot(eye,vNormal)<=0.)discard;
 vec3 q=transpose(basis)*(vPosition-vBoxCenter)/size;
 vec3 ray=-transpose(basis)*eye;
 float r=min(.98,.145+.835*uFacets.x);
 float width=clamp(px/size,.0001,50.);
 float core=1.-r;
 float t=0.,gap=5.,best=0.;
 // March only the small shell between a conservative box and the bevel.
 // Grazing rays keep a fractional silhouette instead of a binary edge.
 for(int i=0;i<16;i++){
  vec3 b=abs(q+ray*t)-core;
  float d=length(max(b,0.))+min(0.,max(max(b.x,b.y),b.z))-r;
  if(d<gap){gap=d;best=t;}
  if(d<.00005||d>gap+width||t>3.5)break;
  t+=max(.00006,d);
 }
 vec3 local=q+best*ray;
 vec3 normal=normalize(local-clamp(local,vec3(-core),vec3(core))+vec3(1e-8));
 float incidence=abs(dot(normal,ray));
 // Distance inside the projection of the flat core, then its circular
 // dilation. A grazing flat face must not become translucent throughout.
 vec3 a=abs(ray);
 vec3 axes=sqrt(max(vec3(0.),1.-ray*ray));
 vec3 bounds=(abs(cross(local,ray))-core*(a.yzx+a.zxy))/max(axes,vec3(.00001));
 bounds=mix(vec3(-2.),bounds,step(vec3(.00001),axes));
 float edge=max(bounds.x,max(bounds.y,bounds.z));
 float distanceToEdge=edge<=0.?edge-r:max(edge-r,gap-.5*incidence*incidence*r);
 float aa=1.-smoothstep(-.55,.55,distanceToEdge/width);
 aa*=min(1.,3./(width*width));
 if(uFacets.z>.5){if(gap>.0008)discard;aa=1.;}
 float opacity=aa*vVisible*uFinish.z;
 vec3 pos=vPosition-eye*best*size;
 opacity*=livingVisibility(pos.z);
 if(opacity<.0005||dynamicsBarrier(pos)>.0001)discard;
 if(uGeometryEnabled.y>0.&&geometrySection((pos-vec3(uFrame.yz,0.))/max(.001,uFrame.x))>0.)discard;
 if(uVolumeDolly<=0.&&uFacets.z<.5)gl_FragDepth=clamp(gl_FragCoord.z+best*size*eye.z/24.,0.,1.);
 // The near-transparent fringe must not punch a dark hole in petals
 // gathered afterwards, nor replace depth where no facet is visible.
 if(uFacets.z<.5&&aa<.55)gl_FragDepth=1.;
 if(uStudioPick){if(aa<.5)discard;color=vec4(pos,8.);return;}
 if(uFacets.z>.5){color=vec4(0.,0.,0.,opacity);return;}
 vec3 coords=local+vec3(11.9,32.1,19.5)+vec3(vProbeTile,0.)*4.237;
 float broad=mineralNoise(coords*3.1)-.5;
 float pore=(mineralNoise(coords*32.)-.5)*(1.-smoothstep(.012,.065,width));
 float rough=uMaterial.y;
 vec3 grain=vec3(broad,mineralNoise(coords.zxy*4.4)-.5,mineralNoise(coords.yzx*4.4)-.5);
 vec3 n=normalize(basis*(normal+.072*local+(.034+.06*rough)*grain+rough*.13*pore*vec3(.5,-1.,.6)));
 float grazing=1.-max(0.,dot(n,eye));
 vec3 base=vDye*(1.+rough*(.24*broad+.22*pore));
 vec3 lit=shadeParticle(base,pos,n);
 float wrap=clamp(uFinish.y,0.,1.);
 float occlusion=exp(-1.32*uFacets.y*min(3.,max(0.,vHorizon.w)));
 float facing=max(0.,dot(n,eye));
 vec3 reflection=reflectedEnvironment(reflect(-eye,n),rough);
 vec3 sheen=reflection*(.025+.26*pow(grazing,4.))*(.45+uMaterial.z);
 // Recover a diffuse penumbra even under a broad light. The shared material
 // already integrates the scene lights, coating, anisotropy and optical shadow.
 float edgeRoll=1.-max(abs(normal.x),max(abs(normal.y),abs(normal.z)));
 float soft=.22+.40*facing+.13*broad+.13*dot(n,normalize(vec3(-.25,1.,.1)));
 vec3 reflected=reflect(-eye,n);
 float localLight=smoothstep(.03,.93,dot(vHorizon.xyz,reflected))*(1.-exp(-vHorizon.w));
 // A rough reflection of the sampled host. Wider sources broaden the
 // highlight, while the coat keeps an independent specular width.
 float polish=mix(1.-rough,1.-uGrainCoat.y,uGrainCoat.x);
 // Correct parallax against the local canopy instead of reflecting every
 // point on a flat face in the same direction.
 vec3 horizonRay=normalize(reflected+basis*local*.34);
 vec4 mirror=hostRadiance(horizonRay,clamp(3.9*(1.-polish)+max(0.,log2(width*20.)),0.,4.));
 vec4 bounce=hostRadiance(n,4.);
 occlusion*=1.-.68*uFacets.y*bounce.a;
 float response=mirror.a*(.22+.85*polish)*(.15+.65*uMaterial.x+.47*uGrainCoat.x+.24*grazing);
 lit*=1.-.69*min(1.,response);
 sheen+=mix(mirror.rgb,mirror.rgb*base,.73*uMaterial.x)*response;
 sheen+=bounce.rgb*base*.24*bounce.a;
 sheen+=vIrradiance*uEnvironment.z*localLight*(.22+.78*polish)*(.25+.75*uMaterial.x);
 vec3 F=mix(vec3(.04),base,uMaterial.x);
 F=mix(F,vec3(1.),pow(grazing,5.));
 for(int i=0;i<uLightCount;i++){
  vec3 delta=uLights[i].xyz-pos;
  float d2=max(.001,dot(delta,delta));vec3 l=delta*inversesqrt(d2);
  float spread=clamp(.24*uLightSizes[i]*inversesqrt(d2),.012,.42);
  float width2=pow(.04+.35*(1.-polish),2.)+spread*spread;
  float lobe=exp(-(1.-dot(reflected,l))/width2);
  vec3 power=uLightColors[i]*uLights[i].w*lightWindow(i,delta)/(1.+d2*.045);
  float amt=mix(uMaterial.z,1.,uGrainCoat.x)*lobe*max(0.,dot(n,l));
  float veil=exp(-(1.-dot(reflected,l))/(.22+width2));
  float satin=rough*(.10+.68*edgeRoll)*veil*(.25+.75*max(0.,dot(n,l)));
  sheen+=power*(F*amt*(.16+.11/(.025+width2))+mix(vec3(1.),base,.48)*satin)*opticalVisibility(pos+n*px,i);
 }
 vec3 finish=lit*soft*occlusion+sheen*sqrt(occlusion);
 finish+=mix(base,vIrradiance,.47)*.14*(1.-occlusion)*uEnvironment.z;
 color=vec4(mix(lit,finish,wrap)*opacity,opacity);
}
#endif
void main(){
#ifdef PRISMA_INLAY
 gl_FragDepth=gl_FragCoord.z;
 if(vKind>7.5){inlay();return;}
#endif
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


// Branch attachments share the growth material, clipping, lights and picking.
const childVertex=common=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
${common}
${BOTANICAL_SPACE_GLSL}
${lookup}
uniform vec4 uEmit,uSiteTail,uFacets;
out vec3 vBoxX,vBoxY,vBoxCenter,vIrradiance;
out vec2 vBoxScale;
out vec4 vHorizon;
flat out vec2 vProbeTile;
out vec3 vPosition,vDye,vBary,vNormal;
out vec2 vUV;
out float vVisible,vKind,vLife;
void main(){
 int i=gl_InstanceID;int a=gl_VertexID%6;
 vProbeTile=vec2(float(i%4),float(i/4));
 vec4 site=growthSite(i,vDye);
 vHorizon=vec4(0.);vBoxCenter=vec3(0);vBoxX=vBoxY=vIrradiance=vec3(0);vBoxScale=vec2(0);
 vKind=uEmit.w<.5?8.:7.;vLife=1.;vVisible=site.w>.5?1.:0.;vBary=vec3(.333);vUV=vec2(0.);
 vec2 uv=vec2(a==1||a==2||a==4?1.:0.,a==2||a==4||a==5?1.:0.);
 vec3 X=rotatePlant(vec3(1,0,0)),Y=rotatePlant(vec3(0,1,0)),Z=rotatePlant(vec3(0,0,1));
 vec3 dir=normalize(site.xyz-vec3(uFrame.yz,0.)+.0001*Y);
 float seed=fract(float(i)*.618034+.142);
 if(uEmit.w<.5){
  float az=(seed-.5)*uEmit.y*3.14159+uEmit.z;
  vec3 lateral=cos(az)*X+sin(az)*Z;
  Z=-sin(az)*X+cos(az)*Z;X=lateral;
  float pitchAngle=(fract(seed*7.31)-.5)*uEmit.y*1.72;
  vec3 vertical=cos(pitchAngle)*Y+sin(pitchAngle)*Z;
  Z=-sin(pitchAngle)*Y+cos(pitchAngle)*Z;Y=vertical;
  int face=gl_VertexID/96;
  vec3 n=face<2?X:face<4?Y:Z;
  vec3 b=face<2?Y:face<4?Z:X;
  n*=face%2==0?1.:-1.;
  vec3 c=cross(n,b);
  float halfSide=uFrame.x*uEmit.x*.5;
  vec3 center=site.xyz+halfSide*dir*.46;
  float pixel=1./max(1.,length((clipNdc(project(center+vec3(0.,.01,0.)))-clipNdc(project(center)))*uResolution)*50.);
  pixel*=1.+.50*particleDefocus(center);
  float padding=uFacets.z>.5?0.:min(.82*pixel,halfSide*.85);
  int tile=(gl_VertexID%96)/6;
  uv=(uv+vec2(float(tile%4),float(tile/4)))*.25;
  vec3 radial=n+b*(uv.x*2.-1.)+c*(uv.y*2.-1.);
  vPosition=center+(halfSide+padding)*radial;
  vNormal=n;
  vBoxCenter=center;vBoxX=X;vBoxY=Y;vBoxScale=vec2(halfSide,pixel);
  // Sample the *current* carrier around each vertex. No camera-space noise,
  // CPU readback or dependence on a particular botanical recipe.
  vec3 gatherNormal=normalize(mix(n,normalize(radial),smoothstep(.48,1.,max(abs(2.*uv.x-1.),abs(2.*uv.y-1.)))));
  int pitch=textureSize(uParentSites,0).x;
  float density=0.;vec3 flux=vec3(0.),horizon=vec3(0.);
  if(uFacets.z<.5)for(int j=0;j<96;j++){
   int at=int(fract(.019+.61803399*float(j))*uTransfer.x)*2;
   vec4 other=texelFetch(uParentSites,ivec2(at%pitch,at/pitch),0);
   vec3 delta=(other.xyz-vPosition)/max(.0001,halfSide);
   float d2=dot(delta,delta);
   float w=max(0.,dot(gatherNormal,delta)+.27)*inversesqrt(d2+.12);
   float weight=step(.5,other.w)*w/(1.+.69*d2);
   density+=weight;
   horizon+=weight*delta*inversesqrt(d2+.0001);
   if(weight>.0006)flux+=weight*texelFetch(uParentSites,ivec2(at%pitch+1,at/pitch),0).rgb;
  }
  // Neighbouring crystals block a finite cone of the sky.
  if(uFacets.z<.5)for(int j=0;j<12;j++){
   if(float(j)>=uFacets.w)break;
   if(i==j)continue;
   vec3 tint;vec4 neighbor=growthSite(j,tint);
   vec3 delta=(neighbor.xyz-vPosition)/max(.0001,halfSide);
   float d2=dot(delta,delta);
   float weight=step(.5,neighbor.w)*max(0.,dot(gatherNormal,delta)+.5)*inversesqrt(.2+d2)*2.1/(1.+d2);
   density+=weight;flux+=weight*tint;horizon+=weight*delta*inversesqrt(d2+.0001);
  }
  vIrradiance=flux/max(.001,density);
  vHorizon=vec4(horizon/max(.001,density),density);
 }else{
  float t=(float(gl_VertexID/6)+uv.y)/12.;
  float phase=uEmit.z+seed*6.283185;
  vec3 axis=normalize(mix(dir,Y,.35)+.01*X);
  vec3 across=normalize(cross(axis,Z)+.0001*X);
  vec3 bend=sin(phase+t*4.)*across+cos(phase+t*4.)*Z;
  float amplitude=(.075+.28*uSiteTail.w)*(1.-uTransfer.y);
  vec3 path=axis*t+bend*amplitude*t*(2.-t);
  float radius=uSiteTail.x*1.7/max(1.,uResolution.y)*mix(1.,1.-t,uSiteTail.z);
  vPosition=site.xyz+uFrame.x*uEmit.y*path*2.7+radius*across*(uv.x*2.-1.);
  vNormal=Z;vVisible*=pow(1.-t,max(.05,uSiteTail.y));vLife=t;
 }
 gl_Position=project(vPosition);
}`;
// A 4 x 3 array of local environments. Each probe gathers angular colour
// and optical coverage from the live branch / fibre / simulation positions.
// Octahedral projection keeps directions local, with a border for coarse mips.
const probeVertex=`#version 300 es
precision highp float;precision highp int;
${lookup}
uniform vec4 uOrigin;
uniform int uSources;
uniform float uSky;
uniform vec4 uLamps[8];
uniform vec3 uTints[8];
out vec4 flux;
void main(){
 int i=gl_InstanceID;
 vec3 tint;
 vec4 anchor=growthSite(i,tint);
 vec3 radial=normalize(anchor.xyz-uOrigin.xyz+vec3(.00001));
 vec3 center=anchor.xyz+uOrigin.w*.46*radial;
 int width=textureSize(uParentSites,0).x;
 int id=int((float(gl_VertexID)+.5)*uTransfer.x/uTransfer.y)*2;
 ivec2 at=ivec2(id%width,id/width);
 vec4 point=texelFetch(uParentSites,at,0);
 vec3 delta=point.xyz-center;
 float dist=length(delta);
 gl_PointSize=1.;gl_Position=vec4(3.,3.,0.,1.);flux=vec4(0.);
 if(point.w<.5||dist<uOrigin.w*.98||anchor.w<.5||dist<.00001)return;
 vec3 d=delta/dist;
 vec3 unit=d/max(.000001,dot(abs(d),vec3(1.)));
 vec2 octant=unit.z<0.?(1.-abs(unit.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),unit.xy)):unit.xy;
 vec2 tile=vec2(float(i%4),float(i/4));
 gl_Position=vec4((tile+.5+octant*.40)/vec2(4.,3.)*2.-1.,0.,1.);
 vec3 dye=texelFetch(uParentSites,at+ivec2(1,0),0).rgb;
 vec3 light=vec3(.15*uSky);
 for(int j=0;j<uSources;j++){
  vec3 ray=uLamps[j].xyz-point.xyz;
  float dd=dot(ray,ray);
  light+=uTints[j]*uLamps[j].w*(.14+.15*max(0.,dot(-d,normalize(ray))))/(1.+dd*.08);
 }
 float radius=max(uOrigin.w*.045,point.w-1.);
 gl_PointSize=clamp(1.6+138.*radius/dist,1.6,14.);
 float weight=min(1.,.32+.52*uOrigin.w/dist)*min(1.,9.*uOrigin.w/dist);
 flux=vec4(dye*light,1.)*weight;
}`;
const probeFragment=`#version 300 es
precision highp float;
in vec4 flux;
out vec4 color;
void main(){
 vec2 uv=2.*gl_PointCoord-1.;
 color=flux*max(0.,1.-dot(uv,uv));
}`;
export class Attachments {
 constructor(owner,common){
  this.o=owner;this.program=owner.program(childVertex(common),fragment(common,true),null,true);
  this.probe=owner.program(probeVertex,probeFragment);
  this.vao=owner.gl.createVertexArray();
 }
 // This atlas stays on the GPU and is refreshed before the lit draw.
 environment(s,stream){
  const o=this.o,g=o.gl,q=this.probe;
  g.activeTexture(g.TEXTURE0+24);
  if(!this.atlas){
   this.atlas=o.target(512,384);
   g.bindTexture(g.TEXTURE_2D,this.atlas.texture);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAX_LEVEL,4);
  }
  o.bind(this.atlas);
  g.disable(g.DEPTH_TEST);g.depthMask(false);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);
  g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
  g.useProgram(q.program);g.bindVertexArray(this.vao);
  const count=Math.min(stream.count,8192);
  o.tex(q,'uParentSites',stream.texture,3);
  o.u(q,'uTransfer',stream.count,count);
  o.u(q,'uOrigin',s.positionX,s.positionY,0,s.scale*s.bioCubes*.5);
  const lamps=(s.lights||[]).filter(l=>l.enabled).slice(0,8);
  g.uniform1i(o.loc(q,'uSources'),lamps.length);o.u(q,'uSky',s.environmentPower??1);
  if(lamps.length){
   g.uniform4fv(o.loc(q,'uLamps'),lamps.flatMap(l=>[l.x,l.y,l.z,l.power]));
   g.uniform3fv(o.loc(q,'uTints'),lamps.flatMap(l=>linearRgb(l.color)));
  }
  g.drawArraysInstanced(g.POINTS,0,count,Math.round(s.bioSites));
  o.bind(o.surfaceWeb.layer);g.activeTexture(g.TEXTURE0+24);
  g.bindTexture(g.TEXTURE_2D,this.atlas.texture);g.generateMipmap(g.TEXTURE_2D);
  g.activeTexture(g.TEXTURE0);
  return this.atlas.texture;
 }
 draw(s,phase,stream){
  const o=this.o,g=o.gl,p=this.program;
  if(!stream?.count)return;
  const map=s.bioCubes>0&&!o.shadowPass?this.environment(s,stream):o.seedTexture;
  o.settings(p,s,phase);o.tex(p,'uParentSites',stream.texture,3);
  o.tex(p,'uLocalEnvironment',map,24);
  o.u(p,'uTransfer',stream.count,s.pTrailStraighten||0);
  o.u(p,'uDotted',0);o.u(p,'uBioOpacity',1);
  o.u(p,'uFacets',s.roundness||0,s.pSelfShadow||0,o.shadowPass?1:0,Math.round(s.bioSites));
  const source=o.shadowPass?.light;
  o.u(p,'uCastEye',source?.x??0,source?.y??0,source?.z??7.5);
  o.u(p,'uSiteTail',s.pTrailWidth,s.pTrailFade,s.pTrailTaper,s.pTrailScatter);
  o.u(p,'uBotMotion',0,0,0,s.pLiving===4?1:-1);
  o.opticalDrawState();
  g.bindVertexArray(this.vao);g.disable(g.CULL_FACE);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
  if(!o.shadowPass){g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask((s.transparency||0)<.85)}
  if(s.bioCubes>0){
   o.u(p,'uEmit',s.bioCubes,s.bioFlex,s.bioTurn*Math.PI/180,0);
   g.drawArraysInstanced(g.TRIANGLES,0,576,Math.max(1,Math.round(s.bioSites)));
  }
  if(!o.shadowPass)g.depthMask(false);
  if(s.bioTrails>0&&s.pTrailLength>0&&s.pTrailCount>0){
   o.u(p,'uBioOpacity',s.bioTrails*(s._siteTrailOpacity??s.pTrailOpacity));
   o.u(p,'uEmit',0,s.pTrailLength,phase*Math.max(1,Math.round(s.pCycles||1)),1);
   g.drawArraysInstanced(g.TRIANGLES,0,72,Math.min(stream.count,Math.round(s.pTrailCount)));
  }
  if(!o.shadowPass)g.disable(g.DEPTH_TEST);
  g.bindVertexArray(null);g.blendFunc(g.ONE,o.shadowPass?g.ONE_MINUS_SRC_ALPHA:g.ONE);
 }
 dispose(){
  const o=this.o;
  if(this.atlas){
   o.pendingTargets?.delete(this.atlas.fbo);o.gl.deleteTexture(this.atlas.texture);o.gl.deleteFramebuffer(this.atlas.fbo);
  }
  o.pendingPrograms.delete(this.probe);o.gl.deleteProgram(this.probe.program);
  o.gl.deleteVertexArray(this.vao);o.pendingPrograms.delete(this.program);
  o.gl.deleteProgram(this.program.program);
 }
}

export class GrowthPass{
 constructor(owner,common){
  this.o=owner;
  const g=owner.gl;
  this.program=owner.program(vertex(common),fragment(common),['sitePose','sitePigment'],true);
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
 draw(s,phase,web,parent,deposit){
  const o=this.o,g=o.gl,p=this.program,entry=bank.get(g),mesh=entry?.useDisplayed?entry.displayed:entry?.mesh;
  if(!mesh)return;
  if(mesh!==this.mesh)this.upload(mesh);
  // A worker can finish before the new material is linked. Remember
  // which geometry was actually seen, not the last one to arrive.
  if(!entry.useDisplayed){entry.displayed=mesh;entry.displayedFamily=entry.family;}
  const roots=Math.min(Math.round(s.bioSites),parent||o.studioLayer?.webAttachment||o.studioLayer?.attachment||s.pLiving?24:Math.max(1,s.pCount));
  web.resize(s,roots);web.sample(s,phase,false);
  o.settings(p,s,phase);if(s._bioOpacity!=null)o.u(p,'uPoints',s.pSize,s.pSizeVar,s._bioOpacity,s.pSoftness);o.tex(p,'uRoots',web.texture,3);o.tex(p,'uSwarm',this.swarm,27);
  o.tex(p,'uParentSites',parent?.texture||web.texture,25);
  o.u(p,'uTransfer',parent?.count||0,parent?s.bioTransfer||0:0);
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
  // Legacy stand-alone hosts hide every free grain. Keep the attached
  // surface visible until the carrier actually has visible particles.
  const inherited=s.sceneGrains??(s.engine==='particles'&&s.grainSource==='cloud'?1:0);
  const cover=parent&&s.bioTransfer>0?Math.min(1,Math.max(0,(s._bioOpacity??s.pOpacity)*10)):1;
  const grains=inherited*(1-(s.bioTransfer||0)*(1-cover));
  if(!o.shadowPass&&bank.get(g)?.capture){
   const job=bank.get(g),capture=job.capture;
   delete job.capture;
   o.u(p,'uDotted',0);o.u(p,'uBioOpacity',1);
   const target=g.TRANSFORM_FEEDBACK_BUFFER,buffer=g.createBuffer(),n=mesh.vertices.length/8;
   try{
    if(n*roots>3000000)throw Error('Riduci il numero di radici per esportare.');
    const data=new Float32Array(n*roots*7);
    g.bindBuffer(target,buffer);const packed=new Float32Array(n*roots*8);g.bufferData(target,packed.byteLength,g.STREAM_READ);
    g.bindBufferBase(target,0,buffer);g.enable(g.RASTERIZER_DISCARD);
    g.beginTransformFeedback(g.POINTS);
    g.drawArraysInstanced(g.POINTS,0,n,roots);g.endTransformFeedback();
    g.getBufferSubData(target,0,packed);
    for(let i=0,k=0;i<packed.length;i+=8){
     data[k++]=packed[i];data[k++]=packed[i+1];data[k++]=packed[i+2];
     for(let j=4;j<8;j++)data[k++]=packed[i+j];
    }
    capture({data,mesh,roots,grains,beads:this.beads,indices:this.order,count:Math.round(s.pCount)});
   }finally{
    g.disable(g.RASTERIZER_DISCARD);g.bindBufferBase(target,0,null);g.bindBuffer(target,null);g.deleteBuffer(buffer);
   }
  }
  let sites;
  if(deposit){
   // Cover all growth species and all roots, with a bounded draw budget.
   const n=mesh.vertices.length/8,step=Math.max(1,Math.ceil(n*roots/65000));
   this.sites??=new SiteStream(g);
   if(step===1)sites=this.sites.sample(n*roots,()=>g.drawArraysInstanced(g.POINTS,0,n,roots));
   else{
    // Downsample across the entire mesh, retaining original IDs for swarm lookup.
    // Sampling cost is paid once per mesh, independent of animated root count.
    const count=Math.min(n,5400);
    if(!this.sampleVAO){this.sampleVAO=g.createVertexArray();this.sampleVBO=g.createBuffer()}
    g.bindVertexArray(this.sampleVAO);
    if(this.sampledMesh!==mesh){
     const data=new Float32Array(count*12);
     for(let i=0;i<count;i++){
      const j=Math.floor((i+.5)*n/count),offset=i*12;
      data.set(mesh.vertices.subarray(j*8,j*8+8),offset);
      data.set(mesh.normals.subarray(j*3,j*3+3),offset+8);
      data[offset+11]=j+1;
     }
     g.bindBuffer(g.ARRAY_BUFFER,this.sampleVBO);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);
     for(const [a,width,offset] of [[0,4,0],[1,4,16],[2,3,32],[3,1,44]]){
      g.enableVertexAttribArray(a);g.vertexAttribPointer(a,width,g.FLOAT,false,48,offset);
     }
     this.sampledMesh=mesh;
    }
    sites=this.sites.sample(count*roots,()=>g.drawArraysInstanced(g.POINTS,0,count,roots));
    g.bindVertexArray(this.vao);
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
  return sites;
 }
 dispose(){
  this.sites?.dispose();
  const o=this.o,g=o.gl;
  if(this.sampleVAO){g.deleteVertexArray(this.sampleVAO);g.deleteBuffer(this.sampleVBO)}
  g.deleteBuffer(this.normal);g.deleteBuffer(this.vbo);g.deleteBuffer(this.ibo);g.deleteTexture(this.texture);g.deleteTexture(this.swarm);g.deleteVertexArray(this.vao);
  o.pendingPrograms.delete(this.program);g.deleteProgram(this.program.program);
 }
}
