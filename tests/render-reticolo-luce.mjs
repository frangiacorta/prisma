import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {sampleFrame} from '../solid-renderer.js';
import {normalizeCreation} from '../creative-model.js';

// From the repository: node tests/render-reticolo-luce.mjs [--stills] [--macro|--supporto].
// The files in previews/ are standard projects. Only the key light is animated.
const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'previews');
const fps = 24;
const seconds = 12;
const stillsOnly = process.argv.includes('--stills');
const scenes = [
  {id:'macro', source:'reticolo-giunzioni', title:'Reticolo · luce radente', ratio:.75, height:768, phase:.395},
  {id:'supporto', source:'reticolo-cubo', title:'Ragnatela su cubo · luce radente', ratio:1, height:640, phase:.68}
].filter(s => !['--macro','--supporto'].some(flag=>process.argv.includes(flag)) || process.argv.includes('--'+s.id));

async function makeProject(scene) {
  const project = JSON.parse(await readFile(path.join(out,scene.source+'.prisma.json'),'utf8'));
  const raw = project.state;
  const resolved = sampleFrame(normalizeCreation(raw), scene.phase*Math.PI*2);
  const state = {...raw};
  for (const [key,track] of Object.entries(raw.motions || {})) {
    if (track.enabled && typeof resolved[key] === 'number') state[key] = resolved[key];
  }
  Object.assign(state, {
    motions:{volume:{enabled:false},deform:{enabled:false},rotateY:{enabled:false}}, duration:seconds, motionPeriod:seconds, keepMotionSpeed:false, speed:1,
    perfectLoop:true, animateRotation:false, animateShape:false, animateColor:false, animateLight:false,
    environmentRotate:false, grainMotion:false, focusBlur:0, focusTilt:0, structWeaveFlex:0,
    fiberPile:.92, fiberLength:.5, fiberTarget:'nodes', fiberGrowth:0,
    pFiberSheen:.62, pFiberSpread:.64, lightWrap:.64
  });
  if(scene.id==='macro')Object.assign(state,{exposure:-1.35,roughness:.78,gloss:.18});
  if (scene.id === 'supporto') Object.assign(state, {
    structWeaveCradle:.91, structWeaveNodes:.78, structWeaveMembrane:.28, structWeaveFinesse:1.55,
    roughness:.74, metal:.05, palette:['#506173','#879faf'], glow:0
  });
  const [fill,key] = normalizeCreation(raw).lights;
  const orbit = {enabled:true,mode:'cycle',clock:'loop',axis:'y',direction:1,phase:0,cycles:1,pace:0,pacePhase:0,hold:0};
  const quiet = {enabled:false};
  state.lights = [
    {...fill,id:1,name:'Riempimento freddo',type:'diffuser',x:2.4,y:.65,z:2.7,power:1.05,color:'#b7d3f0',size:1.5,softness:.72,orbit:quiet,pulse:quiet,visible:false},
    {...key,id:2,name:'Luce in orbita',type:'diffuser',x:-2.1,y:1.65,z:3.65,power:4.7,color:'#fff0df',size:1.2,softness:.72,orbit,pulse:quiet,visible:false}
  ];
  assert.deepEqual(Object.entries(normalizeCreation(state).motions).filter(([,m])=>m.enabled),[]);
  return {prismaProject:2,name:scene.title,state,ratio:scene.ratio,phase:0};
}

for (const scene of scenes) {
  const project = await makeProject(scene);
  await writeFile(path.join(out,'reticolo-luce-'+scene.id+'.prisma.json'), JSON.stringify(project,null,2)+'\n');
}
if (process.argv.includes('--projects')) process.exit(0);

const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for (const scene of scenes) {
    const slug = 'reticolo-luce-'+scene.id;
    const page = await browser.newPage();
    const origin = 'http://localhost:8872/';
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console', m=>{if(m.text().startsWith('LIGHT '))console.log(slug,m.text());});
    await page.route(origin+'**',route=>{
      const file = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
      return file ? route.fulfill({path:path.join(root,file)}) : route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
    });
    await page.goto(origin);
    await page.addScriptTag({url:origin+'vendor/mp4-muxer.js'});
    const data = await page.evaluate(async ({slug,scene,seconds,fps,stillsOnly})=>{
      const {Renderer} = await import('./renderer.js');
      const {normalizeCreation} = await import('./creative-model.js');
      const project = await (await fetch('./previews/'+slug+'.prisma.json')).json();
      const state = normalizeCreation(project.state);
      const keyOff = {...state,lights: state.lights.map((lamp,i)=>i===1?{...lamp,enabled:false}:lamp)};
      const renderer = new Renderer(document.querySelector('canvas'));
      const width = Math.round(scene.height*scene.ratio), height = scene.height;
      const renderHeight = scene.id==='macro'?1024:768;
      const renderWidth = Math.round(renderHeight*scene.ratio);
      const options = {quality:'fit',preview:true,cooperative:false};
      const copy = document.createElement('canvas');
      copy.width=width; copy.height=height;
      const ctx = copy.getContext('2d',{alpha:false,willReadFrequently:true});
      const clock = performance.now.bind(performance);
      const timings = [];
      async function draw(source,turn) {
        const start = clock();
        const phase = turn*2*Math.PI;
        if (!await renderer.prepareAsync(source,phase,options) || !renderer.draw(source,phase,renderWidth,renderHeight,options) || !await renderer.waitForGpu(options))
          throw Error('Fotogramma incompleto a '+turn);
        ctx.drawImage(renderer.canvas,0,0,width,height);
        renderer.pollGpuTime();
        return clock()-start;
      }
      const readPixels = ()=>ctx.getImageData(0,0,width,height).data;
      function difference(a,b) {
        let sum=0, changed=0, maximum=0;
        for(let i=0;i<a.length;i+=4) {
          const d = Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
          sum+=d; if(d>5) changed++; maximum=Math.max(maximum,d);
        }
        return {mean:sum/(width*height), over5:changed/(width*height), maximum};
      }
      let movie,poster;
      try {
        const firstMs = await draw(state,0);
        console.log('LIGHT primo fotogramma '+Math.round(firstMs)+' ms');
        const front = readPixels();
        poster=copy.toDataURL('image/jpeg',.94);
        const sheet=document.createElement('canvas'),sw=Math.round(360*scene.ratio);
        sheet.width=sw*3;sheet.height=390;
        const sc=sheet.getContext('2d',{alpha:false});
        sc.fillStyle='#11161a';sc.fillRect(0,0,sheet.width,sheet.height);
        const moment=(column,label)=>{
          sc.drawImage(copy,sw*column,0,sw,360);
          sc.fillStyle='#e3e7e9';sc.font='15px Arial';sc.fillText(label,sw*column+10,381);
        };
        moment(0,'0 s  ·  frontale');
        await draw(state,.25);
        moment(1,'3 s  ·  radente');
        await draw(state,.5);
        moment(2,'6 s  ·  controluce');
        const back = readPixels();
        await draw(keyOff,0);
        const fill = readPixels();
        await draw(keyOff,.25);
        const stillGeometry = difference(fill,readPixels());
        await draw(state,1);
        const seam = difference(front,readPixels());
        const lighting = difference(front,back);
        const secondLight = difference(front,fill);
        const info={width,height,renderWidth,renderHeight,firstMs,seam,stillGeometry,lighting,secondLight,hardware:renderer.hardwareInfo().name};
        console.log('LIGHT '+JSON.stringify(info));
        if(seam.maximum>1)throw Error('Chiusura del loop discontinua: '+JSON.stringify(seam));
        if(stillGeometry.maximum>1)throw Error('La scena si muove anche con la luce in orbita spenta: '+JSON.stringify(stillGeometry));
        if(lighting.over5<.009 || secondLight.over5<.009)throw Error('Risposta alla luce troppo piccola: '+JSON.stringify(info));
        if(!stillsOnly) {
          const muxer = new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width,height},fastStart:'in-memory'});
          let failure;
          const encoder = new VideoEncoder({output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),error:e=>{failure=e;}});
          try {
            encoder.configure({codec:'avc1.42002a',width,height,framerate:fps,bitrate:5200000,avc:{format:'avc'}});
            for(let i=0;i<seconds*fps;i++) {
              timings.push(await draw(state,i/(seconds*fps)));
              const time=i=>Math.round(i*1e6/fps);
              const frame = new VideoFrame(copy,{timestamp:time(i),duration:time(i+1)-time(i)});
              try { encoder.encode(frame,{keyFrame:i%(fps*2)===0}); } finally { frame.close(); }
              if(encoder.encodeQueueSize>5)await encoder.flush();
              if(failure)throw failure;
              if(i%48===0)console.log('LIGHT '+i+'/'+seconds*fps);
            }
            await encoder.flush();
          } finally { encoder.close(); }
          muxer.finalize();
          const blob = new Blob([muxer.target.buffer],{type:'video/mp4'});
          movie = await new Promise((resolve,reject)=>{
            const reader = new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(blob);
          });
          const video = document.createElement('video');
          const url = URL.createObjectURL(blob);
          try {
            video.src=url;
            await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=reject;});
            if(Math.abs(video.duration-seconds)>.01 || video.videoWidth!==width || video.videoHeight!==height)
              throw Error('Export MP4 non coerente con il progetto');
          } finally { URL.revokeObjectURL(url); }
          timings.sort((a,b)=>a-b);
          Object.assign(info,{frames:timings.length,fps,seconds,medianDrawMs:timings[Math.floor(timings.length/2)]});
        }
        return {info,movie,poster,strip:sheet.toDataURL('image/jpeg',.96)};
      } finally { renderer.dispose(); }
    },{slug,scene,seconds,fps,stillsOnly});
    assert.deepEqual(errors,[]);
    await writeFile(path.join(out,slug+'.jpg'),Buffer.from(data.poster.split(',')[1],'base64'));
    await writeFile(path.join(out,slug+'-confronto.jpg'),Buffer.from(data.strip.split(',')[1],'base64'));
    if(data.movie)await writeFile(path.join(out,slug+'.mp4'),Buffer.from(data.movie.split(',')[1],'base64'));
    console.log(JSON.stringify({slug,...data.info}));
    await page.close();
  }
} finally { await browser.close(); }
