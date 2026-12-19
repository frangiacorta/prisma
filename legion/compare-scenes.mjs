import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),previews=path.join(root,'previews');
const previous=path.resolve(process.argv[2]);
const server=http.createServer(async(req,res)=>{try{
 if(req.url==='/empty'){res.end('<html></html>');return;}
 const url=new URL(req.url,'http://localhost'),root=url.pathname.startsWith('/old/')?previous:path.dirname(previews);
 const file=path.resolve(root,'.'+url.pathname.replace(/^\/(old|new)\//,'/'));
 if(!file.startsWith(root+path.sep)||path.extname(file)!=='.js')throw Error();
 const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':'text/javascript'});res.end(data)
 }catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({channel:'chrome',headless:true,args:[...(process.env.PRISMA_GL_TEST==='1'?['--use-angle=gl']:[]),'--enable-gpu','--force_high_performance_gpu']});
try{
 const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,440)));p.on('console',e=>{if(e.type()==='log')console.log(e.text().slice(0,620))});
 await p.goto('http://127.0.0.1:'+server.address().port+'/empty');
 const presets={};for(const f of (await fs.readdir(previews)).filter(x=>x.endsWith('.prisma.json'))){const v=JSON.parse(await fs.readFile(path.join(previews,f),'utf8'));presets[f.split('.')[0]]=v.state||v}

 const scenes=process.argv.slice(3);
 const growth=scenes[0]==='--growth';if(growth)scenes.shift();
 for(const name of scenes.length?scenes:['reticolo-giunzioni','membrana-ricircolo']){
  if(!presets[name])throw Error('Missing preset '+name);
  await p.evaluate(async ({name,source,growth})=>{
   const sides=[],cold=[];
   const opts={quality:'fast',preview:true,trackTiming:false,geometryBudget:1};
   for(const prefix of ['/old/','/new/']){
    const {Renderer}=await import(prefix+'renderer.js'),{normalizeCreation}=await import(prefix+'creative-model.js');
    const renderer=new Renderer(document.createElement('canvas')),s=normalizeCreation(structuredClone(source));
    const frame=async (t,w)=>{
     const start=performance.now();
     while(!renderer.draw(s,t,w,w/16*9,opts)){
      if(performance.now()-start>120000)throw Error('timeout '+prefix);
      await new Promise(requestAnimationFrame);
     }
     const pix=renderer.pixels(),ms=performance.now()-start;
     if(renderer.gl.getError()||renderer.gl.isContextLost())throw Error('WebGL '+prefix);
     return {pix:pix.slice(),ms:+ms.toFixed(1)};
    };
    const t0=performance.now();
    if(!await renderer.prepareAsync(s,1.6,opts))throw Error('prepare '+prefix);
    await frame(1.6,growth?384:480);cold.push(Math.round(performance.now()-t0));
    sides.push({frame,renderer});
   }
   for(const width of growth?[384]:[480,1920]){
    const results=[[],[]];let n=0,peak=0,frames=0;
    for(const side of sides)await side.frame(1.8,width);
    for(const [i,t] of (growth?[1.6,1.637,2.4]:[1.6,1.637,1.674,1.711,.5,.55,2.4,3.8]).entries()){
     let ref;
     for(const side of (i%4===0||i%4===3?[0,1]:[1,0])){
      const {pix,ms}=await sides[side].frame(t,width);
      results[side].push(ms);
      if(ref){
       if(ref.length!==pix.length)throw Error('size');
       for(let j=0;j<pix.length;j++){const d=Math.abs(ref[j]-pix[j]);if(d)n++;peak=Math.max(peak,d)}
      }else ref=pix;
     }
     frames++;
    }
    const median=results.map(x=>{const a=x.slice().sort((x,y)=>x-y);return +(0.5*(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])).toFixed(1)});
    console.log(JSON.stringify({name,width,cold,median,n,peak,frames,results}));
    if(peak>2||n>frames*width)throw Error('pixel mismatch '+name);
   }
   sides.forEach(s=>s.renderer.dispose());
  },{source:presets[name],name,growth});
 }
}finally{await b.close();server.close()}
