import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu-shader-disk-cache','--mute-audio','--disable-audio-input','--disable-audio-output']});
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
  for(const name of ['./renderer.js','./creative-model.js','./preset-files.js','./scene-pick.js','./particle-forces.js','./particle-paths.js','./control-help.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 page.on('console',m=>{if(m.text().startsWith('{')||m.type()==='error')console.log(m.text().slice(-240));});

 const folder=process.env.PRISMA_CAPTURES;
 if(folder)mkdirSync(folder,{recursive:true});
 await page.exposeFunction('saveVeil',(id,data)=>writeFileSync(folder+'/'+id+'.png',Buffer.from(data.split(',')[1],'base64')));
 const tests=[];
 const result=await page.evaluate(async ({capture,tests,build})=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const {presetDocument,readPreset}=await import('./preset-files.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const w=400,h=320,link=gl.linkProgram.bind(gl);
  let links=0;gl.linkProgram=(...a)=>{links++;return link(...a);};
  async function frame(id,patch={},phase=.8,preview=true,base={}){
   const s={...base,...patch},opt={preview,quality:preview?'fast':'high',cooperative:false};
   if(!await r.prepareAsync(s,phase,opt)||!(preview?r.draw(s,phase,w,h,opt):await r.drawTiled(s,phase,w,h,opt))||!await r.waitForGpu(opt))throw Error('Missing '+id);
   const img=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,img);
   if(gl.isContextLost()||gl.getError())throw Error('GPU error on '+id);
   if(capture&&id)await window.saveVeil(id,r.canvas.toDataURL());
   return img;
  }
  const bright=(a,i)=>Math.max(a[i],a[i+1],a[i+2]);
  const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n};
  function mae(a,b){
   let sum=0;
   for(let i=0;i<a.length;i+=4)sum+=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
   return sum/(a.length/4);
  }
  const lit=a=>{let n=0;for(let i=0;i<a.length;i+=4)if(bright(a,i)>12)n++;return n};
  function outside(a,b){
   let misses=0;
   for(let i=0;i<a.length;i+=4)if(bright(a,i)>12){
    let hit=false;
    for(let y=-3;y<=3&&!hit;y++)for(let x=-3;x<=3;x++)if(bright(b,i+4*(w*y+x))>3){hit=true;break;}
    if(!hit)misses++;
   }
   return misses/Math.max(1,lit(a));
  }
  const out={};
  try{
   const {PATH_DEFAULTS}=await import('./particle-paths.js');
   const points=[{x:-1,y:-.5},{x:-.86,y:.81},{x:.46,y:1},{x:1,y:-.46}];
   const line={...PATH_DEFAULTS,id:1,points,closed:true,strength:2.33,coverage:84};
   const block={...line,id:2,mode:'avoid',enabled:false,strength:3,radius:.35};
   const s={...newCreation(),grainSource:'cloud',engine:'particles',sceneGrains:1,pCount:5200,pSize:3,pOpacity:.78,pTrailCount:690,pTrailOpacity:.58,pTrailLength:.21,pTrailWidth:.63,grainDispersal:1,scale:1};
   const snaps=async full=>{
    const images=[];
    for(const [i,src] of [line,{...line,release:23,orbitTurns:3},{...line,strength:3,coverage:100},{...line,enabled:false}].entries()){
     const forcePaths=full?[src,block]:[src];
     images.push(await frame((full?'general':'route')+i,{...s,forcePaths},i*.91));
    }
    return images;
   };
   const start=performance.now(),single=await snaps(false);
   out.msFollow=performance.now()-start;
   const t=performance.now(),general=await snaps(true);
   out.msGeneral=performance.now()-t;
   out.mae=general.map((a,i)=>mae(a,single[i]));
   out.lit=single.map(lit);
   out.applied=mae(single[0],await frame('',{...s,forcePaths:[{...line,enabled:false},block]},0));
   out.avoid=mae(general[0],await frame('',{...s,forcePaths:[line,{...block,enabled:true}]},0));
   out.contain=mae(general[0],await frame('',{...s,forcePaths:[line,{...block,mode:'contain',enabled:true}]},0));
   out.links=links;
   out.recover=mae(single[0],await frame('',{...s,forcePaths:[line]},0));
   return out;
  }finally{r.dispose()}
 },{capture:!!folder,tests,build});
 console.log(JSON.stringify(result));
 assert(result.mae.every(x=>x<.02)&&result.lit.every(x=>x>200)&&result.recover<.02);
 assert(result.avoid>.1&&result.contain>.1&&result.applied>.1);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
