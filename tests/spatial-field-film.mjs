import assert from 'node:assert/strict';
import path from 'node:path';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {newCreation} from '../creative-model.js';
import {defaultPlayground} from '../playground-model.js';

const studio=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(studio,'previews'),fps=30,seconds=4,frames=fps*seconds;
const still=process.argv.includes('--still');
const geometry=process.argv.includes('--deform'),slug=geometry?'deformazione-locale':'campo-spaziale';
const s=newCreation();
Object.assign(s,{duration:seconds,speed:1,keepMotionSpeed:false,perfectLoop:true,seed:407,volume:1.04,
 stretchX:1.18,stretchY:.75,stretchZ:.92,waves:.09,waveScale:4.7,twist:1.12,rotateZ:-17,rotateY:18,
 bendX:.22,lobeAmount:.24,lobes:3,deform:.14,asymmetry:.12,
 palette:['#102533','#246372','#8eb7a7','#a87557','#ff9e67'],roughness:.33,metal:.3,coat:.24,
 background:'#0a1116',background2:'#0a1116',scale:1.04,sceneGrains:.41,grainSource:'body',
 pCount:18500,pFill:0,pSize:1.85,pSizeVar:.55,pSoftness:.56,pOpacity:.92,pLumaVar:.2,pColorScatter:.2,
 pLiving:0,pCellAmount:0,pLinks:0,pTrailOpacity:0,grainMotion:false,grainMotionVersion:1,grainDispersal:0,
 filLength:.16,filCount:7500,filWidth:.0024,filComb:.39,filFrizz:.25,filVariation:.36,filCore:1,
 pVolumeSource:1,volumeSourceVersion:1,pVolumeContinuity:.48,pVolumeDensity:.88,pVolumePorosity:.62,
 pVolumeGrain:.44,pVolumeSmoke:.43,pVolumeTurbulence:.43,pVolumeShadow:.51,pVolumePleat:.25,
 grain:0,focusBlur:0,glow:0,fieldPattern:0,fieldRadius:1.06,fieldSoftness:.65,
 fieldX:0,fieldY:.04,fieldZ:.26,fieldGrainSize:.89,fieldFiberLength:.87,fieldDensity:.78,fieldTint:.74,
 parameterRoutes:[{source:'fieldX',target:'fieldRadius',enabled:true,depth:.065,delayMs:375,
  inputStart:.415,inputEnd:.585,curve:'smooth'}]});
const wave={enabled:true,mode:'wave',clock:'loop',amplitude:1.12,phase:0,cycles:1,curve:'sine',direction:1};
s.motions={fieldX:wave};
const project={prismaProject:2,name:'Campo spaziale · Fibre in sospensione',ratio:1,phase:0,state:s};
const live=defaultPlayground(project);
live.decks.A.name='Sfera mobile';
live.decks.B.name='Gradiente obliquo';
live.decks.B.state={...live.decks.A.state,fieldPattern:1,fieldAngle:36,fieldTilt:-18,
 palette:['#0b202e','#466f7a','#acceb9','#75739e','#b895c6']};
live.flow.seed=147407;live.resolution=540;live.duration=1.6;
const macros=[['Centro X','fieldX',-1.6,1.6],['Ampiezza','fieldRadius',.12,2.4],['Granelli','fieldGrainSize',-1,1],
 ['Fibre','fieldFiberLength',-1,1],['Fumo','fieldDensity',-1,1],['Pigmento','fieldTint',-1,1],
 ['Ritardo','signal:fieldX:fieldRadius:delayMs',0,1500],['Sfumatura','fieldSoftness',0,1]];
live.macros=macros.map(([name,path,min,max])=>({name,value:((s[path]??375)-min)/(max-min),
 routes:['A','B'].map(deck=>({deck,path,min,max}))}));
s.playground=live;
if(geometry){
 const body=Object.assign(newCreation(),{duration:4,keepMotionSpeed:false,perfectLoop:true,seed:313,
  volume:1.04,stretchX:.84,stretchY:1.42,stretchZ:.62,lobeAmount:.26,lobes:3,
  twist:.38,asymmetry:.09,waves:.12,waveScale:8.5,rotateY:18,rotateZ:-17,scale:.88,
  palette:['#0d383c','#217784','#88c9bb','#cf986b'],gradientScale:2.6,gradientAngle:14,
  roughness:.28,metal:.42,coat:.28,background:'#090f12',background2:'#090f12',
  fieldPattern:0,fieldX:.22,fieldY:.39,fieldZ:.26,fieldRadius:1.26,fieldSoftness:.94,
  fieldAngle:18,fieldTilt:8,fieldShift:0,fieldTwist:0,
  motions:{fieldShift:{...wave,amplitude:.85},fieldTwist:{...wave,amplitude:125}}});
 project.name='Torsione e spostamento locale';project.state=body;project.phase=Math.PI/2;
 const performance=defaultPlayground(project);
 performance.decks.A.name='Superficie';performance.decks.B.name='Superficie con granelli';
 Object.assign(performance.decks.B.state,{sceneGrains:.58,grainSource:'body',pCount:12000,pSize:1.5,pFill:0,grainDispersal:0,grainMotion:false});
 performance.macros=[['Centro X','fieldX',-1.6,1.6],['Centro Y','fieldY',-1.6,1.6],['Raggio','fieldRadius',.02,2],
  ['Sfumatura','fieldSoftness',0,1],['Spostamento','fieldShift',-1,1],['Torsione','fieldTwist',-180,180],
  ['Azimut','fieldAngle',-180,180],['Elevazione','fieldTilt',-90,90]].map(([name,path,min,max])=>({name,value:(body[path]-min)/(max-min),routes:['A','B'].map(deck=>({deck,path,min,max}))}));
 body.playground=performance;
}
await writeFile(path.join(out,slug+'.prisma.json'),JSON.stringify(project,null,2)+'\n');
if(process.argv.includes('--project'))process.exit(0);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const pg=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8418/';
 pg.on('pageerror',e=>console.error(e));pg.on('console',m=>{if(m.text().startsWith('Film '))console.log(m.text());});
 await pg.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  return file?r.fulfill({path:path.join(studio,file)}):r.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 await pg.goto(origin);
 const report=await pg.evaluate(async({state,still,fps,frames,geometry})=>{
  const [{Renderer},{normalizeCreation},{VideoExportSession}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./video-export.js'].map(u=>import(u)));
  const r=new Renderer(document.createElement('canvas')),scene=normalizeCreation(state);
  const neutral=geometry?{...scene,fieldShift:0,fieldTwist:0,motions:{}}:{...scene,fieldGrainSize:0,fieldFiberLength:0,fieldDensity:0,fieldTint:0};
  const size=480,head=38,canvas=Object.assign(document.createElement('canvas'),{width:size*2,height:size+head});
  const c=canvas.getContext('2d',{alpha:false}),opts={preview:false,quality:'final',samples:1,cooperative:false,trackTiming:false};
  async function draw(state,phase){
   if(!await r.prepareAsync(state,phase,opts)||!await r.drawAccumulated(state,phase,size,size,opts)||!await r.waitForGpu(opts))
    throw Error('Fotogramma incompleto');
  }
  async function image(blob){
   const reader=new FileReader();return new Promise((ok,fail)=>{reader.onload=()=>ok(reader.result);reader.onerror=fail;reader.readAsDataURL(blob);});
  }
  const difference=(a,b)=>{let count=0,max=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>4)count++;max=Math.max(max,d);}return {count,max};};
  const video=still?null:new VideoExportSession();
  try{
   // The reference frame is static: fieldX drives only the four spatial destinations.
   await draw(neutral,0);const baseline=r.pixels().slice();
   c.fillStyle='#10171b';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(r.canvas,0,head);
   c.fillStyle='#cfd8d9';c.font='15px system-ui';c.fillText('Campo neutro',16,24);c.fillText(geometry?'Spostamento e torsione':'Campo in movimento',size+16,24);
   await draw(scene,0);const first=r.pixels().slice();await draw(scene,Math.PI*2);const seam=difference(first,r.pixels());
   await draw(scene,Math.PI/2);const next=r.pixels().slice(),poster=r.canvas.toDataURL('image/jpeg',.94);
   c.drawImage(r.canvas,size,head);
   const comparison=canvas.toDataURL('image/jpeg',.94);
   const visual={motion:difference(first,next),effect:difference(next,baseline),seam};
   if(still)return {poster,comparison,visual};
   await video.init({width:canvas.width,height:canvas.height,fps,totalFrames:frames});
   for(let i=0;i<frames;i++){
    await draw(scene,2*Math.PI*i/frames);c.drawImage(r.canvas,size,head);
    await video.frameFrom(canvas,i,()=>new Uint8Array(c.getImageData(0,0,canvas.width,canvas.height).data));
    if((i+1)%fps===0)console.log('Film '+(i+1)+'/'+frames);
   }
   const file=await video.finish();
   try{return {poster,comparison,visual,film:await image(file.blob)};}finally{await file.release();}
  }finally{video?.dispose();r.dispose();}
 },{state:project.state,still,fps,frames,geometry});
 await writeFile(path.join(out,slug+'.jpg'),Buffer.from(report.poster.split(',')[1],'base64'));
 await writeFile(path.join(out,slug+'-confronto.jpg'),Buffer.from(report.comparison.split(',')[1],'base64'));
 console.log(report.visual);
 assert.ok(report.visual.motion.count>1200&&report.visual.effect.count>1200);
 assert.equal(report.visual.seam.max,0);
 if(report.film)await writeFile(path.join(out,slug+'.mp4'),Buffer.from(report.film.split(',')[1],'base64'));
}finally{await browser.close();}
