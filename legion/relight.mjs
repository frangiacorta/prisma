import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),previews=path.join(root,'previews');
const server=http.createServer(async(req,res)=>{try{
 if(req.url==='/empty'){res.end('<html></html>');return;}
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||path.extname(file)!=='.js')throw Error();
 const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':'text/javascript'});res.end(data)
 }catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({channel:'chrome',headless:true,args:[...(process.env.PRISMA_GL_TEST==='1'?['--use-angle=gl']:[]),'--enable-gpu','--force_high_performance_gpu']});
try{
 const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,440)));p.on('console',e=>{if(e.type()==='log')console.log(e.text().slice(0,620))});
 await p.goto('http://127.0.0.1:'+server.address().port+'/empty');
 const presets={};for(const f of (await fs.readdir(previews)).filter(x=>x.endsWith('.prisma.json'))){const v=JSON.parse(await fs.readFile(path.join(previews,f),'utf8'));presets[f.split('.')[0]]=v.state||v}

 const result=await p.evaluate(async presets=>{
  const {Renderer}=await import('/renderer.js'),{normalizeCreation}=await import('/creative-model.js');
  const {ImplicitHitPass}=await import('/implicit-hit-pass.js');
  let count=0,active;
  const draw=ImplicitHitPass.prototype.draw;
  ImplicitHitPass.prototype.draw=function(...args){count++;active=this;return draw.apply(this,args)};
  const r=new Renderer(document.createElement('canvas'));
  const opts={preview:true,quality:'fast',trackTiming:false,geometryBudget:1};
  for(const name of ['reticolo-giunzioni','frattali-3d','cellule-madreperlacee']){
   const state=normalizeCreation(presets[name]);
   const phase=1.6;
   const frame=async (patch={},settings={})=>{
    const start=performance.now(),before=count;
    const s={...state,...patch},o={...opts,...settings};
    while(!r.draw(s,phase,360,240,o)){
     if(performance.now()-start>120000)throw Error('timeout '+name);
     await new Promise(requestAnimationFrame);
    }
    const data=r.pixels().slice();
    if(r.gl.isContextLost()||r.gl.getError())throw Error('GL '+name);
    return {data,ms:+(performance.now()-start).toFixed(2),rays:count-before};
   };
   const first=await frame();
   const patch={exposure:.85,lights:state.lights.map(l=>({...l,power:l.power*.4}))};
   const edit=await frame(patch);
   if(active)active.networkSignature=null;
   const check=await frame(patch);
   const moved=await frame({...patch,rotateX:state.rotateX+11});
   const sample=await frame({...patch,rotateX:state.rotateX+11},{jitter:[.25,.25]});
   const diff=(a,b)=>a.data.reduce((n,x,i)=>n+(x!==b.data[i]),0);
   const mismatch=diff(edit,check),light=diff(first,edit),rotation=diff(moved,edit);
   console.log(JSON.stringify({name,first:first.ms,relight:edit.ms,full:check.ms,mismatch,light,rotation,calls:[first,edit,check,moved,sample].map(x=>x.rays)}));
   if(!first.rays||edit.rays||!check.rays||!moved.rays||!sample.rays||mismatch||!light||!rotation)throw Error('Relight '+name);
  }
  r.dispose();
 },presets);
}finally{await b.close();server.close()}
