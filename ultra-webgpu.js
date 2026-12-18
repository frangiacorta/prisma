// Portable preview. Fourier basis adapted from Fluoddity3D, Jesse Gelders (legion/LICENSE).
// The browser uses compact signed integer deposits. OptiX and the half-float
// reference solver remain on the Legion. Pipelines are shared by all canvases.
const shader=`
struct Particle { p:vec4f, v:vec4f }
struct Params { a:array<vec4f,40> }
@group(0) @binding(0) var<uniform> u:Params;
@group(0) @binding(1) var<storage,read_write> particles:array<Particle>;
@group(0) @binding(2) var<storage,read_write> field:array<atomic<i32>>;
@group(0) @binding(3) var<storage,read> src:array<vec4f>;
@group(0) @binding(4) var<storage,read> roots:array<vec4f>;
fn hash(k:u32)->f32{
 var x=k*747796405u+2891336453u;
 x=((x>>((x>>28u)+4u))^x)*277803737u;
 return f32((x>>22u)^x)/4294967296.;
}
fn cell(p:vec3f)->u32{
 let n=u32(u.a[0].y);
 let q=vec3u(clamp((p*.5+.5)*f32(n),vec3f(0),vec3f(f32(n-1u))));
 return (q.x+n*(q.y+q.z*n))*4u;
}
fn sense(p:vec3f)->vec3f{
 let i=cell(p);
 return vec3f(f32(atomicLoad(&field[i])),f32(atomicLoad(&field[i+1])),f32(atomicLoad(&field[i+2])))/4096.;
}
@compute @workgroup_size(128) fn advance(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=arrayLength(&particles)){return;}
 var b=particles[i];let k=i+u32(u.a[0].w)*13u;
 let r=vec3f(hash(k),hash(k+17291u),hash(k+91822u))*2.-1.;
 let root=roots[i%arrayLength(&roots)].xyz;
 let start=mix(r*.64,root,u.a[4].x);
 if(u.a[0].z==0. || hash(k+u32(u.a[0].z))<u.a[3].z){
 b.p=vec4f(start,hash(k+31));b.v=vec4f(r*.002,1.);}
 let p=b.p.xyz;let f=normalize(b.v.xyz+vec3f(.000001));let side=normalize(cross(f,r.yzx)+vec3f(.00001));
 let l=sense(p+(f+side*u.a[1].y)*u.a[1].z*.03)*u.a[1].x;
 let h=sense(p+(f-side*u.a[1].y)*u.a[1].z*.03)*u.a[1].x;
 var sum=vec4f(0);
 for(var j=0u;j<10u;j++){
 let a=u.a[10u+3u*j];let w=u.a[11u+3u*j];let ex=u.a[12u+3u*j];
 let phase=dot(vec4f(l.xy,h.xy),a)+dot(vec2f(l.z,h.z),ex.xy);
 let o=f32(j)*1.2566+w.w*3.14159+u.a[3].w*r.x;
 sum+=w*vec4f(sin(phase+o),cos(phase+o*.7),sin(phase*2.+o*1.3),cos(phase*2.+o*.5));}
 let acc=f*(sum.x+u.a[2].x)+side*(sum.y+u.a[2].y)+cross(f,side)*sum.z;
 var vel=b.v.xyz*(1.-u.a[1].w*.25)+acc*.0008*u.a[2].z+(root-p)*u.a[4].x*.002;
 vel.y-=u.a[2].w*.0002;
 let q=p+clamp(vel,vec3f(-.025),vec3f(.025))+side*sum.w*u.a[3].y*.002;
 var pos=q;
 if(any(abs(q)>vec3f(1))){
 if(u.a[4].z==2.){pos=fract(q*.5+.5)*2.-1.;}
 else if(u.a[4].z==1.){pos=start;}else{vel=select(vel,-vel,abs(q)>vec3f(1));pos=clamp(q,vec3f(-1),vec3f(1));}}
 b.p=vec4f(mix(pos,start,u.a[4].y),fract(.5+b.p.w*.5+sum.w*.12));
 b.v=vec4f(vel,1);particles[i]=b;
}
@compute @workgroup_size(128) fn deposit(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=arrayLength(&particles)){return;}
 let b=particles[id.x];let c=cell(b.p.xyz);let v=vec3i(normalize(b.v.xyz+vec3f(1e-7))*512.);
 atomicAdd(&field[c],v.x);atomicAdd(&field[c+1],v.y);atomicAdd(&field[c+2],v.z);
}
@compute @workgroup_size(256) fn decay(@builtin(global_invocation_id) id:vec3u){
 let i=(id.x+id.y*65536u)*4u;if(i>=arrayLength(&field)){return;}
 for(var j=0u;j<3u;j++){atomicStore(&field[i+j],i32(f32(atomicLoad(&field[i+j]))*u.a[3].x));}
}
struct Out { @builtin(position) pos:vec4f,@location(0) color:vec4f,@location(1) uv:vec2f }
@vertex fn vertex(@builtin(vertex_index) i:u32,@builtin(instance_index) index:u32)->Out{
 let b=src[2*index];let a=u.a[5];let t=u.a[6];let s=u.a[7];
 var v=b.xyz-s.xyz;v=vec3f(dot(v,vec3f(a.y,0,-a.x)),v.y,dot(v,vec3f(a.x,0,a.y)));
 v=vec3f(v.x,dot(v.yz,a.wz),dot(v.yz,vec2f(-a.z,a.w)));
 let z=t.z-v.z;let uv=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(1,1),vec2f(-1,-1),vec2f(1,1),vec2f(-1,1))[i];
 let r=max(.8,t.w*t.y*.002);
 let loc=v.xy*2.6*vec2f(t.y/t.x,1)+uv*r*2./t.xy;
 let rgb=.52+.48*cos(6.283*(b.w+vec3f(.0,.66,.33)));
 return Out(vec4f(loc,.01,z),vec4f(rgb*s.w*.23,1),uv);}
@fragment fn frag(in:Out)->@location(0) vec4f{return in.color*exp(-3.*dot(in.uv,in.uv));}
`;
let shared;
async function setup(){
 const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
 if(!adapter)throw Error('WebGPU non disponibile in questo browser.');
 const device=await adapter.requestDevice();
 device.lost.then(()=>{shared=null});
 const module=device.createShaderModule({code:shader});
 const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
 if(errors.length)throw Error(errors.map(e=>e.lineNum+' '+e.message).join('\n'));
 const format=navigator.gpu.getPreferredCanvasFormat();
 const [move,deposit,decay,draw]=await Promise.all([...['advance','deposit','decay'].map(entryPoint=>device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint}})),
 device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},fragment:{module,entryPoint:'frag',targets:[{format,blend:{color:{srcFactor:'one',dstFactor:'one'},alpha:{}}}]}})]);
 return {device,format,move,deposit,decay,draw};
}
export class Colony{
 async render(d){
  const sys=await(shared??=setup().catch(e=>{shared=null;throw e}));
  const {device,format,move,deposit,decay,draw}=sys;
  const n=d.n,res=d.res;
  if(![128,256].includes(res)||res**3*16>device.limits.maxStorageBufferBindingSize||n>4e6)throw Error('Riduci il volume delle scie a 128³.');
  const key=[d.seed,n,res,d.offline].join('/');
  if(this.key!==key||this.sys!==sys||d.tick+1+d.warm<this.tick){
   this.dispose();this.sys=sys;this.key=key;this.tick=0;
   const buf=(size,usage=GPUBufferUsage.STORAGE)=>device.createBuffer({size,usage:usage|GPUBufferUsage.COPY_DST});
   const [u,p,f,r]=this.buffers=[buf(640,GPUBufferUsage.UNIFORM),buf(n*32),buf(res**3*16),buf(8192*16)];
   const bind=(pipeline,arr)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:arr.map((buffer,binding)=>buffer&&{binding,resource:{buffer}}).filter(Boolean)});
   this.groups=[bind(move,[u,p,f,null,r]),bind(deposit,[u,p,f]),bind(decay,[u,null,f]),bind(draw,[u,null,null,p])];
   this.canvas=new OffscreenCanvas(d.w,d.h);this.ctx=this.canvas.getContext('webgpu');this.ctx.configure({device,format});
  }
  const {canvas,ctx,groups,buffers}=this;
  if(canvas.width!==d.w||canvas.height!==d.h){canvas.width=d.w;canvas.height=d.h}
  const a=new Float32Array(160),p=d.config.physics,t=d.yaw*Math.PI/180,k=d.pitch*Math.PI/180;
  a.set([n,res,this.tick,d.seed,p.sensor_gain,p.sensor_angle,p.sensor_distance,p.drag,p.axial_force,p.lateral_force,p.global_force_mult,d.config.settings.gravity_force,p.trail_persistence,p.strafe_power,p.hazard_rate,p.mutation_scale,d.bind,d.back,d.config.settings.boundary_conditions,0,Math.sin(t),Math.cos(t),Math.sin(k),Math.cos(k),d.w,d.h,d.dist,d.radius,d.x,d.y,d.z,d.gain]);
  a.set(d.config.rule,40);
  if(d.anchors)device.queue.writeBuffer(buffers[3],0,new Float32Array(d.anchors));
  const steps=Math.min(d.offline?2400:(this.tick?8:120),Math.max(0,d.tick+d.warm+1-this.tick));
  for(let i=0;i<steps;i++){
   a[2]=this.tick++;device.queue.writeBuffer(buffers[0],0,a);
   const encoder=device.createCommandEncoder();
   for(const [index,pipe] of [move,deposit,decay].entries()){
    const pass=encoder.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,groups[index]);
    if(index===2)pass.dispatchWorkgroups(256,res**3/65536);else pass.dispatchWorkgroups(Math.ceil(n/128));
    pass.end();
   }
   device.queue.submit([encoder.finish()]);
  }
  device.queue.writeBuffer(buffers[0],0,a);
  const enc=device.createCommandEncoder(),pass=enc.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',clearValue:[0,0,0,1],storeOp:'store'}]});
  pass.setPipeline(draw);pass.setBindGroup(0,groups[3]);pass.draw(6,n);pass.end();device.queue.submit([enc.finish()]);
  return createImageBitmap(canvas);
 }
 dispose(){this.buffers?.forEach(b=>b.destroy());this.ctx?.unconfigure();this.key=null}
}
