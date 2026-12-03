import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {newCreation} from '../creative-model.js';
import {presetDocument,readPreset} from '../preset-files.js';

const out='previews/crescita-botanica';
const scratch='local/botanica-v120';
const seconds=10, width=600,height=900;
const firstPhase=Math.PI*2*.82;
const date=new Date('2026-12-03T00:00:00Z');

function automation(base,values){
 return {enabled:true,mode:'points',clock:'loop',amplitude:1,cycles:1,phase:0,direction:1,curve:'sine',
  points:values.map(([at,value,shape])=>({at,offset:value-base,...(shape?{shape}:{})}))};
}

function createPreset(){
 const state=newCreation();
 // These controls also work on loaded scenes. Hiding the cloud makes a free-standing specimen.
 Object.assign(state,{engine:'particles',sceneGrains:1,grainSource:'cloud',grainMotion:false,
  pCount:2400,pOpacity:0,pLinks:0,pTrailCount:0,pSkin:0,pLiving:0,
  background:'#0b0b0b',background2:'#0b0b0b',bgMode:'solid',scale:1.55,
  rotateX:4,rotateY:13,rotateZ:-3,positionX:0,positionY:-.29,
  seed:1717,botGrowth:1,botAttach:0,botShoots:1,botBranching:.98,botSpread:.79,
  botBloom:.86,botBloomDelay:.45,botLeaves:.13,botFlowerSize:.73,
  stemRadius:.073,stemBend:.23,filWind:.12,structWeaveReach:1,
  palette:['#52673a','#373b80','#7056b5','#b193d5','#c6abdc','#98754a','#c1a0d4','#d6b8d6','#c7aa83','#ebe1cb'],
  gloss:.32,roughness:.72,transparency:0,metal:.02,lightWrap:.20,exposure:.36,contrast:1.19,saturation:1.13,
  pLighting:.96,environmentPower:.39,subsurface:.14,scattering:.10,pSelfShadow:.40,focusBlur:.08,focusDepth:.12,
  duration:seconds,motionPeriod:seconds,speed:1,perfectLoop:true,
  animateLight:false,animateRotation:false,animateShape:false,animateColor:false,
  motions:{}});
 Object.assign(state.lights[0],{x:-1.23,y:2.83,z:1.32,power:2.83,color:'#fff3df',size:1.27});
 Object.assign(state.lights[1],{x:1.52,y:-.39,z:-1.3,power:.70,color:'#aeabfa',size:1.68});
 state.motions.botGrowth=automation(1,[[0,.03],[.15,.23],[.34,.34],[.46,.49],[.65,.73],[.88,1],[.984,1,'hold'],[.99,.03,'hold']]);
 state.motions.rotateY=automation(13,[[0,-2],[.24,-2],[.52,4],[.88,16],[.984,16,'hold'],[.99,-2,'hold']]);
 state.motions.transparency=automation(0,[[0,1],[.035,0],[.9,0],[.98,1,'hold']]);
 return presetDocument({state,name:'Crescita botanica',ratio:width/height,phase:firstPhase},date);
}

const doc=createPreset();
await mkdir(scratch,{recursive:true});
if(process.argv.includes('--preset')){await writeFile(out+'.prisma.json',JSON.stringify(doc,null,1)+'\n');process.exit(0);}
const args=process.argv.slice(2);
const video=args.includes('--video');
const quick=args.includes('--quick');
const model=readPreset(JSON.stringify(doc));
assert.equal(model.state.botGrowth,1,'Botanical model unavailable');
assert(model.state.motions.botGrowth.enabled,'Growth automation must survive importing');
const {url,server}=await startCreativeServer(0);
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 page.on('pageerror',err=>console.error(err.message));
 await page.route('**/__botanical',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}));
 await page.goto(url+'__botanical');
 const data=await page.evaluate(async({state,width,height,seconds,video,quick})=>{
  const {Renderer}=await import('/renderer.js');
  const {VideoExportSession}=await import('/video-export.js');
  const canvas=document.querySelector('canvas'),renderer=new Renderer(canvas);
  const frames=[],fps=30,samples=quick?1:2,TAU=2*Math.PI;
  const session=video?new VideoExportSession():null;
  try{
   const draw=async (at,view=state)=>{
    const ok=await renderer.drawAccumulated(view,at*TAU,width,height,{samples,quality:'final'});
    if(!ok||renderer.gl.getError()!==renderer.gl.NO_ERROR)throw Error('Errore di rendering alla fase '+at);
   };
   const phases=[.16,.42,.64,.82,.97],strip=document.createElement('canvas'),sw=300,sh=450,gutter=6;
   strip.width=4*sw+3*gutter;strip.height=sh+30;
   const stripContext=strip.getContext('2d');stripContext.fillStyle='#111213';stripContext.fillRect(0,0,strip.width,strip.height);
   for(const [index,at] of phases.entries()){
    await draw(at);
    frames.push(canvas.toDataURL('image/webp',.94).split(',')[1]);
    if(index<4){
     const x=index*(sw+gutter);
     stripContext.drawImage(canvas,x,0,sw,sh);
     stripContext.font='16px system-ui';stripContext.fillStyle='#e3e3df';
     stripContext.fillText((seconds*at).toLocaleString('it-IT')+' s',x+10,sh+21);
    }
   }
   const stages=strip.toDataURL('image/webp',.94).split(',')[1];
   // Both views use the same moment, seed, camera distance and fixed world lights.
   const pair=document.createElement('canvas'),pw=375,ph=450;
   pair.width=2*pw+gutter;pair.height=ph+30;
   const ctx=pair.getContext('2d');ctx.fillStyle='#111213';ctx.fillRect(0,0,pair.width,pair.height);
   for(const [index,angle] of [-18,34].entries()){
    const view={...state,rotateY:angle,motions:{...state.motions,rotateY:{...state.motions.rotateY,enabled:false}}};
    await draw(.82,view);
    const x=index*(pw+gutter),sourceWidth=width*.84,sourceHeight=sourceWidth*ph/pw;
    ctx.drawImage(canvas,(width-sourceWidth)/2,height*.105,sourceWidth,sourceHeight,x,0,pw,ph);
    ctx.fillStyle='#e3e3df';ctx.font='16px system-ui';ctx.fillText('Vista '+angle+'°',x+10,ph+21);
   }
   const angles=pair.toDataURL('image/webp',.96).split(',')[1];
   if(!video)return {frames,stages,angles};
   await session.init({width,height,fps,totalFrames:seconds*fps});
   for(let i=0;i<seconds*fps;i++){
    await draw(i/(seconds*fps));
    await session.frameFrom(canvas,i,()=>renderer.pixels());
   }
   const encoded=await session.finish();
   const movie=document.createElement('video'),movieUrl=URL.createObjectURL(encoded.blob);
   let validation;
   try{
    movie.muted=true;
    await new Promise((resolve,reject)=>{movie.onloadeddata=resolve;movie.onerror=reject;movie.src=movieUrl;});
    if(movie.videoWidth!==width||movie.videoHeight!==height||Math.abs(movie.duration-seconds)>.05)
     throw Error('Dimensioni o durata errate nel video esportato.');
    const check=document.createElement('canvas');check.width=120;check.height=180;
    const ctx=check.getContext('2d',{willReadFrequently:true}),coverage=[];
    for(const phase of [.16,.42,.64,.82,.99]){
     await new Promise(resolve=>{movie.onseeked=resolve;movie.currentTime=phase*seconds;});
     ctx.drawImage(movie,0,0,check.width,check.height);
     const px=ctx.getImageData(0,0,check.width,check.height).data;
     let lit=0;for(let i=0;i<px.length;i+=4)if(Math.max(px[i],px[i+1],px[i+2])>40)lit++;
     coverage.push(lit);
    }
    if(!(coverage[1]>coverage[0]&&coverage[3]>coverage[1]*2&&coverage[4]<coverage[3]*.04))
     throw Error('Sviluppo o raccordo del ciclo assente nel video esportato: '+coverage);
    validation={width:movie.videoWidth,height:movie.videoHeight,seconds:movie.duration,coverage};
   }finally{movie.removeAttribute('src');movie.load();URL.revokeObjectURL(movieUrl);}
   const bytes=new Uint8Array(await encoded.blob.arrayBuffer());
   let binary='';for(let i=0;i<bytes.length;i+=32000)binary+=String.fromCharCode(...bytes.subarray(i,i+32000));
   await encoded.release();
   return {video:btoa(binary),frames,stages,angles,validation};
  }finally{session?.dispose();renderer.dispose();}
 },{state:model.state,width:quick?400:width,height:quick?600:height,seconds,video,quick});
 for(const [i,frame] of data.frames.entries())await writeFile(scratch+'/growth-'+i+'.webp',Buffer.from(frame,'base64'));
 await writeFile(scratch+'/stages.webp',Buffer.from(data.stages,'base64'));
 await writeFile(scratch+'/angoli.webp',Buffer.from(data.angles,'base64'));
 if(video){await writeFile(out+'.mp4',Buffer.from(data.video,'base64'));await writeFile(out+'.webp',Buffer.from(data.frames[3],'base64'));await writeFile(out+'-fasi.webp',Buffer.from(data.stages,'base64'));await writeFile(out+'-angoli.webp',Buffer.from(data.angles,'base64'));await writeFile(out+'.prisma.json',JSON.stringify(doc,null,1)+'\n');}
 console.log(JSON.stringify({video:!!data.video,samples:data.frames.length,width:quick?400:width,height:quick?600:height,validation:data.validation}));
}finally{await browser?.close();server.closeAllConnections();await new Promise(done=>server.close(done));}
