import {chromium} from 'playwright';import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);import assert from 'node:assert/strict';
const server=await startCreativeServer(0);
const b=await chromium.launch({headless:true,channel:'chrome',args:['--disable-gpu-shader-disk-cache','--mute-audio','--disable-audio-input','--disable-audio-output']});
try{const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='debug')console.log(m.text().slice(-320))});await p.route('**/material-qa',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));await p.goto(server.url+'material-qa');
await p.evaluate(async()=>{
const {Renderer}=await import('./renderer.js'),{newCreation}=await import('./creative-model.js');
const r=window.r=new Renderer(document.createElement('canvas'));
const s=window.s=Object.assign(newCreation(),{sceneGrains:0,volume:.94,scale:1.19,pVolumeSource:1,pVolumeContinuity:1,pVolumeDensity:3,pVolumeTurbulence:.4,pVolumeShadow:.75,pVolumePitch:1.55,pVolumeCohesion:.14,pVolumeBounce:.78,scattering:.24,pVolumeSmoke:.19,pVolumeScale:1,pVolumePorosity:.13,iridescence:.81,roughness:.27,seed:487,palette:['#74c5c6','#c9deff','#ad86c5'],exposure:.63,pTravel:.32,pVortex:.15});
window.draw=async(a,w,h,preview=false)=>{const st={...s,...a};const t=performance.now();const opts={preview,cooperative:false,quality:preview?'fast':'high'};
await r.prepareAsync(st,.3,opts);if(!r.draw(st,.3,w,h,opts))throw Error('draw');const pic=r.canvas.toDataURL();return [Math.round(performance.now()-t),pic,r.gl.getError()]};
});



const local={fieldX:.75,fieldY:0,fieldZ:.5,fieldRadius:.74,fieldSoftness:.56,fieldAngle:49,fieldTilt:-12,fieldShift:.68,fieldTwist:19,fieldPattern:0};
for(const [name,q] of Object.entries({vol:{pVolumeContinuity:1,pVolumeLattice:.85},body:{},grains:{sceneGrains:1,pSize:2.4,pCount:18000},hair:{filLength:.31,filCount:4200,filWidth:.005},bare:{filLength:.31,filCount:4200,filWidth:.005,iridescence:0},cloud:{grainSource:'cloud',engine:'particles',sceneGrains:1,pSize:2.7,pCount:32000}})){
 const render=async params=>{
  const [ms,png,error]=await p.evaluate(a=>draw(a,400,320,true),{pVolumeContinuity:0,...q,...params});
  assert.equal(error,0);assert(png.length>1400);
  return {ms,png};
 };
 const base=await render({});
 if(q.filLength)await p.evaluate(q=>{
  window.activePass=r.filamentPass;
  r.primeBrush({...s,pVolumeContinuity:0,...q},.3);
 },q);
 const pressed=await render(local);
 assert.notEqual(base.png,pressed.png);
 const back=await render({});
 assert.equal(base.png===back.png,true,name+' left a stale field');
 if(q.filLength){
  const again=await render(local);
  assert.equal(pressed.png===again.png,true,'strand roots changed on second drag');
  assert(await p.evaluate(()=>r.filamentPass===window.activePass),'strand targets rebuilt');
  const wrapped=await render({...local,filWrap:.47});
  assert.notEqual(wrapped.png,again.png,'no wrap after changing field');
  assert.equal((await render({})).png===base.png,true,'strands changed after undo');
  console.log({name,cold:base.ms,firstDrag:pressed.ms,repeat:again.ms,restored:back.ms});
  continue;
 }
 if(name==='vol'){
  const radial=await render({fieldDensity:.95,fieldTint:-.72});
  const plane=await render({fieldDensity:.95,fieldTint:-.72,fieldPattern:1});
  const noise=await render({fieldDensity:.95,fieldTint:-.72,fieldPattern:2});
  assert.equal(new Set([base.png,radial.png,plane.png,noise.png]).size,4,'missing medium field');
  assert.equal((await render({})).png===base.png,true,'stale density after noise');
  console.log({name,cold:base.ms,firstDrag:pressed.ms,radial:radial.ms,plane:plane.ms,noise:noise.ms});
  continue;
 }
 const flat=await render({iridescence:0});
 assert.notEqual(flat.png,base.png,name+' lost its film');
 const coating=await render({iridescence:0,cellPearl:.92,coat:.32,cellMorph:0,nacreIndependent:true});
 assert.notEqual(flat.png,coating.png,name+' ignored coating');
 const detailed=await render({textureWrinkles:.73,textureFolds:.71,textureWear:.84,textureRipples:.7});
 assert.notEqual(base.png,detailed.png,name+' ignored relief');
 const restored=await render({});
 assert.equal(base.png===restored.png,true,name+' changed after material edit');
 console.log({name,cold:base.ms,firstDrag:pressed.ms,restored:restored.ms});
}
}finally{await b.close();server.server.close()}
