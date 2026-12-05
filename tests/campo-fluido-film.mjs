import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

// From the workspace run node checks/campo-fluido-film.mjs [--probe|--projects].
const workspaceStudio=fileURLToPath(new URL('../',import.meta.url));
const studio=existsSync(path.join(workspaceStudio,'renderer.js'))?workspaceStudio:fileURLToPath(new URL('../',import.meta.url));
const out=path.join(studio,'previews');
const fps=24, seconds=8;
const probe=process.argv.includes('--probe');
const scenes=[
  {id:'fibre',source:'reticolo-luce-supporto',title:'Pieghe di flusso · tessuto'},
  {id:'granelli',source:'membrana-ricircolo',title:'Pieghe di flusso · granelli'}
];
const quiet={enabled:false};
const makeLamp=(source,props)=>({...source,...props,enabled:true,visible:false,orbit:quiet,pulse:quiet});
for(const scene of scenes){
  const project=JSON.parse(await readFile(path.join(out,scene.source+'.prisma.json'),'utf8'));
  const s=project.state;
  Object.assign(s,{
    duration:seconds,motionPeriod:seconds,keepMotionSpeed:false,speed:1,perfectLoop:true,
    animateRotation:false,animateShape:false,animateColor:false,animateLight:false,
    motions:{rotateY:quiet,deform:quiet,volume:quiet},environmentRotate:false,
    grainMotion:false,grainMotionVersion:1,grainMotionPhase:.21,grainMotionOffset:0,
    structWeaveFlex:0,finishEnabled:false,focusBlur:0,focusTilt:0,dynAmount:0,
    bgMode:'solid',background:'#0a1018',background2:'#0a1018',positionX:0,positionY:0,
    flowWarpAmount:.95,flowWarpScale:.98,flowWarpDetail:.82,flowWarpCycles:1
  });
  s.lights=[
    makeLamp(s.lights[0],{id:1,name:'Luce calda',type:'diffuser',x:-2.7,y:2.2,z:3.1,power:3.65,softness:.72,color:'#ffd5ab'}),
    makeLamp(s.lights[1],{id:2,name:'Luce fredda',type:'diffuser',x:2.2,y:.6,z:-1.6,power:3.1,softness:.63,color:'#99d4ff'})
  ];
  if(scene.id==='fibre')Object.assign(s,{
    baseForm:0,scale:1.22,stretchX:1.14,stretchY:.82,stretchZ:.68,
    hole:.36,holeX:-.22,holeAspect:.82,rotateX:13,rotateY:-22,rotateZ:-17,
    structWeaveNodes:.22,structWeaveMembrane:.28,structWeaveCradle:.76,structWeaveFinesse:1.35,
    fiberPile:.33,pFiberSheen:.8,pFiberSpread:.58,metal:.62,roughness:.36,gloss:.64,
    palette:['#224656','#54929a','#d2ad78'],lightWrap:.36,exposure:-.15
  });
  else Object.assign(s,{
    pCount:92000,pSize:1.12,pSoftness:.53,pOpacity:.87,pTrailOpacity:0,pTrailCount:0,
    scale:1.68,rotateX:-32,rotateY:-39,rotateZ:-14,
    palette:['#473054','#9a737d','#edac79','#c7dce3'],pColorScatter:.22,
    background:'#100f18',background2:'#100f18',flowWarpScale:.82,flowWarpDetail:.66
  });
  await writeFile(path.join(out,'campo-fluido-'+scene.id+'.prisma.json'),
    JSON.stringify({prismaProject:2,name:scene.title,state:s,ratio:1,phase:0},null,2)+'\n');
}
if(process.argv.includes('--projects'))process.exit(0);

const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({serviceWorkers:'block'});
  const origin='http://localhost:8416/';
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',message=>{if(message.text().startsWith('CAMPO '))console.log(message.text());});
  await page.route(origin+'**',route=>{
    const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
    return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
  });
  await page.goto(origin);
  await page.addScriptTag({url:origin+'vendor/mp4-muxer.js'});
  const result=await page.evaluate(async({scenes,fps,seconds,probe})=>{
    const [{Renderer},{normalizeCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
    const side=probe?320:512, total=seconds*fps;
    const canvas=Object.assign(document.createElement('canvas'),{width:side*2,height:side});
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    const compare=(a,b)=>{
      let sum=0,count=0,max=0;
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
        sum+=d;count+=d>5;max=Math.max(max,d);
      }
      const pixels=a.length/4;
      return {mean:sum/pixels,over5:count/pixels,max};
    };
    const median=list=>list.length?list.sort((a,b)=>a-b)[Math.floor(list.length/2)]:null;
    const jobs=await Promise.all(scenes.map(async scene=>{
      const {state:raw}=await (await fetch('previews/campo-fluido-'+scene.id+'.prisma.json')).json();
      const state=normalizeCreation(raw);
      return {scene,state,renderer:new Renderer(document.createElement('canvas')),wall:[],gpu:[],report:{}};
    }));
    async function draw(index,turn,overrides={},measure=false){
      const job=jobs[index],r=job.renderer,s={...job.state,...overrides},phase=turn*Math.PI*2;
      const options={quality:'fit',preview:true,cooperative:false};
      const start=performance.now(),sample=r.gpuSample;
      if(!await r.prepareAsync(s,phase,options)||!r.draw(s,phase,side,side,options)||!await r.waitForGpu(options))
        throw Error('Fotogramma incompleto a '+turn+' in '+job.scene.id);
      ctx.drawImage(r.canvas,index*side,0,side,side);
      r.pollGpuTime();
      if(measure){
        job.wall.push(performance.now()-start);
        if(r.gpuSample!==sample&&r.gpuMilliseconds>0)job.gpu.push(r.gpuMilliseconds);
      }
      return performance.now()-start;
    }
    const pixels=index=>ctx.getImageData(index*side,0,side,side).data;
    const posters={};
    try{
      for(const [index,job] of jobs.entries()){
        job.report.hardware=job.renderer.hardwareInfo().name;
        job.report.firstMs=await draw(index,0);
        const original=pixels(index);
        await draw(index,.375);
        const moved=pixels(index);
        await draw(index,1);
        job.report.loop=compare(original,pixels(index));
        job.report.motion=compare(original,moved);
        await draw(index,0,{flowWarpAmount:0});
        const neutral=pixels(index);
        job.report.spatial=compare(original,neutral);
        await draw(index,.375,{flowWarpAmount:0});
        job.report.neutral=compare(neutral,pixels(index));
        if(!probe){
          await draw(index,.375,{flowWarpCycles:0});
          job.report.frozen=compare(original,pixels(index));
          await draw(index,0,{flowWarpAmount:-job.state.flowWarpAmount});
          job.report.reversed=compare(original,pixels(index));
          await draw(index,0,{flowWarpDetail:0});
          job.report.detail=compare(original,pixels(index));
          await draw(index,0,{flowWarpScale:1.75});
          job.report.scale=compare(original,pixels(index));
          if(job.report.frozen.mean>.04||[job.report.reversed,job.report.detail,job.report.scale].some(diff=>diff.over5<.008))
            throw Error('Una regolazione ha un effetto inatteso: '+JSON.stringify(job.report));
          // Warm up the same neutral render path before recording its timings.
          for(let n=0;n<18;n++)await draw(index,n/total,{flowWarpAmount:0},n>1);
          job.report.neutralGpuMs=median(job.gpu);job.report.neutralWallMs=median(job.wall);
          job.gpu.length=0;job.wall.length=0;
        }
        console.log('CAMPO '+job.scene.id+' '+JSON.stringify(job.report));
        if(!probe&&(job.report.loop.mean>.04||job.report.neutral.mean>.04||job.report.spatial.over5<.01||job.report.motion.over5<.01))
          throw Error('Differenze inattese '+job.scene.id+' '+JSON.stringify(job.report));
        await draw(index,0);
        posters[job.scene.id]=job.renderer.canvas.toDataURL('image/jpeg',.94);
      }
      const poster=canvas.toDataURL('image/jpeg',.95);
      let movie;
      if(!probe){
        const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:side*2,height:side},fastStart:'in-memory'});
        let error;
        const enc=new VideoEncoder({output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),error:e=>{error=e;}});
        const time=i=>Math.round(i*1e6/fps);
        try{
          enc.configure({codec:'avc1.42002a',width:side*2,height:side,framerate:fps,bitrate:6800000,avc:{format:'avc'}});
          for(let i=0;i<total;i++){
            for(let j=0;j<jobs.length;j++)await draw(j,i/total,{},true);
            const frame=new VideoFrame(canvas,{timestamp:time(i),duration:time(i+1)-time(i)});
            try{enc.encode(frame,{keyFrame:i%(fps*2)===0});}finally{frame.close();}
            if(enc.encodeQueueSize>5)await enc.flush();if(error)throw error;
            if(i%48===0)console.log('CAMPO '+i+'/'+total);
          }
          await enc.flush();
        }finally{enc.close();}
        muxer.finalize();
        const blob=new Blob([muxer.target.buffer],{type:'video/mp4'});
        movie=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});
      }
      return {posters,poster,movie,report:jobs.map(job=>({...job.report,id:job.scene.id,gpuMedianMs:median(job.gpu),gpuSamples:job.gpu.length,wallMedianMs:median(job.wall),side,frames:job.wall.length}))};
    }finally{for(const job of jobs)job.renderer.dispose();}
  },{scenes,fps,seconds,probe});
  assert.deepEqual(errors,[]);
  for(const [id,data] of Object.entries(result.posters))await writeFile(path.join(out,'campo-fluido-'+id+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
  await writeFile(path.join(out,'campo-fluido.jpg'),Buffer.from(result.poster.split(',')[1],'base64'));
  if(result.movie)await writeFile(path.join(out,'campo-fluido.mp4'),Buffer.from(result.movie.split(',')[1],'base64'));
  console.log(JSON.stringify(result.report));
}finally{await browser.close();}
