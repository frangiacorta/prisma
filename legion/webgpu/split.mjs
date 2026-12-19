import fs from 'node:fs';import http from 'node:http';import {chromium} from 'playwright';
const {slots,count}=JSON.parse(fs.readFileSync('slots.json'));
const width=+(process.argv[2]||1920),height=width*9/16;
let code=fs.readFileSync('hit.wgsl','utf8').replace(/@group\(1\).*?\nvar .*?;\n/g,'');
if(width!==1920)throw Error('This comparison requires the full resolution capture');
let input=[];
for(let i=0;i<3;i++){let d=JSON.parse(fs.readFileSync('../rec231/state'+i+'.frag')),a=new Float32Array(count*4);d.uResolution=[width,height];for(let [k,v] of Object.entries(d)){let s=slots[k]; if(!s){if(!k.startsWith('uHit'))throw Error(k);continue}
if(s.n*s.dim<v.length)throw Error(k+' '+s.n+' '+s.dim+' '+v.length);
for(let j=0;j<v.length;j++)a[s.offset*4+Math.floor(j/s.dim)*4+j%s.dim]=v[j]}
input.push(Array.from(a))}
const server=http.createServer((req,res)=>{if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<body>');return}if(/^\/depth[012]$/.test(req.url))res.end(fs.readFileSync('../rec231'+req.url+'.rgba'));else res.end()});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu']});
try{const p=await b.newPage();p.on('console',e=>console.log(e.text().slice(0,600)));await p.goto('http://127.0.0.1:'+server.address().port);
let stats=await p.evaluate(async ({code,input,width,height,slots,limits})=>{
let t=()=>performance.now(),a=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
let gpu=a.info;console.log(gpu.vendor,gpu.architecture,gpu.description);
let device=await a.requestDevice({requiredFeatures:['timestamp-query']});device.lost.then(e=>console.log('lost',e.message));
device.onuncapturederror=e=>console.log('ERROR',e.error.message);
let start=t(),m=device.createShaderModule({code});let msgs=(await m.getCompilationInfo()).messages.filter(m=>m.type==='error');if(msgs.length)throw Error(msgs.slice(0,2).map(m=>m.message+' '+m.lineNum).join());
let pipe=await device.createComputePipelineAsync({layout:'auto',compute:{module:m,entryPoint:'main'}}),comp=t()-start;console.log('compiled',comp);
const Q=GPUBufferUsage,n=width*height,buf=(size,usage)=>device.createBuffer({size,usage}),ins=buf(input[0].length*4,Q.UNIFORM|Q.COPY_DST),out=buf(n*64,Q.STORAGE|Q.COPY_SRC),data=buf(n*64,Q.COPY_DST|Q.MAP_READ),stamp=buf(16,Q.QUERY_RESOLVE|Q.COPY_SRC),read=buf(16,Q.COPY_DST|Q.MAP_READ),querySet=device.createQuerySet({type:'timestamp',count:2});
const q=[0,1].map(()=>buf((n+4)*4,Q.STORAGE|Q.INDIRECT|Q.COPY_DST));const bufs=limits.map(()=>buf(input[0].length*4,Q.UNIFORM|Q.COPY_DST));
const bg=limits.map((_,j)=>device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[bufs[j],out,q[j%2],q[1-j%2]].map((buffer,binding)=>({binding,resource:{buffer}}))}));
let frames=[];
for(let f=0;f<6;f++){
 // Read back only the first three frames. The timestamp pair wraps compute alone.
let id=f%3;device.queue.writeBuffer(q[0],0,new Uint32Array([Math.ceil(n/64),1,1,n]));device.queue.writeBuffer(q[1],0,new Uint32Array([0,1,1,0]));
let c=device.createCommandEncoder();
for(let j=0;j<limits.length;j++){
 const u=new Float32Array(input[id]);u[slots.uHitContinue.offset*4]=j?2:0;u[slots.uHitPause.offset*4]=limits[j];device.queue.writeBuffer(bufs[j],0,u);
 if(j){c.clearBuffer(q[1-j%2],0,4);c.clearBuffer(q[1-j%2],12,4)}
 const ts=j===0?{querySet,beginningOfPassWriteIndex:0}:j===limits.length-1?{querySet,endOfPassWriteIndex:1}:null;
 let pass=c.beginComputePass(ts?{timestampWrites:ts}:{});pass.setPipeline(pipe);pass.setBindGroup(0,bg[j]);pass.dispatchWorkgroupsIndirect(q[j%2],0);pass.end()}
c.resolveQuerySet(querySet,0,2,stamp,0);c.copyBufferToBuffer(stamp,0,read,0,16);if(f<3)c.copyBufferToBuffer(out,0,data,0,n*64);
let t0=t();device.queue.submit([c.finish()]);await read.mapAsync(GPUMapMode.READ);let wall=t()-t0;let stamps=new BigUint64Array(read.getMappedRange()),ms=Number(stamps[1]-stamps[0])/1e6;read.unmap();
let item={id,ms,wall};if(f<3){await data.mapAsync(GPUMapMode.READ);let raw=new Float32Array(data.getMappedRange());let expected=new Float32Array(await (await fetch('/depth'+id)).arrayBuffer());let hit=0,miss=0,extra=0,far=0,invalid=0;
for(let i=0;i<n;i++){let w=raw[16*i+3],z=expected[i];if(!Number.isFinite(w))invalid++;if(w>=0)hit++;if(width===1920){if(w>=0&&z<0)extra++;if(w<0&&z>=0)miss++;if(w>=0&&z>=0&&Math.abs(w-z)>.001)far++}}
data.unmap();Object.assign(item,{hit,miss,extra,far,invalid})}
console.log(JSON.stringify(item));frames.push(item)}
if(frames.some(f=>!f.ms||!Number.isFinite(f.ms)||f.invalid||f.hit===0))throw Error('Invalid GPU result');
device.destroy();return {vendor:gpu.vendor,arch:gpu.architecture,width,height,comp,frames};
},{code,input,width,height,slots,limits:(process.argv[3]||'64,128,200,300,450,650,900,1200,0').split(',').map(Number)});fs.writeFileSync('split'+width+'.json',JSON.stringify(stats,null,2))
}finally{await b.close();server.close()}