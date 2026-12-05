import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const baseline=process.argv.includes('--baseline');
const studio=process.env.PRISMA_STUDIO_ROOT||(baseline?['../local/prisma-online/']:['../','../']).map(p=>fileURLToPath(new URL(p,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),origin='http://localhost:8419/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const [{Renderer},{newCreation,normalizeCreation},{newForcePath}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./particle-paths.js'].map(u=>import(u)));
  const r=new Renderer(document.querySelector('canvas')),gl=r.gl,w=256,h=192;
  const state=normalizeCreation(newCreation());
  for(const light of state.lights){light.orbit.enabled=false;light.pulse.enabled=false;}
  for(const track of Object.values(state.motions))track.enabled=false;
  Object.assign(state,{engine:'particles',grainSource:'cloud',sceneGrains:1,pVolumeSource:2,
   pCount:85000,pOpacity:0,pLinks:0,pTrailCount:0,pVolumeContinuity:1,pVolumeDensity:2,
   pVolumePorosity:.34,pVolumeGrain:.48,pVolumeShadow:.72,pVolumeSmoke:.21,pTravel:.65,
   pSelfShadow:0,pShadow:0,pCaustic:0,seed:772,scale:1.04});
  const options={preview:true,quality:'fast',geometryBudget:1,cooperative:false,trackTiming:false};
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  let activeProgram,bakes=0;
  const use=gl.useProgram.bind(gl),draw=gl.drawArrays.bind(gl);
  gl.useProgram=p=>{activeProgram=p;use(p);};
  gl.drawArrays=(...args)=>{if(activeProgram&&activeProgram===r.impl?.medium?.bake.program)bakes++;draw(...args);};
  const expected=[],timings=[];
  async function frame(s,t,{invalidate=false,offline=false}={}){
   const opts=offline?{...options,preview:false}:options;
   if(!await r.prepareAsync(s,t,opts))throw Error('Preparazione interrotta');
   if(invalidate){
    if(r.impl.cloudSurface)r.impl.cloudSurface.cachedVolume=null;
    if(r.impl.medium)r.impl.medium.key='';
   }
   const query=timer&&gl.createQuery(),before=bakes,start=performance.now();
   if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
   const ready=offline?await r.drawTiled(s,t,w,h,opts):r.draw(s,t,w,h,opts);
   if(query)gl.endQuery(timer.TIME_ELAPSED_EXT);
   if(!ready||!await r.waitForGpu(opts))throw Error('Fotogramma incompleto');
   const pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const ms=performance.now()-start;
   let gpuMs=null;
   if(query){
    for(let i=0;i<200&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE);i++)await new Promise(resolve=>setTimeout(resolve,5));
    if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(timer.GPU_DISJOINT_EXT))gpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
    gl.deleteQuery(query);
   }
   if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Errore GPU');
   const stats=r.impl.cloudSurface?.stats;
   return {pixels,ms,gpuMs,bakes:bakes-before,reused:!!stats?.reused,samplesReused:!!stats?.samplesReused};
  }
  async function check(name,s,t,reused,bake,opts={}){
   const actual=await frame(s,t,opts),fresh=await frame(s,t,{...opts,invalidate:true});
   let error=0;for(let i=0;i<fresh.pixels.length;i++)error=Math.max(error,Math.abs(actual.pixels[i]-fresh.pixels[i]));
   const hash=await crypto.subtle.digest('SHA-256',actual.pixels);
   const sha256=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
   expected.push({name,error,reused:actual.reused,bakes:actual.bakes,expectedReuse:reused,expectedBakes:bake,sha256});
   return actual.pixels;
  }
  function lightAt(i){return {...state,lights:state.lights.map((l,n)=>n?l:{...l,x:-1.3+i*.55,power:1.1+i*.36})};}
  try{
   const original=(await frame(state,0)).pixels;
   await frame(state,0);
   let last;
   for(let i=0;i<11;i++){
    const s=lightAt(i),a=await frame(s,0),b=await frame(s,0,{invalidate:true});
    if(a.pixels.some((v,j)=>v!==b.pixels[j]))throw Error('Pixel luce diversi dal ricalcolo');
    timings.push({reuse:a.reused,samplesReused:a.samplesReused,bakes:a.bakes,cachedMs:a.ms,uncachedMs:b.ms,cachedGpuMs:a.gpuMs,uncachedGpuMs:b.gpuMs});
    last=a.pixels;
   }
   const lightingChanged=original.some((v,i)=>v!==last[i]);
   await check('dettaglio fumo',{...state,pVolumeTurbulence:.04},0,true,1);
   await check('diametro e griglia',{...state,pSize:12,pSkinThickness:.09},0,false,1);
   await check('fase, colore e distorsione',{...state,flowWarpAmount:.65,palette:['#31cc81','#b761ee']},1.7,false,1);
   const path=newForcePath(state,[{x:-1.8,y:.3},{x:-.4,y:.65},{x:.3,y:1.1},{x:1.7,y:.4}]);
   Object.assign(path,{strength:2,coverage:100,orbitRadius:.12});
   const field={...state,forcePaths:[path]};
   await check('campo di forza',field,.21,false,1);
   await check('export e nuova risoluzione',field,.21,undefined,1,{offline:true});
   const surface={...state,pVolumeContinuity:0,sceneGrains:.08,pOpacity:.78};
   await frame(surface,.2);
   await check('superficie con nuova luce',{...surface,lights:lightAt(4).lights},.2,true,0);
   await check('pigmento della superficie',{...surface,palette:['#29dc75']},.2,false,0);
   return {hardware:r.hardwareInfo(),lightingChanged,timings,expected};
  }finally{r.dispose();}
 });
 console.log(JSON.stringify(results,null,2));
 assert(results.lightingChanged);
 if(!baseline)for(const t of results.timings){assert(t.samplesReused);assert(t.reuse);assert.equal(t.bakes,0);}
 for(const v of results.expected){
  assert.equal(v.error,0,v.name);
  if(!baseline&&v.expectedReuse!==undefined)assert.equal(v.reused,v.expectedReuse,v.name);
  if(!baseline)assert.equal(v.bakes,v.expectedBakes,v.name);
 }
}finally{await browser.close();}
