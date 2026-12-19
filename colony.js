import {stemProfile,botanicalAges} from './botanical-model.js?v=0ed022db8ea9';
import {rng} from './particle-model.js?v=0ed022db8ea9';
import {screen,add,deposit,diffuse,update} from './colony-kernels.js?v=0ed022db8ea9';
import {parameters} from './ultra.js?v=0ed022db8ea9';
import {sampleWarp,warpField,sharedWarpGLSL} from './optical-colony.js?v=0ed022db8ea9';
import {GROWTH_GLSL,bindGrowth} from './growth-material.js?v=0ed022db8ea9';
import {TraceLight} from './trace-light.js?v=0ed022db8ea9';

const fields=new WeakMap();
export const currentColony=g=>fields.get(g);
const physics=['axial_force','lateral_force','sensor_gain','mutation_scale','drag','strafe_power','sensor_angle','global_force_mult','sensor_distance','trail_persistence','trail_diffusion','hazard_rate'];
const limits=[[-1,1],[-1,1],[0,10],[0,1],[-1,1],[0,1],[-1,1],[0,2],[0,3],[0,1],[0,1],[0,.05]];
export const flowing=s=>!!(s.ultra?.enabled&&s.ultra.mix>0&&s.ultra.config?.rule?.length===120);
export function useField(owner,program,s){
 const f=fields.get(owner.gl);
 if(!f?.frame||!flowing(s))return;
 const d=f.frame,a=f.replay?.a||f.particles[f.index],start=f.replay?.b||f.start;
 owner.tex(program,'uColony',a[0],17);owner.tex(program,'uMotion3',a[1],18);
 owner.u(program,'uColonyGain',d.mix,d.bind,d.n,d.turn);
 owner.u(program,'uColonyLook',d.fit,d.follow,d.bend,d.tip);
 owner.u(program,'uColonyStyle',d.length,d.radius,2.15,d.power);
 owner.u(program,'uColonyReturn',d.back,d.shutter,d.stereo==='off'?0:d.stereo==='cross'?-1:1,d.mode==='curves'?1:0);
 owner.tex(program,'uColonyStart',start[0],19);owner.tex(program,'uInitialMotion',start[1],21);
 if(f.warp)owner.tex(program,'uAgentWarp',f.warp[0],23);
 f.light.bind(owner,program,d);
}
export const colonyGLSL=`
uniform highp sampler2D uColony,uMotion3,uColonyStart,uTrace,uInitialMotion;
uniform vec4 uColonyGain,uColonyLook,uColonyReturn,uColonyStyle;
uniform vec3 uTraceScale;
ivec2 organism(vec4 seed){
 int n=int(uColonyGain.z);
 int i=min(n-1,int(seed.x*float(n)));
#ifdef PRISMA_AGENT_ID
 if(colonyIndex>=0)i=colonyIndex%n;
#endif
 return ivec2(i%1024,i/1024);
}
vec3 colonyPoint(vec3 root,vec4 seed,float phase){
 ivec2 at=organism(seed);
 vec4 P=texelFetch(uColony,at,0),V=texelFetch(uMotion3,at,0);
 vec3 a=mix(P.xyz,texelFetch(uColonyStart,at,0).xyz,uColonyReturn.x);
 float age=clamp((uPhase-phase)*uColonyStyle.x,-3.,3.)+(seed.y-.5)*uColonyReturn.y;
 V.xyz=mix(V.xyz,texelFetch(uInitialMotion,at,0).xyz,uColonyReturn.x);
 a-=age*V.xyz*4.;
 a+=uColonyLook.z*sin(age*2.)*cross(V.xyz,vec3(.31,.93,.21))*4.;
 a.xz=rot(a.y*uColonyGain.w)*a.xz;
 vec3 offset=(a-vec3(0.,uColonyLook.x,0.))*(abs(uColonyLook.x)>.1?3.9:1.28);
 // The bind control contracts the displacements around each material point.
 // Retain a fraction of the original profile even at maximum displacement.
 float w=uColonyGain.x;
 if(uStudioBody.x>0.){
  offset=freeProfile(geometryProfile(offset));
  offset.xz=rot(uWarp.y*offset.y)*offset.xz;
  offset+=uWarp.x*.4*vec3(sin(offset.y*2.6),cos(offset.z*3.),sin(offset.x*3.4));
  offset+=uWarp.z*.3*sin(offset.yzx*uWarp.w);
 }
 vec3 displaced=root+offset*w*(1.-.76*uColonyGain.y)-root*w*(.985-.985*uColonyGain.y);
 if(uStudioBody.x>0.&&uGeometryEnabled.y>0.&&geometrySection(displaced)>.24*uGeometryDetail.y*seed.w)return vec3(0.,0.,-1200.);
 return displaced;
}
vec3 colonyPigment(vec3 base,vec4 r,vec3 p){
 ivec2 at=organism(r);float h=mix(texelFetch(uColony,at,0).w,texelFetch(uColonyStart,at,0).w,uColonyReturn.x);
 vec3 hue=.58+.42*cos(6.2831853*(h+vec3(0.,.66,.33)));
 vec3 dye=mix(hue,vec3(1.),uColonyLook.y);
 vec3 radiance=vec3(1.);
 if(uTraceScale.z>0.)radiance=mix(vec3(1.),.36+1.65*texture(uTrace,clamp(.5+p.xy*uTraceScale.xy,.001,.999)).rgb,uTraceScale.z);
 return base*mix(vec3(1.),dye*radiance*(uColonyStyle.z/2.15),uColonyGain.x);
}
`;
// The mesh samples a continuous lattice of trajectories, so neighbouring
// vertices share their motion (using a random agent per vertex tears sheets).
const lattice=sharedWarpGLSL+'\nvec3 colonyMesh(vec3 p){return p+colonyTransport(p).xyz;}\n';
export const filamentField=colonyGLSL.slice(0,colonyGLSL.indexOf('vec3 colonyPoint'))+lattice;
export function injectField(src,growth=false){
 if(!src.includes('vec3 positionUnconstrained(vec4 r,float phase)'))return src;
 // The random material seed is not an ID: using it as one dropped about
 // a third of the agents and reassigned all survivors when count changed.
 if(src.includes('vec4 grainSeed(sampler2D stored,int index){')){
  src=src.replace('vec4 grainSeed(sampler2D stored,int index){',
   '\n#define PRISMA_AGENT_ID\nint colonyIndex=-1;\nvec4 grainSeed(sampler2D stored,int index){colonyIndex=index;')
   .replace('vec4 sizeSeed=seed;', 'colonyIndex=index;vec4 sizeSeed=seed;')
   .replace('vec4 r=fiberSeed(seedAt(row+uBatchStart));','colonyIndex=row+uBatchStart;vec4 r=fiberSeed(seedAt(row+uBatchStart));');
 }
 return src.replace('vec3 positionUnconstrained(vec4 r,float phase)',(growth?GROWTH_GLSL:'')+colonyGLSL+lattice+'\nvec3 positionUnconstrained(vec4 r,float phase)')
 .replace('bool field=uForceCount>0||','bool field=uColonyGain.x>0.||uForceCount>0||')
 .replace('line*=vec3(uForm.xy,max(.06,uForm.z*uForm.w));',
  'line+=colonyPoint(vec3(0.),seed,uPhase);line*=vec3(uForm.xy,max(.06,uForm.z*uForm.w));')
 .replace('float age=clamp(development*','float sap=colonyTransport((aStart.xyz-vec3(0.,1.38,0.))*.8).w*uColonyGain.x*uColonyLook.y;development+=sap*.5*development*(1.-development);float age=clamp(development*')
 .replace('float organSize=vKind>1.5?uBotDimensions.z:uPetals.y;', 'float organSize=(vKind>1.5?uBotDimensions.z:uPetals.y)*(1.+sap*.6);')
 .replace('vec3 p=root+basis*local;', 'vec3 p=root+basis*local;vec4 transport=colonyTransport((p-center)/max(.001,uFrame.x));p+=uFrame.x*transport.xyz*mix(1.,smoothstep(0.,.26,h),bindingGain);visible*=1.+.42*transport.w*uColonyGain.x*uColonyLook.y;')
 .replace('vec3 plantField(vec3 point){','vec3 plantField(vec3 point){point=colonyMesh(point);')
 .replace('vec3 delta=(target-local)*size','vec3 delta=(colonyMesh(target)-local)*size')
 .replace('vec3 p=anchors[0],origin=', 'vec3 p=colonyMesh(anchors[0]),origin=')
 .replace('if(anchor.z< -100.)return anchor;','if(anchor.z< -100.)return anchor;anchor=colonyPoint(anchor,r,phase);if(anchor.z< -100.)return anchor;')
 .replace('p=rollGrainSheet(rollReturnFlow(p,phase,','p=colonyPoint(p,r,phase);p=rollGrainSheet(rollReturnFlow(p,phase,')
 .replace('base*=mix(1.,.2+wave*4.,uLife.z);','base*=mix(1.,.2+wave*4.,uLife.z);base=colonyPigment(base,r,p);'+(growth?
  'if(uGrowthShape.x>0.){vec4 tissue=organicGrowth(p);float slope=dot(normalize(tissue.yzw+vec3(.00001)),normalize(vec3(.4,.6,.7)));float relief=uGrowthShape.z*slope*min(1.,length(tissue.yzw));base*=max(.05,1.+uGrowthShape.x*((tissue.x-.5)*uGrowthLook.x*1.6+relief*(1.-.7*uGrowthLook.z)-uGrowthLook.z*tissue.x*.35));}':''))
 .replace('float trueSize=grainDiameter(sizeSeed,index,p)*uResolution.y/1080.;','float trueSize=grainDiameter(sizeSeed,index,p)*uResolution.y/1080.*mix(1.,uColonyStyle.y/2.8*texelFetch(uMotion3,organism(seed),0).w,uColonyGain.x);');
}
function compile(g,v,f){
 const p=g.createProgram();
 for(const [type,src] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
  const a=g.createShader(type);g.shaderSource(a,src);g.compileShader(a);g.attachShader(p,a);g.deleteShader(a);
 }
 g.linkProgram(p);
 const check=()=>{if(!g.getProgramParameter(p,g.LINK_STATUS)){
  const msg=g.getAttachedShaders(p).map(s=>g.getShaderInfoLog(s)).join(' ')+g.getProgramInfoLog(p);
  g.deleteProgram(p);throw Error(msg);
 }};
 const loc=new Map();
 return {p,check,at:k=>{if(!loc.has(k))loc.set(k,g.getUniformLocation(p,k));return loc.get(k)}};
}
export class Colony{
 constructor(renderer){
  const g=this.g=renderer.gl;this.canvas=renderer.canvas;
  if(!g.getExtension('EXT_color_buffer_float'))throw Error('Le scie richiedono texture in virgola mobile.');
  this.light=new TraceLight(g);this.empty=g.createVertexArray();
  this.programs=[compile(g,screen,update),compile(g,deposit,add),compile(g,screen,diffuse)];
  // Include the displacement pass in parallel preparation. Checking LINK_STATUS
  // on its first live use can otherwise wait for all queued work on ANGLE.
  this.warpProgram=compile(g,screen,sampleWarp);
  this.parallel=g.getExtension('KHR_parallel_shader_compile');g.flush();
  fields.set(g,this);
 }
 ready(){
  if(this.compiled)return true;
  if(this.parallel&&[...this.programs,this.warpProgram].some(({p})=>!this.g.getProgramParameter(p,this.parallel.COMPLETION_STATUS_KHR)))return false;
  for(const prog of this.programs)prog.check();
  this.warpProgram.check();
  return this.compiled=true;
 }
 async prepare(o){
  while(!this.ready()){
   if(this.g.isContextLost()||o.cancelled?.())return false;
   await new Promise(resolve=>setTimeout(resolve,5));
  }
  return true;
 }
 release(){
  const g=this.g;
  for(const a of this.buffers||[]){g.deleteFramebuffer(a.fb);for(const t of a)g.deleteTexture(t)}
  this.warp=null;
  if(this.fence){g.deleteSync(this.fence);this.fence=null;}
  this.buffers=[];this.key=null;this.history=[];this.replay=null;
 }
 activate(){fields.set(this.g,this);}
 dispose(){
  this.release();this.light.dispose();this.g.deleteVertexArray(this.empty);
  if(this.warpProgram)this.g.deleteProgram(this.warpProgram.p);
  for(const {p} of this.programs)this.g.deleteProgram(p);
  if(fields.get(this.g)===this)fields.delete(this.g);
 }
 target(w,h,n=1,precision=this.g.RGBA16F){
  const g=this.g,a=[];a.fb=g.createFramebuffer();this.buffers.push(a);
  g.bindFramebuffer(g.FRAMEBUFFER,a.fb);
  for(let i=0;i<n;i++){
   const t=g.createTexture();a.push(t);g.bindTexture(g.TEXTURE_2D,t);
   g.texStorage2D(g.TEXTURE_2D,1,precision,w,h);
   for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,precision===g.RGBA16F?g.LINEAR:g.NEAREST);
   for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,t,0);
  }
  g.drawBuffers(a.map((_,i)=>g.COLOR_ATTACHMENT0+i));
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Memoria insufficiente per le scie 3D');
  return a;
 }
 configure(d){
  const g=this.g,config=d.config,settings=[],sweeps=[];
  for(const [i,key] of physics.entries()){
   const name=key.toUpperCase();
   settings.push(config.physics[key],...limits[i]);
   for(const axis of ['x','y','cohort'])sweeps.push(config.parameter_sweeps_enabled?config.sweeps?.[axis]?.[name]||0:0);
   sweeps.push(config.jitters?.[name]||0);
  }
  const c=config.settings,forces=d.forcePoints||[];
  for(const {p,at} of this.programs){
   g.useProgram(p);
   for(const [name,v] of Object.entries({res:d.res,count:d.n,xyz:0,speed:1,field:2,forceCount:forces.length}))g.uniform1i(at(name),v);
   g.uniform3fv(at('settings'),settings);g.uniform4fv(at('sweeps'),sweeps);
   g.uniform4fv(at('uRule'),config.rule);
   g.uniform1f(at('cohorts'),Math.max(1,c.num_cohorts));g.uniform1f(at('ruleSeed'),c.rule_seed);
   g.uniform1f(at('randomSeed'),(d.seed%65536)*.618);
   if(at('uSpine')!=null){
    const s=this.environment;
    if(this.lastBotSeed!==s.seed||!this.spine){
     this.spine=stemProfile(rng(s.seed)).trunk.flat();this.lastBotSeed=s.seed;
    }
    g.uniform3fv(at('uSpine'),this.spine);
    g.uniform4fv(at('uAges'),botanicalAges(s));
    g.uniform4f(at('uGarden'),s.botStemLength??1,s.botSpread??.55,s.botFlowerSize??1,s.stemBend||0);
    g.uniform4f(at('uFlows'),s.structWeave||0,s.structWeaveGrowth||0,s.structWeaveCup||0,s.pVolumeContinuity||0);
    g.uniform4f(at('uMotionField'),d.follow,s.pVolumeTurbulence??.5,s.pVolumeDensity??1,s.pVolumeViscosity||0);
   }
   g.uniform1f(at('uBaseForm'),d.baseForm);
   for(const k of ['envelope','sculpt','boundary'])g.uniform4fv(at(k),d[k]);
   g.uniform4f(at('birth'),c.initial_conditions,c.init_spacing,c.boundary_conditions,0);
   g.uniform4f(at('env'),c.gravity_force,c.gravity_strafe,0,0);
   g.uniform4f(at('flags'),+!!c.disable_symmetry,+!!config.appearance.color_by_cohort,+!!d.dish,0);
   g.uniform2f(at('colour'),config.appearance.hue_sensitivity??1,c.hide_threshold||0);
   forces.forEach((v,i)=>{
    g.uniform4f(at('forcePt['+i+']'),v.x,v.y,v.z||0,v.radius||1);
    g.uniform4f(at('strength['+i+']'),(v.mode==='repel'?-1:1)*v.strength,v.swirl||0,0,0);
   });
  }
 }
 savePair(target,source,rows=this.rows){
  const g=this.g;
  g.bindFramebuffer(g.READ_FRAMEBUFFER,source.fb);g.activeTexture(g.TEXTURE3);
  for(let i=0;i<2;i++){
   g.readBuffer(g.COLOR_ATTACHMENT0+i);g.bindTexture(g.TEXTURE_2D,target[i]);g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,1024,rows);
  }
  g.readBuffer(g.COLOR_ATTACHMENT0);
 }
 advance(){
  const g=this.g,[update,deposit,blur]=this.programs;
  const front=this.particles[this.index],back=this.particles[this.index^1];
  const tex=(unit,t)=>{g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t)};
  const apply=(prog,out)=>{g.bindFramebuffer(g.FRAMEBUFFER,out.fb);g.useProgram(prog.p);g.uniform1i(prog.at('stepNo'),this.step)};
  tex(0,front[0]);tex(1,front[1]);tex(2,this.volume[0]);
  apply(update,back);g.uniform1i(update.at('initialized'),this.initialized);g.viewport(0,0,1024,this.rows);g.drawArrays(g.TRIANGLES,0,3);
  if(this.step>this.warm&&this.initialized<this.count){
   // Append only the new IDs to the return snapshot, including partial rows.
   const row=this.initialized>>10,col=this.initialized&1023;
   g.bindFramebuffer(g.READ_FRAMEBUFFER,back.fb);g.activeTexture(g.TEXTURE3);
   for(let i=0;i<2;i++){
    g.readBuffer(g.COLOR_ATTACHMENT0+i);g.bindTexture(g.TEXTURE_2D,this.start[i]);
    if(col)g.copyTexSubImage2D(g.TEXTURE_2D,0,col,row,col,row,1024-col,1);
    const y=row+(col?1:0);
    if(this.rows>y)g.copyTexSubImage2D(g.TEXTURE_2D,0,0,y,0,y,1024,this.rows-y);
   }
   g.readBuffer(g.COLOR_ATTACHMENT0);
  }
  this.initialized=this.count;
  if(this.step>0){
   g.viewport(0,0,this.res*16,this.res*this.res/16);
   tex(0,back[0]);tex(1,back[1]);tex(2,null);
   apply(deposit,this.volume);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);
   g.drawArrays(g.POINTS,0,this.count);g.disable(g.BLEND);
   tex(2,this.volume[0]);apply(blur,this.other);g.drawArrays(g.TRIANGLES,0,3);
   const v=this.volume;this.volume=this.other;this.other=v;
  }
  this.index^=1;
  if(this.step===this.warm){
   this.savePair(this.start,back);
  }else if(this.stride&&this.step>this.warm&&(this.step-this.warm)%this.stride===0&&this.saved<this.cap){
   const pair=this.history[this.saved++]??=this.target(1024,this.capacity,2,g.RGBA32F);
   this.savePair(pair,back);
  }
  this.step++;
 }
 event(msg){window.dispatchEvent(new CustomEvent('prisma-ultra-frame',{detail:{msg,pass:this}}))}
 pick([x,y]){
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{if(this.picker===read)this.picker=null;reject(Error('Inquadra la scena e riprova il prelievo.'))},15000);
   const read=data=>{
    clearTimeout(timer);
    let at=-1,score=.12**2;
    for(let i=0;i<data.length;i+=8){
     const dist=(data[i]-x)**2+(data[i+1]-y)**2+Math.abs(data[i+2])*1.e-5;
     if(dist<score){at=i;score=dist}
    }
    if(at<0){reject(Error('Seleziona un punto sulla geometria.'));return}
    const {config:c,n}=this.frame;
    const groups=Math.max(1,c.settings.num_cohorts),group=Math.floor(groups*data[at+3]/n);
    const pos=[.5+data[at+4]*.5,.5+data[at+5]*.5,group/groups];
    const axes=['x','y','cohort'].map(axis=>c.parameter_sweeps_enabled?Math.sign(c.sweeps?.[axis]?.MUTATION_SCALE||0):0);
    const weight=axes.reduce((a,b)=>a+Math.abs(b),0);
    const amount=weight?.5+axes.reduce((v,k,i)=>v+(pos[i]-.5)*k,0)/weight:c.physics.mutation_scale;
    resolve(cohortRule(c,group,amount));
   };
   this.picker=read;this.event('Lettura della particella');
  })
 }
 async drain(o){
  const g=this.g,sync=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);g.flush();
  if(!sync)return false;
  try{
   while(!g.isContextLost()&&!o.cancelled?.()){
    const result=g.clientWaitSync(sync,0,0);
    if(result!==g.TIMEOUT_EXPIRED)return result!==g.WAIT_FAILED;
    await new Promise(resolve=>setTimeout(resolve,2));
   }
   return false;
  }finally{g.deleteSync(sync)}
 }
 warpTexture(){return warpField(this,compile,screen);}
 run(s,t,offline=false){
  const g=this.g,d=parameters(s,t);
  this.frame=d;
  const liveCount=!offline&&d.freeze==null&&d.loop!=='swing';
  // A paused edit changes the trajectory too. Recompute the same tick instead
  // of reusing a stale simulation or advancing time to fake a response.
  const key=[liveCount?'live':d.n,d.res,d.seed,d.warm,d.name,d.config.rule.join(','),d.loop,d.loop==='swing'?d.span:0,
   d.freeze!=null?JSON.stringify([d.config,d.forcePoints,d.dish,d.envelope,d.sculpt,d.boundary,d.baseForm]):''].join('/');
  if(this.fence){
   const status=g.clientWaitSync(this.fence,0,0);
   if(!offline&&status===g.TIMEOUT_EXPIRED&&key===this.key&&d.n===this.count){
    this.pending=true;return;
   }
   g.deleteSync(this.fence);this.fence=null;
  }
  g.bindVertexArray(this.empty);g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);
  g.colorMask(true,true,true,true);g.blendEquation(g.FUNC_ADD);g.activeTexture(g.TEXTURE0);
  // Grow particle storage in bins. Changing only the active count must
  // never recreate a pair of 256 cubed trail atlases on each slider event.
  const rows=Math.ceil(d.n/1024);
  if(this.res!==d.res||!this.buffers?.length)this.release();
  // A slow modulation around a bin boundary must not allocate and free
  // hundreds of MiB on every beat. Shrink only after sustained under-use.
  const small=rows*4<this.capacity&&this.capacity>128;
  if(!small)this.smallSince=null;
  else this.smallSince??=performance.now();
  if(!this.buffers.length||rows>this.capacity||small&&(!liveCount||performance.now()-this.smallSince>3000)){
   this.smallSince=null;
   const keep=new Set(this.buffers.length?[this.volume,this.other,...(this.warp?[this.warp]:[])]:[]);
   const resume=liveCount&&key===this.key&&this.step>0;
   const prev=resume?[this.particles[this.index],this.start]:[];
   for(const a of this.buffers)if(!keep.has(a)&&!prev.includes(a)){
    g.deleteFramebuffer(a.fb);for(const t of a)g.deleteTexture(t);
   }
   this.buffers=[...keep];this.history=[];this.replay=null;this.key=null;
   this.capacity=Math.max(16,2**Math.ceil(Math.log2(rows)));this.rows=this.capacity;
   this.particles=[0,1].map(()=>this.target(1024,this.rows,2,g.RGBA32F));
   this.start=this.target(1024,this.rows,2,g.RGBA32F);
   if(resume){
    const h=Math.min(rows,Math.ceil(this.count/1024));
    this.savePair(this.particles[this.index],prev[0],h);
    this.savePair(this.start,prev[1],h);
    for(const a of prev){g.deleteFramebuffer(a.fb);for(const t of a)g.deleteTexture(t)}
    this.key=key;
   }
   if(!keep.size){
    this.volume=this.target(16*d.res,d.res*d.res/16);this.other=this.target(16*d.res,d.res*d.res/16);
   }
   this.res=d.res;
  }
  this.initialized=Math.min(this.initialized||0,d.n);
  this.count=d.n;this.rows=rows;
  // Scrubbing backwards by replaying every simulation step stalls long
  // shots. Keep at most 128 MiB of states and interpolate their positions.
  const backwards=d.reverse&&this.key===key&&this.step>this.warm&&(!offline||this.offline);
  const reset=key!==this.key||offline&&!this.offline||!d.reverse&&this.replay||!backwards&&d.tick<this.previous&&d.loop!=='live';
  this.replay=null;
  if(backwards){
   const i=Math.min(this.saved,Math.floor(d.tick/this.stride)),lo=i*this.stride,hi=i===this.saved?this.step-this.warm-1:lo+this.stride;
   this.replay={a:i?this.history[i-1]:this.start,b:i===this.saved?this.particles[this.index]:this.history[i]};
   d.back=Math.min(1,Math.max(0,(d.tick-lo)/Math.max(1,hi-lo)));
   this.previous=this.tick=d.tick;this.pending=false;
   g.bindVertexArray(null);this.canvas.dataset.ultraTick=String(d.tick);
   return this.light.update(this,d,offline);
  }
  if(reset){
   this.cap=Math.min(120,Math.floor(134217728/(this.capacity*1024*32)));
   this.saved=0;this.stride=d.loop==='swing'?Math.max(1,Math.ceil(d.span/(this.cap+1))):0;
   this.key=key;this.initialized=0;this.step=0;this.index=0;this.warm=d.warm;
   for(const a of [this.volume,this.other,this.start,...this.particles]){
    g.bindFramebuffer(g.FRAMEBUFFER,a.fb);
    for(let i=0;i<a.length;i++)g.clearBufferfv(g.COLOR,i,new Float32Array(4));
   }
  }
  this.offline=offline;
  const maxSteps=offline?(d.res===256||d.n>1e6?6:24):Math.max(1,Math.min(4,Math.floor(1200000/d.n),d.res===256?1:4));
  let target=d.warm+d.tick+1;
  if(d.loop==='live'&&!reset&&!offline)target=this.step+Math.max(0,d.tick<this.previous?1:d.tick-this.previous);
  if(this.initialized<d.n)target=Math.max(target,this.step+1);
  this.previous=d.tick;
  const end=Math.min(target,this.step+maxSteps);
  if(this.step<end){
   this.environment=s;this.configure(d);this.environment=null;g.useProgram(this.programs[0].p);bindGrowth(g,this.programs[0].p,s,t,4);
   while(this.step<end)this.advance();
   if(!offline){this.fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);g.flush();}
  }
  this.tick=Math.max(0,this.step-this.warm-1);this.pending=this.step<target;
  if(this.step<=this.warm)d.back=0;
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindVertexArray(null);g.activeTexture(g.TEXTURE0);
  this.canvas.dataset.ultraTick=String(this.step);
  if(!offline&&this.pending&&d.freeze!=null)this.event("Preparazione del fotogramma");
  if(!offline&&!d.rtx&&(this.lastMsg==null||performance.now()-this.lastMsg>380)){
   this.lastMsg=performance.now();
   this.event('Prisma · '+d.n.toLocaleString('it-IT')+' particelle · passo '+this.step+(this.pending?' · in evoluzione':''));
  }
  return this.light.update(this,d,offline);
 }
}

// Same floating-point hash and coefficient layout as the update kernel.
function cohortRule(c,group,m){
 const packed=new Float32Array(1),bits=new Uint32Array(packed.buffer);
 const u=x=>{packed[0]=x;return bits[0]};
 function pcg(x){
  const v=(Math.imul(x,747796405)+2891336453)>>>0,w=Math.imul((v>>>((v>>>28)+4))^v,277803737);
  return ((w>>>22)^w)>>>0;
 }
 const f=Math.fround,h=(x,y)=>f(pcg(u(x)^pcg(u(y)))/4294967296);
 const a=Array.from(c.rule,f),sum=(i,j,k)=>f(f(a[i]+a[j])+a[k]);
 const seed=f(f(h(sum(48,89,14),sum(49,88,15))+group)+f(c.settings.rule_seed));
 for(let j=0;j<10;j++){
  const i=j*12,x=f(f(seed-j)-.5),y=j-.5;
  for(let k=0;k<4;k++)a[i+k]*=1+m*.5*(h(seed,j)-.5);
  for(let k=8;k<10;k++)a[i+k]*=1+m*.5*(h(seed+300,j)-.5);
  [h(x,y),h(5-x,5-y),h(y-100,x-100),h(25-y,25-x),h(seed+100,j),h(seed+200,j)].forEach((v,k)=>a[i+(k<4?4:6)+k]+=m*(2*v-1));
 }
 return a;
}
