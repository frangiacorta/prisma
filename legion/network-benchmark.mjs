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
  ImplicitHitPass.testTiles=true;
  const draw=ImplicitHitPass.prototype.draw;let tiled=false,runs=0,measureHits=false,hitCalls=0;
  ImplicitHitPass.prototype.draw=function(w,h,o){
   if(measureHits){hitCalls++;return draw.call(this,w,h,o)}
   this.networkSignature=null;
   const ans=draw.call(this,w,h,{...o,tiles:tiled});
   if(tiled&&this.tiled&&o.startTexture)runs++;
   this.networkSignature=null;
   return ans;
  };
  const r=new Renderer(document.createElement('canvas')),rows=[];
  for(const name of ['reticolo-giunzioni','reticolo-luce-macro']){
   const s=normalizeCreation(presets[name]);s.transparency=Math.max(.56,s.transparency);
   const phase=1.6,o={quality:'fast',preview:true,trackTiming:false,geometryBudget:1};
   if(!await r.prepareAsync(s,phase,o))throw Error('prepare');
   let ref=null,diff=0;const timings=[[],[]];runs=0;
   for(const flag of [0,1,1,0,1,0,0,1]){
    tiled=!!flag;const t=performance.now();
    while(!r.draw(s,phase,360,240,o))await new Promise(requestAnimationFrame);
    await r.waitForGpu(o);const now=performance.now();
    const pix=r.pixels().slice();if(!ref)ref=pix;
    for(let i=0;i<ref.length;i++)diff=Math.max(diff,Math.abs(ref[i]-pix[i]));
    timings[flag].push(Math.round(now-t));if(r.gl.getError())throw Error('gl');
   }
   const row={name,timings,runs,diff};rows.push(row);console.log(JSON.stringify(row));
  }
  measureHits=true;
  const source=normalizeCreation(presets['reticolo-giunzioni']);
  const s={...source,transparency:0,metal:1,surfaceTexture:0,structWeaveTension:0,motions:{}};
  const o={preview:true,quality:'fast',rayBudget:480},phase=.2;
  await r.prepareAsync(s,phase,o);
  const frames=[];
  for(const [light,budget] of [[1,480],[2,480],[3,480],[3,1800],[4,1800]]){
   const t=performance.now();o.rayBudget=budget;
   const before=hitCalls;
   const state={...s,lights:s.lights.map(l=>({...l,power:light}))};
   while(!r.draw(state,phase,360,240,o))await new Promise(requestAnimationFrame);
   await r.waitForGpu(o);
   frames.push({light,budget,ms:Math.round(performance.now()-t),calls:hitCalls-before});
  }
  console.log('Relight',JSON.stringify(frames));
  if(!frames[3].calls||frames[4].calls)throw Error('Reuse or budget invalidation');
  r.dispose();return rows;
 },presets);
 if(result.some(r=>r.diff>0))throw Error('Differenze pixel');
}finally{await b.close();server.close()}
