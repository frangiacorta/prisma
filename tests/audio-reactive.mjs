import {SignalRecorder,normalizeAudioClip,sampleAudioClip,CLIP_CHANNELS} from '../audio-recording.js';
import {RhythmClock,TapTempo,rhythmPulse} from '../audio-rhythm.js';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {normalizeAudio,audioPreviewState,audioPreset,AUDIO_META,audioTargetGroups,audioTargets,audioMappingHint} from '../audio-model.js';
import {TRACK_META} from '../studio-model.js';
import {OrbAudioInput} from '../vendor/orb/orb-audio.js';
import {SpectralFluxDetector} from '../vendor/sound-to-light/spectral-flux.js';
import {spectralCentroid,spectralFlatness,timbreFeatures} from '../vendor/meyda/timbre.js';
import {normalizeCreation,newCreation} from '../creative-model.js';
import {particleCreation} from '../particle-model.js';
import {bodyPreviewState} from '../body-tracking-model.js';
import {presetDocument,readPreset} from '../preset-files.js';
import {META} from '../model.js';
import {controlHelp} from '../control-help.js';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);

const report={date:new Date().toISOString(),realMicrophoneActivated:false,checks:[]};
const check=(name,fn)=>{fn();report.checks.push(name);};
await mkdir('reports/audio-reuse',{recursive:true});
const state=particleCreation(newCreation());state.pCount=3500;state.pTrailCount=40;
state.audioReactive=normalizeAudio({...audioPreset('respiro','particles'),attack:.05,release:.1},'particles');
const zero={all:0,low:0,mid:0,high:0},full={all:1,low:1,mid:1,high:1};
const upstream=await readFile(new URL('../vendor/orb/orb-audio.upstream.ts',import.meta.url));
check('Source pinned; upstream downloaded without alterations',()=>assert.equal(createHash('sha256').update(upstream).digest('hex'),'7fc6c3ccb336f768c468077af0a1ee386161f8006eebf55fddf1e00279c4cfa4'));
check('Silent and muted overlays are exact base; live values do not accumulate',()=>{
  const before=structuredClone(state);assert.equal(audioPreviewState(state,zero),state);
  const a=audioPreviewState(state,full),b=audioPreviewState(state,full);
  assert(a.scale>state.scale);assert(a.pFiberSheen>state.pFiberSheen);assert.deepEqual(a,b);assert.deepEqual(state,before);
  assert.equal(audioPreviewState({...state,audioReactive:{...state.audioReactive,mix:0}},full).scale,state.scale);
  for(const key of Object.keys(a))if(typeof a[key]==='number'&&a[key]!==state[key])assert(a[key]>=META[key][1]&&a[key]<=META[key][2]);
});
check('Validated schema rejects arbitrary targets, bad bands and runtime activation',()=>{
  const c=normalizeAudio({enabled:true,stream:{},gain:Infinity,lowCut:1500,highCut:500,mappings:[{target:'pCount',band:'all',amount:1},{target:'scale',band:'oops',amount:1},{target:'scale',band:'all',amount:99}]});
  assert.equal(c.mappings.length,1);assert.equal(c.mappings[0].amount,2);assert(c.highCut>c.lowCut);assert.equal(c.enabled,undefined);assert.equal(c.stream,undefined);
  for(const key of Object.keys(AUDIO_META))assert(controlHelp('audio.'+key));
});
check('Duplicate targets aggregate independently of order; limits do not drift',()=>{
  const rows=[{target:'scale',band:'all',amount:1},{target:'scale',band:'low',amount:.3,reverse:true}];
  assert.equal(audioPreviewState({...state,audioReactive:{mappings:rows}},full).scale,audioPreviewState({...state,audioReactive:{mappings:rows.toReversed()}},full).scale);
  assert.equal(audioPreviewState({...state,audioReactive:{mappings:[]}},full).scale,state.scale);
});
check('Preset roundtrip keeps mappings; legacy preset gets defaults; body fields survive',()=>{
  const saved=readPreset(JSON.stringify(presetDocument({state,name:'Audio test'}))).state;
  assert.deepEqual(saved.audioReactive,state.audioReactive);assert.equal(saved.audioReactive.enabled,undefined);
  assert.equal(normalizeCreation(newCreation()).audioReactive.source,'microphone');
  const fields=[{id:'head',enabled:true,x:.1,y:.2,z:0,strength:1,radius:1,swirl:0}];
  const body=bodyPreviewState(state,fields),combined=audioPreviewState(body,full);assert.deepEqual(combined.bodyForces,fields);assert.equal(state.bodyForces,undefined);
});

check('Motion ranges leave saturated bases; silence, limits and dependency hints work',()=>{
  assert(audioTargets('particles').length>=70);assert(!audioTargets('particles').includes('pCount'));
  const s={...state,pTravel:1,audioReactive:{mappings:[{band:'low',target:'pTravel',mode:'range',from:.15,to:.75,amount:1}]}};
  assert(Math.abs(audioPreviewState(s,{all:.5,low:.5}).pTravel-.45)<1e-12);assert.equal(audioPreviewState(s,zero),s);
  assert.match(audioMappingHint({...state,pTravel:META.pTravel[2]},{target:'pTravel',mode:'add'}),/limite/);
  assert.match(audioMappingHint({...state,pTentacle:0},{target:'pTentacleWave',mode:'add'}),/Richiede/);
  for(const name of ['diretta','marea','tentacoli','impulsi']){
    const preset=normalizeAudio(audioPreset(name,'particles'),'particles');
    const base={...state,audioReactive:preset},out=audioPreviewState(base,{...full,onset:1,peak:1});
    assert(Object.keys(out).filter(k=>k.startsWith('p')&&typeof out[k]==='number'&&out[k]!==base[k]).length>=3);
  }
});
check('Both legacy scene IDs apply and preserve the same mixed audio mapping',()=>{
  const keys=Object.values(audioTargetGroups()).flat();
  assert.equal(new Set(keys).size,keys.length);
  assert.deepEqual(audioTargets('solid'),audioTargets('particles'));
  for(const key of Object.keys(TRACK_META))assert(keys.includes(key==='pVeilMorph'?'veilAmount':key),key);
  assert(!keys.includes('pVeilMorph'));
  const veil=normalizeAudio({mappings:[{target:'pVeilMorph',band:'beat',mode:'range',from:0,to:.67,amount:1}]});
  assert.equal(veil.mappings[0].target,'veilAmount');
  assert.equal(audioPreviewState({...state,audioReactive:veil},{beat:1}).veilAmount,.67);
  for(const name of ['diretta','ritmo','respiro','impulsi','marea','timbro','tentacoli'])
    assert.deepEqual(audioPreset(name,'solid'),audioPreset(name,'particles'));
  const rows=['petalCurl','pSize','cellPearl','finishRgbMix'].map(target=>({target,band:'beat',mode:'range',from:0,to:.72,amount:1}));
  const mappings=normalizeAudio({mappings:rows}).mappings;
  for(const engine of ['solid','particles']){
    const base=normalizeCreation({...state,engine,petalCurl:0,pSize:.35,cellPearl:.1,finishRgbMix:.1,audioReactive:{mappings}});
    const saved=readPreset(JSON.stringify(presetDocument({state:base}))).state;
    assert.deepEqual(saved.audioReactive.mappings,mappings);
    assert.equal(audioPreviewState(saved,{beat:0}),saved);
    const view=audioPreviewState(saved,{beat:1});
    for(const row of mappings)assert(Math.abs(view[row.target]-row.to)<1e-10,row.target);
    assert.equal(view.engine,saved.engine);
    assert.equal(view.sceneGrains,saved.sceneGrains);
  }
});
check('Quiet signal has fast attack; gated silence stays zero; band power is isolated',()=>{
  const input=new OrbAudioInput();input.attack=.015;input.gain=1.05;input.threshold=.002;
  input.context={state:'running',sampleRate:48000};input.stream={active:true};input.spectrum=new Float32Array(512);input.waveform=new Float32Array(1024);input.magnitudes=new Float32Array(512);
  let amplitude=.015;
  input.analyser={fftSize:1024,getFloatFrequencyData(a){a.fill(-Infinity);a[2]=20*Math.log10(amplitude/2);},getFloatTimeDomainData(a){for(let i=0;i<a.length;i++)a[i]=amplitude*Math.sin(i*2*Math.PI/64);}};
  const fast=input.read(1/60);assert(fast.all>.15);assert(fast.low>fast.high+.2);report.quietFirstFrame=fast.all;
  amplitude=0;for(let i=0;i<800;i++)input.read(1/60);assert.equal(input.read(1/60).all,0);
  input.attack=0;amplitude=.015;assert(input.read(1/60).all>.4);
});
check('Adapted spectral flux triggers attacks once, rejects steady tones and respects hold',()=>{
  const f=new SpectralFluxDetector(),s=new Float32Array(64);assert.equal(f.update(s,46.875,.02),0);
  s[2]=.1;assert.equal(f.update(s,46.875,.02),1);assert.equal(f.update(s,46.875,.02),0);
  s[2]=0;f.update(s,46.875,.02);s[2]=.2;assert.equal(f.update(s,46.875,.02),0);
  for(let i=0;i<12;i++){s[2]=0;f.update(s,46.875,.02);}s[2]=.2;assert.equal(f.update(s,46.875,.02),1);
});

check('Meyda timbre distinguishes spectra independently of level and handles silence',()=>{
  const a=new Float32Array(512),b=new Float32Array(512);a[3]=.01;b[120]=.01;
  assert.equal(spectralCentroid(a),3);assert.equal(spectralCentroid(b),120);
  assert(timbreFeatures(b,48000/1024).brightness>timbreFeatures(a,48000/1024).brightness+.5);
  assert.equal(spectralFlatness(a),0);assert(Math.abs(spectralFlatness(new Float32Array(64).fill(.01))-1)<1e-10);
  assert.equal(timbreFeatures(a,46.875).brightness,timbreFeatures(a.map(v=>v*7),46.875).brightness);
  assert.deepEqual(timbreFeatures(new Float32Array(512),46.875),{brightness:0,texture:0,centroidHz:0});assert.equal(spectralCentroid(new Float32Array(0)),0);
});
check('Timbre preset roundtrips with its new signals and respects the immutable base',()=>{
  const s={...state,audioReactive:normalizeAudio(audioPreset('timbro','particles'),'particles')},copy=structuredClone(s);
  const out=audioPreviewState(s,{all:.7,brightness:.8,texture:.7});assert(out.pWander>s.pWander);assert(out.pFiberSheen>s.pFiberSheen);assert.deepEqual(s,copy);
  assert.equal(audioPreviewState(s,zero),s);assert.deepEqual(readPreset(JSON.stringify(presetDocument({state:s}))).state.audioReactive,s.audioReactive);
});


check('Manual rhythm has exact tempo/divisions and bounded smooth envelopes',()=>{
  const c=normalizeAudio({bpm:120,rhythmEvery:2,rhythmWidth:60,rhythmSoftness:1});
  const clock=new RhythmClock();clock.start(0,c);
  assert.equal(clock.tick(0,c),0);assert(Math.abs(clock.tick(300,c)-1)<1e-10);
  assert.equal(clock.tick(700,c),0);assert(Math.abs(clock.tick(1300,c)-1)<1e-10);
  for(const every of [.5,1,2,4,8]){
    const k={...c,rhythmEvery:every};
    for(let i=0;i<=100;i++){const b=i/100*every,value=rhythmPulse(b,k);assert(value>=0&&value<=1);assert(Math.abs(value-rhythmPulse(b+every,k))<1e-10);}
  }
  assert.equal(rhythmPulse(0,{...c,rhythmPhase:.3}),1);
  const before=clock.beats;clock.tick(1300,{...c,bpm:60});assert.equal(clock.beats,before);
  clock.tick(11300,{...c,bpm:60});assert(Math.abs(clock.beats-before-10)<1e-10);
});
check('Rhythm stop releases, hard stop clears, and tap rejects bounce/resets after gaps',()=>{
  const c=normalizeAudio({bpm:120,release:.1}),clock=new RhythmClock();clock.start(0,c);clock.tick(150,c);const v=clock.value;assert(v>.5);
  clock.stop();assert(clock.tick(250,c)<v);assert.equal(clock.tick(3000,c),0);
  clock.start(4000,c);clock.tick(4150,c);clock.stop(false);assert.equal(clock.value,0);
  const tap=new TapTempo();assert.equal(tap.tap(0),null);assert.equal(tap.tap(100),null);assert.equal(tap.tap(500),120);assert.equal(tap.tap(1000),120);assert.equal(tap.tap(1510),120);assert.equal(tap.tap(4000),null);assert.equal(tap.tap(5000),60);
});
check('Rhythm settings and mappings survive presets but transport never persists',()=>{
  const c=normalizeAudio({...audioPreset('ritmo','particles'),bpm:123.4,rhythmEvery:4,rhythmWidth:75,rhythmSoftness:.4,rhythmPhase:.2,running:true});
  const base={...state,audioReactive:c},copy=structuredClone(base),saved=readPreset(JSON.stringify(presetDocument({state:base}))).state;
  assert.deepEqual(saved.audioReactive,c);assert.equal(c.running,undefined);
  assert(audioPreviewState(base,{beat:1}).pWander>base.pWander);assert.equal(audioPreviewState(base,{beat:0}),base);assert.deepEqual(base,copy);
  const broken=normalizeAudio({bpm:Infinity,rhythmEvery:3,rhythmWidth:0,rhythmPhase:8});assert.equal(broken.bpm,90);assert.equal(broken.rhythmEvery,1);assert.equal(broken.rhythmWidth,5);assert.equal(broken.rhythmPhase,1);
  const ranged={...state,audioReactive:{mappings:[{band:'beat',target:'scale',mode:'range',from:1,to:2,amount:1}]}};
  assert.equal(audioPreviewState(ranged,{beat:0,all:1}),ranged);
});


check('Signal recording resamples irregular frames and rejects missing measurements',()=>{
  const recorder=new SignalRecorder(1000,2,{all:0,beat:1});let clip;
  for(let elapsed=17;elapsed<2000;elapsed+=17)recorder.feed(1000+elapsed,{all:elapsed/2000,beat:1-elapsed/2000});
  clip=recorder.feed(3000,{all:1,beat:0});assert.equal(clip.frames.length,61);assert.equal(clip.duration,2);
  for(let i=0;i<61;i++)assert(Math.abs(clip.frames[i][0]-i/60)<.0001);
  const gap=new SignalRecorder(0,2,{});assert.equal(gap.feed(900,{all:1}),null);assert.match(gap.error,/inattiva/);
  const out=normalizeAudioClip({...clip,duration:100000});assert.equal(out,null);assert.equal(normalizeAudioClip({...clip,frames:[[Infinity]]}),null);
});
check('Recorded signal loop keeps duration and closes both value and slope without mutating samples',()=>{
  const clip=normalizeAudioClip({version:1,duration:2,frames:Array.from({length:61},(_,i)=>CLIP_CHANNELS.map(()=>i/60))}),copy=structuredClone(clip);
  assert.equal(sampleAudioClip(clip,0,{loop:false}).all,0);assert.equal(sampleAudioClip(clip,2,{loop:false}).all,1);
  assert.equal(sampleAudioClip(clip,0,{seam:20}).all,.5);assert.equal(sampleAudioClip(clip,2,{seam:20}).all,.5);
  assert(Math.abs(sampleAudioClip(clip,2-1e-5,{seam:20}).all-sampleAudioClip(clip,1e-5,{seam:20}).all)<1e-7);
  assert.equal(sampleAudioClip(clip,1,{seam:20}).all,.5);
  assert(Math.abs(sampleAudioClip(clip,.7,{seam:20}).all-sampleAudioClip(clip,2.7,{seam:20}).all)<1e-10);
  assert.deepEqual(clip,copy);
});
check('Recording and replay preferences roundtrip with presets; invalid clips and runtime flags do not',()=>{
  const clip=normalizeAudioClip({version:1,duration:2,frames:Array.from({length:61},()=>CLIP_CHANNELS.map(()=>.4))});
  const base={...state,audioClip:clip,audioReactive:normalizeAudio({...state.audioReactive,recordSeconds:12,clipSeam:20,clipLoop:false,recording:true,replaying:true})};
  const saved=readPreset(JSON.stringify(presetDocument({state:base}))).state;
  assert.deepEqual(saved.audioClip,clip);assert.equal(saved.audioReactive.recordSeconds,12);assert.equal(saved.audioReactive.clipLoop,false);assert.equal(saved.audioReactive.recording,undefined);assert.equal(saved.audioReactive.replaying,undefined);
  assert.equal(normalizeCreation({...base,audioClip:{version:4,frames:[]}}).audioClip,null);
});

if(process.argv.includes('--cpu-only')){await writeFile('reports/panel-performance/audio-model.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));process.exit(0);}
if(process.argv.includes('--shared-scene')){
  const {server,url}=await startCreativeServer(0);
  let browser;
  try{
    browser=await chromium.launch({channel:'chrome',headless:true});
    for(const engine of ['solid','particles']){
      const page=await browser.newPage({viewport:{width:1440,height:900}});
      const errors=[];page.on('pageerror',error=>errors.push(error.message));
      const scene={...state,engine,sceneGrains:.5,petalCurl:0,pSize:.25,audioReactive:{animate:false,mappings:['petalCurl','pSize'].map(target=>({target,band:'beat',mode:'range',from:0,to:1,amount:1}))}};
      await page.addInitScript(s=>{
        localStorage.setItem('prisma-current-v2',JSON.stringify({state:s,ratio:16/9,phase:0}));
        localStorage.setItem('prisma-last-tab','audio');
        window.micRequests=0;
        navigator.mediaDevices.getUserMedia=async()=>{window.micRequests++;throw new Error('Unexpected microphone request');};
      },scene);
      await page.goto(url+'?engine='+engine);
      await page.waitForFunction(()=>window.prismaReady&&document.querySelector('#audio-response-controls'));
      await page.evaluate(async()=>{
        const entry=new URL(performance.getEntriesByType('resource').find(r=>new URL(r.name).pathname.endsWith('/renderer.js'))?.name||'./renderer.js',location.href);
        const {Renderer}=await import(new URL('renderer.js'+entry.search,entry)),draw=Renderer.prototype.draw;
        Renderer.prototype.draw=function(scene,...args){
          if(this.canvas.id==='art'&&scene.petalCurl>.05&&Math.abs(scene.pSize-scene.petalCurl)<.00001)window.heardBeat=true;
          return draw.call(this,scene,...args);
        };
        document.querySelector('#audio-response-controls').open=true;
        document.querySelector('.audio-mapping').open=true;
      });
      const select=page.locator('.audio-mapping[open] [data-audio-map$=".target"]').first();
      await select.locator('optgroup').first().waitFor({state:'attached'});
      assert.deepEqual(await select.locator('option').evaluateAll(options=>options.map(o=>o.value).sort()),[...audioTargets()].sort());
      await page.locator('#audio-rhythm-controls').evaluate(el=>el.open=true);
      await page.locator('[data-audio-action="rhythm-start"]').click();
      await page.waitForFunction(()=>window.heardBeat&&document.querySelector('[data-audio-meter="beat"]').value>0);
      assert.equal(await page.evaluate(()=>window.micRequests),0);
      assert.deepEqual(errors,[]);
      console.log(engine+': '+audioTargets().length+' unique destinations, mixed mapping reached live renderer without microphone');
      await page.close();
    }
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
  process.exit(0);
}
function tone(hz,seconds=8,amplitude=.14) {
  const rate=48000,count=rate*seconds,b=Buffer.alloc(44+count*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(count*2,40);
  for(let i=0;i<count;i++)b.writeInt16LE(Math.round(amplitude*32767*Math.sin(2*Math.PI*hz*i/rate)),44+i*2);return b;
}
function noise(){const b=tone(0,8,0);let seed=239;for(let i=44;i<b.length;i+=2){seed=(1664525*seed+1013904223)>>>0;b.writeInt16LE(Math.round((seed/4294967296*2-1)*.018*32767),i);}return b;}
const {server,url}=await startCreativeServer(0);let browser;
try {
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--mute-audio']});
  const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  async function openAudio(){
    const audio=page.locator('.nav-subtabs [data-tab="audio"]');
    if(!await audio.count())await page.locator('#nav-interaction').click();
    await audio.click();
    const input=page.locator('#audio-input-controls');
    if(!await input.evaluate(el=>el.open))await input.locator(':scope > summary').click();
  }

  await page.addInitScript(s=>{
    if(!localStorage.getItem('prisma-current-v2'))localStorage.setItem('prisma-current-v2',JSON.stringify({state:s,ratio:1,phase:0}));
    localStorage.setItem('prisma-last-tab','audio');
    localStorage.setItem('prisma-preview-quality','fluid');window.microphoneRequests=0;window.audioContexts=[];
    // No real microphone is acquired by this test, even on an accidental call.
    navigator.mediaDevices.getUserMedia=async()=>{window.microphoneRequests++;throw new DOMException('Test denial','NotAllowedError');};
    const Native=window.AudioContext;window.AudioContext=class extends Native{constructor(...a){super(...a);window.audioContexts.push(this);}};
  },state);
  await page.goto(url+'?engine=particles');await page.waitForFunction(()=>window.prismaReady&&document.querySelector('#audio-tool'));
  await page.evaluate(async()=>{
    const entry=new URL(performance.getEntriesByType('resource').find(r=>new URL(r.name).pathname.endsWith('/renderer.js'))?.name||'./renderer.js',location.href);
    const {Renderer}=await import(new URL('renderer.js'+entry.search,entry)),draw=Renderer.prototype.draw;
    Renderer.prototype.draw=function(s,...args){if(this.canvas.id==='art')window.lastAudioPreview={scale:s.scale,pLife:s.pLife,pFiberSheen:s.pFiberSheen,pWander:s.pWander,pOrbitDrift:s.pOrbitDrift,pSpaceWarp:s.pSpaceWarp,speed:s.speed,phase:args[0]};return draw.call(this,s,...args);};
  });
  await openAudio();await page.locator('[data-audio-setting="source"]').selectOption('file');
  await page.locator('#audio-file').setInputFiles({name:'Prisma-test-110Hz.wav',mimeType:'audio/wav',buffer:tone(110)});
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="all"]').value>.25&&window.lastAudioPreview?.scale>JSON.parse(localStorage.getItem('prisma-current-v2')).state.scale,{},{timeout:30000});
  const live=await page.evaluate(()=>({level:document.querySelector('[data-audio-meter="all"]').value,low:document.querySelector('[data-audio-meter="low"]').value,high:document.querySelector('[data-audio-meter="high"]').value,preview:window.lastAudioPreview,base:JSON.parse(localStorage.getItem('prisma-current-v2')).state.scale,mics:window.microphoneRequests}));
  assert.equal(live.mics,0);assert.equal(live.base,state.scale);assert(live.low>live.high);report.live=live;report.checks.push('WAV file drives actual preview; base and real microphone untouched');
  await page.locator('[data-tab="shape"]').click();await openAudio();
  assert.equal(await page.locator('#audio-player audio').count(),1);assert.equal(await page.locator('#audio-player audio').evaluate(p=>p.paused),false);report.checks.push('Player persists across inspector/tab rerender');
  await page.screenshot({path:'reports/audio-reuse/audio-desktop.png'});
  await page.locator('[data-audio-action="stop"]').click();
  await page.waitForFunction(base=>document.querySelector('[data-audio-meter="all"]').value===0&&window.lastAudioPreview?.scale===base,state.scale,{timeout:15000});
  assert(await page.evaluate(()=>window.audioContexts.every(c=>c.state==='closed')));report.checks.push('Stop closes media/context and releases to exact base');
  await page.locator('#audio-file').setInputFiles({name:'Prisma-test-1kHz.wav',mimeType:'audio/wav',buffer:tone(1000)});
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="mid"]').value>.05);
  const mid=await page.locator('[data-audio-meter="mid"]').evaluate(m=>m.value),low=await page.locator('[data-audio-meter="low"]').evaluate(m=>m.value);assert(mid>low);
  await page.locator('#audio-save-controls > summary').click();await page.locator('[data-audio-action="freeze"]').click();
  await page.waitForFunction(base=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.scale>base,state.scale);
  await page.waitForFunction(()=>window.audioContexts.every(c=>c.state==='closed'));
  assert.equal(await page.locator('[data-audio-meter="all"]').evaluate(m=>m.value),0);report.checks.push('Mid band isolated; freeze commits one influence and stops input');
  await page.locator('#undo').click();await page.waitForFunction(base=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.scale===base,state.scale);report.checks.push('Freeze is undoable');
  await page.locator('#audio-response-controls').evaluate(el=>el.open=true);
  await page.locator('#audio-response-controls [data-audio-preset="diretta"]').click();
  await page.locator('#audio-file').setInputFiles({name:'Quiet-110Hz.wav',mimeType:'audio/wav',buffer:tone(110,8,.018)});
  await page.waitForFunction(()=>window.lastAudioPreview?.pOrbitDrift>.1&&window.lastAudioPreview?.pWander>.1&&window.lastAudioPreview?.speed>1.05);
  const motion=await page.evaluate(()=>window.lastAudioPreview),later=await page.waitForFunction(p=>window.lastAudioPreview.phase!==p,motion.phase);await later.dispose();report.motion=motion;
  const baseMotion=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);assert.equal(baseMotion.pOrbitDrift,state.pOrbitDrift);assert.equal(baseMotion.pWander,state.pWander);report.checks.push('Quiet WAV drives orbit/current and running motion speed without changing base');
  await page.locator('#audio-file').setInputFiles({name:'High-6kHz.wav',mimeType:'audio/wav',buffer:tone(6000,8,.018)});
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="high"]').value>.2);assert(await page.locator('[data-audio-meter="low"]').evaluate(e=>e.value<.05));report.checks.push('Quiet high-frequency signal isolated and responsive');
  await page.locator('#audio-response-controls').evaluate(el=>el.open=true);
  const row=page.locator('.audio-mapping').filter({has:page.locator('select[data-audio-map$=".target"] option:checked[value="pOrbitDrift"]')});
  await row.locator(':scope > summary').click();
  assert(await row.evaluate(el=>el.open));report.checks.push('The selected orbital mapping opens in the shared Audio panel');
  await row.locator('select[data-audio-map$=".mode"]').selectOption('range');
  await page.locator('input[type="number"][data-audio-map="1.from"]').fill('10');
  await page.locator('input[type="number"][data-audio-map="1.to"]').fill('70');
  await page.locator('input[type="number"][data-audio-map="1.to"]').blur();
  await page.waitForFunction(()=>{const r=JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioReactive.mappings[1];return r.mode==='range'&&r.from===.1&&r.to===.7;});
  await page.screenshot({path:'reports/audio-reuse/audio-motion-mapping.png'});report.checks.push('Range endpoints editable in UI and persisted in the preset');
  await page.locator('[data-audio-preset="timbro"]').click();
  await page.locator('#audio-file').setInputFiles({name:'Dark-220Hz.wav',mimeType:'audio/wav',buffer:tone(220,8,.018)});
  await page.waitForFunction(()=>{const v=document.querySelector('[data-audio-meter="brightness"]').value;return v>.05&&v<.35;});
  const dark=await page.locator('[data-audio-meter="brightness"]').evaluate(e=>e.value);
  await page.locator('#audio-file').setInputFiles({name:'Bright-6kHz.wav',mimeType:'audio/wav',buffer:tone(6000,8,.018)});
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="brightness"]').value>.7&&window.lastAudioPreview.pFiberSheen>.35);
  const bright=await page.locator('[data-audio-meter="brightness"]').evaluate(e=>e.value);assert(bright>dark+.4);report.checks.push('Equal-amplitude WAV tones change timbre and actual rendered sheen');
  await page.locator('#audio-file').setInputFiles({name:'Noise.wav',mimeType:'audio/wav',buffer:noise()});
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="texture"]').value>.5&&window.lastAudioPreview.pWander>.25);
  report.timbre={dark,bright,noise:await page.locator('[data-audio-meter="texture"]').evaluate(e=>e.value)};
  await openAudio();await page.screenshot({path:'reports/audio-reuse/audio-timbre.png'});report.checks.push('Broadband noise drives the timbre motion mapping');
  await page.locator('[data-audio-action="stop"]').click();

  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="all"]').value===0);
  await page.locator('#audio-rhythm-controls').evaluate(el=>{el.open=true;});
  const beforeRhythm=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioReactive.mappings);
  const contextsBefore=await page.evaluate(()=>window.audioContexts.length);
  await page.locator('[data-audio-action="rhythm-start"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="beat"]').value>.5&&window.lastAudioPreview?.pWander>.1);
  await page.waitForFunction(count=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioReactive.mappings.length===count,beforeRhythm.length+4);
  const afterRhythm=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioReactive.mappings);
  assert.deepEqual(afterRhythm.slice(0,beforeRhythm.length),beforeRhythm);assert.equal(afterRhythm.length,beforeRhythm.length+4);
  assert.equal(await page.evaluate(()=>window.audioContexts.length),contextsBefore);assert.equal(await page.evaluate(()=>window.microphoneRequests),0);
  report.checks.push('Manual rhythm animates the renderer without a device and preserves existing mappings');
  await page.locator('input[type="number"][data-audio-setting="bpm"]').fill('120');
  await page.locator('[data-audio-setting="rhythmEvery"]').selectOption('2');
  await page.locator('input[type="number"][data-audio-setting="rhythmWidth"]').fill('70');
  await page.waitForFunction(()=>{const c=JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioReactive;return c.bpm===120&&c.rhythmEvery===2&&c.rhythmWidth===70;});
  await page.locator('[data-audio-action="tap"]').click();await page.waitForTimeout(500);await page.locator('[data-audio-action="tap"]').click();
  assert.match(await page.locator('#audio-tap-status').textContent(),/BPM/);
  await page.locator('#audio-input-controls').evaluate(el=>el.open=false);
  await page.locator('#audio-rhythm-controls').scrollIntoViewIfNeeded();await page.screenshot({path:'reports/audio-reuse/audio-rhythm.png'});
  await page.locator('[data-tab="motion"]').click();await openAudio();
  assert.match(await page.locator('#audio-rhythm-status').textContent(),/in corso/);
  await page.locator('[data-audio-action="rhythm-stop"]').click();
  await page.waitForFunction(base=>document.querySelector('[data-audio-meter="beat"]').value===0&&window.lastAudioPreview?.pWander===base,state.pWander);
  report.checks.push('Tempo controls, Tap, panel switching and smooth rhythm stop work in the UI');
  await page.locator('[data-audio-action="rhythm-start"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="beat"]').value>.5);
  await page.locator('#audio-save-controls').evaluate(el=>el.open=true);
  await page.locator('[data-audio-action="freeze"]').click();
  await page.waitForFunction(()=>document.querySelector('#audio-rhythm-status').textContent.includes('spento'));
  await page.locator('#undo').click();
  report.checks.push('Freeze stops manual rhythm and remains undoable');


  await page.locator('#audio-input-controls').evaluate(e=>e.open=true);
  await page.locator('#audio-file').setInputFiles({name:'Recording-6kHz.wav',mimeType:'audio/wav',buffer:tone(6000,8,.018)});
  await page.locator('#audio-rhythm-controls').evaluate(e=>e.open=true);await page.locator('[data-audio-action="rhythm-start"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="high"]').value>.2);
  await page.locator('#audio-record-controls').evaluate(e=>e.open=true);
  await page.locator('input[type="number"][data-audio-setting="recordSeconds"]').fill('2');
  await page.locator('[data-audio-action="record"]').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioClip?.frames.length===61,{}, {timeout:15000});
  const recorded=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioClip);
  assert(recorded.frames.some(f=>f[0]>.1));assert(recorded.frames.some(f=>f[8]>.5));
  report.checks.push('WAV and rhythm are captured into the same saved signal clip');
  await page.locator('[data-audio-action="record"]').click();await page.locator('[data-audio-action="record-cancel"]').click();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioClip),recorded);
  const contextsAtReplay=await page.evaluate(()=>window.audioContexts.length);
  await page.locator('[data-audio-action="clip-play"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-audio-meter="beat"]').value>.4&&window.lastAudioPreview.pWander>.1);
  assert(await page.evaluate(()=>window.audioContexts.every(c=>c.state==='closed')));
  assert.equal(await page.evaluate(()=>window.audioContexts.length),contextsAtReplay);assert.equal(await page.evaluate(()=>window.microphoneRequests),0);
  assert.match(await page.locator('#audio-rhythm-status').textContent(),/spento/);
  await page.locator('[data-tab="motion"]').click();await openAudio();
  await page.locator('#audio-record-controls').evaluate(e=>e.open=true);assert.match(await page.locator('#audio-clip-status').textContent(),/Replay/);
  await page.locator('#audio-record-controls').scrollIntoViewIfNeeded();await page.screenshot({path:'reports/audio-reuse/audio-recording.png'});
  report.checks.push('Replay drives the renderer without input devices; cancelled replacement keeps the prior clip');
  await page.locator('[data-audio-setting="clipLoop"]').uncheck();await page.locator('[data-audio-action="clip-play"]').click();
  await page.waitForFunction(()=>document.querySelector('#audio-clip-status').textContent.includes('completato'),{}, {timeout:10000});
  await page.waitForFunction(base=>window.lastAudioPreview?.pWander===base&&document.querySelector('[data-audio-meter="beat"]').value===0,state.pWander);
  report.checks.push('One-shot replay finishes and releases back to the exact base');
  await page.locator('[data-audio-action="clip-delete"]').evaluate(e=>{e.closest('details').open=true;});await page.locator('[data-audio-action="clip-delete"]').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioClip===null);
  await page.locator('#undo').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioClip?.duration===2);
  assert.match(await page.locator('#audio-clip-status').textContent(),/pronta/);report.checks.push('Deleting a clip is undoable and restores its visible status');

  await page.locator('[data-audio-setting="source"]').selectOption('microphone');await page.locator('[data-audio-action="start"]').click();
  await page.waitForFunction(()=>document.querySelector('#audio-status').textContent.includes('non consentiti'));
  assert(await page.evaluate(()=>window.audioContexts.every(c=>c.state==='closed')));assert.equal(await page.evaluate(()=>window.microphoneRequests),1);report.checks.push('Permission denial cleans up and offers retry without losing preset');
  await page.setViewportSize({width:390,height:844});await openAudio();await page.locator('#audio-input-controls').scrollIntoViewIfNeeded();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'reports/audio-reuse/audio-mobile.png',fullPage:true});report.checks.push('390px viewport has no horizontal overflow');
  await page.locator('#audio-rhythm-controls').evaluate(e=>e.open=true);await page.locator('[data-audio-action="rhythm-start"]').click();await page.waitForFunction(()=>document.querySelector('[data-audio-meter="beat"]').value>.1);
  await page.locator('#audio-record-controls').evaluate(e=>e.open=true);await page.locator('[data-audio-action="clip-play"]').click();
  await page.reload();await page.waitForFunction(()=>window.prismaReady);await openAudio();assert.equal(await page.evaluate(()=>window.microphoneRequests),0);assert.equal(await page.evaluate(()=>window.audioContexts.length),0);assert.match(await page.locator('#audio-rhythm-status').textContent(),/spento/);assert.equal(await page.locator('[data-audio-meter="beat"]').evaluate(e=>e.value),0);report.checks.push('Reload restores settings without starting audio or rhythm');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.audioClip?.duration),2);assert(!/^Replay ·/.test(await page.locator('#audio-clip-status').textContent()));report.checks.push('Reload retains the clip but never starts replay');
  assert.deepEqual(errors,[]);report.passed=true;
} catch(error) { report.passed=false;report.error=error.stack;throw error; }
finally {await writeFile('reports/audio-reuse/check.json',JSON.stringify(report,null,2));await browser?.close();await new Promise(resolve=>server.close(resolve));console.log(JSON.stringify(report,null,2));}
