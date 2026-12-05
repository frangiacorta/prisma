import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=process.argv[2]||fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),origin='http://localhost:8417/';
 await page.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  return file?r.fulfill({path:path.join(root,file)}):r.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const [{Renderer},{createImageNode},{newCreation}]=await Promise.all([
   import('./renderer.js'),import('./image-graph.js'),import('./creative-model.js')]);
  const canvas=document.querySelector('canvas'),r=new Renderer(canvas),gl=r.gl;
  const info=gl.getExtension('WEBGL_debug_renderer_info'),hardware=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  const node=(op,id,inputs,params)=>{
   const n=createImageNode(op,id,inputs);Object.assign(n.params,params);return n;
  };
  const n=node('noise','grain',[],{scale:6,cycles:0,seed:702});
  const transform=node('transform','shift',['grain'],{angle:16,x:55,zoom:1.16,border:'mirror'});
  const blur=node('blur','soft',['shift'],{radius:24});
  const ramp=node('ramp','grad',[],{shape:'radial',width:.88});
  const mask=node('matte','mask',['soft','grad'],{low:.12,high:.74});
  const mix=node('composite','composite',['scene','mask'],{mix:.7,mode:'screen'});
  const graph={enabled:true,after:'scene',output:mix.id,nodes:[n,transform,blur,ramp,mask,mix]};
  const scene={...newCreation(),imageGraph:graph,finishEnabled:true,baseForm:2,rotateY:15};
  const options={preview:true,quality:'fast',trackTiming:false,cooperative:false};
  const different=(a,b)=>a.reduce((acc,v,i)=>acc+(v!==b[i]),0);
  function pixels(){
   const bytes=new Uint8Array(canvas.width*canvas.height*4);
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   if(gl.getError()!==gl.NO_ERROR)throw Error('Errore di rendering WebGL');
   return bytes;
  }
  async function frame(phase,w=192,h=128){
   if(!await r.prepareAsync(scene,phase,options)||!r.draw(scene,phase,w,h,options)||!await r.waitForGpu(options))
    throw Error('Render incompleto');
   return {image:pixels(),stats:r.lastImageGraphStats};
  }
  const cold=await frame(0),warm=await frame(.61);
  scene.positionX=.32;const live=await frame(1.7);
  r.imageGraphPass.release();const liveCold=await frame(1.7);
  transform.params.x=-94;const edit=await frame(1.7);
  r.imageGraphPass.release();const editCold=await frame(1.7);
  const resize=await frame(2.1,216,148),resizedWarm=await frame(2.1,216,148);
  transform.tracks.angle={enabled:true,cycles:1,amplitude:52,phase:0,mode:'wave'};
  const trackA=await frame(.23),trackB=await frame(2.26),seek=await frame(.23);
  r.imageGraphPass.release();const seekCold=await frame(.23);
  delete transform.tracks.angle;
  transform.drivers.angle={source:'roughness',depth:90};
  scene.roughness=0;const driveA=await frame(.23);
  scene.roughness=.85;const driveB=await frame(.23);
  r.imageGraphPass.release();const driveCold=await frame(.23);
  delete transform.drivers.angle;
  mask.inputs.reverse();const wire=await frame(.23);
  r.imageGraphPass.release();const wireCold=await frame(.23);
  transform.enabled=false;const bypass=await frame(.23);
  r.imageGraphPass.release();const bypassCold=await frame(.23);
  transform.enabled=true;n.params.cycles=2;
  const motion=await frame(.5),motionB=await frame(2.3),motionSeek=await frame(.5);
  r.imageGraphPass.release();const motionCold=await frame(.5);
  n.params.cycles=0;mask.inputs.reverse();scene.positionX=0;scene.roughness=.45;
  r.imageGraphPass.cacheBytes=1;const tiny=await frame(.5);
  const tinyNext=await frame(.5);
  r.imageGraphPass.cacheBytes=48*1024*1024;
  // Measure only the compositor at 1080p. Alternate two warmed configurations
  // so shader compilation and GPU clock warm-up do not favor either one.
  canvas.width=1920;canvas.height=1080;
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2'),timings={cached:[],uncached:[]};
  function finish(mode){
   r.imageGraphPass.cacheBytes=mode==='cached'?48*1024*1024:0;
   gl.clearColor(.2,.3,.4,1);gl.clear(gl.COLOR_BUFFER_BIT);r.finish(scene,options,.7);
  }
  if(timer){
   for(let repeat=0;repeat<4;repeat++){
    for(const mode of repeat%2?['uncached','cached']:['cached','uncached']){
     finish(mode);finish(mode);
     const q=gl.createQuery();gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
     for(let i=0;i<5;i++)finish(mode);
     gl.endQuery(timer.TIME_ELAPSED_EXT);gl.flush();
     const limit=performance.now()+8000;
     while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&performance.now()<limit)
      await new Promise(resolve=>setTimeout(resolve,10));
     if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(timer.GPU_DISJOINT_EXT))
      timings[mode].push(gl.getQueryParameter(q,gl.QUERY_RESULT)/5e6);
     gl.deleteQuery(q);
    }
   }
  }
  const deltas={warm:different(cold.image,warm.image),sceneMoved:different(warm.image,live.image),
   sceneReference:different(live.image,liveCold.image),edit:different(edit.image,live.image),
   editReference:different(edit.image,editCold.image),resize:different(resize.image,resizedWarm.image),
   track:different(trackA.image,trackB.image),seek:different(trackA.image,seek.image),seekReference:different(seek.image,seekCold.image),
   driver:different(driveA.image,driveB.image),driverReference:different(driveB.image,driveCold.image),
   wire:different(wire.image,driveB.image),wireReference:different(wire.image,wireCold.image),
   bypass:different(bypass.image,wire.image),bypassReference:different(bypass.image,bypassCold.image),
   motion:different(motion.image,motionB.image),motionSeek:different(motion.image,motionSeek.image),
   motionReference:different(motion.image,motionCold.image),budgetReference:different(tiny.image,tinyNext.image)};
  const brief=f=>({draws:f.stats.drawCalls,hits:f.stats.cacheHits,skipped:f.stats.savedCalls,noise:f.stats.noiseCooks,
   bytes:f.stats.cacheBytes,nodes:Object.fromEntries(f.stats.nodes.map(n=>[n.id,n.reused?'cached':n.skipped?'skipped':n.calls]))});
  const snapshot=Object.fromEntries(Object.entries({cold,warm,live,edit,resize,trackB,seek,driveB,motionB,tiny:tinyNext}).map(([k,f])=>[k,brief(f)]));
  r.dispose();return {hardware,deltas,snapshot,timings};
 });
 console.log(JSON.stringify(results,null,2));
 const {deltas,snapshot}=results;
 for(const [k,v] of Object.entries(deltas)){
  if(['sceneMoved','edit','track','driver','wire','bypass','motion'].includes(k))assert.ok(v>256,k+' affects pixels');
  else assert.equal(v,0,k+' matches fresh render');
 }
 assert.equal(snapshot.cold.draws,9);assert.equal(snapshot.warm.draws,3);
 assert.equal(snapshot.warm.nodes.mask,'cached');assert.equal(snapshot.warm.nodes.soft,'skipped');
 assert.equal(snapshot.live.nodes.composite,1);assert.equal(snapshot.warm.skipped,6);
 assert.equal(snapshot.edit.nodes.mask,1);assert.equal(snapshot.resize.nodes.mask,1);
 for(const key of ['trackB','seek','driveB'])assert.equal(snapshot[key].nodes.shift,1);
 assert.equal(snapshot.motionB.noise,1);assert.equal(snapshot.tiny.hits,0);assert.equal(snapshot.tiny.bytes,0);
}finally{await browser.close();}
