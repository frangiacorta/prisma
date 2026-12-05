import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const args=process.argv.slice(2);
const source=process.env.PRISMA_STUDIO_ROOT?pathToFileURL(resolve(process.env.PRISMA_STUDIO_ROOT)+'/'):
 ['../','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const baseline=args.includes('--baseline'),record=args.includes('--record');
const output=resolve('local',baseline?'flow-132-baseline':'flow-133');
await mkdir(output,{recursive:true});
const base='http://localhost:8418/',browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
 await page.route(base+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,source))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(base);
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:120000});
 await page.evaluate(()=>prismaPlayground.open());
 await page.waitForFunction(()=>prismaPlayground.engine?.decks.A&&prismaPlayground.engine?.decks.B,null,{timeout:120000});
 await page.evaluate(()=>{
  const e=prismaPlayground.engine;
  Object.assign(e.config.flow,{seed:417,step:0,mood:'organic',colors:'auto',speed:2.2,variety:.88,intensity:.65});
  e.config.resolution=540;
 });
 await page.locator('[data-pg-mode=flow]').click();
 const scenes=[];
 for(let cycle=1;cycle<=(baseline?5:6);cycle++){
  await page.waitForFunction(()=>['ready','transition','error'].includes(prismaPlayground.engine.flow.phase),null,{timeout:120000});
  const phase=await page.evaluate(()=>prismaPlayground.engine.flow.phase);assert.notEqual(phase,'error');
  if(phase==='ready')await page.locator('[data-action="flow.next"]:visible').first().click();
  await page.waitForFunction(n=>prismaPlayground.engine.flow.cycles>=n,cycle,{timeout:120000});
  const sample=await page.evaluate(()=>{
   const e=prismaPlayground.engine,id=e.config.mix<.5?'A':'B',d=e.decks[id];
   return {name:d.name,palette:d.state.palette,frames:d.frames,style:e.config.flowMixStyle?.id||e.config.transition,
    img:e.mixer.canvas.toDataURL('image/jpeg',.91).split(',')[1],width:e.mixer.canvas.width,height:e.mixer.canvas.height};
  });
  const {img,...info}=sample;
  await writeFile(resolve(output,'scene-'+cycle+'.jpg'),Buffer.from(img,'base64'));
  scenes.push(info);console.log(cycle,info.name,info.style,info.frames);
 }
 if(record){
  // The live mixer may resize to meet its frame budget. Keep the encoder's
  // surface fixed so a quality change never invalidates the H.264 stream.
  await page.addScriptTag({url:new URL('vendor/mp4-muxer.js',base).href});
  const durationMs=33000;
  await page.evaluate(async durationMs=>{
   const e=prismaPlayground.engine;
   e.config.flow.speed=2.7;
   const canvas=document.createElement('canvas');
   canvas.width=960;canvas.height=540;
   const context=canvas.getContext('2d',{alpha:false});
   const fps=24,target=new Mp4Muxer.ArrayBufferTarget();
   const muxer=new Mp4Muxer.Muxer({target,video:{codec:'avc',width:canvas.width,height:canvas.height},
    fastStart:'in-memory',firstTimestampBehavior:'offset'});
   const requested={codec:'avc1.42001f',width:canvas.width,height:canvas.height,bitrate:5200000,
    framerate:fps,latencyMode:'quality',hardwareAcceleration:'prefer-software',avc:{format:'avc'}};
   const supported=await VideoEncoder.isConfigSupported(requested);
   if(!supported.supported)throw Error('H.264 WebCodecs non disponibile per questa prova.');
   let failure,frame,nextDue=0,lastDraw=-1,lastKey=-3e6;
   const timestamps=[];
   const encoder=new VideoEncoder({output:(chunk,meta)=>{muxer.addVideoChunk(chunk,meta);timestamps.push(chunk.timestamp);},error:e=>{failure=e;}});
   encoder.configure(supported.config);
   window.captureScenes=[];
   const started=performance.now();
   const events=window.flowCaptureEvents=[];
   const load=e.load.bind(e);
   e.load=(id,scene,...args)=>{
    events.push({time:(performance.now()-started)/1000,loading:scene.name});
    return load(id,scene,...args);
   };
   let previous=started;
   const watch=now=>{
    const gap=now-previous;previous=now;
    if(gap>330)events.push({time:(now-started)/1000,gapMs:gap,phase:e.flow.phase});
    window.flowWatch=requestAnimationFrame(watch);
   };
   window.flowWatch=requestAnimationFrame(watch);
   const draw=()=>{
    const elapsed=performance.now()-started;
    if(elapsed>=durationMs)return;
    if(elapsed>=nextDue&&lastDraw!==e.mixer.frames&&!failure){
     const pts=Math.round(elapsed*1000),key=pts-lastKey>=2e6;
     context.drawImage(e.mixer.canvas,0,0,canvas.width,canvas.height);
     const sample=new VideoFrame(canvas,{timestamp:pts,duration:Math.round(1e6/fps)});
     try{encoder.encode(sample,{keyFrame:key});}finally{sample.close();}
     if(key)lastKey=pts;
     lastDraw=e.mixer.frames;
     // Sample the next real projection. Never backfill missed slots with duplicates.
     nextDue=(Math.floor(elapsed*fps/1000)+1)*1000/fps;
    }
    frame=requestAnimationFrame(draw);
   };
   draw();
   const sample=()=>{const slot=prismaPlayground.engine,live=slot.decks[slot.config.mix<.5?'A':'B'],style=slot.config.flowMixStyle?.label;
    window.captureScenes.push({seconds:Math.round((performance.now()-started)/100)/10,name:live.name,style,frames:live.frames});};
   sample();const stats=setInterval(sample,500);
   window.captureStop=async()=>{
    cancelAnimationFrame(frame);clearInterval(stats);sample();await encoder.flush();encoder.close();
    if(failure)throw failure;muxer.finalize();
    const data=new Uint8Array(target.buffer);let bytes='';
    for(let i=0;i<data.length;i+=16384)bytes+=String.fromCharCode(...data.subarray(i,i+16384));
    timestamps.sort((a,b)=>a-b);
    const timeline=[0,...timestamps,durationMs*1000];
    const maxGapMs=timeline.slice(1).reduce((max,t,i)=>Math.max(max,(t-timeline[i])/1000),0);
    return {data:btoa(bytes),format:'video/mp4;codecs=avc1.42001f',frames:timestamps.length,maxGapMs,scenes:window.captureScenes};
   };
  },durationMs);
  await page.waitForTimeout(durationMs);
  const clip=await page.evaluate(()=>captureStop());
  const ext=clip.format.includes('mp4')?'mp4':'webm';
  await writeFile(resolve(output,'flow-live.'+ext),Buffer.from(clip.data,'base64'));
  await writeFile(resolve(output,'recording.json'),JSON.stringify(clip.scenes,null,2));
  const shown=new Set(clip.scenes.map(s=>s.name));
  assert(shown.size>=3,'The projected video should show multiple completed scenes');
  console.log('Captured',clip.format,Math.floor(clip.data.length*.75),'bytes',clip.frames,'frames, worst gap',clip.maxGapMs,'ms',[...shown].join(', '));
  // Follow the next scene after the recording too, so expensive cold changes
  // can be diagnosed separately from the sample's actual frame timestamps.
  await page.waitForTimeout(10000);
  const trace=await page.evaluate(()=>{cancelAnimationFrame(window.flowWatch);return window.flowCaptureEvents;});
  await writeFile(resolve(output,'recording-trace.json'),JSON.stringify(trace,null,2));
  assert(clip.maxGapMs<500,'Incomplete live recording: '+clip.maxGapMs+' ms between frames');
 }
 await page.locator('[data-pg-mode=manual]').click();
 await page.waitForFunction(()=>!prismaPlayground.engine.restoring);
 assert.equal(await page.evaluate(()=>prismaPlayground.engine.config.flow.enabled),false);
 assert.deepEqual(errors,[]);
 assert(new Set(scenes.map(s=>s.name)).size>=4);
 await writeFile(resolve(output,'scenes.json'),JSON.stringify(scenes,null,2));
}finally{await browser.close();}
