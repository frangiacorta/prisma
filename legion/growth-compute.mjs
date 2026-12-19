// Compare the active worker, WebGPU kernel and JS reference without network input.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';
const source=await fs.readFile(new URL('../growth-material.js',import.meta.url));
const server=http.createServer((req,res)=>{if(req.url==='/growth.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(source)}else res.end('ok')});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu']});
try {
 const p=await b.newPage();p.on('pageerror',console.error);p.on('console',e=>console.log(e.text().slice(0,320)));
 await p.goto('http://127.0.0.1:'+server.address().port);
 const summary=await p.evaluate(async()=>{
  const lib=await import('/growth.js');
  const stamp=()=>performance.now(),results=[];
  for(const [age,feed,kill,diffusion,seed] of [[650,.028,.058,1,42],[800,.028,.056,1,42],[1000,.0367,.0649,1,42],[1200,.035,.057,.7,317],[241,.021,.047,1.3,987]]){
   const config={size:64,feed,kill,diffusion,age,seed};
   const t=stamp(),gpu=await lib.bakeGrowthGPU(config),g=stamp(),cpu=lib.bakeGrowth(config),c=stamp();if(!gpu)throw Error('Missing GPU');
   let max=0,avg=0;
   for(let i=0;i<cpu.data.length;i++){const diff=Math.abs(gpu.data[i]-cpu.data[i]);max=Math.max(max,diff);avg+=diff}
   const state={...lib.GROWTH_DEFAULTS,growthAmount:1,growthAge:age,growthFeed:feed,growthKill:kill,growthDiffusion:diffusion,growthSeed:seed};
   const begin=stamp();await lib.prepareGrowthAsync(state);const worker=stamp()-begin;
   const info={age,max,mean:avg/gpu.data.length,cpu:c-g,gpu:g-t,worker};console.log(JSON.stringify(info));results.push(info);
  }
  const ref={...lib.GROWTH_DEFAULTS,growthAmount:1,growthAge:650,growthExtrusion:.3};
  await lib.prepareGrowthAsync(ref);
  await lib.prepareGrowthAsync({...ref,growthExtrusion:0,motions:{growthOpening:{enabled:true}}});
  if(lib.growthDiagnostics().completed!==6||lib.growthDiagnostics().gpu!==5)throw Error('geometry cache');
  Object.defineProperty(navigator,'gpu',{value:null,configurable:true});
  await lib.prepareGrowthAsync({...lib.GROWTH_DEFAULTS,growthAmount:1,growthAge:410,growthSeed:123});
  return {results,diag:lib.growthDiagnostics()};
 });
 // The seventh bake (no adapter) evicts the oldest GPU volume.
 assert.equal(summary.diag.gpu,4);assert.equal(summary.diag.completed,6);assert.equal(summary.diag.running,0);
 assert(summary.results.every(x=>x.mean<.00005&&x.max<.01&&(x.age<650||x.worker<x.cpu)));
 console.log('OK',summary.diag);
} finally {await b.close();server.close()}