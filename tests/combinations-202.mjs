import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:[...(process.env.PRISMA_NATIVE_ANGLE?[]:['--use-angle=gl']),'--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const root=new URL(process.env.PRISMA_URL||server.url);
 const url=new URL('material-test',root).href;
 // Pages may still serve an old, unversioned module during a rollout.
 // Pin both entry modules to the same build as the app and its imports.
 const release=new URL('../release.json',import.meta.url);
 const build=root.searchParams.get('build')||(!process.env.PRISMA_URL&&existsSync(release)?JSON.parse(readFileSync(release,'utf8')).hash:null);
 const imports={};
 if(build){
  assert.match(build,/^[a-f0-9]{12}$/);
  for(const name of ['./renderer.js','./creative-model.js','./preset-files.js','./scene-pick.js','./particle-forces.js','./control-help.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 page.on('console',m=>{if(m.text().startsWith('{')||m.type()==='error')console.log(m.text().slice(-240));});

 const catalog=['../previews/','../local/prisma-online/previews/'].map(path=>new URL(path,import.meta.url)).find(v=>existsSync(v));
 const tests=process.env.PRISMA_CASES?.split(' ')||readdirSync(catalog).filter(name=>name.endsWith('.prisma.json')).map(s=>s.slice(0,-12));
 const result=await page.evaluate(async ({tests,build})=>{
  const {Renderer}=await import('./renderer.js');
  const {readPreset}=await import('./preset-files.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const w=176,h=128,link=gl.linkProgram.bind(gl);
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  if(debug)console.log(JSON.stringify({driver:gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)}));
  let links=0;gl.linkProgram=(...a)=>{links++;return link(...a);};
  async function frame(id,patch={},phase=.8,preview=true,base={}){
   const s={...base,...patch},opt={preview,quality:preview?'fast':'high',cooperative:false};
   const start=performance.now();
   if(!await r.prepareAsync(s,phase,opt))throw Error('prepare');
   const prep=performance.now();
   if(!r.draw(s,phase,w,h,opt))throw Error('draw');
   const draw=performance.now();
   if(!await r.waitForGpu(opt))throw Error('gpu');
   console.log(JSON.stringify({links,prepare:Math.round(prep-start),draw:Math.round(draw-prep),wait:Math.round(performance.now()-draw)}));
   const img=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,img);
   if(gl.isContextLost()||gl.getError())throw Error('GPU error on '+id);
   return img;
  }
  const bright=(a,i)=>Math.max(a[i],a[i+1],a[i+2]);
  function mae(a,b){
   let sum=0;
   for(let i=0;i<a.length;i+=4)sum+=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
   return sum/(a.length/4);
  }
  const lit=a=>{let n=0;for(let i=0;i<a.length;i+=4)if(bright(a,i)>12)n++;return n};
  const out={};
  try{
   for(const slug of tests){
    const res=await fetch('./previews/'+slug+'.prisma.json'+(build?'?v='+build:''));
    console.log(JSON.stringify({begin:slug})); const {state:s}=readPreset(await res.text());
    const render=(part,patch={},phase=.8,preview=true)=>frame(part?slug+'-'+part:'',{...s,...patch},phase,preview);


    const exposed={...s,finishEnabled:false,lightBounce:.74,roughness:.18,metal:.21,transparency:.46,refraction:1.55,
     pVolumeSource:0,pVolumeDensity:2.1,pVolumeSmoke:.48,pVolumeContinuity:.43,sceneGrains:.45,filCount:2400,filLength:.18,filWidth:.009,filWind:.21};
    const phase=2.27;
    const a=await render('',exposed,phase);

    const glass=await render('',{...exposed,transparency:0},phase);
    const fibres=await render('',{...exposed,filLength:0},phase);
    const fog=await render('',{...exposed,pVolumeContinuity:0},phase);
    const grain=await render('',{...exposed,sceneGrains:.94},phase);
    const motion=await render('',{...exposed,bendY:.44,rotateY:18},phase+.37);
    const ret=await render('',exposed,phase);
    const q={slug,lit:lit(a),glass:mae(a,glass),fibres:mae(a,fibres),fog:mae(a,fog),grain:mae(a,grain),motion:mae(a,motion),back:mae(a,ret)};
    console.log(JSON.stringify(q));out[slug]=q;
   }
   return out;
  }finally{r.dispose()}
 },{tests,build});
 const rows=Object.values(result);
 for(const key of ['glass','fibres','fog','grain','motion'])console.log(key,rows.filter(q=>!q[key]).map(q=>q.slug));
 assert.equal(rows.length,tests.length);
 assert(rows.every(q=>Number.isFinite(q.back)&&q.lit>0&&q.motion>0&&q.glass>0&&q.grain>0&&q.fibres>0&&q.fog>0));
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}