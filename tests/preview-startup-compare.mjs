// node checks/preview-startup-compare.mjs path/to/previous path/to/current [rounds] [scene,...]
// Run with the GPU otherwise idle. Every timed navigation starts a new desktop
// Chrome process and profile. The OS graphics driver's own cache is untouched.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,access} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const [previous,current,rounds='2',names='campo-spaziale,primary-fear,simple']=process.argv.slice(2);
if(!previous||!current||!Number.isInteger(+rounds)||+rounds<1)throw Error('Provide previous and current Studio directories and a positive round count.');
const scenes=names.split(','),viewport={width:1366,height:850};
async function serve(root){
 root=path.resolve(root);
 try{await access(path.join(root,'renderer.js'));}catch{root=path.join(root,'web','studio');}
 await access(path.join(root,'renderer.js'));
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
 const server=createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
   if(!file.startsWith(root+path.sep))throw Error('Path outside Studio');
   const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(body);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {root,url:'http://127.0.0.1:'+server.address().port+'/',close:()=>{server.closeAllConnections();server.close();}};
}
function instrument(Type,seed){
 const log=window.__startupProbe={frames:[],idleCancelled:false},pending=new WeakMap(),seen=new Set();
 const draw=Type.prototype.draw,poll=Type.prototype.pollCompletion,refine=Type.prototype.drawAccumulated;
 Type.prototype.draw=function(s,phase,w,h){
  const done=draw.apply(this,arguments);
  if(done&&this.canvas.id==='art'&&(seed==null||s.seed===seed))pending.set(this,{w,h,submitted:performance.now()});
  return done;
 };
 Type.prototype.pollCompletion=function(){
  const state=poll.apply(this,arguments),frame=pending.get(this);
  if(!frame||this.completionSync)return state;
  pending.delete(this);const size=frame.w+'x'+frame.h;if(seen.has(size))return state;seen.add(size);
  // Inspect the default framebuffer only after the application's GPU fence.
  const gl=this.gl,complete=performance.now(),pixels=new Uint8Array(frame.w*frame.h*4),previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.readPixels(0,0,frame.w,frame.h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous);
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  log.gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  log.frames.push({...frame,complete,size,bytes:pixels.toBase64()});return state;
 };
 Type.prototype.drawAccumulated=async function(s,phase,w,h,options={}){
  const ok=await refine.apply(this,arguments);
  if(!ok&&options.cancelled?.()&&(seed==null||seed===s.seed))log.idleCancelled=true;
  return ok;
 };
}
function compare(a,b){
 a=Buffer.from(a,'base64');b=Buffer.from(b,'base64');assert.equal(a.length,b.length);
 let changedPixels=0,maxChannelDelta=0,total=0;
 for(let i=0;i<a.length;i+=4){
  let peak=0;for(let c=0;c<4;c++){const d=Math.abs(a[i+c]-b[i+c]);peak=Math.max(peak,d);total+=d;}
  if(peak)changedPixels++;maxChannelDelta=Math.max(maxChannelDelta,peak);
 }
 return {pixels:a.length/4,changedPixels,maxChannelDelta,meanChannelDelta:total/a.length};
}
async function interactive(host,scene){
 const project=scene==='simple'?null:JSON.parse(await readFile(path.join(host.root,'previews',scene+'.prisma.json'),'utf8'));
 const browser=await chromium.launch({channel:'chrome',headless:false});
 try{
  const page=await browser.newPage({viewport,deviceScaleFactor:1,serviceWorkers:'block'});
  await page.route(/\/renderer\.js(?:\?|$)/,async route=>{
   const res=await route.fetch();
   await route.fulfill({response:res,body:await res.text()+'\n;('+instrument.toString()+')(Renderer,'+JSON.stringify(project?.state.seed??null)+');'});
  });
  await page.goto(project?host.url+'?preset=previews/'+scene+'.prisma.json':host.url);
  await page.waitForFunction(()=>window.__startupProbe?.frames.some(f=>Math.max(f.w,f.h)>192),undefined,{timeout:150000});
  const idle=await page.waitForFunction(()=>{
   const el=document.querySelector('#art-refined'),label=document.querySelector('#preview-size')?.textContent||'';
   if(el&&!el.hidden&&(!document.querySelector('.still-switch')||label.endsWith('rifinita')))return {w:el.width,h:el.height,complete:performance.now()};
   return window.__startupProbe.idleCancelled&&{cancelled:true};
  },undefined,{timeout:60000}).then(h=>h.jsonValue()).catch(()=>({timeout:true}));
  const data=await page.evaluate(()=>window.__startupProbe);
  return {gpu:data.gpu,browser:browser.version(),frames:data.frames,idle};
 }finally{await browser.close();}
}
async function exportFrame(host,scene,material){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const pg=await browser.newPage({serviceWorkers:'block'});
  await pg.route(host.url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await pg.goto(host.url);
  return await pg.evaluate(async({scene,material})=>{
   const [{Renderer},{normalizeCreation,newCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
   const state=scene==='simple'?newCreation():(await(await fetch('./previews/'+scene+'.prisma.json')).json()).state;
   const r=new Renderer(document.createElement('canvas')),o={preview:false,quality:'final',samples:2,geometryBudget:1};
   try{
    const s=normalizeCreation({...state,...material});
    if(!await r.drawAccumulated(s,.32,144,128,o)||!await r.waitForGpu(o)||r.gl.getError())throw Error('Incomplete GPU export');
    const bytes=new Uint8Array(r.pixels().buffer);return bytes.toBase64();
   }finally{r.dispose();}
  },{scene,material});
 }finally{await browser.close();}
}
const before=await serve(previous),after=await serve(current);
try{
 const results=[],parity=[];
 for(let round=0;round<Number(rounds);round++)for(const scene of scenes){
  const captures=[];
  for(const [version,host] of [['previous',before],['current',after]]){
   const {frames,...info}=await interactive(host,scene);captures.push(frames);
   const times=frames.map(({size,submitted,complete})=>({size,submitted:Math.round(submitted),complete:Math.round(complete)}));
   const result={scene,version,round,...info,frames:times};results.push(result);console.log(JSON.stringify(result));
  }
  for(const a of captures[0]){const b=captures[1].find(f=>a.size===f.size);if(b)parity.push({scene,round,stage:a.size,...compare(a.bytes,b.bytes)});}
 }
 for(const scene of scenes)for(const material of scene==='campo-spaziale'?[{}, {baseForm:2,environment:'neon',textureWrinkles:.57,iridescence:.6,cellPearl:.44}]:[{}]){
  const a=await exportFrame(before,scene,material),b=await exportFrame(after,scene,material);
  parity.push({scene,stage:'export',material,...compare(a,b)});
 }
 console.log(JSON.stringify({viewport,dpr:1,results,parity},null,2));
}finally{before.close();after.close();}
