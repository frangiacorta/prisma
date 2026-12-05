import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const film=process.argv.includes('--film'),fixture=JSON.parse(await readFile(path.join(source,'previews/filamenti-madreperlacei.prisma.json'),'utf8'));
const output=path.resolve('local/camera-v141'),origin='http://localhost:8416/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(origin+'**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  return name?route.fulfill({path:path.join(source,name)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async fixture=>{
  const [{Renderer},{newCreation,normalizeCreation}]=await Promise.all(['./renderer.js','./creative-model.js'].map(u=>import(u)));
  const blank=newCreation();
  const options={preview:true,quality:'fit',cooperative:false};
  function automateCamera(s){
   s.motions.pVolumeDolly={...s.motions.pVolumeDolly,enabled:true,mode:'points',clock:'loop',
    points:[{at:0,offset:0,shape:'ease'},{at:.75,offset:1.04,shape:'ease'},{at:.97,offset:.10,shape:'ease'}]};
   return normalizeCreation(s);
  }
  async function render(renderer,state,fraction,side,settings=options){
   const phase=fraction*2*Math.PI;
   if(!await renderer.prepareAsync(state,phase,settings)||!renderer.draw(state,phase,side,side,settings)||
      !await renderer.waitForGpu(settings)||renderer.gl.getError())throw Error('Fotogramma incompleto');
  }
  const configs=[
   ['Sfera',{...blank,scale:1,volume:1}],
   ['Disco',{...blank,scale:1,volume:.08}],
   ['Nube',{...blank,grainSource:'cloud',engine:'particles',sceneGrains:1,pCount:16000,pSize:2.5,pOpacity:.78}],
   ['Filamenti madreperlacei',fixture.state]
  ];
  const metrics=[];
  for(const [name,sourceState] of configs){
   const state=automateCamera(structuredClone(sourceState));
   if(state.pVolumeContinuity)throw Error('La scena contiene fumo');
   const canvas=document.createElement('canvas'),renderer=new Renderer(canvas),gl=renderer.gl;
   async function pixels(value,phase){
    await render(renderer,value,phase,120);
    const bytes=new Uint8Array(120*120*4);gl.readPixels(0,0,120,120,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;
   }
   const difference=(a,b)=>a.reduce((total,x,i)=>total+(i%4===3?0:Math.abs(x-b[i])),0)/(120*120*3);
   const locked=structuredClone(state);locked.motions.pVolumeDolly.enabled=false;
   try{
    const initial=await pixels(state,0),outside=await pixels(locked,.75),inside=await pixels(state,.75),middle=await pixels(state,.42),rewind=await pixels(state,1);
    const metric={name,entry:difference(outside,inside),progress:difference(middle,inside),seam:difference(initial,rewind)};
    if(name==='Disco'){
     const beyond=await pixels({...locked,pVolumeDolly:2,environmentPower:0},0);
     metric.behind=difference(beyond,new Uint8Array(beyond.length));
    }
    metrics.push(metric);
   }finally{renderer.dispose();}
  }
  // The framebuffer that occludes filaments must store the back wall when
  // the camera is inside a body. Depth=0 would hide every strand; 1 would
  // let the ones outside the far wall bleed through a closed, opaque body.
  const depths=[];
  for(const flow of [false,true]){
   const r=new Renderer(document.createElement('canvas')),gl=r.gl;
   r.flowPlayback=flow;
   try{
    const s=normalizeCreation({...blank,scale:1,volume:1,filLength:.3,filCount:110,filCore:1,pVolumeDolly:1,cellPearl:0});
    await render(r,s,0,120);
    if(r.filamentPass.ellipsoid!==flow)throw Error('Variante nucleo filamenti inattesa');
    const shader=(type,source)=>{
     const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+source);gl.compileShader(sh);
     if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;
    };
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}'));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'uniform highp sampler2D depthTex;out vec4 color;void main(){float depth=texelFetch(depthTex,ivec2(60),0).r;float distance=.002*40./(40.-(40.-.002)*depth);color=vec4(distance*.5,0.,0.,1.);}'));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,1,1);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
    gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.filamentPass.coreDepth.depth);
    gl.uniform1i(gl.getUniformLocation(program,'depthTex'),0);gl.drawArrays(gl.TRIANGLES,0,3);
    const bytes=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError())throw Error('Lettura della profondità non riuscita');
    depths.push(2*bytes[0]/255);
   }finally{r.dispose();}
  }
  const cameraState=automateCamera(fixture.state),canvas=document.querySelector('canvas'),renderer=new Renderer(canvas);
  window.takeCameraFrame=async fraction=>{
   await render(renderer,cameraState,fraction,416);
   return canvas.toDataURL('image/png').split(',')[1];
  };
  return {metrics,depths};
 },fixture);
 console.log(results);
 for(const r of results.metrics){assert(r.entry>2&&r.progress>1,r.name+' · avanzamento invisibile');assert(r.seam<.2,r.name+' · discontinuità alla chiusura del loop');if(r.behind!==undefined)assert(r.behind<.1,'Disco ancora visibile dietro la camera');}
 for(const d of results.depths)assert(Math.abs(d-1)<.025,'Profondità interna dei filamenti '+d+' anziché 1');
 if(film){
  await mkdir(output,{recursive:true});
  const frames=80,fps=24;
  for(let i=0;i<frames;i++){
   const encoded=await page.evaluate(f=>window.takeCameraFrame(f),.75*i/(frames-1));
   await writeFile(path.join(output,'frame-'+String(i).padStart(3,'0')+'.png'),Buffer.from(encoded,'base64'));
   if(i%20===0)console.log(i+'/'+frames);
  }
  const command=path.resolve('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe');
  const ff=process.env.FFMPEG_PATH||(existsSync(command)?command:'ffmpeg');
  const video=path.join(output,'filamenti-madreperlacei-camera.mp4');
  const run=args=>execFileSync(ff,['-hide_banner','-loglevel','error','-y',...args],{maxBuffer:24e6});
  run(['-framerate',String(fps),'-i',path.join(output,'frame-%03d.png'),'-frames:v',String(frames),'-an','-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',video]);
  const decoded=run(['-i',video,'-f','framemd5','-']).toString().split(/\r?\n/).filter(l=>l.startsWith('0,')).map(l=>l.split(',').at(-1).trim());
  assert.equal(decoded.length,frames);assert(new Set(decoded).size>=frames-2);console.log(video);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
