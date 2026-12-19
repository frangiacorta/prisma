import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';import crypto from 'node:crypto';
const [tag='proof',root0='.',list='reticolo-giunzioni',width='1920',frames='60',flavor='preview',ph='1.6']=process.argv.slice(2);
const root=path.resolve(root0),folder='local/'+tag;await fs.mkdir(folder,{recursive:true});
const server=http.createServer(async(req,res)=>{try{
 if(req.url==='/empty'){res.end('<html></html>');return;}
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||path.extname(file)!=='.js')throw Error();
 res.writeHead(200,{'Content-Type':'text/javascript'});res.end(await fs.readFile(file))
 }catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu',...(process.env.GL230?['--use-angle=gl']:[])]});
try{const p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,440)));p.on('console',e=>{if(e.type()==='log'||e.type()==='error')console.log(e.text().slice(0,1000))});
await p.goto('http://127.0.0.1:'+server.address().port+'/empty');
await p.exposeFunction('saveShader',async (id,src)=>fs.writeFile(folder+'/'+id+'.frag',src));
await p.exposeFunction('saveImage',async (id,src)=>{let buf=Buffer.from(src,'base64');await fs.writeFile(folder+'/'+id+'.rgba',buf);return crypto.createHash('sha1').update(buf).digest('hex').slice(0,9)});
for(const name of list.split(',')){
const v=JSON.parse(await fs.readFile(root+'/previews/'+name+'.prisma.json'));
let out=await p.evaluate(async ({name,s0,w,n,flavor,ph})=>{
const {Renderer}=await import('/renderer.js'),{normalizeCreation}=await import('/creative-model.js');
if(w%64!==0)throw Error('Use a multiple of 64 for aligned readback');const s=normalizeCreation(s0),h=Math.round(w*9/16),r=new Renderer(document.createElement('canvas')),gl=r.gl;
const timer=()=>performance.now(),dt=t=>+(timer()-t).toFixed(2);
const o={preview:flavor!=='exact',quality:flavor==='exact'?'high':'fast',trackTiming:false,geometryBudget:1};
if(flavor==='live')Object.assign(o,{liveDynamics:true,rayBudget:1800,steadyFields:true});

const {makeProof}=await import('/loop-proof.js');
let c=document.createElement('canvas');document.body.style.margin=0;document.body.append(c);
const fps=60,session=await makeProof({width:w,height:h,fps,frames:n}),elapsed=[],hashes=[],originals=[];
try{
for(let i=0;i<n;i++){
 let t=timer(),p=ph+i/(60*s.duration/s.speed)*Math.PI*2;
 let ok=await r.drawAccumulated(s,p,w,h,{samples:s.renderVersion>=2?2:1,feedbackDeltaSeconds:1/60,frameInterval:1/60,cancelled:()=>false});
 if(!ok)throw Error('draw '+i);
 const pix=r.pixels();
 if(i===0||i===n-1||i===Math.floor(n/2)){
 let str='';for(let j=0;j<pix.length;j+=24000)str+=String.fromCharCode(...pix.subarray(j,j+24000));hashes.push(await window.saveImage(name+'-'+i,btoa(str)))}
 originals.push(new Uint8Array(await crypto.subtle.digest('SHA-256',pix)).join(','));
 await session.frameFrom(r.canvas,i,()=>pix);
 elapsed.push(dt(t));if(i%10===0)console.log(name,i,dt(t));
}
let output=await session.prepare(c),rates=[],checks=0,mismatches=0;
console.log(output.name,'ready');if(!output.device)throw Error('no GPU');
const dev=output.device,origShow=output.show.bind(output);let frame=0,t0=0,stamps=[],maxPending=0,pending=0,complete=0;
const read=dev.createBuffer({size:w*h*4,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
await new Promise((resolve,reject)=>{
 session.onError=reject;
 let framesDone=0;
 output.show=slot=>{
 origShow(slot);
 let id=frame++%n;
 if(frame<=n){
 let cmd=dev.createCommandEncoder();
 cmd.copyTextureToBuffer({texture:output.ctx.getCurrentTexture()},{buffer:read,bytesPerRow:w*4},[w,h]);
 if(!pending){
 dev.queue.submit([cmd.finish()]);pending++;
 read.mapAsync(GPUMapMode.READ).then(async()=>{let pix=read.getMappedRange().slice(0);read.unmap();let hashed=new Uint8Array(await crypto.subtle.digest('SHA-256',pix)).join(',');checks++;if(hashed!==originals[id])mismatches++;pending--}).catch(reject)
 }
 }
 if(frame===n+1)t0=timer();
 if(frame>n)dev.queue.onSubmittedWorkDone().then(()=>{stamps.push(dt(t0));if(++complete>=600)resolve()}).catch(reject)
 };
 session.onRate=data=>{rates.push(data);console.log(JSON.stringify(data))};session.play()
});
const active=stamps.slice(0,600),intervals=active.slice(1).map((v,i)=>v-active[i]).sort((a,b)=>a-b);
if(mismatches||checks<Math.ceil(.5*n))throw Error('mismatch '+mismatches+'/'+checks);
return {name,ph,n,w,h,elapsed,hashes,checks,mismatches,ms:active.at(-1),rate:599000/(active.at(-1)-active[0]),p95:intervals[Math.floor(intervals.length*.95)],max:intervals.at(-1),rates}
}finally{await session.dispose();r.dispose()}
},{name,s0:v.state||v,w:+width,n:+frames,flavor,ph:+ph});
console.log(JSON.stringify(out));await fs.writeFile(folder+'/'+name+'.json',JSON.stringify(out));
}
}finally{await b.close();server.close()}