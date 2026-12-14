import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const root=new URL(process.env.PRISMA_URL||server.url);
 const url=new URL('contour-test',root).href;
 // Pages may still serve an old, unversioned module during a rollout.
 // Pin both entry modules to the same build as the app and its imports.
 const build=root.searchParams.get('build');
 const imports={};
 if(build){
  assert.match(build,/^[a-f0-9]{12}$/);
  for(const name of ['./renderer.js','./creative-model.js','./flow-vision.js','./flow-model.js','./flow-journey.js','./flow-evolution.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 const folder=process.env.PRISMA_CAPTURES;
 if(folder){
  const {mkdirSync,writeFileSync}=await import('node:fs');
  mkdirSync(folder,{recursive:true});
  await page.exposeFunction('save',(name,data)=>writeFileSync(folder+'/'+name,Buffer.from(data.split(',')[1],'base64')));
 }
 const report=await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js'),{newCreation}=await import('./creative-model.js');
  const {FlowProbe,ArtDirection,contourDistance}=await import('./flow-vision.js');
  const {normalizeFlow}=await import('./flow-model.js'),{JourneyMusic,journeyAt}=await import('./flow-journey.js');
  const {evolveScene}=await import('./flow-evolution.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const opts={quality:'fast',preview:true,liveDynamics:true,cooperative:false};
  const eye=new ArtDirection(),probe=new FlowProbe(gl);
  const a={medium:'body',topology:'round',distance:'mid'},b={...a,topology:'void'};
  const s={...newCreation(),scale:.8,volume:.85,background:'#000000',palette:['#eeeeee'],metal:0,roughness:.7,gloss:.1};
  async function frame(q,t,cycle,recipe,name){
   if(!await r.prepareAsync(q,0,opts)||!r.draw(q,0,480,270,opts))throw Error('Missing draw');
   await r.waitForGpu(opts);
   probe.poll(t,eye,cycle,recipe);
   gl.flush();
   if(window.save)await window.save(name+'.png',r.canvas.toDataURL());
   const then=performance.now();let move=false;
   while(probe.sync){
    if(performance.now()-then>5000)throw Error('GPU timeout');
    await new Promise(resolve=>setTimeout(resolve,5));
    move=probe.poll(t,eye,cycle,recipe);
   }
   if(gl.getError()||gl.isContextLost()||eye.history.at(-1)?.t!==t)throw Error('probe '+t);
   return {move,shape:eye.history.at(-1).contour};
  }
  const elapsed=9,f=normalizeFlow({mode:'single',intensity:.7,seed:1234,elapsed,enabled:true});
  const m=new JourneyMusic(),shapes=[],steps=[];
  for(const [i,tone] of ['#ff4318','#85e4ff','#f2ca18','#81ffc0','#d3acfb'].entries()){
   const q={...s,palette:[tone],lights:s.lights.map(l=>({...l,power:l.power*(.78+.15*i)}))};
   const {move,shape}=await frame(q,i*1.3,1,a,'tone-'+i);
   if(move)m.redirect(f,eye.intervention(f));
   shapes.push(shape);
   steps.push({tone,move,action:eye.lastMove,change:contourDistance(shapes[0],shape),fill:shape?.fill});
  }
  const ring=await frame({...s,shellRing:1},8,2,b,'ring');
  const cut=await frame(s,10,3,{...a,topology:'sphere'},'repeat');
  const penalty=[eye.penalty(a),eye.penalty(b)];
  const difference=contourDistance(shapes[0],ring.shape);
  const start=journeyAt(f,elapsed);
  for(let i=0;i<120;i++)m.advance(f,1/60);
  const altered=journeyAt(f,elapsed);
  const first=evolveScene(s,f,elapsed,null,start),last=evolveScene(s,f,elapsed,null,altered);
  const pre=await frame(first,14,4,a,'base');
  const post=await frame(last,16,5,a,'changed');
  probe.dispose();r.dispose();
  return {steps,penalty,difference,delta:contourDistance(pre.shape,post.shape),start:first._musicShell,end:last._musicShell};
 });
 console.log(JSON.stringify(report));
 assert(report.steps.every(s=>Number.isFinite(s.change)&&s.change<.105));
 assert.equal(report.steps[4].action,'unfold');
 assert(report.difference>.18);
 assert(report.penalty[0]>report.penalty[1]+.5);
 assert(report.delta>.11&&Number.isFinite(report.delta));
}finally{await b.close();server?.server.close()}
