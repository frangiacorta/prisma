// Cost of moving just the diffusion operator to WebGPU. No live frame reads.
import {chromium} from 'playwright';
import http from 'node:http';
const server=http.createServer((_,res)=>res.end('probe'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu']});
try {
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 console.log(JSON.stringify(await page.evaluate(async()=>{
  const a=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
  if(!a)throw Error('WebGPU assente');
  const bytes=Math.min(a.limits.maxStorageBufferBindingSize,a.limits.maxBufferSize,256**3*16);
  const d=await a.requestDevice({requiredLimits:{maxStorageBufferBindingSize:bytes,maxBufferSize:bytes}});
  const t=performance.now();
  const module=d.createShaderModule({code:`
   struct Settings { n:u32, k:f32, decay:f32, unused:f32 }
   @group(0) @binding(0) var<uniform> u:Settings;
   @group(0) @binding(1) var<storage,read> cells:array<vec4f>;
   @group(0) @binding(2) var<storage,read_write> next:array<vec4f>;
   fn idx(q:vec3u)->u32{let p=q&vec3u(u.n-1u);return p.x+u.n*(p.y+p.z*u.n);}
   @compute @workgroup_size(8,8,4)
   fn main(@builtin(global_invocation_id) p:vec3u){
    let x=vec3u(1,0,0);let y=x.zxy;let z=x.yzx;
    let v=(cells[idx(p)]*u.k+cells[idx(p+x)]+cells[idx(p-x)]+cells[idx(p+y)]+cells[idx(p-y)]+cells[idx(p+z)]+cells[idx(p-z)])/(6.+u.k);
    next[idx(p)]=clamp(v,vec4f(-100.),vec4f(100.))*u.decay;
   }`});
  const pipe=await d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}}),rows=[],compile=performance.now()-t;
  for(const n of [128,256]){
   const size=n**3*16;if(size>bytes)continue;
   const C=GPUBufferUsage,b=(size,usage)=>d.createBuffer({size,usage});
   const u=b(16,C.UNIFORM|C.COPY_DST),data=b(size,C.STORAGE|C.COPY_DST),out=b(size,C.STORAGE|C.COPY_SRC),read=b(size,C.COPY_DST|C.MAP_READ);
   const p=new Float32Array([0,4/(5**.25-1),.98,0]);new Uint32Array(p.buffer)[0]=n;
   d.queue.writeBuffer(u,0,p);d.queue.writeBuffer(data,0,new Float32Array([1,0,0,1]));
   const group=d.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[u,data,out].map((buffer,binding)=>({binding,resource:{buffer}}))});
   const run=async(count,copy)=>{
    const start=performance.now(),enc=d.createCommandEncoder();
    const pass=enc.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,group);
    for(let i=0;i<count;i++)pass.dispatchWorkgroups(n/8,n/8,n/4);
    pass.end();if(copy)enc.copyBufferToBuffer(out,0,read,0,size);
    d.queue.submit([enc.finish()]);await d.queue.onSubmittedWorkDone();
    if(copy){await read.mapAsync(GPUMapMode.READ);const a=new Float32Array(read.getMappedRange());
     if(Math.abs(a[0]-p[1]*.98/(6+p[1]))>1e-5||Math.abs(a[4]-.98/(6+p[1]))>1e-5)throw Error('Diffusione errata');read.unmap()}
    return (performance.now()-start)/count;
   };
   const first=await run(1,false),resident=await run(16,false),readback=await run(1,true);
   rows.push({n,first,resident,readback});for(const buffer of [u,data,out,read])buffer.destroy();
  }
  d.destroy();return {vendor:a.info.vendor,compile,rows};
 })));
}finally{await browser.close();server.close()}
