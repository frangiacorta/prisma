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
    fieldPattern:1,fieldRadius:1.2,fieldTint:.9,fieldGrainSize:.55,
    parameterRoutes:[{source:'roughness',target:'positionX',inputStart:.1,inputEnd:.7,bend:-.5,depth:.065,enabled:true},
     {source:'fieldX',target:'fieldRadius',inputStart:.44,inputEnd:.56,depth:.11,delayMs:375,enabled:true}],
    imageGraph:imageGraphRecipe('weave'),finishEnabled:true});
   s.motions={deform1Gain:{enabled:true,mode:'wave',curve:'sine',amplitude:.27,phase:0,cycles:1,clock:'loop',direction:1},
    fieldX:{enabled:true,mode:'wave',curve:'sine',amplitude:.8,phase:0,cycles:1,clock:'loop',direction:1}};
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
  for(const entry of ['renderer.js','image-graph.js','image-graph-gpu.js','deformation-stack.js','parameter-routing.js','spatial-field.js','spatial-deformation.js','still-antialias.js'])assert.ok(html.includes(entry),entry);
  const wall=await offline.newPage();wall.on('pageerror',err=>errors.push(err.message));
  const opened=performance.now();
  await wall.goto(pathToFileURL(file).href);
  await wall.waitForFunction(()=>{
   const e=document.querySelector('#error');if(e&&!e.hidden)throw Error(e.textContent);
   const art=document.querySelector('#art'),status=art?.nextElementSibling;
   if(status!==e&&status&&!status.hidden&&status.textContent!=='Preparo il wallpaper…')throw Error(status.textContent);
   return e&&status!==e&&status?.hidden&&art.width===innerWidth&&art.height===innerHeight;
  },null,{timeout:90000}).catch(async cause=>{
   const state=await wall.evaluate(()=>{
    const canvas=document.querySelector('#art'),status=canvas?.nextElementSibling;
    return {visibility:document.visibilityState,drawingBuffer:[canvas?.width,canvas?.height],viewport:[innerWidth,innerHeight],
     message:status?.hidden?'':status?.textContent,error:document.querySelector('#error')?.textContent};
   });
   throw Error('Primo fotogramma '+name+': '+JSON.stringify(state),{cause});
  });
  const firstFrameMs=Math.round(performance.now()-opened);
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
  if(grains===.5){
   // Headless Chrome keeps all tabs visible. Model the interval in which a
   // background tab receives no animation callbacks, then resume at its old phase.
   await wall.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    window.wallpaperTestTime+=53000;
    delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
   });
   await wall.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(compare(await pixels(),b).max,0,'Il ritorno alla scheda mantiene la fase.');
   await wall.setViewportSize({width:160,height:96});
   await wall.evaluate(()=>window.wallpaperTestTime+=32);
   await wall.waitForFunction(()=>document.querySelector('#art').width===160&&document.querySelector('#art').height===96);
   const resized=await pixels();assert.equal(resized.length,160*96*4);
   assert.ok(resized.some((value,i)=>i%4!==3&&value>35),'Lo sfondo ridimensionato contiene la scena.');
  }
  const direct=await studio.evaluate(async({scene,size})=>{
   const [{Renderer},{normalizeCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
   const r=new Renderer(document.createElement('canvas')),s=normalizeCreation(scene);
   const draw=async(state,t)=>{
    const o={preview:true,quality:'fast',liveDynamics:true};const phase=t*2*Math.PI;
    if(!await r.prepareAsync(state,phase,o)||!r.draw(state,phase,size,size,o)||!await r.waitForGpu(o))throw Error('Render incompleto');
    const gl=r.gl,p=new Uint8Array(size*size*4);gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,p);return Array.from(p);
   };
   try{const frames=[await draw(s,0),await draw(s,.25),await draw({...s,imageGraph:null},0),
    await draw({...s,deform1Kind:0,deform2Kind:0},0),await draw({...s,parameterRoutes:[]},0),
    await draw({...s,fieldTint:0,fieldGrainSize:0},0)];
    if(s.sceneGrains===.5){
     const point={id:1,enabled:false,mode:'attract',x:.36,y:.18,z:0,radius:1.55,strength:1.5,swirl:.25};
     frames.push(await draw({...s,forcePoints:[point]},.25),await draw({...s,forcePoints:[{...point,enabled:true}]},.25),await draw(s,.25));
    }
    return frames;}
   finally{r.dispose();}
  },{scene,size});
  const check={inizio:compare(a,direct[0]),quarto:compare(b,direct[1]),moto:compare(a,b),rete:compare(a,direct[2]),deformazioni:compare(a,direct[3]),collegamento:compare(a,direct[4]),campo:compare(a,direct[5])};
  if(grains===.5){
   const full=compare(direct[1],direct[6]),force=compare(direct[1],direct[7]),restored=compare(direct[1],direct[8]);
   assert.equal(full.max,0,'Programma completo e variante con sole deformazioni');
   assert.ok(force.changed>.01,'La forza riattivata agisce sulla scena mista');
   assert.equal(restored.max,0,'Il ritorno alla variante iniziale conserva tutti i pixel');
   console.log('varianti miste',JSON.stringify({full,force,restored}));
  }
  console.log(name,firstFrameMs+' ms',Buffer.byteLength(html),JSON.stringify(check));
  assert.ok(check.inizio.mean<.5&&check.quarto.mean<.5);
  assert.ok([check.moto,check.rete,check.deformazioni,check.collegamento,check.campo].every(e=>e.changed>.025));
  await wall.close();
 }
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
}finally{
 await browser.close();for(const f of files)await unlink(f);await rmdir(dir);
}
