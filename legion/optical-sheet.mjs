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
  const {ParticleRenderer}=await import('/particle-renderer.js');
  const original=ParticleRenderer.prototype.grainProgram;
  const state=normalizeCreation(presets['membrana-ricircolo']);
  const names=['sheet','opaque','light','volume','shadow','back'];
  const settings=[{},{transparency:0},{absorption:0,dispersion:0},{transparency:0,pSelfShadow:.8,pVolumeShadow:.72},{pShadow:.6,pSelfShadow:.8,pCaustic:.6,fiberPile:.35},{}];
  const outputs=[];
  for(const shift of [true,false]){
   let changed=0,frames=0;
   ParticleRenderer.prototype.grainProgram=function(){
    const program=original.call(this,shift);if(program.shifted===true)changed++;return program;
   };
   const r=new Renderer(document.createElement('canvas'));
   for(const [i,patch] of settings.entries()){
    const s={...state,...patch,pCount:100000,pTrailCount:0,pTrailOpacity:0,motions:{}};
    const o={preview:true,quality:'fast',trackTiming:false,geometryBudget:1,liveDynamics:true,steadyFields:true};
    const start=performance.now();
    while(!r.draw(s,1.6,448,252,o)){
     if(performance.now()-start>120000)throw Error('timeout '+i);
     await new Promise(requestAnimationFrame);
    }
    const data=r.pixels().slice();
    if(r.gl.isContextLost()||r.gl.getError())throw Error('GL '+i);
    if(!data.some((x,j)=>j%4!==3&&x>30))throw Error('empty '+i);
    if(shift)outputs.push(data);
    else{
     let max=0,total=0;
     for(let j=0;j<data.length;j++){const v=Math.abs(outputs[i][j]-data[j]);max=Math.max(max,v);total+=v}
     console.log(names[i],max,total);
     if(max>2||total/data.length>.001)throw Error('sheet mismatch '+i);
    }
    frames++;
   }
   if((changed>0)!==shift||frames!==settings.length)throw Error('missing branch');
   r.dispose();
  }
  ParticleRenderer.prototype.grainProgram=original;
 },presets);
}finally{await b.close();server.close()}
