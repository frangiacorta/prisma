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
 const result=await p.evaluate(async({presets,filter})=>{
 const [{Renderer},{newCreation,normalizeCreation},{DEFAULTS},{RULES},{PRESETS},{FlowDirector},{parameterCatalog,writeParameter,readParameter,sceneOnly}]=await Promise.all(['renderer','creative-model','ultra','ultra-rules','model','playground-flow','playground-model'].map(k=>import('/'+k+'.js')));
 const flow=new FlowDirector({config:{flow:{enabled:true,mode:'single',elapsed:9}}});flow.settings.enabled=true;flow.settings.mode='single';flow.settings.elapsed=9;flow.resetJourney();
 const {PARTICLE_STUDIES,particleCreation}=await import('/particle-model.js');
 const all={default:newCreation(),...presets};for(const v of PRESETS)all['base-'+v.name]={...newCreation(),...v.values};
 for(const [i,v] of PARTICLE_STUDIES.entries())all['study-'+i]=particleCreation(newCreation(),i,781);
 const scenes=[],mat={keys:new Set(),fail:new Set(),n:0};
 for(const [name,v] of Object.entries(all)){
  if(filter&&!new RegExp(filter).test(name))continue;
  const s=normalizeCreation(v);s.ultra=structuredClone({...DEFAULTS,enabled:true,warm:3,bind:.55,freeze:0,config:RULES[DEFAULTS.name]});
  const f=flow.renderState(s,{});
  const deck=sceneOnly(s);
  for(const sample of [s,f,deck]){
   const state=structuredClone(sample);
   for(const e of parameterCatalog(state).filter(x=>x.kind==='number')){
    mat.keys.add(e.path);mat.n++;const x=readParameter(state,e.path);
    if(!writeParameter(state,e,e.min)||readParameter(state,e.path)===undefined)mat.fail.add(e.path);
    const lo=readParameter(state,e.path);
    if(!writeParameter(state,e,e.max)||!Number.isFinite(readParameter(state,e.path))||lo===readParameter(state,e.path))mat.fail.add(e.path);
    writeParameter(state,e,x);
   }
  }
  scenes.push([name,s,f,deck]);
 }
 const summary={keys:mat.keys.size,errors:[...mat.fail],tests:mat.n,presets:scenes.length};console.log(JSON.stringify(summary));
 const r=new Renderer(document.createElement('canvas')),gl=r.gl,ext=gl.getExtension('WEBGL_debug_renderer_info');
 console.log(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));const rows=[];
 for(const [name,s,f,deck] of scenes){
  const row={name,n:s.pCount};
   const t=performance.now();
  try{
   for(const [k,v] of [['editor',s],['flow',f],['playground',deck]]){
    const o={preview:true,quality:'fast',trackTiming:false,geometryBudget:.48,cancelled:()=>performance.now()-t>140000};
    if(!await r.prepareAsync(v,.48,o))throw Error('prepare');
    while(!r.draw(v,.48,192,144,o)||r.ultra?.pending){if(o.cancelled())throw Error('timeout');await new Promise(requestAnimationFrame)}
    if(!await r.waitForGpu(o))throw Error('gpu');
    const x=r.pixels().slice();let m=0,lo=255,hi=0;
    for(let i=0;i<x.length;i+=4){const c=(x[i]+x[i+1]+x[i+2])/3;lo=Math.min(lo,c);hi=Math.max(hi,c);m+=c}
    row[k]=[Math.round(m),Math.round(hi-lo),r.ultra?.step||0];
    const variant={...v,ultra:{...v.ultra,turn:5.54,bind:.18}};
    while(!r.draw(variant,.48,192,144,o)||r.ultra?.pending){if(o.cancelled())throw Error('timeout');await new Promise(requestAnimationFrame)}
    if(!await r.waitForGpu(o))throw Error('gpu');
    const y=r.pixels();let changed=0;for(let i=0;i<y.length;i+=4)if(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2])changed++;
    row[k].push(changed);
    if(!changed||hi===lo)console.log('silent',name,k,JSON.stringify([v.grainSource,v.pLiving,v.thinShell,v.growthAmount,v.sceneGrains,v.pOpacity,v.pVolumeContinuity,v.filLength,v.structWeave,v.scale]));
    let err=gl.getError();if(err||!r.ultra||!m)throw Error(k+' gl='+err+' m='+m);
   }
  }catch(e){row.error=e.message.slice(0,225)}
  row.ms=Math.round(performance.now()-t);rows.push(row);console.log(JSON.stringify(row));if(gl.isContextLost())throw Error('lost');
 }
 r.dispose();return {summary,rows};
 },{presets,filter:process.argv[2]});
 const failed=result.rows.filter(r=>r.error||['editor','flow','playground'].some(k=>!r[k]?.[1]||!r[k][2]||!r[k][3]));
 console.log(JSON.stringify({summary:result.summary,failed}));
 if(!result.rows.length||failed.length||result.summary.errors.length)throw Error('Compatibility check failed');
}finally{await b.close();server.close()}