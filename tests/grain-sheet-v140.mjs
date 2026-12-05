import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const [{newCreation,normalizeCreation},{particleCreation,particleSphere},{presetDocument,readPreset}]=await Promise.all(
 ['creative-model.js','particle-model.js','preset-files.js'].map(file=>import(pathToFileURL(path.join(source,file)))));
const out=path.resolve('local/film03'),slug='studio-film-03',flags=new Set(process.argv.slice(2));
const target=flags.has('--publish')?path.join(source,'previews'):out;
const fps=24,frames=260,seconds=frames/fps;
await mkdir(out,{recursive:true});
const s=particleSphere(particleCreation(newCreation(),0,7183));
Object.assign(s,{sceneGrains:1,grainDispersal:1,pSheetRoll:.98,pSheetTurns:1.04,pSheetFray:.96,
 pCount:740000,pSize:4.15,pSizeVar:.32,pOpacity:.87,pSoftness:1.96,pFill:.19,pThickness:.60,
 pLighting:.97,pColorMode:0,pLumaVar:.15,pDepthFade:.79,pTravel:0,pRhythm:.12,pSpeedSpread:0,
 pTrailCount:0,pLargeCount:0,pLinks:0,pCellAmount:0,pMotionSeed:417,
 pSelfShadow:1,pVolumeShadow:.94,pOpticalExtent:3.1,pSelfShadowSoftness:2.4,pSelfShadowBias:.012,
 duration:seconds,motionPeriod:seconds,keepMotionSpeed:false,
 palette:['#343135','#fffaff','#b5b2b4'],gradientAngle:104,gradientScale:1.67,pColorScatter:0,
 background:'#0a040b',background2:'#0a040b',
 rotateX:17,rotateY:26,rotateZ:-19,scale:1.48,stretchX:1.03,stretchY:1.18,stretchZ:1.05,
 metal:.06,roughness:.54,transparency:0,gloss:.4,iridescence:0,emission:.018,glow:0,anisotropy:.57,
 environmentPower:.06,contrast:1.27,positionX:-.08,pSignal:0});
function track(key,values){
 s.motions[key]={...s.motions[key],enabled:true,mode:'points',clock:'loop',amplitude:1,cycles:1,phase:0,direction:1,
  points:values.map(([at,v])=>({at,offset:v-s[key]}))};
}
track('rotateX',[[0,17],[.18,76],[.33,35],[.53,-5],[.62,24],[.78,13],[.93,-23]]);
track('rotateY',[[0,26],[.12,66],[.28,-14],[.43,-52],[.55,-4],[.63,9],[.77,33],[.92,73]]);
track('rotateZ',[[0,-19],[.1,29],[.28,5],[.45,-56],[.61,-78],[.78,13],[.92,46]]);
track('scale',[[0,1.48],[.10,1.89],[.28,1.42],[.46,1.61],[.60,1.86],[.77,1.55],[.94,1.91]]);
for(const [i,lamp] of s.lights.entries())Object.assign(lamp,i===0?
 {color:'#fffaff',x:-1.6,y:3.1,z:.3,power:2.34,size:1.15}:
 {color:'#ebe9ef',x:2.3,y:.8,z:-2.8,power:.34,size:1.1});
const state=normalizeCreation(s);
const project=presetDocument({name:'Membrana avvolta',state,ratio:1,phase:0},new Date('2026-12-05T11:00:00Z'));
if(flags.has('--write'))await writeFile(path.join(target,slug+'.prisma.json'),JSON.stringify(project,null,2)+'\n');
const restored=readPreset(project).state;
if(flags.has('--publish'))for(const key of ['pSheetRoll','pSheetTurns','pSheetFray'])assert.equal(restored[key],s[key],key+' missing after reopening');
const ff=process.env.FFMPEG_PATH||(existsSync('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')?
 path.resolve('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'):'ffmpeg');
const ffRun=(args,options={})=>execFileSync(ff,['-hide_banner','-loglevel','error','-y',...args],{maxBuffer:24e6,...options});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),host='http://localhost:8417/',errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(host+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(source,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(host);
 await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js');
  const c=document.querySelector('canvas'),r=new Renderer(c);
  window.take=async(s,t,size,format)=>{
   const opts={preview:false,cooperative:false};
   if(!await r.prepareAsync(s,t,opts)||!r.draw(s,t,size,size,opts)||!await r.waitForGpu(opts))throw Error('Incomplete grain sheet');
   if(r.gl.getError()!==r.gl.NO_ERROR)throw Error('Grain sheet WebGL error');
   return c.toDataURL(format,.94).split(',')[1];
  };
 });
 async function sample(t,size,stateOverride=state,format='image/png'){
  const image=await page.evaluate(a=>window.take(...a),[stateOverride,t/seconds*(Math.PI*2),size,format]);
  return Buffer.from(image,'base64');
 }
 for(const [i,t] of [0,2.7,5.4,8.1].entries())await writeFile(path.join(out,'study-'+i+'.png'),await sample(t,384));
 await writeFile(path.join(target,slug+'.webp'),await sample(2.7,432,state,'image/webp'));
 if(!flags.has('--draft')){
  const rgb=png=>ffRun(['-i','pipe:','-vf','scale=80:80:flags=area','-f','rawvideo','-pix_fmt','rgb24','-'],{input:png});
  const image=rgb(await sample(2.7,220));
  const diff=(a,b)=>a.reduce((sum,n,i)=>sum+Math.abs(n-b[i]),0)/a.length;
  for(const key of ['pSheetRoll','pSheetTurns','pSheetFray']){
   const d=diff(image,rgb(await sample(2.7,220,{...state,[key]:0})));
   console.log(key,d);assert(d>.35,'No visible effect for '+key);
  }
  const seam=diff(rgb(await sample(0,220)),rgb(await sample(seconds,220)));
  assert(seam<.35,'Loop seam '+seam);
  const body={...state,engine:'solid',grainSource:'body',baseForm:2,grainDispersal:0,pCount:44000,pSelfShadow:0};
  const attached=rgb(await sample(2.7,220,body));
  const attachedDiff=diff(attached,rgb(await sample(2.7,220,{...body,pSheetRoll:0})));
  assert(attachedDiff>1,'The same wrap must deform grains carried by a solid');
  console.log({seam,attachedDiff});
 }
 if(flags.has('--film')){
  for(let i=0;i<frames;i++){
   await writeFile(path.join(out,'frame-'+String(i).padStart(3,'0')+'.png'),await sample(i/fps,432));
   if(i%50===0)console.log(i+'/'+frames);
  }
  ffRun(['-framerate',String(fps),'-i',path.join(out,'frame-%03d.png'),'-frames:v',String(frames),'-an','-c:v','libx264','-preset','medium','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',path.join(target,slug+'.mp4')]);
  const decoded=ffRun(['-i',path.join(target,slug+'.mp4'),'-f','framemd5','-']).toString()
   .split(/\r?\n/).filter(line=>line.startsWith('0,')).map(line=>line.split(',').at(-1).trim());
  assert.equal(decoded.length,frames);assert.equal(new Set(decoded).size,frames);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
