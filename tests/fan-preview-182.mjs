import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu-shader-disk-cache','--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const root=new URL(process.env.PRISMA_URL||server.url);
 const url=new URL('fan-preview-test',root).href;
 // Pages may still serve an old, unversioned module during a rollout.
 // Pin both entry modules to the same build as the app and its imports.
 const build=root.searchParams.get('build');
 const imports={};
 if(build){
  assert.match(build,/^[a-f0-9]{12}$/);
  for(const name of ['./renderer.js','./creative-model.js','./spatial-deformation.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.text().slice(-240));});

 const folder=process.env.PRISMA_CAPTURES;
 if(folder){
  const {mkdirSync,writeFileSync}=await import('node:fs');
  mkdirSync(folder,{recursive:true});
  await page.exposeFunction('save',(i,data)=>writeFileSync(folder+'/fan-'+String(i).padStart(3,'0')+'.png',Buffer.from(data.split(',')[1],'base64')));
 }
 const stats=await page.evaluate(async count=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation}=await import('./creative-model.js');
  const r=new Renderer(document.createElement('canvas'));
  const opts={preview:true,quality:'fast'};
  const s={...newCreation(),volume:.9,scale:1.04,sceneGrains:0,structFan:1,structPetalCount:9,
   structFold:.43,structCurl:.41,structRuffle:.23,rotateX:28,rotateZ:-36,thinShell:1,transparency:.72,
   metal:.19,iridescence:.68,cellPearl:.5,roughness:.36,seed:487,exposure:-.15,
   palette:['#ff9974','#316695','#bcb7ff'],fieldX:.68,fieldY:-.05,fieldZ:.42,fieldRadius:1.,fieldAngle:36,fieldTilt:-12,fieldSoftness:.64};
  let links=0;
  const shader=WebGL2RenderingContext.prototype.linkProgram;
  WebGL2RenderingContext.prototype.linkProgram=function(...a){links++;return shader.apply(this,a)};
  const frames=[],w=folderWidth(count),h=w*3/4;
  function folderWidth(n){return n>6?640:384;}
  for(let i=0;i<=count;i++){
   const k=i===count?0:.5-.5*Math.cos(2*Math.PI*i/count);
   const patch={...s,fieldShift:.86*k,fieldTwist:63*k};
   const t=performance.now();
   if(!await r.prepareAsync(patch,.3,opts)||!r.draw(patch,.3,w,h,opts))throw Error('Missing draw');
   const cp=r.cooperativePreview;
   if(!cp?.job)throw Error('Not a cooperative preview');
   await cp.job.promise;cp.checkError();
   if(!cp.stats||cp.worker.gl.getError()||r.gl.getError())throw Error('Invalid buffers');
   const data=r.canvas.toDataURL();
   frames.push({i,ms:Math.round(performance.now()-t),links,data});
   if(i===0)r.primeBrush(patch,.3);
   if(window.save)await window.save(i,data);
  }
  return {first:frames[0].ms,firstMove:frames[1].ms,links:frames.at(-1).links-frames[0].links,
   same:frames[0].data===frames.at(-1).data,unique:new Set(frames.map(f=>f.data)).size,
   times:frames.slice(1).map(f=>f.ms)};
 },folder?60:6);
 console.log(JSON.stringify(stats));
 assert.equal(stats.links,0);assert(stats.same);assert(stats.unique>2);
}finally{await b.close();server?.server.close()}
