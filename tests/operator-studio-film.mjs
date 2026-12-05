import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const out=path.join(studio,'previews'),fps=24,seconds=3,probe=process.argv.includes('--probe'),verify=process.argv.includes('--verify-video');
const {imageGraphRecipe}=await import(pathToFileURL(path.join(studio,'image-graph.js')));
const stack={deform1Kind:1,deform1Axis:1,deform1Gain:.95,deform1Width:.8,
 deform2Kind:2,deform2Axis:2,deform2Gain:-.72,deform2Width:.9,deform2Center:.25,deformOrder:0};
const wave=(amplitude,phase=0)=>({enabled:true,mode:'wave',curve:'sine',amplitude,cycles:1,phase,clock:'loop',direction:1,pace:0,pacePhase:0,hold:0});
const projects=[];
for(const [index,source] of (verify?[]:['nodo-laccato','campo-fluido-granelli']).entries()){
 const s=JSON.parse(await readFile(path.join(out,source+'.prisma.json'),'utf8')).state;
 const film=index===0?'rete-di-studio':'rete-di-studio-granelli';
 const name=index===0?'Rete di studio · Rame satinato':'Rete di studio · Corrente di granelli';
 Object.assign(s,stack,{duration:seconds,motionPeriod:seconds,speed:1,keepMotionSpeed:false,perfectLoop:true,
  animateShape:false,animateRotation:false,animateColor:false,animateLight:false,
  finishEnabled:true,finishCompare:false,environmentRotate:false,focusBlur:0,focusTilt:0,
  dynAmount:0,flowWarpAmount:0,positionX:0,positionY:0,bgMode:'gradient',grounding:0,grain:0,
  motions:{deform2Gain:wave(.22,0),deform1Center:wave(.2,45),rotateY:wave(index?10:13,0)}});
 if(!index){
  Object.assign(s,{scale:1.14,positionX:.24,rotateX:42,rotateY:25,rotateZ:-17,loopBandCount:3,loopBands:.91,
   loopKnot:.75,loopTube:.27,loopFlat:.12,loopTwist:.21,loopWave:.07,
   filLength:.13,filWidth:.0024,filCount:4200,filCore:1,filBaseWidth:.12,filBaseHeight:.28,
   filBend:.35,filComb:.70,filClump:.22,filFrizz:.09,filVariation:.67,filColorScatter:.07,
   metal:.54,roughness:.27,gloss:.83,coat:.21,anisotropy:.34,environmentPower:1.05,
   palette:['#0b292c','#2a6563','#88ad91','#dfc382','#bc6a3d','#55372f','#1f4542'],
   colorSoftness:.17,background:'#131e21',background2:'#070c10',bgAngle:68,lightWrap:.12,exposure:.17});
  s.imageGraph=imageGraphRecipe('light');
  Object.assign(s.imageGraph.nodes[0].params,{exposure:-.44,gamma:.81});
  Object.assign(s.imageGraph.nodes[1].params,{radius:34});
  Object.assign(s.imageGraph.nodes[2].params,{mix:.77});
  s.imageGraph.nodes[1].tracks.radius=wave(14,35);
 }else{
  Object.assign(s,{scale:1.74,positionX:.21,rotateX:-26,rotateY:-35,rotateZ:-19,pCount:180000,pSize:1.35,
   pOpacity:.93,pSoftness:.64,pTrailCount:0,pTrailOpacity:0,pLinks:0,pVolumeContinuity:0,
   grainMotion:false,grainMotionVersion:1,grainMotionPhase:.21,grainMotionOffset:0,
   palette:['#171a32','#414b86','#a6bfe2','#f4be99','#a25b63','#492e46'],pColorScatter:.17,
   background:'#11101d',background2:'#04060b',bgAngle:32,pLighting:.75,environmentPower:1.12});
  s.imageGraph=imageGraphRecipe('weave');
  Object.assign(s.imageGraph.nodes[0].params,{scale:3.3,seed:331,cycles:1});
  Object.assign(s.imageGraph.nodes[1].params,{amountX:74,amountY:-46,neutral:.5});
  Object.assign(s.imageGraph.nodes[2].params,{strength:1.56});
  Object.assign(s.imageGraph.nodes[3].params,{radius:15});
  Object.assign(s.imageGraph.nodes[4].params,{mix:.55});
  s.imageGraph.nodes[1].tracks.amountX=wave(28,-35);
 }
 const project={prismaProject:2,name,ratio:1,phase:0,state:s};
 await writeFile(path.join(out,film+'.prisma.json'),JSON.stringify(project,null,2)+'\n');
 projects.push({film,project});
}
if(process.argv.includes('--projects'))process.exit(0);

const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8412/';
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',message=>{if(message.text().startsWith('Film · '))console.log(message.text());});
 await page.route(origin+'**',route=>{
  const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
  return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 await page.goto(origin);
 if(verify){
  const info=await page.evaluate(async()=>{
   const v=document.createElement('video');v.muted=true;v.preload='auto';
   const ready=new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=()=>fail(Error('Decodifica MP4 non riuscita'));});
   v.src=URL.createObjectURL(await (await fetch('./previews/rete-di-studio.mp4')).blob());document.body.append(v);await ready;
   const c=document.createElement('canvas');c.width=128;c.height=64;
   const g=c.getContext('2d',{willReadFrequently:true}),samples=[];
   await v.play();
   for(const time of [.1,1.21,2.77,3.04,4.22,5.81]){
    await new Promise(resolve=>{const check=(_,f)=>f.mediaTime>=time?resolve():v.requestVideoFrameCallback(check);v.requestVideoFrameCallback(check);});
    g.drawImage(v,0,48,v.videoWidth,v.videoHeight-48,0,0,c.width,c.height);
    const pixels=g.getImageData(0,0,c.width,c.height).data;
    let visible=0;for(let i=0;i<pixels.length;i+=4)if(Math.max(...pixels.subarray(i,i+3))>64)visible++;
    samples.push({time,visible,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels))).slice(0,8).join('.')});
   }
   v.pause();URL.revokeObjectURL(v.src);return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,samples};
  });
  assert.equal(info.width,1024);assert.equal(info.height,560);assert(Math.abs(info.duration-6)<.01);
  assert(info.samples.every(s=>s.visible>100));assert.equal(new Set(info.samples.map(s=>s.hash)).size,6);
  console.log(JSON.stringify(info,null,2));
 }else{
 await page.addScriptTag({url:origin+'vendor/mp4-muxer.js'});
 const output=await page.evaluate(async({projects,probe,fps,seconds})=>{
  const [{Renderer},{normalizeCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
  const side=probe?360:512,renderSide=probe?360:576,margin=48,total=fps*seconds;
  const strip=Object.assign(document.createElement('canvas'),{width:side*2,height:side+margin});
  const ctx=strip.getContext('2d',{alpha:false,willReadFrequently:true});ctx.imageSmoothingQuality='high';
  const opts={quality:'fit',preview:true,cooperative:false,trackTiming:false};
  const baseR=new Renderer(document.createElement('canvas')),afterR=new Renderer(document.createElement('canvas'));
  const hardware=afterR.hardwareInfo().name,reports=[],posters=[];
  let muxer,encoder,codecError;
  const pixels=x=>ctx.getImageData(x,margin,side,side).data;
  function delta(a,b){
   let changed=0,sum=0;
   for(let i=0;i<a.length;i+=4){
    const v=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    changed+=v>5;sum+=v;
   }
   return {over5:changed/(a.length/4),mean:sum/(a.length/4)};
  }
  async function render(r,scene,t,x){
   const phase=2*Math.PI*t;
   if(!await r.prepareAsync(scene,phase,opts)||!r.draw(scene,phase,renderSide,renderSide,opts)||!await r.waitForGpu(opts)||r.gl.getError())
    throw Error('Fotogramma incompleto a '+t);
   ctx.drawImage(r.canvas,x,margin,side,side);
  }
  try{
   if(!probe){
    muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:strip.width,height:strip.height},fastStart:'in-memory'});
    encoder=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>{codecError=e;}});
    encoder.configure({codec:'avc1.42002a',width:strip.width,height:strip.height,framerate:fps,bitrate:7200000,avc:{format:'avc'}});
   }
   for(const [index,{project}] of projects.entries()){
    const s=normalizeCreation(project.state),noGraph={...s,imageGraph:{...s.imageGraph,enabled:false}};
    const noShape={...s,deform1Kind:0,deform2Kind:0,deform3Kind:0},original={...noShape,imageGraph:noGraph.imageGraph};
    ctx.fillStyle='#111619';ctx.fillRect(0,0,strip.width,margin);
    ctx.font='600 15px Arial';ctx.textBaseline='middle';ctx.fillStyle='#f0f2ed';
    const title=index?'Corrente di granelli':'Rame satinato';
    ctx.fillText(title,15,margin/2);
    ctx.textAlign='right';ctx.fillStyle='#aeb8b3';ctx.fillText('Prima',side-16,margin/2);
    ctx.fillStyle='#e5cfa7';ctx.fillText('Dopo',2*side-16,margin/2);ctx.textAlign='left';
    await render(afterR,s,0,side);const start=pixels(side);
    await render(afterR,s,1,side);const seam=delta(start,pixels(side));
    await render(afterR,s,.31,side);const reference=pixels(side),motion=delta(reference,start);
    posters.push(afterR.canvas.toDataURL('image/jpeg',.95));
    await render(baseR,noGraph,.31,0);const graph=delta(reference,pixels(0));
    await render(baseR,noShape,.31,0);const geometry=delta(reference,pixels(0));
    await render(baseR,original,.31,0);const combined=delta(reference,pixels(0));
    reports.push({name:project.name,geometry,graph,combined,motion,seam});
    console.log('Film · '+title+' · controllo fotogrammi completato');
    if(probe)continue;
    if(geometry.over5<.01||graph.over5<.025||motion.over5<.015||seam.mean>.12)
     throw Error(JSON.stringify(reports.at(-1)));
    for(let i=0;i<total;i++){
     await render(baseR,original,i/total,0);await render(afterR,s,i/total,side);
     const n=index*total+i,timestamp=Math.round(n*1e6/fps);
     const f=new VideoFrame(strip,{timestamp,duration:Math.round((n+1)*1e6/fps)-timestamp});
     try{encoder.encode(f,{keyFrame:i===0});}finally{f.close();}
     if(encoder.encodeQueueSize>5)await encoder.flush();if(codecError)throw codecError;
     if((i+1)%24===0)console.log('Film · '+title+' · '+(i+1)+'/'+total);
    }
   }
   let movie;
   if(!probe){
    await encoder.flush();muxer.finalize();
    const blob=new Blob([muxer.target.buffer],{type:'video/mp4'});
    movie=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail;reader.readAsDataURL(blob);});
   }
   return {hardware,reports,posters,movie};
  }finally{if(encoder?.state!=='closed')encoder?.close();baseR.dispose();afterR.dispose();}
 },{projects,probe,fps,seconds});
 assert.deepEqual(errors,[]);
 for(const [i,p] of projects.entries())await writeFile(path.join(out,p.film+'.jpg'),Buffer.from(output.posters[i].split(',')[1],'base64'));
 if(output.movie)await writeFile(path.join(out,'rete-di-studio.mp4'),Buffer.from(output.movie.split(',')[1],'base64'));
 console.log(JSON.stringify({hardware:output.hardware,frames:probe?0:projects.length*seconds*fps,reports:output.reports},null,2));
 }
}finally{await browser.close();}
