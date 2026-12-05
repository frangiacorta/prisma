import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const source=process.env.PRISMA_STUDIO_ROOT?path.resolve(process.env.PRISMA_STUDIO_ROOT):
 ['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const moduleAt=name=>import(pathToFileURL(path.join(source,name)));
const [{newCreation,normalizeCreation},{newLight},{readPreset,presetDocument}]=await Promise.all(
 ['creative-model.js','studio-model.js','preset-files.js'].map(moduleAt));
const args=new Set(process.argv.slice(2)),out=path.resolve('local/primary-fear-136'),previews=path.join(source,'previews');
await mkdir(out,{recursive:true});
const seconds=8.875,tau=2*Math.PI,ratio=3/4,stamp=new Date('2026-12-05T00:00:00.000Z');
const ffmpeg=process.env.FFMPEG_PATH||(existsSync('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')?
 path.resolve('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'):'ffmpeg');
const phase=t=>t/seconds*tau;
const track=(values,base=0)=>({enabled:true,mode:'points',clock:'loop',amplitude:1,cycles:1,phase:0,direction:1,
  points:values.map(([t,v])=>({at:t/seconds,offset:v-base}))});

// Each envelope is in lamp-power units. The loop retains an ember between
// outbursts. A separate orange source radiates only during the large flare.
const beatFrames=[0,1,2,3,4,7,8,9,11,13,15,20,29,53,54,55,56,58,61,77,78,82,89,94,95,97,98,99,101,102,103,106,108,110,111,112,115,122,131,133,136,138,140,144,147,148,149,156,157,162,174,176,178,180,181,182,184,187,188,189,190,193,194,195,196,199,200,201,203,206,208,209,210,212];
const upper=[0.78,2.8,6,6,6,1.65,6,6,4.45,1.55,6,0.81,0.34,0.28,1.41,4.84,6,6,1.27,1.44,6,4.6,1.78,1.07,5.92,3.78,6,6,4.17,6,6,6,2.21,1.06,5.02,6,2.69,0.44,0.49,6,6,4.85,2.78,1.71,1.69,6,6,6,4.74,1.31,0.53,6,2.66,1.25,4.95,5.3,2.63,1.67,6,6,6,2.21,6,6,6,2.04,6,6,4.81,0.75,6,4.8,3.87,2.02];
const lower=[0.1,0.82,4.19,6,3.02,0.57,3.83,5.98,1.83,0.52,2.76,0.22,0,0.39,1.83,6,6,6,1.87,0.21,3.51,0.6,0.14,0.16,2.11,1.48,5.45,6,2.5,5.27,6,6,2.66,1.11,5.02,6,2,0.78,1.02,6,6,2.15,0.77,0.27,0.34,4.83,6,5.88,4.39,1.25,0.53,6,2.25,1.28,4.44,4.47,1.74,0.81,6,6,3.47,1.17,6,6,5.72,1.75,6,6,4.25,0.84,6,6,3.15,1.25];
const side=[0.03,0.64,3.86,6,3.28,0.75,4.4,6,2.78,0.93,4.34,0.43,0.08,0.06,0.79,3.46,6,4.87,0.82,0.25,4.27,1.1,0.31,0.3,3.14,2.19,6,6,3.43,6,6,6,2.07,0.97,3.94,5.6,1.35,0.27,0.67,6,6,5.24,2.66,1.69,1.9,6,6,6,6,1.78,0.56,6,2.18,1.1,3.86,3.79,1.32,0.47,4.54,4.96,2.35,0.54,4.24,6,3.37,0.7,4.06,5.99,2.05,0.33,6,3.81,1.43,0.34];
const zipped=values=>beatFrames.map((frame,i)=>[frame/24,values[i]]);
const flare=[[0,0],[5.52,0],[5.62,1.1],[5.8,.34],[6.08,0],[6.15,.84],[6.22,3.4],[6.29,5.6],[6.37,6],[6.42,2.4],[6.52,0],[8.65,0]];
function lamp(id,name,color,xyz,range,energy,curve){
 const result={...newLight(id),name,type:'orb',visible:false,color,x:xyz[0],y:xyz[1],z:xyz[2],range,power:energy,size:.15};
 if(curve)result.pulse={...result.pulse,...track(curve,energy)};
 return result;
}
function composition(){
 const s=newCreation();
 Object.assign(s,{seed:1799,engine:'solid',sceneGrains:1,grainSource:'body',grainDispersal:0,
  duration:seconds,perfectLoop:true,keepMotionSpeed:false,speed:1,grainMotion:true,grainMotionAmount:.11,
  bgMode:'solid',background:'#0a0909',background2:'#0a0909',grounding:0,finishEnabled:false,
  scale:1.41,positionX:0,positionY:.03,volume:1.03,stretchX:.96,stretchY:1.20,stretchZ:.67,
  lobeAmount:.085,lobes:5,deform:.35,asymmetry:.20,twist:.57,waves:.09,waveScale:3.85,pinch:.06,
  rotateX:17,rotateY:-17,rotateZ:6,hole:.08,holeX:.35,holeY:-.14,cut:0,structCoreDark:.86,structCoreRadius:.94,
  palette:['#807773','#b4aca7','#797372'],roughness:.92,metal:.035,gloss:.18,coat:0,refraction:1.25,transparency:0,
  environmentPower:0,emission:.002,glow:.029,absorption:.81,translucency:.2,scattering:.36,scatterDirection:.16,thickness:.9,exposure:.24,
  pVolumeSource:1,pVolumeContinuity:1,pVolumeDensity:2.16,pVolumePorosity:.98,pVolumeGrain:.9,pVolumeScale:.58,pVolumeSmoke:.84,
  pVolumeTurbulence:1,pVolumeFilaments:.76,pVolumeShadow:.86,pSelfShadow:.3,pCloudRadius:.95,
  pCount:76000,pSize:1.45,pOpacity:.007,pSizeVar:.73,pFill:.85,pSoftness:.56,pLighting:.85,pLumaVar:.5,pDepthFade:.22,
  pFrequency:4,pRadius:1,pTravel:.16,pVortex:.13,pDirection:1,pCycles:1,pPulse:1,pSignal:0,pBreath:0,pRhythm:0,
  pCellAmount:0,pTentacle:0,pLinks:0,pLife:.08,pTrailCount:5200,pTrailOpacity:.03,pTrailWidth:.48,pTrailLength:.075,pTrailQuality:24,
  pSizeRatio:1,pLargeCount:0,pNodeRatio:0,pRandom:.04,pJitter:.01,pWarp:.13,pRough:.26,pOrganic:.30,
  pAttract:0,pRepel:0,pMagnet:0,focusBlur:0});
 s.lights=[
  lamp(1,'Luce radente','#c1bebd',[-1.29,1.22,-.32],1.91,1.77),
  lamp(2,'Braci alte','#ff351a',[.42,.5,.64],1.14,1,zipped(upper)),
  lamp(3,'Braci basse','#ff2b13',[.57,-.54,.53],.99,.8,zipped(lower)),
  lamp(4,'Braci di lato','#ff2b10',[-.86,-.32,.57],1.12,.8,zipped(side)),
  lamp(5,'Bagliore arancio','#ff7109',[-.14,.11,.52],2.54,0,flare),
  lamp(6,'Bagliore inferiore','#ff5109',[-.50,-.36,.40],1.60,0,flare.map(([t,v])=>[t,v*.86])),
  lamp(7,'Riflesso di ritorno','#ff180b',[.05,.03,-.40],1.57,0,zipped(upper).map(([t,v])=>[t,v*.38])),
  lamp(8,'Fronte arancio','#ff9e14',[.08,.40,.96],2.65,0,flare.map(([t,v])=>[t,v*.92]))
 ];
 s.motions.rotateY={...s.motions.rotateY,...track([[0,-17],[2.12,-6],[4.3,10],[6.75,-1]],-17)};
 s.motions.twist={...s.motions.twist,...track([[0,.57],[2.58,.74],[5.71,.36],[7.54,.47]],.57)};
 s.motions.glow={...s.motions.glow,...track([[0,.066],[1.2,.018],[2.1,.018],[2.3,.14],[2.8,.035],[3.29,.16],[3.6,.045],
  [4.25,.18],[4.6,.04],[5.5,.18],[5.95,.04],[6.09,.08],[6.25,.66],[6.37,.82],[6.48,.18],[6.57,.045],[7.04,.018],[7.48,.13],[7.85,.048]],s.glow)};
 return s;
}
function documentFor(s){
 return presetDocument({name:'Primary Fear',state:normalizeCreation(s),ratio,phase:0},stamp);
}
const original=composition(),document=documentFor(original);
// The comparison stays local. Only Prisma's render and editable project
// belong in previews; the movie recording is an independent reference.
async function compareClip(){
 const clip=process.env.PRISMA_PRIMARY_REFERENCE||path.join(source,'moodboard','media','s03-02-study.mp4');
 const film=path.join(previews,'primary-fear.mp4');
 const crop='crop=iw*.52:ih*.32:iw*.24:ih*.069,';
 const selected=[0,40,79,102,150,169,196];
 const curve=(file,transform)=>{
  const bytes=execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-i',file,'-vf',transform+'fps=24,scale=48:64:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'],{maxBuffer:24e6});
  const pixels=48*64,values=[];
  for(let base=0;base+pixels*3<=bytes.length;base+=pixels*3){
   let red=0;for(let i=base;i<base+pixels*3;i+=3)red+=Math.max(0,bytes[i]-Math.max(bytes[i+1],bytes[i+2]));
   values.push(red/pixels);
  }
  return values;
 };
 const a=curve(clip,crop),b=curve(film,''),n=Math.min(a.length,b.length);
 const mean=z=>z.slice(0,n).reduce((sum,x)=>sum+x,0)/n,ma=mean(a),mb=mean(b);
 let aa=0,bb=0,ab=0;
 for(let i=0;i<n;i++){const x=a[i]-ma,y=b[i]-mb;aa+=x*x;bb+=y*y;ab+=x*y;}
 const correlation=ab/Math.sqrt(aa*bb);
 const filter='fps=24,select='+selected.map(i=>'eq(n\\,'+i+')').join('+')+',scale=168:224,tile=7x1';
 execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',clip,'-i',film,'-filter_complex',
  '[0:v]'+crop+filter+'[ref];[1:v]'+filter+'[ours];[ref][ours]vstack=shortest=1','-frames:v','1',path.join(out,'comparison.jpg')]);
 await writeFile(path.join(out,'reference-comparison.json'),JSON.stringify({frames:n,redEnvelopeCorrelation:correlation,
  at:selected.map(i=>({seconds:i/24,reference:a[i],prisma:b[i]}))},null,2));
 console.log('Red-envelope correlation',correlation.toFixed(3),'on',n,'decoded frame pairs');
 assert(correlation>.82,'The timing of the red envelope drifted from the study clip');
}
if(args.has('--compare')&&!args.has('--film'))await compareClip();
if(args.has('--write')){
 for(const key of ['pVolumeSource','pVolumeDensity','pVolumePorosity','pVolumeGrain','pVolumeScale','pVolumeSmoke'])
  assert.equal(document.state[key],original[key],'The studio did not preserve '+key);
 const restored=readPreset(document).state;
 assert.deepEqual(restored.lights.map(l=>[l.name,l.range,l.pulse.points?.length]),original.lights.map(l=>[l.name,l.range,l.pulse.points?.length]));
 assert.equal(restored.motions.glow?.points.length,original.motions.glow.points.length);
 await writeFile(path.join(previews,'primary-fear.prisma.json'),JSON.stringify(document,null,2)+'\n');
}
if(!['--sketch','--film','--proof'].some(flag=>args.has(flag)))process.exit(0);
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:432,height:576}}),
 origin='http://localhost:8416/',errors=[];page.on('pageerror',err=>errors.push(err.message));
await page.route(origin+'**',async route=>{
 const file=new URL(route.request().url()).pathname.slice(1);
 if(!file)return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 return route.fulfill({path:path.join(source,file)}).catch(()=>route.fulfill({status:404}));
});
await page.goto(origin);
await page.evaluate(async()=>{
 const {Renderer}=await import('./renderer.js');const canvas=document.querySelector('canvas'),renderer=new Renderer(canvas);
 window.capturePrisma=async function(state,angle,width,height,quality){
  const options={preview:quality!=='final',quality:quality==='quick'?'fast':'fit',cooperative:false,geometryBudget:1};
  if(!await renderer.prepareAsync(state,angle,options)||!renderer.draw(state,angle,width,height,options)||!await renderer.waitForGpu(options))
   throw Error('Incomplete Prisma rendering');
  if(renderer.gl.getError()!==renderer.gl.NO_ERROR)throw Error('WebGL error');
  const thumbnail=document.createElement('canvas');thumbnail.width=48;thumbnail.height=64;
  const g=thumbnail.getContext('2d',{willReadFrequently:true});g.drawImage(canvas,0,0,48,64);
  const bytes=g.getImageData(0,0,48,64).data;let lum=0,red=0,orange=0,occupied=0,hot=0;
  for(let i=0;i<bytes.length;i+=4){const [r,g,b]=bytes.slice(i,i+3);lum+=.2126*r+.7152*g+.0722*b;
   red+=Math.max(0,r-Math.max(g,b));orange+=r>55&&g>.19*r&&r-g>30&&b<g*.85?1:0;occupied+=Math.max(r,g,b)>24;hot+=r>125&&r>g*1.6;}
  const n=48*64;
  return {jpeg:canvas.toDataURL('image/jpeg',.965).split(',')[1],stats:{luma:lum/n,red:red/n,orange:orange/n,occupancy:occupied/n,hot:hot/n,
   thumb:Array.from(bytes).filter((_,i)=>i%4!==3)}};
 };
});
async function frame(state,t,tag,w=288,h=384,quality='normal'){
 const outFrame=await page.evaluate(([...a])=>window.capturePrisma(...a),[state,phase(t),w,h,quality]);
 if(tag)await writeFile(path.join(out,tag+'.jpg'),Buffer.from(outFrame.jpeg,'base64'));
 return outFrame.stats;
}
const phases=[0,1.65,3.29,4.26,6.24,7.03,8.16];
const short=s=>({luma:+s.luma.toFixed(1),red:+s.red.toFixed(1),orange:+s.orange.toFixed(3),occupancy:+s.occupancy.toFixed(2),hot:+s.hot.toFixed(3)});
const diff=(a,b)=>a.thumb.reduce((v,x,i)=>v+Math.abs(x-b.thumb[i]),0)/a.thumb.length;
async function sketch(){
 for(const [i,t] of phases.entries()){const f=await frame(document.state,t,'draft-'+i,432,576,args.has('--final')?'final':'normal');console.log('Frame',t,short(f));}
 execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',path.join(out,'draft-%d.jpg'),'-vf','scale=180:240,tile=7x1','-frames:v','1',path.join(out,'draft.jpg')]);
}
async function proof(){
 const s=document.state,dark=await frame(s,1.65,'test-dark'),red=await frame(s,3.29,'test-red'),amber=await frame(s,6.24,'test-orange');
 const atStart=await frame(s,0),atEnd=await frame(s,seconds),seek=await frame(s,3.29);
 assert(diff(atStart,atEnd)<.5,'The phases at the seam differ');assert(diff(red,seek)<.35,'Re-seeking a frame changed it');
 assert(red.red>dark.red*1.6,'Red ignition is indistinct');assert(amber.orange>red.orange+.012,'Amber is indistinct');
 const transported=Object.fromEntries(Object.entries(s).filter(([k])=>k.startsWith('pVolume')||['lights','scattering','translucency','environmentPower','palette','duration','keepMotionSpeed','perfectLoop'].includes(k)));
 const alternate=normalizeCreation({...newCreation(),...transported,sceneGrains:1,grainSource:'body',loopAmount:1,loopTurns:3,loopKnot:.1,loopRadius:.89,loopTube:.27,baseForm:2,seed:23119,rotateX:42,scale:1.03,
  hole:0,lobeAmount:0,waves:.04,pVolumeTurbulence:.5,pCount:18000,pOpacity:.04,pTrailCount:0,pTrailOpacity:0});
 const sample=await frame(alternate,3.29,'test-loop');assert(diff(red,sample)>1.3,'Changing host failed');
 const mutations={porosity:{pVolumePorosity:0},grain:{pVolumeGrain:0},density:{pVolumeDensity:.40},smoke:{pVolumeSmoke:0},scale:{pVolumeScale:.42},
  source:{pVolumeSource:2},range:{lights:alternate.lights.map(l=>({...l,range:0}))},lights:{lights:alternate.lights.map(l=>({...l,enabled:l.id===1}))}};
 const deltas={};
 for(const [name,patch] of Object.entries(mutations)){
  const changed=await frame({...alternate,...patch},3.29,'test-'+name);
  deltas[name]=diff(sample,changed);
  assert(deltas[name]>.02,'Inactive independent parameter '+name);
 }
 console.log({dark:short(dark),red:short(red),amber:short(amber),loopSeam:diff(atStart,atEnd),seek:diff(red,seek),deltas});
 await writeFile(path.join(out,'proof.json'),JSON.stringify({dark:short(dark),red:short(red),amber:short(amber),loopSeam:diff(atStart,atEnd),seek:diff(red,seek),deltas},null,2));
}
async function film(){
 const frames=213,fps=24,quality=args.has('--fast-film')?'normal':'final',w=432,h=576;
 const records=[];
 for(let i=0;i<frames;i++){
  const s=await frame(document.state,i/fps,'movie-'+String(i).padStart(3,'0'),w,h,quality);
  records.push(short(s));if(i%24===0)console.log('Rendering',i,'/',frames,short(s));
 }
 const pathAt=name=>path.join(args.has('--publish')?previews:out,name);
 execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i',path.join(out,'movie-%03d.jpg'),
  '-c:v','libx264','-preset','medium','-crf','16','-pix_fmt','yuv420p','-frames:v',String(frames),'-movflags','+faststart',pathAt('primary-fear.mp4')]);
 execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',path.join(out,'movie-079.jpg'),'-c:v','libwebp','-quality','94',pathAt('primary-fear.webp')]);
 const hashes=execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-i',pathAt('primary-fear.mp4'),'-f','framemd5','-'],{encoding:'utf8'}).split(/\r?\n/).filter(l=>l.startsWith('0,')).map(l=>l.split(',').at(-1).trim());
 assert.equal(hashes.length,frames);assert(new Set(hashes).size>frames*.98);
 await writeFile(path.join(out,'movie-metrics.json'),JSON.stringify(records));console.log('Verified',hashes.length,'frames');
}
try{
 if(args.has('--sketch'))await sketch();
 if(args.has('--proof'))await proof();
 if(args.has('--film')){await film();if(args.has('--compare'))await compareClip();}
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
