import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const media=path.join(source,'previews'),slug='primary-fear-traversata';
const out=path.resolve('local/primary-fear-138');
await mkdir(out,{recursive:true});
const flags=new Set(process.argv.slice(2));
const [{normalizeCreation},{presetDocument,readPreset},{motionPointOffset}]=await Promise.all(
 ['creative-model.js','preset-files.js','motion-keyframes.js'].map(name=>import(pathToFileURL(path.join(source,name)))));
const model=JSON.parse(await readFile(path.join(media,'primary-fear.prisma.json'),'utf8'));
const seconds=10,frames=240,fps=frames/seconds;
function automation(template,base,points){
 return {...template,enabled:true,mode:'points',clock:'loop',amplitude:1,cycles:1,phase:0,direction:1,
  points:points.map(([t,v])=>({at:t/seconds,offset:v-base}))};
}
function journey(){
 const s=structuredClone(model.state);
 Object.assign(s,{duration:seconds,scale:1.04,pVolumeDolly:0,pOpacity:0,seed:2408,
  stretchZ:1.28,rotateX:-18,rotateZ:-22,hole:.21,holeX:-.17,structCoreDark:.48,structCoreRadius:.48,
  pVolumeSmoke:.48,pVolumeDensity:.85,pVolumeScale:1.85,pVolumeFilaments:.90,pFrequency:6,
  pVolumeShadow:.94,scatterDirection:.15,absorption:.65,emission:.0003,glow:.006,environmentPower:.01});
 const travel=[[0,0],[.55,.015],[1.8,.34],[3.1,.65],[4.3,.82],[5.6,.93],
  [6.65,1.015],[7.2,1.025],[8.35,.76],[9.4,.15],[9.9,.005]];
 s.motions.pVolumeDolly=automation(s.motions.pVolumeDolly,s.pVolumeDolly,travel);
 s.motions.rotateY=automation(s.motions.rotateY,s.rotateY,[[0,-17],[3,0],[5.8,11],[8.1,-4]]);
 s.motions.glow.enabled=false;
 const lamps=s.lights;
 // At the forward turning point the lens is behind the first ember and
 // faces a second bank lit from behind. Both remain ordinary local lights.
 function place(id,xyz,color,range,energy){
  const l=lamps.find(l=>l.id===id);
  const modulated=Array.isArray(energy);
  Object.assign(l,{x:xyz[0],y:xyz[1],z:xyz[2],color,range,power:modulated?energy[0][1]:energy});
  if(modulated)l.pulse=automation(l.pulse,l.power,energy);
 }
 place(1,[.43,.72,.74],'#dbe3eb',2.72,1.15);
 place(2,[.37,.41,-.43],'#ff3b15',.88,[[0,.70],[1,.64],[2,1.39],[2.5,.81],[4.6,1.51],[6.4,.75],[7.2,1.16],[8.5,.70]]);
 place(3,[.46,-.09,.22],'#eca272',.77,[[0,.20],[1.7,.17],[3.9,.59],[5,.28],[6,.41],[8,.21]]);
 place(4,[-.58,-.13,.12],'#fc361a',.78,[[0,.32],[2,.44],[3.2,.22],[4.8,.56],[6.6,.44],[8.5,.25]]);
 place(5,[-.30,-.13,.26],'#ff4b11',.58,[[0,.23],[2.3,.32],[3.7,.65],[5.2,.97],[6.4,.37],[7.8,.33],[9.3,.24]]);
 place(6,[.05,-.07,-.66],'#ff5d10',.48,[[0,.91],[2,.59],[4.6,1.46],[5.4,1.66],[6.3,3.00],[7.15,2.45],[8.75,.91]]);
 place(7,[.19,.12,-.41],'#c9d4db',.49,.30);
 place(8,[-.13,.025,-.80],'#ffb843',.48,[[0,.19],[3.8,.42],[5.1,.85],[6.4,1.69],[7.12,1.42],[8.6,.41]]);
 return presetDocument({name:'Primary Fear · Dentro il fumo',state:normalizeCreation(s),phase:0,ratio:model.ratio},
  new Date(model.createdAt));
}
const project=journey();
const s=readPreset(project).state;
const restored=s.motions.pVolumeDolly;
assert(restored?.enabled&&restored.points.length>=4,'Camera curve missing from round trip');
assert.equal(s.duration,seconds);
const cameraAt=t=>s.pVolumeDolly+motionPointOffset(restored.points,t/seconds);
assert(cameraAt(6.65)>1,'The camera must cross the central plane');
const publicPath=name=>path.join(flags.has('--publish')?media:out,name);
if(flags.has('--write'))await writeFile(publicPath(slug+'.prisma.json'),JSON.stringify(project,null,2)+'\n');
const ff=process.env.FFMPEG_PATH||(existsSync('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')?
 path.resolve('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'):'ffmpeg');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),host='http://localhost:8416/',errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(host+'**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  return name?route.fulfill({path:path.join(source,name)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(host);
 await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js');
  const c=document.querySelector('canvas'),r=new Renderer(c);
  window.take=async(state,t,w,h)=>{
   const options={preview:false,cooperative:false};
   if(!await r.prepareAsync(state,t,options)||!r.draw(state,t,w,h,options)||!await r.waitForGpu(options))
    throw Error('Incomplete frame');
   assertGL();
   return c.toDataURL('image/png').split(',')[1];
  };
  function assertGL(){if(r.gl.getError()!==r.gl.NO_ERROR)throw Error('WebGL error');}
 });
 async function sample(t,w,h,state=s){
  const encoded=await page.evaluate(a=>window.take(...a),[state,2*Math.PI*t/seconds,w,h]);
  return Buffer.from(encoded,'base64');
 }
 const ffRun=args=>execFileSync(ff,['-hide_banner','-loglevel','error','-y',...args],{maxBuffer:24e6});
 const labels=['Esterno','Primo banco','Dentro il fumo','Tra le braci'];
 const moments=[0,3.1,5.6,6.65];
 const tag='flight';
 let photos=[];
 for(const [i,t] of moments.entries()){
  const im=await sample(t,360,480);
  photos.push(im.toString('base64'));
  await writeFile(path.join(out,tag+'-'+i+'.png'),im);
 }
 const sheet=await page.evaluate(async({photos,labels,moments})=>{
  const canvas=document.createElement('canvas'),w=288,h=384;
  canvas.width=w*photos.length;canvas.height=h+38;
  const g=canvas.getContext('2d');g.fillStyle='#141418';g.fillRect(0,0,canvas.width,canvas.height);
  g.font='16px sans-serif';g.fillStyle='#f0eee7';
  for(const [i,data] of photos.entries()){
   const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();
   g.drawImage(im,w*i,0,w,h);
   g.fillText(labels[i]+' · '+moments[i].toLocaleString('it-IT')+' s',w*i+10,h+24);
  }
  return canvas.toDataURL('image/webp',.94).split(',')[1];
 },{photos,labels,moments});
 await writeFile(publicPath(flags.has('--publish')?slug+'.webp':tag+'-sheet.webp'),Buffer.from(sheet,'base64'));
 if(!flags.has('--draft')){
  const toRGB=png=>execFileSync(ff,['-hide_banner','-loglevel','error','-i','pipe:','-vf','scale=72:96:flags=area','-f','rawvideo','-pix_fmt','rgb24','-'],{input:png});
  const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
  const deepT=moments[3],inside=toRGB(await sample(deepT,180,240));
  const locked=structuredClone(s);locked.motions.pVolumeDolly.enabled=false;
  const outside=toRGB(await sample(deepT,180,240,locked));
  const dark=structuredClone(s);
  for(const light of dark.lights)if(light.pulse.enabled)light.enabled=false;
  const unlit=toRGB(await sample(deepT,180,240,dark));
  const cameraDiff=difference(inside,outside),lightDiff=difference(inside,unlit);
  const thin=toRGB(await sample(deepT,180,240,{...s,pVolumeDensity:s.pVolumeDensity*.27}));
  const densityDiff=difference(inside,thin);
  const luminance=[];
  for(let i=0;i<inside.length;i+=3)luminance.push(.2126*inside[i]+.7152*inside[i+1]+.0722*inside[i+2]);
  luminance.sort((a,b)=>a-b);
  const interiorRange=luminance[Math.floor(luminance.length*.95)]-luminance[Math.floor(luminance.length*.05)];
  const first=toRGB(await sample(0,180,240)),end=toRGB(await sample(seconds,180,240));
  const seam=difference(first,end);
  assert(cameraDiff>8,'Camera curve had no visible effect');assert(lightDiff>8,'Interior light had no visible effect');
  assert(densityDiff>2,'Interior density control had no visible effect');
  assert(interiorRange>32,'Near-source illumination erased the smoke banks');
  assert(seam<.2,'Loop endpoint changed');
  console.log({cameraDiff,lightDiff,densityDiff,interiorRange,seam,passage:moments.map(t=>cameraAt(t))});
 }
 if(flags.has('--film')){
  for(let i=0;i<frames;i++){
   await writeFile(path.join(out,'frame-'+String(i).padStart(3,'0')+'.png'),await sample(i/fps,648,864));
   if(i%48===0)console.log(i+'/'+frames);
  }
  const video=publicPath(slug+'.mp4');
  ffRun(['-framerate',String(fps),'-i',path.join(out,'frame-%03d.png'),'-an','-frames:v',String(frames),'-c:v','libx264','-preset','medium','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',video]);
  const hashes=ffRun(['-i',video,'-f','framemd5','-']).toString().split(/\r?\n/).filter(l=>l.startsWith('0,')).map(l=>l.split(',').at(-1).trim());
  assert.equal(hashes.length,frames);assert(new Set(hashes).size>=frames-2);console.log('Decoded',frames,'frames');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
