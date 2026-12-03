import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {newCreation} from '../creative-model.js';
import {presetDocument,readPreset} from '../preset-files.js';
import {BOTANICAL_GROWTH_KEYS} from '../botanical-model.js';

const out='previews/crescita-botanica';
const scratch='local/botanica-v121';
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
  background:'#090909',background2:'#090909',bgMode:'solid',scale:1.72,
  rotateX:4,rotateY:66,rotateZ:2,positionX:.005,positionY:-.29,
  seed:816,botGrowth:1,botBranchGrowth:1,botLeafGrowth:1,botFlowerGrowth:1,botAttach:0,botShoots:1,botBranching:.98,botSpread:.78,
  botBloom:.86,botBloomDelay:.33,botLeaves:.08,botFlowerSize:.60,
  stemRadius:.084,stemBend:.23,filWind:.16,structWeaveReach:1,
  palette:['#4a4b30','#202339','#383477','#6751ad','#9f79d2','#ad99d5','#ad8850','#ae8ac7','#a18b69','#85815d','#c1abc9','#d9d4c2'],
  gloss:.24,roughness:.81,transparency:0,metal:.02,lightWrap:.19,exposure:.66,contrast:1.13,saturation:1.27,highlights:-.09,
  pLighting:.97,environmentPower:.46,subsurface:.15,scattering:.12,pSelfShadow:.49,focusBlur:.47,focusDepth:.12,
  duration:seconds,motionPeriod:seconds,speed:1,perfectLoop:true,
  animateLight:false,animateRotation:false,animateShape:false,animateColor:false,
  motions:{}});
 Object.assign(state.lights[0],{x:-1.52,y:3.1,z:-.35,power:3.25,color:'#fffaef',size:1.38});
 Object.assign(state.lights[1],{x:1.18,y:-.97,z:1.38,power:1.32,color:'#c6c6fb',size:1.68});
 state.lights.push({...structuredClone(state.lights[0]),id:3,x:-.85,y:1.65,z:2.3,power:3.95,color:'#f9f6f1',size:2});
 state.motions.botGrowth=automation(1,[[0,.03],[.17,.23],[.31,.29],[.46,.48],[.64,.77],[.84,1],[.984,1,'hold'],[.99,.03,'hold']]);
 state.motions.botBranchGrowth=automation(1,[[0,0],[.17,.15],[.31,.31],[.46,.47],[.64,.78],[.84,1],[.984,1,'hold'],[.99,0,'hold']]);
 state.motions.botLeafGrowth=automation(1,[[0,0],[.17,.18],[.31,.38],[.46,.58],[.64,.82],[.84,1],[.984,1,'hold'],[.99,0,'hold']]);
 state.motions.botFlowerGrowth=automation(1,[[0,0],[.17,0],[.31,.18],[.46,.39],[.64,.69],[.84,1],[.984,1,'hold'],[.99,0,'hold']]);
 const yaw=state.rotateY;
 state.motions.rotateY=automation(yaw,[[0,yaw-13],[.24,yaw-13],[.52,yaw-8],[.88,yaw+2],[.984,yaw+2,'hold'],[.99,yaw-13,'hold']]);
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
for(const key of BOTANICAL_GROWTH_KEYS){
 assert.equal(model.state[key],1,key+' must survive importing');
 assert(model.state.motions[key].enabled,key+' automation must survive importing');
}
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
   const draw=async (at,view=state,w=width,h=height)=>{
    const ok=await renderer.drawAccumulated(view,at*TAU,w,h,{samples,quality:'final'});
    if(!ok||renderer.gl.getError()!==renderer.gl.NO_ERROR)throw Error('Errore di rendering alla fase '+at);
   };
   const phases=[.17,.53,.70,.84,.97],strip=document.createElement('canvas'),sw=300,sh=450,gutter=6;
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
    const view={...state,rotateY:state.rotateY+angle,motions:{...state.motions,rotateY:{...state.motions.rotateY,enabled:false}}};
    await draw(.82,view);
    const x=index*(pw+gutter),sourceWidth=width*.84,sourceHeight=sourceWidth*ph/pw;
    ctx.drawImage(canvas,(width-sourceWidth)/2,height*.105,sourceWidth,sourceHeight,x,0,pw,ph);
    ctx.fillStyle='#e3e3df';ctx.font='16px system-ui';ctx.fillText('Rotazione '+(state.rotateY+angle)+'°',x+10,ph+21);
   }
   const angles=pair.toDataURL('image/webp',.96).split(',')[1];
   // Render the oblique detail at its own spatial sampling rate. Cropping a
   // movie frame would discard the corollas and pedicels we want to inspect.
   const macro=document.createElement('canvas'),mw=430,mh=420;
   macro.width=2*mw+gutter;macro.height=mh+30;
   const mc=macro.getContext('2d');mc.fillStyle='#111213';mc.fillRect(0,0,macro.width,macro.height);
   const rw=quick?850:2200,rh=Math.round(rw*height/width);
   for(const [index,[angle,cx,cy,span,label]] of [[-12,.48,.34,.28,'Ramificazione'],[24,.54,.39,.17,'Corolle e pedicelli']].entries()){
    const view={...state,rotateY:state.rotateY+angle,motions:{...state.motions,rotateY:{...state.motions.rotateY,enabled:false}}};
    await draw(.87,view,rw,rh);
    const size=rw*span,height=size*mh/mw,x=index*(mw+gutter);
    mc.drawImage(canvas,cx*rw-size/2,cy*rh-height/2,size,height,x,0,mw,mh);
    mc.fillStyle='#e3e3df';mc.font='16px system-ui';mc.fillText(label,x+10,mh+21);
   }
   const detail=macro.toDataURL('image/webp',.96).split(',')[1];
   if(!video)return {frames,stages,angles,detail};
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
   return {video:btoa(binary),frames,stages,angles,detail,validation};
  }finally{session?.dispose();renderer.dispose();}
 },{state:model.state,width:quick?400:width,height:quick?600:height,seconds,video,quick});
 for(const [i,frame] of data.frames.entries())await writeFile(scratch+'/growth-'+i+'.webp',Buffer.from(frame,'base64'));
 await writeFile(scratch+'/stages.webp',Buffer.from(data.stages,'base64'));
 await writeFile(scratch+'/angoli.webp',Buffer.from(data.angles,'base64'));
 await writeFile(scratch+'/macro.webp',Buffer.from(data.detail,'base64'));
 if(video){await writeFile(out+'.mp4',Buffer.from(data.video,'base64'));await writeFile(out+'.webp',Buffer.from(data.frames[3],'base64'));await writeFile(out+'-fasi.webp',Buffer.from(data.stages,'base64'));await writeFile(out+'-angoli.webp',Buffer.from(data.angles,'base64'));await writeFile(out+'-macro.webp',Buffer.from(data.detail,'base64'));await writeFile(out+'.prisma.json',JSON.stringify(doc,null,1)+'\n');}
 console.log(JSON.stringify({video:!!data.video,samples:data.frames.length,width:quick?400:width,height:quick?600:height,validation:data.validation}));
}finally{await browser?.close();server.closeAllConnections();await new Promise(done=>server.close(done));}
