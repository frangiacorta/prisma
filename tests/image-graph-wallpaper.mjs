import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {mkdtemp,readFile,unlink,rmdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const root=process.argv[2]?path.resolve(process.argv[2]):fileURLToPath(new URL('../',import.meta.url));
const origin='http://localhost:8416/',size=128,dir=await mkdtemp(path.join(os.tmpdir(),'prisma-wallpaper-'));
const files=[],browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:900}}),studio=await context.newPage();
 const errors=[];studio.on('pageerror',err=>errors.push(err.message));
 await context.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1))||'index.html';
  return r.fulfill({path:path.join(root,file)}).catch(()=>r.fulfill({status:404}));
 });
 await studio.goto(origin);
 await studio.waitForFunction(()=>window.prismaReady,null,{timeout:85000});
 const offline=await browser.newContext({serviceWorkers:'block',offline:true,viewport:{width:size,height:size},deviceScaleFactor:1});
 const external=[];await offline.route(/^https?:\/\//,r=>{external.push(r.request().url());return r.abort();});
 await offline.addInitScript(()=>{
  // Hold time while the driver's asynchronous shader compilation finishes.
  const raf=window.requestAnimationFrame.bind(window);window.wallpaperTestTime=100;
  window.requestAnimationFrame=cb=>raf(()=>cb(window.wallpaperTestTime));
 });
 const compare=(a,b)=>{
  let sum=0,changed=0,max=0;for(let i=0;i<a.length;i+=4){const d=Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])));max=Math.max(max,d);sum+=d;if(d>3)changed++;}
  return {mean:sum*4/a.length,changed:changed*4/a.length,max};
 };
 for(const [name,grains] of [['superficie',0],['granelli',1],['misto',.5]]){
  const scene=await studio.evaluate(async grains=>{
   const {newCreation}=await import('./creative-model.js'),{imageGraphRecipe}=await import('./image-graph.js');
   const s=newCreation();Object.assign(s,{engine:'solid',sceneGrains:grains,grainSource:'body',baseForm:2,stretchX:1.13,stretchY:.85,
    duration:4,speed:1,keepMotionSpeed:false,perfectLoop:true,background:'#040810',roughness:.4,metal:.25,
    palette:['#81260c','#f7a262','#46b5be'],pCount:7000,pSize:2.6,pFill:.1,grainMotion:false,
    deform1Kind:1,deform1Axis:1,deform1Center:-.15,deform1Gain:.82,deform1Width:1,
    deform2Kind:2,deform2Axis:0,deform2Gain:-.76,deform2Width:1.15,
    parameterRoutes:[{source:'roughness',target:'positionX',inputStart:.1,inputEnd:.7,bend:-.5,depth:.065,enabled:true}],
    imageGraph:imageGraphRecipe('weave'),finishEnabled:true});
   s.motions={deform1Gain:{enabled:true,mode:'wave',curve:'sine',amplitude:.27,phase:0,cycles:1,clock:'loop',direction:1}};
   return s;
  },grains);
  // Import and download from the same controls used in Studio.
  const project={prismaProject:2,name:'Prova HTML '+name,state:scene,ratio:1,phase:0};
  await studio.locator('#project-file').setInputFiles({name:name+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await studio.waitForFunction(name=>document.querySelector('#art-name').textContent===name,project.name);
  await studio.locator('#export-open').click();
  const item=studio.locator('[data-export="wallpaper"]'),file=path.join(dir,name+'.html');
  assert.ok(await item.isVisible(),'Export HTML accessibile dalla scena '+name);
  await item.click();const pending=studio.waitForEvent('download',{timeout:90000});await studio.locator('#download').click();
  const download=await pending;await download.saveAs(file);
  files.push(file);await studio.locator('#export-close').click();
  const html=await readFile(file,'utf8');
  for(const entry of ['renderer.js','image-graph.js','image-graph-gpu.js','deformation-stack.js','parameter-routing.js'])assert.ok(html.includes(entry),entry);
  const wall=await offline.newPage();wall.on('pageerror',err=>errors.push(err.message));
  await wall.goto(pathToFileURL(file).href);
  await wall.waitForFunction(()=>{
   const e=document.querySelector('#error');if(e&&!e.hidden)throw Error(e.textContent);
   const art=document.querySelector('#art'),status=art?.nextElementSibling;
   return e&&status!==e&&status?.hidden&&art.width===innerWidth&&art.height===innerHeight;
  },null,{timeout:90000});
  const pixels=()=>wall.evaluate(()=>{
   const art=document.querySelector('#art'),gl=art.getContext('webgl2'),p=new Uint8Array(art.width*art.height*4);
   gl.readPixels(0,0,art.width,art.height,gl.RGBA,gl.UNSIGNED_BYTE,p);return Array.from(p);
  });
  const a=await pixels();
  await wall.evaluate(()=>window.wallpaperTestTime=1100);
  await wall.waitForFunction(first=>{
   const art=document.querySelector('#art'),gl=art.getContext('webgl2'),p=new Uint8Array(art.width*art.height*4);
   gl.readPixels(0,0,art.width,art.height,gl.RGBA,gl.UNSIGNED_BYTE,p);return p.some((v,i)=>i%4!==3&&Math.abs(v-first[i])>4);
  },a,{timeout:30000});
  const b=await pixels();
  const direct=await studio.evaluate(async({scene,size})=>{
   const [{Renderer},{normalizeCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
   const r=new Renderer(document.createElement('canvas')),s=normalizeCreation(scene);
   const draw=async(state,t)=>{
    const o={preview:true,quality:'fast',liveDynamics:true};const phase=t*2*Math.PI;
    if(!await r.prepareAsync(state,phase,o)||!r.draw(state,phase,size,size,o)||!await r.waitForGpu(o))throw Error('Render incompleto');
    const gl=r.gl,p=new Uint8Array(size*size*4);gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,p);return Array.from(p);
   };
   try{return [await draw(s,0),await draw(s,.25),await draw({...s,imageGraph:null},0),
    await draw({...s,deform1Kind:0,deform2Kind:0},0),await draw({...s,parameterRoutes:[]},0)];}
   finally{r.dispose();}
  },{scene,size});
  const check={inizio:compare(a,direct[0]),quarto:compare(b,direct[1]),moto:compare(a,b),rete:compare(a,direct[2]),deformazioni:compare(a,direct[3]),collegamento:compare(a,direct[4])};
  console.log(name,Buffer.byteLength(html),JSON.stringify(check));
  assert.ok(check.inizio.mean<.5&&check.quarto.mean<.5);
  assert.ok([check.moto,check.rete,check.deformazioni,check.collegamento].every(e=>e.changed>.025));
  await wall.close();
 }
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
}finally{
 await browser.close();for(const f of files)await unlink(f);await rmdir(dir);
}
