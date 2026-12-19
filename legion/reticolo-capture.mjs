import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';import crypto from 'node:crypto';
const [tag='rec231',root0='.',list='reticolo-giunzioni',width='1920',frames='3',flavor='preview',ph='1.6']=process.argv.slice(2);
const root=path.resolve(root0),folder='local/'+tag;await fs.mkdir(folder,{recursive:true});
const server=http.createServer(async(req,res)=>{try{
 if(req.url==='/empty'){res.end('<html></html>');return;}
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||path.extname(file)!=='.js')throw Error();
 res.writeHead(200,{'Content-Type':'text/javascript'});res.end((await fs.readFile(file,'utf8')).replace('store?.();return {textures:this.textures','if(!startTexture)window.testRead(this);store?.();return {textures:this.textures'))
 }catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu',...(process.env.GL230?['--use-angle=gl']:[])]});
try{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,440)));p.on('console',e=>{if(e.type()==='log'||e.type()==='error')console.log(e.text().slice(0,1000))});
await p.goto('http://127.0.0.1:'+server.address().port+'/empty');
await p.exposeFunction('saveShader',async (id,src)=>fs.writeFile(folder+'/'+id+'.frag',src));
await p.exposeFunction('saveImage',async (id,src)=>{let buf=Buffer.from(src,'base64');await fs.writeFile(folder+'/'+id+'.rgba',buf);return crypto.createHash('sha1').update(buf).digest('hex').slice(0,9)});
for(const name of list.split(',')){
const v=JSON.parse(await fs.readFile(root+'/previews/'+name+'.prisma.json'));
let out=await p.evaluate(async ({name,s0,w,n,flavor,ph})=>{
const {Renderer}=await import('/renderer.js'),{normalizeCreation}=await import('/creative-model.js');
const s=normalizeCreation(s0),h=Math.round(w*9/16),r=new Renderer(document.createElement('canvas')),gl=r.gl;
const timer=()=>performance.now(),dt=t=>+(timer()-t).toFixed(2);
const o={preview:flavor!=='exact',quality:flavor==='exact'?'high':'fast',trackTiming:false,geometryBudget:1};
if(flavor==='live')Object.assign(o,{liveDynamics:true,rayBudget:1800,steadyFields:true});
let cur=0,source=new Map(),program=new Map(),submitted=new Map(),log=[],saved=[],calls=[];
for(const a of ['shaderSource','attachShader','linkProgram','getProgramParameter','useProgram','drawArrays','drawElements','drawArraysInstanced']){
 const fn=gl[a].bind(gl);gl[a]=(...args)=>{let [x,y]=args;
 if(a==='shaderSource'&&y.length>1400){let id=name+'-'+(++cur)+'-'+y.length;source.set(x,id); saved.push(window.saveShader(id,y))}
 if(a==='attachShader'&&source.has(y))program.set(x,source.get(y));
 if(a==='linkProgram')submitted.set(x,timer());
 if(a==='useProgram')gl.current=x;
 const t=timer(),ans=fn(...args);
 if(a==='getProgramParameter'&&ans&&submitted.has(x)&&program.has(x)&&(y===gl.LINK_STATUS||y===0x91B1)){
 log.push([program.get(x),dt(submitted.get(x))]);submitted.delete(x)}
 if(a.startsWith('draw')&&dt(t)>1)calls.push([program.get(gl.current),dt(t)]);
 return ans}
};

let iFrame=0;
window.testRead=hit=>{
const fp=hit.program,data={};
for(let i=0;i<gl.getProgramParameter(fp,gl.ACTIVE_UNIFORMS);i++){
const {name,size}=gl.getActiveUniform(fp,i);
let a=[];for(let j=0;j<size;j++){const v=gl.getUniform(fp,gl.getUniformLocation(fp,name.replace('[0]','['+j+']')));if(v?.length)a.push(...v);else a.push(+v)}
data[name.split('[')[0]]=a}
console.log('budget',data.uHitBudget, data.uHitCount,hit.first, data.uResolution);
saved.push(window.saveShader('state'+iFrame,JSON.stringify(data)));
let rp=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
gl.bindFramebuffer(gl.READ_FRAMEBUFFER,hit.framebuffer);gl.readBuffer(gl.COLOR_ATTACHMENT0+hit.first);
let pixels=new Float32Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,pixels);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,rp);
let depth=new Uint8Array(new Float32Array(w*h).map((_,i)=>pixels[i*4+3]).buffer),str='';for(let j=0;j<depth.length;j+=24000)str+=String.fromCharCode(...depth.subarray(j,j+24000));saved.push(window.saveImage('depth'+(iFrame++),btoa(str)))};
let prep=timer();if(!await r.prepareAsync(s,ph,o))throw Error('prepare');prep=dt(prep);
let elapsed=[],hashes=[],first,draws=0;
for(let i=0;i<n;i++){
 let t=timer();while(!r.draw(s,ph+i*.037,w,h,o)){if(++draws>4000)throw Error('timeout');await new Promise(requestAnimationFrame)}
 let pix=r.pixels();elapsed.push(dt(t));if(!i)first=elapsed[0]+prep;
 if(i<3||i===n-1){let str='';for(let j=0;j<pix.length;j+=24000)str+=String.fromCharCode(...pix.subarray(j,j+24000));hashes.push(await window.saveImage(name+'-'+i,btoa(str)))}
 if(gl.getError()||gl.isContextLost())throw Error('GL');
}
const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);await Promise.all(saved);r.dispose();
return {name,prep,first,elapsed,hashes,log,calls,draws,gpu}
},{name,s0:v.state||v,w:+width,n:+frames,flavor,ph:+ph});
console.log(JSON.stringify(out));await fs.writeFile(folder+'/'+name+'.json',JSON.stringify(out));
}
}finally{await b.close();server.close()}