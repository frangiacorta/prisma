import assert from 'node:assert/strict';
import {META} from '../model.js';
import {LIGHT_META,TRACK_META} from '../studio-model.js';
import {AUDIO_META} from '../audio-model.js';
import {BODY_META} from '../body-tracking-model.js';
import {FORCE_META} from '../particle-forces.js';
import {PATH_META} from '../particle-paths.js';
import {parameterUnits} from '../parameter-units.js';
import {pathMeta} from '../path-meta.js';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {sampleFrame} from '../solid-renderer.js';

const near=(a,b)=>Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
const sections={
 scene:META,
 amplitudes:Object.fromEntries(Object.entries(TRACK_META).map(([id,meta])=>['motions.'+id+'.amplitude',meta])),
 lights:Object.fromEntries(Object.entries(LIGHT_META).map(([id,meta])=>['lights.17.'+id,meta])),
 audio:Object.fromEntries(Object.entries(AUDIO_META).map(([id,meta])=>['audio.'+id,meta])),
 gestures:Object.fromEntries(Object.entries(BODY_META).map(([id,meta])=>['bodyTracking.'+id,meta])),
 fields:Object.fromEntries(Object.entries(FORCE_META).map(([id,meta])=>['forcePoints.7.'+id,meta])),
 paths:Object.fromEntries(Object.entries(PATH_META).map(([id,meta])=>['forcePaths.2.'+id,meta])),
 motion:{}
};
for(const path of ['lights.17.orbit','lights.17.pulse','motions.transparency']){
 for(const field of ['amplitude','cycles','pace','pacePhase','hold','phase','direction','enabled']){
  sections.motion[path+'.'+field]=pathMeta(path+'.'+field);
 }
}
let checked=0,signed=0;
const reports={};
for(const [section,entries] of Object.entries(sections)){
 for(const [key,meta] of Object.entries(entries)){
  const [,lo,hi,step]=meta;
  const unit=parameterUnits(key,meta);
  assert.ok(unit.classified,key+' needs an explicit semantic review');
  assert.ok(unit.displayStep>0,key);
  assert.ok(Number.isFinite(unit.displayMin)&&Number.isFinite(unit.displayMax),key);
  assert.equal(unit.toFraction(lo),0,key);
  assert.equal(unit.toFraction(hi),1,key);
  assert.equal(unit.fromFraction(0),lo,key);
  assert.equal(unit.fromFraction(1),hi,key);
  const bipolar=lo<0&&hi>0&&!['choice','identifier'].includes(unit.kind);
  assert.equal(unit.bipolar,bipolar,key+' neutral axis classification');
  if(bipolar){
   signed++;
   assert.equal(unit.toFraction(0),.5,key+' zero at physical midpoint');
   assert.equal(unit.fromFraction(.5),0,key+' exact zero');
   assert.ok(near(unit.toFraction(lo/2),.25)&&near(unit.toFraction(hi/2),.75),key+' both sides use full travel');
   assert.ok(near(unit.nudge(0,1),step)&&near(unit.nudge(0,-1),-step),key+' fine keyboard adjustment either side of zero');
   assert.ok(near(unit.snap(0),0),key+' snapped midpoint');
   assert.ok(unit.format(hi).startsWith('+')&&unit.format(lo).startsWith('-'),key+' labelled sign');
  }
  if(lo<hi){
   assert.ok(unit.nudge(lo,1)>lo,key+' lower keyboard boundary');
   assert.ok(unit.nudge(hi,-1)<hi,key+' upper keyboard boundary');
  }
  let prev=lo;
  for(let i=0;i<=100;i++){
   const pos=i/100,v=unit.fromFraction(pos);
   assert.ok(v>=lo&&v<=hi&&v>=prev,key+' monotonic slider');
   assert.ok(near(unit.fromFraction(unit.toFraction(v)),v),key+' snapped thumb/number round trip');
   assert.ok(Number.isFinite(unit.number(v))&&near(unit.raw(unit.number(v)),v),key+' displayed number round trip');
   prev=v;
   const arbitrary=lo+pos*(hi-lo);
   assert.ok(near(unit.raw(unit.number(arbitrary)),arbitrary),key+' preserves off-grid scene value');
   // Position-to-value quantizes only direct edits. Verify its error against
   // the actual native step, also for odd-only counts and the ratio endpoint.
   assert.ok(Math.abs(unit.fromFraction(unit.toFraction(arbitrary))-arbitrary)<=step+1e-7,key+' quantization');
   assert.ok(!unit.format(arbitrary).includes('NaN'),key);
  }
  if(unit.choices)for(const item of unit.choices){
   assert.equal(unit.format(item.value),item.label,key);
   assert.ok(item.value>=lo&&item.value<=hi,key+' choices inside range');
  }
  checked++;
 }
 reports[section]=Object.keys(entries).length;
}

function u(key,meta=META[key]){return parameterUnits(key,meta);}
for(const [key,value,label] of [
 ['transparency',.38,'38%'],['rotateY',-120,'-120°'],['exposure',-.5,'-0,5 EV'],
 ['pSize',.08,'0,08 px'],['filmThickness',445,'445 nm'],['speed',1.25,'1,25×'],
 ['pCount',80000,'80.000'],['growthFeed',.0265,'0,0265'],['refraction',1.48,'1,48'],
 ['pSizeRatio',.0003125,'0,0003125×'],['textureSeed',915,'915'],['cellBreathPhase',.25,'90°'],
 ['baseForm',2,'Cubo'],['dynFloor',1,'Acceso'],['pDirection',-1,'Inverso'],
 ['botPetalCount',0,'Automatico'],['pNodeRatio',0,'Come i granelli'],['grainSize',.5,'0,5 px'],
 ['pLiving',2,'Tessuto'],['finishFeather',20,'20%']
])assert.equal(u(key).format(value),label,key);
assert.equal(u('transparency').format(.2,{offset:true}),'+20 pp');
assert.equal(u('lights.17.orbit.amplitude',pathMeta('lights.17.orbit.amplitude')).format(50),'50°');
assert.equal(u('lights.17.pulse.amplitude',pathMeta('lights.17.pulse.amplitude')).format(.25),'25 pp');
assert.equal(u('bodyTracking.hold',BODY_META.hold).format(.45),'0,45 s');
assert.equal(u('forcePaths.1.release',PATH_META.release).format(65),'65%');
assert.equal(u('forcePaths.1.phase',PATH_META.phase).format(.5),'180°');
assert.equal(u('audio.lowCut',AUDIO_META.lowCut).format(260),'260 Hz');
assert.equal(u('audio.clipSeam',AUDIO_META.clipSeam).format(12),'12%');
assert.equal(u('motions.rotateY.hold',pathMeta('motions.rotateY.hold')).format(.45),'45%');
for(const key of ['pCount','filWidth','pSize','pSizeRatio','pNodeRatio','pTrailWidth','pLinkWidth','pTrailCount','duration']){
 const units=u(key),[,lo,hi]=META[key];
 assert.notEqual(units.curve,'linear',key);
 assert.ok(units.fromFraction(.5)>(lo-1e-8)&&units.fromFraction(.5)<(hi-lo)/3,key+' useful lower range');
}
assert.equal(u('pSizeRatio').fromFraction(.5),1);
assert.equal(u('pNodeRatio').fromFraction(.5),1);
assert.equal(u('textureSeed').curve,'linear');
assert.equal(u('pDirection').bipolar,false);
assert.equal(u('pShadowLight').bipolar,false);
for(const key of ['pShadowHeight','pSkinOffset','focusDepth'])assert.equal(u(key).curve,'bipolar');
assert.equal(u('focusDepth').format(2.35),'+2,35 u');
assert.equal(u('rotateY').inputNumber(-50.08007812499977),-50.08);
assert.equal(u('rotateY').format(-50.08007812499977),'-50,08°');
assert.equal(u('transparency').inputNumber(.584),58.4);
assert.equal(u('pSizeRatio').inputNumber(.0003125),.0003125);
for(const [key,meta] of Object.entries(TRACK_META))assert.equal(meta[1],0,'LFO amplitude must reach zero: '+key);
// Serialization and frame evaluation must preserve both extremes, also with
// an enabled wave of zero amplitude. The direction enum has only two states.
const signedScene=Object.entries(META).filter(([key,meta])=>u(key,meta).bipolar);
for(const end of [1,2]){
 const source=Object.assign(newCreation(),Object.fromEntries(signedScene.map(([key,m])=>[key,m[end]])));
 for(const [key] of signedScene)if(source.motions[key])Object.assign(source.motions[key],{enabled:true,mode:'wave',amplitude:0});
 const restored=normalizeCreation(source),frame=sampleFrame(restored,.63);
 for(const [key,m] of signedScene){assert.equal(restored[key],m[end],key+' restored end');assert.equal(frame[key],m[end],key+' rendered range');}
}
assert.equal(u('pVeilStyle').choices,null,'interpolated petal/halo/fan remains continuous');
const original=normalizeCreation({...newCreation(),pSizeRatio:.0003125,pCount:85000,transparency:.584,gradientAngle:-50.08007812499977});
const saved=structuredClone(original);
for(const [key,meta] of Object.entries(META)){
 if(!Number.isFinite(original[key]))continue;
 const unit=u(key,meta),v=original[key];
 assert.ok(near(unit.raw(unit.number(v)),v),key+' preset round trip');
 unit.format(v);unit.toFraction(v);
}
assert.deepEqual(original,saved,'display never edits a preset');
console.log(JSON.stringify({passed:true,checked,signed,...reports}));
