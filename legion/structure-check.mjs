import assert from 'node:assert/strict';
import fs from 'node:fs';
import {REFERENCE_PRESETS} from '../reference-presets.js';
import {normalizeCreation,newCreation,evolutionTracks} from '../creative-model.js';
import {impactPose,impactScene} from '../music-impact.js';
import {rhythmFrame} from '../music-audition.js';
import {normalizeFlow} from '../flow-model.js';
import {evolveScene} from '../flow-evolution.js';
import {routeTarget} from '../parameter-routing.js';
import {sampleFrame} from '../solid-renderer.js';
import {DEFAULTS} from '../ultra.js';
import {surfaceDecorationActive} from '../surface-web-model.js';
import {growthTarget,sources} from '../growth-model.js';
const start=newCreation(),pose=impactPose({...rhythmFrame(0,0),strike:{time:1,power:1,bass:.84,air:.04,direction:.65},strikeAge:.039});
const flow=normalizeFlow({mode:'single',enabled:true});

for(const key of ['bioCubes','bioTrails','bioTransfer',...sources]){
 assert(routeTarget(key)&&growthTarget('param:A:'+key)&&growthTarget('param:B:'+key)&&start.motions[key],key);
}
const modes=['single','mix'];
const inputs={...start,bioCubes:.17,bioTransfer:.7,bioTrails:.5,pVolumeSource:3,pVolumeContinuity:.47,
 ...Object.fromEntries(sources.map(k=>[k,.52])),
 ultra:{...DEFAULTS,enabled:true,config:{physics:{axial_force:.2,lateral_force:.2,trail_diffusion:.1,sensor_angle:.5}}}};
const original=structuredClone(inputs);
assert(surfaceDecorationActive(inputs));
for(const [label,sample] of [['impact',s=>impactScene(s,pose,1)],...modes.map(mode=>[mode,s=>evolveScene(s,{...flow,mode},22)])]){
 const changed=sample(inputs);
 for(const key of ['bioCubes','bioTrails',...sources])assert.notEqual(changed[key],inputs[key],label+' '+key);
 assert.notEqual(changed.ultra.config.physics.axial_force,.2,label+' force');
 const fixed=sample({...inputs,controlLocks:['bioCubes','ultra.config.physics.axial_force']});
 assert.equal(fixed.bioCubes,.17);assert.equal(fixed.ultra.config.physics.axial_force,.2);
 assert.deepEqual(inputs,original);
}
const stats={presets:0,animated:0,curves:0};
for(const {file,slug} of REFERENCE_PRESETS){
 const project=JSON.parse(fs.readFileSync(new URL('../'+file,import.meta.url)));
 const target=sampleFrame(normalizeCreation(project.state),project.phase||0);
 const tracks=evolutionTracks(start,target);
 stats.presets++;
 if(Object.keys(tracks).length)stats.animated++;
 const saved=normalizeCreation(JSON.parse(JSON.stringify({...start,sceneGrains:0,motions:{...start.motions,...tracks}})));
 const a=sampleFrame(saved,0),b=sampleFrame(saved,Math.PI*2);
 for(const k in tracks){
  stats.curves++;assert(saved.motions[k].enabled,k);
  assert(Number.isFinite(a[k])&&Math.abs(a[k]-b[k])<.0001,slug+' loop '+k);
 }
 for(const mode of modes){
  const scene=evolveScene({...saved,bioCubes:.1,bioTrails:.51},{...flow,mode},10.29);
  assert(Number.isFinite(scene.bioCubes+scene.bioTrails));
 }
}
const guard={...start,motions:{...start.motions,bioTrails:{...start.motions.bioTrails,enabled:true}},controlLocks:['bioCubes']};
assert(!evolutionTracks(guard,inputs).bioCubes&&!evolutionTracks(guard,inputs).bioTrails);
console.log(stats);