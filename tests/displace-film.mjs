import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const source=fileURLToPath(new URL('../',import.meta.url));
const studio=existsSync(path.join(source,'renderer.js'))?source:fileURLToPath(new URL('../',import.meta.url));
const out=path.join(studio,'previews');
const fps=24,seconds=5,probe=process.argv.includes('--probe');
const name='mappa-vettoriale';
const original=JSON.parse(await readFile(path.join(out,'nodo-laccato.prisma.json'),'utf8'));
const s=original.state,track=(amplitude,phase)=>({enabled:true,amplitude,phase,cycles:1,mode:'wave',curve:'sine',pace:0,pacePhase:0,hold:0,direction:1});
Object.assign(s,{
 duration:seconds,motionPeriod:seconds,speed:1,keepMotionSpeed:false,perfectLoop:true,
 animateRotation:false,animateShape:false,animateColor:false,animateLight:false,
 motions:{rotateY:track(19,0),finishWarpGainX:track(.90,45)},
 scale:1.26,rotateX:55,rotateY:15,rotateZ:-17,loopBandCount:2,
 background:'#101723',background2:'#0b1019',bgMode:'gradient',bgAngle:68,
 palette:['#152b36','#0c8588','#9dd6be','#fff1c4','#d35b39','#4c242f','#ffd78a','#194855'],
 roughness:.28,gloss:.83,metal:.23,coat:.22,colorSoftness:.12,lightWrap:.12,exposure:.17,
 finishEnabled:true,finishCompare:false,finishWarp:true,finishWarpMix:1,finishWarpImage:1,finishWarpMotion:0,
 finishWarpChannelX:1,finishWarpChannelY:3,finishWarpGainX:.50,finishWarpGainY:.82,finishWarpNeutral:.34,
 finishWarpAmount:47,finishWarpLayers:3,finishWarpDecay:.46,finishRegionsEnabled:false
});
const project={prismaProject:2,name:'Mappa vettoriale',ratio:1,phase:0,state:s};
await writeFile(path.join(out,name+'.prisma.json'),JSON.stringify(project,null,2)+'\n');
if(process.argv.includes('--project'))process.exit(0);

const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8418/';
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'**',route=>{
  const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
  return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
 });
 await page.goto(origin);await page.addScriptTag({url:origin+'vendor/mp4-muxer.js'});
 const output=await page.evaluate(async({project,fps,seconds,probe})=>{
  const [{Renderer},{normalizeCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
  const state=normalizeCreation(project.state),bypass={...state,finishWarp:false};
  const side=probe?320:512,renderSide=probe?side:768,total=fps*seconds;
  const pair=Object.assign(document.createElement('canvas'),{width:side*2,height:side});
  const ctx=pair.getContext('2d',{alpha:false,willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  const r=new Renderer(document.createElement('canvas'));
  const opts={quality:'fit',preview:true,cooperative:false,trackTiming:false};
  const rgbDelta=(a,b)=>{
   let sum=0,count=0;
   for(let i=0;i<a.length;i+=4){
    const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    sum+=d;count+=d>5;
   }
   return {mean:sum*4/a.length,changed:count*4/a.length};
  };
  async function draw(scene,turn,x){
   const phase=turn*2*Math.PI;
   if(!await r.prepareAsync(scene,phase,opts)||!r.draw(scene,phase,renderSide,renderSide,opts)||!await r.waitForGpu(opts))
    throw Error('Fotogramma incompleto a '+turn);
   ctx.drawImage(r.canvas,x,0,side,side);
  }
  async function frame(turn){await draw(bypass,turn,0);await draw(state,turn,side);}
  const pixels=x=>ctx.getImageData(x,0,side,side).data;
  try{
   const hardware=r.hardwareInfo().name;
   await frame(0);const first=pixels(side),difference=rgbDelta(pixels(0),first);
   const poster=r.canvas.toDataURL('image/jpeg',.95);
   await frame(1);const seam=rgbDelta(first,pixels(side));
   await frame(.25);const motion=rgbDelta(first,pixels(side));
   const atQuarter=pixels(side);
   await draw({...state,motions:{...state.motions,finishWarpGainX:{...state.motions.finishWarpGainX,enabled:false}}},.25,side);
   const automation=rgbDelta(atQuarter,pixels(side));
   if(difference.changed<.035||motion.changed<.03||seam.mean>.10||!probe&&automation.changed<.012)
    throw Error(JSON.stringify({difference,motion,seam,automation}));
   if(probe)return {poster,hardware,difference,motion,seam,automation};
   const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:side*2,height:side},fastStart:'in-memory'});
   let error;const enc=new VideoEncoder({output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),error:e=>{error=e;}});
   const time=i=>Math.round(i*1e6/fps);
   try{
    enc.configure({codec:'avc1.42002a',width:side*2,height:side,framerate:fps,bitrate:6800000,avc:{format:'avc'}});
    for(let i=0;i<total;i++){
     await frame(i/total);
     const f=new VideoFrame(pair,{timestamp:time(i),duration:time(i+1)-time(i)});
     try{enc.encode(f,{keyFrame:i%(2*fps)===0});}finally{f.close();}
     if(enc.encodeQueueSize>5)await enc.flush();if(error)throw error;
    }
    await enc.flush();
   }finally{enc.close();}
   muxer.finalize();
   const blob=new Blob([muxer.target.buffer],{type:'video/mp4'});
   const movie=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});
   return {movie,poster,hardware,difference,motion,seam,automation,frames:total};
  }finally{r.dispose();}
 },{project,fps,seconds,probe});
 assert.deepEqual(errors,[]);
 const {poster,movie,...report}=output;
 await writeFile(path.join(out,name+'.jpg'),Buffer.from(poster.split(',')[1],'base64'));
 if(movie)await writeFile(path.join(out,name+'.mp4'),Buffer.from(movie.split(',')[1],'base64'));
 console.log(report);
}finally{await browser.close();}
