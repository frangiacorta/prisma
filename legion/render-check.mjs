import {chromium} from 'playwright';
import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)).replace(/[\\/]$/,'');
const server=http.createServer(async(req,res)=>{try{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+path.sep)||!['.js','.css','.html','.json','.jpg','.webp','.svg'].includes(path.extname(file)))throw Error();
 const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'})[path.extname(file)]||'application/octet-stream'});res.end(data)
 }catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(8242,'127.0.0.1',r));
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu','--window-size=1600,1000']});
try{
const p=await b.newPage({viewport:{width:1600,height:1000}});p.setDefaultTimeout(18000);
p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,440)));
p.on('console',e=>{if(e.type()==='log'||e.type()==='error')console.log(e.text().slice(0,300))});
p.on('response',e=>{if(e.url().includes('8247')&&e.status()>201)console.log(e.status())});
await p.goto('http://127.0.0.1:8242/',{waitUntil:'domcontentloaded'});
const pause=t=>p.waitForTimeout(t);
await pause(1000);
await p.evaluate(async({rtx,allRules,large})=>{
 const [{Renderer},{newCreation,normalizeCreation},{DEFAULTS,mutate},{RULES}]=await Promise.all(['renderer','creative-model','ultra','ultra-rules'].map(k=>import('/'+k+'.js')));
 const r=new Renderer(document.createElement('canvas')),s=newCreation(),all=[];
 const u={...DEFAULTS,enabled:true,samples:1,config:RULES[DEFAULTS.name]};
 const base={...s,ultra:u,sceneGrains:1};

 const configs={base:{ultra:null},off:{ultra:{...u,mix:0,rtx:true}},normal:{},rtx:{ultra:{...u,rtx:true}},curves:{pTrailCount:4700,pTrailOpacity:.82,pTrailLength:.27,ultra:{...u,rtx:true,mode:'curves'}},stereo:{ultra:{...u,stereo:'parallel'}},filament:{filLength:.21,filCount:4200},veil:{pLiving:4,pLivingBlend:1,grainSource:'cloud',engine:'particles'},mesh:{pLiving:1,pLivingBlend:.8,grainSource:'cloud',engine:'particles'},plant:{botGrowth:1,botStemGrowth:.8,botBranchGrowth:.75,botFlowerGrowth:.88},dense:{pCount:1000000,pVolumeSource:2,pVolumeContinuity:1,ultra:{...u,res:256,warm:24}},big:{pCount:4000000,ultra:{...u,warm:12}}};
 if(!rtx){delete configs.rtx;delete configs.curves}
 if(!large){delete configs.dense;delete configs.big}
 if(allRules)for(const [name,config] of Object.entries(RULES))configs[name]={ultra:{...u,name,config,warm:89,bind:.012},pCount:40000,pSize:2.7,pOpacity:.78};
 let saved;
 for (const [name,patch] of Object.entries(configs)){
  const data=normalizeCreation({...base,...patch});
  const t=performance.now(),ok=await r.drawAccumulated(data,0,480,270,{samples:1,cancelled:()=>false});
  let gl=r.gl.getError(),x=r.pixels(),m=x.reduce((a,b,i)=>a+(i%4!==3?b:0),0);
  console.log(name,m,gl,Math.round(performance.now()-t),r.ultra?.step||0,r.ultra?.count||0);
  if(!ok||gl||!m||name==='off'&&m!==all[0])throw Error(name);
  if(name==='normal'){
   const picking=r.ultra.pick([0,0]);await r.drawAccumulated(data,0,480,270,{samples:1});console.log('pick', (await picking).length)
  }
  if(name==='base')saved=x.slice();
  if(name==='off'&&x.some((v,i)=>v!==saved[i]))throw Error('Zero influence changed pixels');
  all.push(m)
 }
  const preset=normalizeCreation((await (await fetch('/previews/fluoddity-208.prisma.json')).json()).state);
 for (const i of [0,.25,.5,.75,.995,1]){
  const ok=await r.drawAccumulated(preset,Math.PI*2*i,640,360,{samples:1});
  if(!ok||r.gl.getError())throw Error('recipe');
  console.log('recipe',i,r.ultra.step,r.pixels().reduce((a,b)=>a+b,0));
 }
 const swing=normalizeCreation({...base,pCount:40000,duration:4,ultra:{...u,warm:8,loop:'swing',rate:30}});
 const out=[];
 for (const i of [0,.25,.5,.75,1]){
  await r.drawAccumulated(swing,i*Math.PI*2,320,180,{samples:1});
  if(r.gl.getError())throw Error('swing');
  // Compare trajectories directly. Lights and pigment have independent clocks.
  const g=r.gl,f=r.ultra,src=f.replay?.a||f.particles[f.index];
  const points=new Float32Array(4096);
  g.bindFramebuffer(g.READ_FRAMEBUFFER,src.fb);g.readBuffer(g.COLOR_ATTACHMENT0);
  g.readPixels(0,0,1024,1,g.RGBA,g.FLOAT,points);g.bindFramebuffer(g.READ_FRAMEBUFFER,null);
  out.push(points.reduce((a,b)=>a+b,0));
 }
 console.log('swing',JSON.stringify(out));
 if(out[0]!==out[4]||out[1]!==out[3]||out[1]===out[2])throw Error('reverse playback');
 r.dispose();
},{rtx:process.argv.includes('--rtx'),allRules:process.argv.includes('--rules'),large:process.argv.includes('--large')});
}finally{await b.close();server.close()}
