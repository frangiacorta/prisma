import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'previews'),name='fumo-in-sezione',seconds=4,fps=30;
const source=JSON.parse(await readFile(path.join(out,'primary-fear.prisma.json'),'utf8'));
const scene={...source.state,duration:seconds,keepMotionSpeed:false,perfectLoop:true,focusBlur:0,
 fieldPattern:0,fieldX:0,fieldY:-.05,fieldZ:.58,fieldRadius:1.04,fieldSoftness:.52,
 fieldDensity:-1,fieldTint:0,fieldFiberLength:0,fieldGrainSize:0};
scene.motions={...scene.motions,fieldX:{enabled:true,mode:'wave',clock:'loop',amplitude:.85,phase:0,cycles:1,curve:'sine',direction:1}};
const project={prismaProject:2,name:'Fumo in sezione',ratio:1,phase:0,state:scene};
const draft=process.argv.includes('--still');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8418/';
 page.on('console',m=>{if(m.text().startsWith('Film '))console.log(m.text());});
 await page.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  return file?r.fulfill({path:path.join(root,file)}):r.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 await page.goto(origin);
 const report=await page.evaluate(async({scene,seconds,fps,draft})=>{
  const [{Renderer},{normalizeCreation},{VideoExportSession},{spatialFieldValue}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./video-export.js','./spatial-field.js'].map(u=>import(u)));
  const {sampleFrame}=await import('./renderer.js');
  const s=normalizeCreation(scene),neutral={...s,fieldDensity:0},quarter=Math.PI/2;
  const side=480,head=38,canvas=Object.assign(document.createElement('canvas'),{width:side*2,height:side+head});
  const c=canvas.getContext('2d',{alpha:false}),r=new Renderer(document.createElement('canvas'));
  const opts={preview:false,quality:'final',samples:1,trackTiming:false,cooperative:false};
  c.fillStyle='#131314';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#dad7d3';c.font='15px system-ui';
  c.fillText('Primary Fear · densità originale',15,24);c.fillText('Fumo in sezione · densità locale −100%',side+15,24);
  const video=draft?null:new VideoExportSession();
  async function frame(state,t,offset){
   if(!await r.prepareAsync(state,t,opts)||!await r.drawAccumulated(state,t,side,side,opts)||!await r.waitForGpu(opts))
    throw Error('Fotogramma incompleto');
   c.drawImage(r.canvas,offset,head);
  }
  function diff(a,b){
   let count=0,max=0,brighter=0,darker=0,sum=0;
   for(let i=0;i<a.length;i+=4){
    const dr=b[i]-a[i],dg=b[i+1]-a[i+1],db=b[i+2]-a[i+2],d=Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db));
    if(d>5){count++;if(.2126*dr+.7152*dg+.0722*db>2)brighter++;else if(.2126*dr+.7152*dg+.0722*db< -2)darker++;}
    max=Math.max(max,d);sum+=d;
   }
   return {count,brighter,darker,max,mean:sum*4/a.length};
  }
  const blobURL=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});
  try{
   const samples=[],point=[.46,-.05,.58],seamMask=Math.abs(spatialFieldValue(point,sampleFrame(s,0))-spatialFieldValue(point,sampleFrame(s,4*quarter)));
   let poster,comparison,mostVisible=-Infinity,first,end,neutralStart,neutralEnd,coverPhase;
   for(const turn of [0,.125,.25,.375,.5,.625,.75,.875,1]){
    await frame(neutral,turn*4*quarter,0);const a=r.pixels().slice();
    await frame(s,turn*4*quarter,side);const b=r.pixels().slice(),stats=diff(a,b);
    samples.push({turn,...stats});
    if(turn===0){first=b;neutralStart=a;}else if(turn===1){end=b;neutralEnd=a;}
    // Prefer a frame where reduced extinction actually reveals the lit smoke
    // behind the cavity, rather than one dominated by lost scattered light.
    const reveal=stats.mean+16*(stats.brighter-stats.darker)/(side*side);
    if(reveal>mostVisible){mostVisible=reveal;coverPhase=turn;poster=r.canvas.toDataURL('image/jpeg',.95);comparison=canvas.toDataURL('image/jpeg',.94);}
   }
   const measure={side,seconds,fps,coverPhase,samples,fieldSeam:seamMask,activeSeam:diff(first,end),neutralSeam:diff(neutralStart,neutralEnd)};
   if(draft)return {poster,comparison,measure};
   const total=seconds*fps;await video.init({width:canvas.width,height:canvas.height,fps,totalFrames:total});
   for(let i=0;i<total;i++){
    const phase=i/total*4*quarter;
    await frame(neutral,phase,0);await frame(s,phase,side);
    await video.frameFrom(canvas,i,()=>new Uint8Array(c.getImageData(0,0,canvas.width,canvas.height).data));
    if((i+1)%fps===0)console.log('Film fumo '+(i+1)+'/'+total);
   }
   const result=await video.finish();
   try{return {poster,comparison,measure,film:await blobURL(result.blob)};}finally{await result.release();}
  }finally{video?.dispose();r.dispose();}
 },{scene,seconds,fps,draft});
 const m=report.measure;console.log(JSON.stringify(m));
 assert.ok(m.samples.some(f=>f.count>1800&&f.mean>.7),'effetto locale leggibile');
 assert.ok(m.samples.some(f=>f.brighter>6*f.darker&&f.brighter>10000),'la cavità lascia emergere la luce');
 assert.equal(m.fieldSeam,0,'chiusura del campo');
 assert.ok(m.activeSeam.mean<.3&&m.neutralSeam.mean<.3,'chiusura dei due render');
 project.phase=m.coverPhase*2*Math.PI;
 for(const [suffix,property] of [['.jpg','poster'],['-confronto.jpg','comparison'],['.mp4','film']])
  if(report[property])await writeFile(path.join(out,name+suffix),Buffer.from(report[property].split(',')[1],'base64'));
 await writeFile(path.join(out,name+'.prisma.json'),JSON.stringify(project,null,2)+'\n');
}finally{await browser.close();}
