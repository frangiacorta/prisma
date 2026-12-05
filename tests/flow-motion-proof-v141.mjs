import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

// Pass --before=<v140 checkout> to compare with the actual prior release.
// Without --film the same check samples the poses and exercises the live deck.
const args=process.argv.slice(2),film=args.includes('--film');
const runtime=['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url)))
 .find(p=>existsSync(path.join(p,'renderer.js')));
const output=path.resolve('local','flow-proof-v141');
const baseline=args.find(a=>a.startsWith('--before='))?.slice(9);
const compare=film||Boolean(baseline);
const previous=path.resolve(baseline||path.join(output,'dist','client','studio'));
if(compare)assert(existsSync(path.join(previous,'renderer.js')),'Pass --before=<Prisma Studio v140 checkout> to compare releases.');
const bin='local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe';
const ffmpeg=process.env.FFMPEG_PATH||(existsSync(bin)?path.resolve(bin):'ffmpeg');
const ff=args=>execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],{maxBuffer:12e6});
const width=film?448:320,height=Math.round(width*9/16),fps=20,frames=70;
const scenes=[[3,'Anello','loop','loopKnot',.05],[5,'Treccia','braid','pTravel',0],[52,'Ventaglio','fan','botBranchBend',-.85]];
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8417/',errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.route(origin+'**',route=>{
  const [,version,...parts]=new URL(route.request().url()).pathname.split('/');
  if(!version)return route.fulfill({contentType:'text/html',body:'<main></main>'});
  const source=version==='before'?previous:runtime;
  return route.fulfill({path:path.join(source,...parts)});
 });
 await page.goto(origin);
 const reports=[];
 for(const [index,[step,name,topology,control,newValue]] of scenes.entries()){
  const info=await page.evaluate(async({step,width,height,name,compare})=>{
   const decks=[];
   const options={preview:true,quality:'fast',liveDynamics:true,geometryBudget:1,cooperative:false};
   for(const version of compare?['before','after']:['after']){
    const modules=['playground-engine','playground-model','playground-flow','flow-model'];
    const [{PlaygroundEngine},{normalizePlayground},{flowScene},{normalizeFlow}]=await Promise.all(
     modules.map(m=>import('./'+version+'/'+m+'.js')));
    const flow=normalizeFlow({seed:417,step,mood:'organic',colors:'auto',variety:.91,intensity:.86});
    const scene=flowScene(flow),s=scene.state;
    for(const k of ['rotateX','rotateY','rotateZ','positionX','positionY','scale','environmentAngle','environmentPower']){
     if(s.motions[k])s.motions[k].enabled=false;
    }
    for(const lamp of s.lights){lamp.orbit.enabled=false;lamp.pulse.enabled=false;}
    s.animateLight=false;s.animateRotation=false;s.environmentRotate=false;
    s.finishEnabled=false;
    const config=normalizePlayground({autoQuality:false,mix:0,decks:{A:scene,B:scene}});
    config.resolution=height;config.modulations=[];config.sequence.enabled=false;
    const engine=new PlaygroundEngine(document.createElement('canvas'),config);
    cancelAnimationFrame(engine.raf);engine.animationWindow={requestAnimationFrame:()=>0,cancelAnimationFrame:()=>{}};
    if(!await engine.load('A',scene))throw Error('Loading '+version+' '+name);
    const deck=engine.decks.A;
    // Both releases use the same camera, lamp positions, light powers and phase.
    decks.push({engine,deck,start:scene.phase,metadata:{seed:s.seed,phase:scene.phase,duration:s.duration,
     topology:scene.score.recipe.topology,palette:s.palette,pose:[s.positionX,s.positionY,s.scale,s.rotateX,s.rotateY,s.rotateZ],
     lights:s.lights.map(({x,y,z,power,color})=>[x,y,z,power,color])}});
   }
   const sheet=document.createElement('canvas');sheet.width=width*2;sheet.height=height+42;
   const g=sheet.getContext('2d',{alpha:false});
   async function render({deck},phase){
    const r=deck.renderer,s=deck.state;
    if(!await r.prepareAsync(s,phase,options)||!r.draw(s,phase,width,height,options)||!await r.waitForGpu(options))
     throw Error('Incomplete '+name);
    if(r.gl.getError()!==r.gl.NO_ERROR)throw Error('WebGL error: '+name);
   }
   function signature(canvas){
    const c=document.createElement('canvas');c.width=64;c.height=36;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,64,36);
    return Array.from(ctx.getImageData(0,0,64,36).data).filter((_,i)=>i%4!==3);
   }
   const diff=(a,b)=>a.reduce((total,x,i)=>total+Math.abs(x-b[i]),0)/a.length;
   window.proofFrame=async(second,save)=>{
    for(const [i,d] of decks.entries()){
     const phase=d.start+second*d.deck.state.speed*2*Math.PI/d.deck.state.duration;
     await render(d,phase);
     g.drawImage(d.deck.canvas,i*width,0,width,height);
    }
    g.fillStyle='#17191d';g.fillRect(0,height,sheet.width,42);g.font='600 15px Segoe UI,sans-serif';
    g.fillStyle='#f0f0ec';g.fillText(name+'  ·  v140',12,height+25);g.fillText(name+'  ·  v141',width+12,height+25);
    g.font='12px Segoe UI,sans-serif';g.textAlign='right';g.fillStyle='#bbc3c9';
    for(const x of [width,width*2])g.fillText('Camera e luci ferme',x-11,height+25);
    g.textAlign='left';
    return {image:save?sheet.toDataURL('image/jpeg',.965).split(',')[1]:null,
     sign:save?null:decks.map(d=>signature(d.deck.canvas))};
   };
   window.checkLive=async({control,newValue,hybrid})=>{
    const d=decks.at(-1),{engine,deck}=d,phase=d.start+.85;
    await render(d,phase);const original=signature(deck.canvas),before=deck.state[control];
    if(!deck.playing||!engine.setParameter('A',control,newValue))throw Error('Live control rejected: '+control);
    await render(d,phase);const difference=diff(original,signature(deck.canvas));
    engine.setParameter('A',control,before);
    if(engine.snapshot().decks.A.state[control]!==before)throw Error('Control was not restored');
    let mixDifference=0,grainRange=0;
    if(hybrid){
     for(const track of Object.values(deck.state.motions))track.enabled=false;
     engine.setParameter('A','sceneGrains',0);await render(d,phase);const body=signature(deck.canvas);
     engine.setParameter('A','sceneGrains',.5);await render(d,phase);const middle=signature(deck.canvas);
     engine.setParameter('A','sceneGrains',1);await render(d,phase);const grains=signature(deck.canvas);
     mixDifference=Math.min(diff(body,middle),diff(middle,grains));
     const sorted=[...grains].sort((a,b)=>a-b);grainRange=sorted[Math.floor(sorted.length*.99)]-sorted[Math.floor(sorted.length*.05)];
     if(!deck.state.pCount||!deck.state.pOpacity)throw Error('Grain endpoint has no visible grain material');
     // Store the number explicitly chosen by the performer, including zero.
     engine.setParameter('A','pCount',0);engine.setParameter('A','sceneGrains',.3);
     if(engine.snapshot().decks.A.state.pCount!==0)throw Error('Forced a new grain population');
    }
    engine.tick(1000);engine.tick(1100);
    if(deck.phase<=d.start||engine.lastRenderError)throw Error(engine.lastRenderError||'Stopped during editing');
    return {control,before,newValue,difference,mixDifference,grainRange};
   };
   window.closeProof=()=>decks.forEach(d=>d.engine.dispose());
   return decks.map(d=>d.metadata);
  },{step,name,width,height,compare});
  if(compare)assert.deepEqual(info[0],info[1],name+' must share the construction, camera, light and timeline');
  assert.equal(info.at(-1).topology,topology);
  const before=await page.evaluate(()=>window.proofFrame(0,false)),after=await page.evaluate(()=>window.proofFrame(3.4,false));
  const delta=(a,b)=>a.reduce((n,x,i)=>n+Math.abs(x-b[i]),0)/a.length;
  const movement=after.sign.map((s,i)=>delta(s,before.sign[i]));
  assert(movement.at(-1)>1,name+' appears still: '+movement);
  if(film){
   for(let i=0;i<frames;i++){
    const {image}=await page.evaluate(({i,fps})=>window.proofFrame(i/fps,true),{i,fps});
    const n=index*frames+i;
    await writeFile(path.join(output,'frame-'+String(n).padStart(4,'0')+'.jpg'),Buffer.from(image,'base64'));
   }
  }
  const live=await page.evaluate(args=>window.checkLive(args),{control,newValue,hybrid:index===0});
  assert(live.difference>.35,JSON.stringify(live));
  if(index===0)assert(live.mixDifference>.3&&live.grainRange>15,JSON.stringify(live));
  const row={name,step,movement,live};console.log(JSON.stringify(row));reports.push(row);
  await page.evaluate(()=>window.closeProof());
 }
 assert.deepEqual(errors,[]);
 await writeFile(path.join(output,'results.json'),JSON.stringify(reports,null,2));
 if(film){
  const movie=path.join(args.includes('--publish')?path.join(runtime,'previews'):output,'flow-movimento-v141.mp4');
  ff(['-framerate',String(fps),'-i',path.join(output,'frame-%04d.jpg'),'-frames:v',String(frames*scenes.length),
   '-c:v','libx264','-preset','medium','-crf','16','-pix_fmt','yuv420p','-an','-movflags','+faststart',movie]);
  const hashes=ff(['-i',movie,'-f','framemd5','-']).toString().split(/\r?\n/).filter(l=>l.startsWith('0,')).map(l=>l.split(',').at(-1).trim());
  assert.equal(hashes.length,frames*scenes.length);assert(new Set(hashes).size>hashes.length*.96,'Duplicated movie frames');
  console.log('Verified',movie,hashes.length,'frames');
 }
}finally{await browser.close();}
