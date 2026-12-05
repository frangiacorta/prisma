import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const out=path.resolve('local/film01'),media=path.join(source,'previews'),slug='studio-film-01';
await mkdir(out,{recursive:true});
const [{newCreation,normalizeCreation},{presetDocument,readPreset}]=await Promise.all(
 ['creative-model.js','preset-files.js'].map(name=>import(pathToFileURL(path.join(source,name)))));
const s=newCreation(),duration=10.5,fps=24;
function points(template,base,values){
 return {...template,enabled:true,mode:'points',clock:'loop',amplitude:1,cycles:1,phase:0,direction:1,
  points:values.map(([at,value])=>({at:at/duration,offset:value-base}))};
}
Object.assign(s,{duration,motionPeriod:duration,keepMotionSpeed:false,
 sceneGrains:1,grainSource:'body',grainDispersal:0,pCount:1800,pLargeCount:0,pOpacity:0,
 volumeSourceVersion:1,pVolumeSource:1,pVolumeContinuity:1,pVolumeDensity:1.55,
 pVolumeTurbulence:.63,pVolumeFilaments:0,pVolumePleat:1,pVolumePorosity:.8,
 pVolumeScale:.92,pVolumeGrain:.86,pVolumeSmoke:.70,pVolumeShadow:1,
 pFrequency:4,pCycles:1,pTravel:.03,pVortex:.13,pBreath:0,pDirection:1,pPulse:1,pSignal:0,
 structCoreDark:0,volume:1,scale:1.74,stretchX:.96,stretchY:1.10,stretchZ:.99,
 twist:0,waves:0,deform:.035,asymmetry:.05,seed:876,
 background:'#0d0a0f',background2:'#0d0a0f',bgMode:'solid',palette:['#88878b','#d9d9dd'],
 pColorMode:0,gradientAngle:120,colorSoftness:.98,gradientOffset:0,
 scattering:.73,subsurface:0,translucency:.16,thickness:1,scatterDirection:.08,
 absorption:.90,emission:0,glow:0,environmentPower:.011,grounding:0,groundCaustic:0,
 rotateX:9,rotateY:-17,rotateZ:9,animateRotation:false,animateShape:false,animateColor:false,animateLight:false});
s.motions.rotateY=points(s.motions.rotateY,s.rotateY,[[0,-17],[2.5,73],[5.3,164],[7.8,-105]]);
s.motions.rotateX=points(s.motions.rotateX,s.rotateX,[[0,9],[2.1,-28],[4.4,32],[6.5,20],[8.6,-36]]);
s.motions.rotateZ=points(s.motions.rotateZ,s.rotateZ,[[0,9],[3,12],[5,-49],[7.3,-24],[9.2,-28]]);
function lamp(index,name,xyz,power,range,size,color,levels){
 const l=structuredClone(s.lights[0]);
 Object.assign(l,{id:index+1,name,enabled:true,visible:false,type:'orb',x:xyz[0],y:xyz[1],z:xyz[2],power,color,range,size});
 l.orbit.enabled=false;
 l.pulse=levels?points(l.pulse,power,levels):{...l.pulse,enabled:false};
 return l;
}
// Short sweeps of light punctuate the longer turn. Keep them on the lamp's
// own editable automation lane so continuous motion survives a muted light.
const lightCues=[.28,.63,3.19,.43,.42,.58,.01,.01,.04,.15,1.4,.09,.05,1.15,.91,4.13,
 1.44,1.3,.03,.01,1.33,.01,.01,.45,.76,.07,.01,.01,.84,.83,.01,.02,1.17,.19,1,1,.41,.30,.51,.19,.01,.03];
const innerSweep=lightCues.map((v,i)=>[i*.25+.12,v*1.10]);
innerSweep.push([6.4,.10],[9.20,.045]);
s.lights=[
 lamp(0,'Luce tra le pieghe',[-.37,.27,.54],.16,.72,.095,'#fcfbfe',innerSweep),
 lamp(1,'Taglio laterale',[1.05,.48,-.07],.045,1.23,.25,'#e8e7ed'),
 lamp(2,'Riflesso basso',[.04,-.48,.13],.10,.99,.23,'#e4e3e6',[[0,.040],[2.5,.075],[3,.04],[4.3,.16],[6,.085],[7,.045],[9.25,.25],[10.2,.055]])
];
const project=presetDocument({name:'Pieghe di fumo in controluce',state:normalizeCreation(s),phase:0,ratio:1},new Date('2026-12-05T00:00:00.000Z'));
const state=readPreset(project).state;
assert.equal(state.pVolumePleat,1);
const args=new Set(process.argv.slice(2)),publicOut=args.has('--write')?media:out;
if(args.has('--write'))await writeFile(path.join(media,slug+'.prisma.json'),JSON.stringify(project,null,2)+'\n');
const bundled=path.resolve('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe');
const ff=process.env.FFMPEG_PATH||(existsSync(bundled)?bundled:'ffmpeg');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),host='http://localhost:8418/',errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(host+'**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  return name?route.fulfill({path:path.join(source,name)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(host);
 await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js');
  const c=document.querySelector('canvas'),r=new Renderer(c);
  window.take=async(s,phase,size,full)=>{
   const opts={preview:!full,cooperative:false};
   if(!await r.prepareAsync(s,phase,opts)||!r.draw(s,phase,size,size,opts)||!await r.waitForGpu(opts))
    throw Error('Incomplete frame');
   if(r.gl.getError()!==r.gl.NO_ERROR)throw Error('WebGL error');
   return c.toDataURL('image/png').split(',')[1];
  };
 });
 async function sample(time,size=384,s=state,full=false){
  return Buffer.from(await page.evaluate(a=>window.take(...a),[s,2*Math.PI*time/duration,size,full]),'base64');
 }
 const run=(params,input)=>execFileSync(ff,['-loglevel','error','-y',...params],{input,maxBuffer:40e6});
 const sampleTimes=[.6,3.2,6.4,9.2];
 for(const [i,t] of sampleTimes.entries())await writeFile(path.join(out,'sample-'+i+'.png'),await sample(t));
 run(['-framerate','1','-i',path.join(out,'sample-%d.png'),'-vf','scale=216:216,tile=4x1','-frames:v','1',path.join(out,'draft.jpg')]);
 if(args.has('--checks')){
  const toRGB=png=>run(['-i','pipe:','-vf','scale=96:96:flags=area','-f','rawvideo','-pix_fmt','rgb24','-'],png);
  const difference=(a,b)=>a.reduce((total,x,i)=>total+Math.abs(x-b[i]),0)/a.length;
  const a=toRGB(await sample(0,192)),b=toRGB(await sample(duration,192));
  const on=toRGB(await sample(2.4,192)),off=toRGB(await sample(2.4,192,{...state,pVolumePleat:0}));
  const unlit=toRGB(await sample(2.4,192,{...state,lights:[],environmentPower:0}));
  const halfway=toRGB(await sample(2.4,192,{...state,pVolumePleat:.5}));
  const rolled=toRGB(await sample(2.4,192,{...state,pVolumeRoll:.74}));
  const cloud={...state,grainSource:'cloud',pVolumeSource:2,pCloudRadius:.85,pCloudHalo:0,
   pCount:16000,pLargeCount:0,pFill:.85,pOrganic:.26,grainDispersal:.35,pOpacity:0};
  const foldedGrains=toRGB(await sample(2.4,192,cloud));
  const smoothGrains=toRGB(await sample(2.4,192,{...cloud,pVolumePleat:0}));
  assert(difference(a,b)<.3,'Loop endpoints differ');assert(difference(on,off)>2,'Pleats missing');
  assert(difference(halfway,on)>.3&&difference(halfway,off)>.3,'Continuous pleat mix missing');
  assert(difference(rolled,on)>.3,'Volume roll and pleats do not combine');
  assert(difference(foldedGrains,smoothGrains)>.3,'Grain source does not support pleats');
  assert(difference(on,unlit)>2,'Local lights missing');assert(difference(a,on)>2,'Static scene');
  console.log({seam:difference(a,b),pleats:difference(on,off),grainPleats:difference(foldedGrains,smoothGrains),
   light:difference(on,unlit),motion:difference(a,on)});
 }
 if(args.has('--film')){
  for(let i=0;i<duration*fps;i++){
   await writeFile(path.join(out,'raw-'+String(i).padStart(3,'0')+'.png'),await sample(i/fps,432,state,true));
   if(i%40===0)console.log(i+'/'+duration*fps);
  }
  run(['-framerate',String(fps),'-i',path.join(out,'raw-%03d.png'),'-frames:v',String(duration*fps),'-c:v','libx264','-preset','medium','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',path.join(publicOut,slug+'.mp4')]);
  run(['-i',path.join(out,'raw-121.png'),'-quality','90',path.join(publicOut,slug+'.webp')]);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
