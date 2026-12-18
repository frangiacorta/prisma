import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const server=http.createServer(async(req,res)=>{try{
 if(req.url==='/empty'){res.end('<html></html>');return;}
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||path.extname(file)!=='.js')throw Error();
 const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':'text/javascript'});res.end(data)
 }catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu']});
try{
 const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,440)));p.on('console',e=>{if(e.type()==='log')console.log(e.text().slice(0,620))});
 await p.goto('http://127.0.0.1:'+server.address().port+'/empty');
 await p.evaluate(async ()=>{
 const [{Colony},{DEFAULTS},{RULES}]=await Promise.all(['colony','ultra','ultra-rules'].map(k=>import('/'+k+'.js')));
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
 console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL));
 const f=new Colony({canvas,gl});if(f.prepare)await f.prepare({});
 const s={duration:15,pCount:33000,ultra:{...DEFAULTS,enabled:true,warm:8,config:RULES[DEFAULTS.name]}};
 const initial=()=>{const v=new Float32Array(4096);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,f.start.fb);gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,1024,1,gl.RGBA,gl.FLOAT,v);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);return v.reduce((a,b)=>a+b,0)};
 for(const [res,n,frames] of [[128,87000,90],[128,1050000,60],[256,1000000,38],[128,4000000,30]]){
  s.ultra.res=res;s.ultra.seed++;s.pCount=n;
  do{f.run(s,0);await f.drain({})}while(f.pending);
  const a=initial(),start=f.step;let reset=0,steps=[],ms=[];
  for(let i=1;i<=frames;i++){
    s.pCount=Math.max(3000,Math.floor(n*(.65+.35*Math.cos(2*Math.PI*i/frames))));
    const t=performance.now();f.run(s,i*2*Math.PI/900);initial();
    if(f.step<=start)reset++;
    const e=gl.getError();if(e||gl.isContextLost())throw Error('GL '+e);
    ms.push(performance.now()-t);steps.push(f.step);
  }
  const end=initial();ms.sort((a,b)=>a-b);
  console.log(JSON.stringify({n,res,frames,reset,same:a===end,start,end:f.step,median:ms[Math.floor(frames*.5)],p95:ms[Math.floor(frames*.95)],max:ms.at(-1),buffers:f.buffers.length}));
  if((a!==end||reset||!Number.isFinite(end)))throw Error('lost identity');
 }
 f.dispose();
 });
}finally{await b.close();server.close()}