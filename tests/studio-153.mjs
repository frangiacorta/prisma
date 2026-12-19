import assert from 'node:assert/strict';
import {PulseMeter} from '../music-meter.js?v=0ed022db8ea9';
import {musicScene,musicRoutes,musicInputs} from '../pc-music.js?v=0ed022db8ea9';
import {newCreation} from '../creative-model.js?v=0ed022db8ea9';
import {sampleFrame} from '../solid-renderer.js?v=0ed022db8ea9';
import {animationPhase,seamFrame,trackSeconds} from '../animation-clock.js?v=0ed022db8ea9';
import {MOD_SOURCES} from '../playground-model.js?v=0ed022db8ea9';
for(const rate of [44100,48000])for(const [i,hz] of [90,1000,8000].entries()){
 const meter=new PulseMeter(rate),wave=Float32Array.from({length:rate/100},(_,j)=>.08*Math.sin(2*Math.PI*hz*j/rate));
 const p=meter.block([wave]);
 assert.deepEqual(['kick','snare','hat'].map(key=>p[key]>0),[0,1,2].map(j=>j===i));
}
for(const id of Object.keys(musicInputs))assert(MOD_SOURCES.some(([name])=>name===id));
for(const sceneGrains of [0,.5,1]){
 const s={...newCreation(),sceneGrains},original=JSON.stringify(s);
 const routes=Object.fromEntries(Object.keys(musicRoutes).map(k=>[k,0]));
 // Isolate direct routes from the independent impact choreography.
 const pulse={active:true,impactGain:0,motion:0,onset:1,mid:.4,low:.3,routes};
 assert.equal(musicScene(s,pulse),s);
 for(const [key,field] of Object.entries({body:'scale',torsion:'twist',ridges:'waves',orbit:'rotateY',tint:'gradientOffset',split:'finishRgbR',keyLight:'lightPower'})){
  const apply=value=>musicScene(s,{...pulse,routes:{...routes,[key]:value}});
  assert.notEqual(apply(.65)[field],apply(-.65)[field],key);
 }
 assert.equal(JSON.stringify(s),original);
}
for(const duration of [12,24,48]){
 const s={...newCreation(),duration,motionPeriod:12};
 const t=s.motions.rotateY={...s.motions.rotateY,mode:'cycle',clock:'loop',amplitude:360,cycles:1,enabled:true};
 assert.equal(trackSeconds(s,t),duration);
 const vals=[0,.25,.5,.75,1].map(f=>sampleFrame(s,animationPhase(s,f*Math.PI*2)).rotateY);
 assert.equal(vals[0],vals.at(-1));assert.equal(new Set(vals).size,4);
 for(const fps of [24,30,60]){
  const n=duration*fps,join=seamFrame(n-1,n,fps,{});
  assert.equal(join.amount,1);assert.equal(join.phase,-2*Math.PI/n);
  assert.equal(seamFrame(0,n,fps,{}).amount,0);
  assert.equal(seamFrame(n-1,n,fps,{temporal:true}).moving,false);
 }
}
console.log('PASS 153 · 3 bands, '+Object.keys(musicInputs).length+' music sources, independent modulation, rotation and loop cadence');


import {ParticleRenderer} from '../particle-renderer.js?v=0ed022db8ea9';
import {Renderer} from '../renderer.js?v=0ed022db8ea9';
import {conditionActivation,controlCondition} from '../control-help.js?v=0ed022db8ea9';
{
 const s={...newCreation(),structWeave:.48,structShell:.69,structFan:.6,structLayers:.55,structWeaveNodes:.74};
 delete s.grainSource;
 const p=Object.create(Renderer.prototype).layerPlan(s,1);
 assert.equal(p.grains.grainSource,'body');
 const r=Object.create(ParticleRenderer.prototype);
 r.configureFields(p.grains,{plannedAttachment:true});
 const variant=r.featureKey;
 r.configureFields(p.grains,{studioLayer:{attachment:{}}});
 assert.equal(r.featureKey,variant);
 for(const key of ['fractalFold','finishGlyphSeed','pCaustic','pTravel','structWeaveCupLight']){
  const state=newCreation();
  for(let i=0;i<5&&controlCondition(state,key);i++)Object.assign(state,conditionActivation(state,key));
  assert(!controlCondition(state,key),key);
 }
}
console.log('PASS attached web program identity and control prerequisites');
