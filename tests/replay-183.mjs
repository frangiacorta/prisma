import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const root=new URL(process.env.PRISMA_URL||server.url);
 const url=new URL('replay-test',root).href;
 // Pages may still serve an old, unversioned module during a rollout.
 // Pin both entry modules to the same build as the app and its imports.
 const build=root.searchParams.get('build');
 const imports={};
 if(build){
  assert.match(build,/^[a-f0-9]{12}$/);
  for(const name of ['./renderer.js','./creative-model.js','./performance-session.js','./performance-review.js','./performance-take.js','./playground-mixer.js','./playground-deck-buffer.js','./playground-model.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.text().slice(-240));});
 const folder=process.env.PRISMA_CAPTURES;
 if(folder){
  const {mkdirSync,writeFileSync}=await import('node:fs');
  mkdirSync(folder,{recursive:true});
  await page.exposeFunction('save',(name,data)=>writeFileSync(folder+'/'+name,Buffer.from(data.split(',')[1],'base64')));
 }
 const result=await page.evaluate(async mid=>{
  const {Renderer}=await import('./renderer.js'),{newCreation}=await import('./creative-model.js');
  const {normalizePlayground}=await import('./playground-model.js');
  const {PerformanceTake}=await import('./performance-take.js');
  const {reviewPerformance}=await import('./performance-review.js');
  const {SessionRecorder,openSession}=await import('./performance-session.js');
  const {PlaygroundMixer}=await import('./playground-mixer.js');
  const {enableDeckPrecision}=await import('./playground-deck-buffer.js');
  const ratio=1.5,deck=(name)=>({name,ratio,r:new Renderer(document.createElement('canvas'))});
  const mix=new PlaygroundMixer(document.createElement('canvas'));
  const tape=new PerformanceTake(),A=deck('A'),B=deck('B'),w=288,h=192;
  for(const d of [A,B])d.renderer=d.r;
  for(const d of [A,B])enableDeckPrecision(d.r.gl);
  const scene={...newCreation(),scale:.52,volume:.9,sceneGrains:0,finishEnabled:true,finishFeedback:true,
   finishFeedbackMemory:.94,finishFeedbackZoom:.034,finishFeedbackAngle:6,finishFeedbackMix:1,finishFeedbackThreshold:.02};
  if(mid)Object.assign(scene,{finishFeedbackLumen:.4,finishPrintLife:.8,finishFeedbackInk:.3});
  const filters=Object.fromEntries(Object.entries(scene).filter(([k])=>k.startsWith('finish')));
  Object.assign(filters,{finishFeedbackMemory:.82,finishFeedbackAngle:-9,finishFeedbackZoom:.042});
  const config={...normalizePlayground({}),bpm:128,transition:'fade',direction:1,master:1,flow:{enabled:false}};
  const ref=new Map(),sample=(canvas)=>{
   const gl=canvas.getContext('webgl2');
   if(canvas.width!==w||canvas.height!==h)throw Error('Resolution changed '+canvas.width+' × '+canvas.height);
   const p=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
   if(gl.getError()||gl.isContextLost())throw Error('Invalid readback');return p;
  };
  tape.session=new SessionRecorder(ratio);
  let t=0,pending=null;
  for(let n=mid?-30:0;n<83;n++){
   const dt=n%3?.014:.032;t+=dt;
   for(const [i,d] of [A,B].entries()){
    // The decks render independently and often repeat an old frame.
    if(n%(i?5:3)!==0)continue;
    if(n===3&&pending&&d===A){
     mix.upload(i,d.r.canvas);Object.assign(d,pending);continue;
    }
    const r=d.r,phase=n*.024;
    const state={...scene,dynAmount:i?0:.8,dynWind:1.6,palette:[i?'#dd8219':'#42c4ff'],positionX:Math.sin(n*.13+i*3)*.65,positionY:Math.cos(n*.16+i)*.44};
    const opts={quality:'fast',preview:true,liveDynamics:true,frameInterval:dt,cooperative:false};
    if(!await r.prepareAsync(state,phase,opts)||!r.draw(state,phase,w,h,opts))throw Error('live draw');
    await r.waitForGpu(opts);mix.upload(i,r.canvas);
    d.presentedDynamics=d.r.dynamicsFrame;d.lastScene=d.presented=state;d.presentedPhase=phase;d.presentedImage={w,h,n,dt};
   }
   config.mix=.43+.31*Math.cos(.092*n);
   mix.draw(config,w,h,filters,t,dt);
   if(n<0)continue;
   if(mid&&n===0){
    // A renderer has already submitted the frame the mixer will show
    // on tick 3. Recording must start from the texture still on air.
    const state={...A.presented,positionX:-.18},phase=.072;
    const opts={quality:'fast',preview:true,liveDynamics:true,frameInterval:.032,cooperative:false};
    if(!A.r.draw(state,phase,w,h,opts))throw Error('queued render');
    A.lastImage={w,h,n:3,dt:.032};
    pending={presentedDynamics:A.r.dynamicsFrame,lastScene:state,presented:state,presentedPhase:phase,presentedImage:A.lastImage};
    tape.session.prime({A,B},mix);
   }
   tape.sample(t,{A,B},config,filters,[1,1],{w,h,dt});
   if([0,5,69,72,81,82].includes(n))ref.set(n,sample(mix.canvas));
   if(window.save)await window.save('live-'+n+'.png',mix.canvas.toDataURL());
  }
  // A stationary deck was refined after the last live image. Its
  // sequence number stays unchanged, but its resolution and samples change.
  const final=new Renderer(document.createElement('canvas'));
  enableDeckPrecision(final.gl);
  B.lastScene=B.presented={...B.presented,finishFeedback:false};
  const pass={quality:'final',preview:false,cooperative:false,geometryBudget:1,stillPreview:true,samples:4};
  await final.prepareAsync(B.presented,B.presentedPhase,pass);
  if(!await final.drawAccumulated(B.presented,B.presentedPhase,w*2,h*2,pass))throw Error('Missing still pass');
  mix.upload(1,final.canvas);
  B.presentedImage={n:B.presentedImage.n,w:w*2,h:h*2,quality:'final',samples:4,budget:1};
  t+=.025;
  mix.draw(config,w,h,filters,t,.025);ref.set(83,sample(mix.canvas));
  tape.sample(t,{A,B},config,filters,[1,1],{w,h,dt:.025});
  final.dispose();
  const blob=await tape.session.finish(),session=await openSession(blob);
  if(mid&&(!session.echo||Object.keys(await session.echo()).length!==3))throw Error('Missing warm echo');
  if(window.save){
   const data=await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.readAsDataURL(blob)});
   await window.save('Scie.prisma',data);
  }
  const last=await session.at(82);
  if(!last.take.frames[last.i].A.image?.grid)throw Error('Missing dynamics');
  const engine={};reviewPerformance(engine,blob,session);
  const panel=engine.review,output=panel.querySelector('output'),seek=panel.querySelector('input'),canvas=panel.querySelector('canvas');
  const rows=[];
  for(const n of [0,82,5,72,69,81,82,83]){
   if(n){seek.value=String(n);seek.dispatchEvent(new Event('input'));}
   const goal=(await session.at(n)).time.toFixed(2)+' / ';
   const start=performance.now();
   while(!output.textContent.startsWith(goal)||!output.textContent.includes(' s ·')){
    if(performance.now()-start>30000)throw Error('Replay failed '+n+' '+output.textContent);
    await new Promise(resolve=>setTimeout(resolve,12));
   }
   if(panel.querySelectorAll('canvas').length!==1)throw Error('Stale overlay');
   if(window.save)await window.save('seek-'+n+'.png',canvas.toDataURL());
   const pixels=sample(canvas),original=ref.get(n);
   let count=0,max=0,error=0,lit=0;
   for(let i=0;i<pixels.length;i++)if(i%4!==3){
    const diff=Math.abs(pixels[i]-original[i]);if(diff)count++;
    max=Math.max(max,diff);error+=diff;if(pixels[i]>12)lit++;
   }
   rows.push({n,count,max,lit,mae:error/(w*h*3),ms:Math.round(performance.now()-start)});
  }
  seek.value='10';seek.dispatchEvent(new Event('input'));
  await new Promise(resolve=>setTimeout(resolve,20));
  seek.value='79';seek.dispatchEvent(new Event('input'));
  await new Promise(resolve=>setTimeout(resolve,30));
  seek.value='5';seek.dispatchEvent(new Event('input'));
  const goal=(await session.at(5)).time.toFixed(2)+' / ';
  const start=performance.now();
  while(!output.textContent.startsWith(goal)){
   if(performance.now()-start>30000)throw Error(output.textContent);
   await new Promise(resolve=>setTimeout(resolve,12));
  }
  const cancelled=sample(canvas).some((v,i)=>v!==ref.get(5)[i]);
  panel.close();mix.dispose();A.r.dispose();B.r.dispose();
  return {mid,rows,cancelled,bytes:blob.size};
 },!!process.env.PRISMA_MID_SET);
 console.log(JSON.stringify(result));
 assert(!result.cancelled);
 for(const row of result.rows){assert(row.lit>250);assert.equal(row.max,0,'frame '+row.n);}
}finally{await b.close();server?.server.close()}
