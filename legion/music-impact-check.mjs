import assert from 'node:assert/strict';
import fs from 'node:fs';
import {REFERENCE_PRESETS} from '../reference-presets.js';
import {normalizeCreation,newCreation} from '../creative-model.js';
import {PulseMeter} from '../music-meter.js';
import {impactPose,impactScene} from '../music-impact.js';
import {normalizeFlow} from '../flow-model.js';
import {FlowMusic} from '../flow-music.js';
import {rhythmFrame} from '../music-audition.js';
import {scoreEditorPulse,musicScene,musicSettings} from '../pc-music.js';
import {audioPreviewState} from '../audio-model.js';
const meter=new PulseMeter(48000);
const block=new Float32Array(128);
for(let i=0;i<60;i++)assert(!meter.block([block])?.strike);
let first;
for(let i=0;i<24;i++){
 for(let j=0;j<128;j++)block[j]=.5*Math.sin(2*Math.PI*96*(128*i+j)/48000);
 const p=meter.block([block]);
 if(p?.strike&&!first)first=p.strike;
}
assert(first&&first.time-.16<.03);
const p={...rhythmFrame(0,0),strike:{time:1,power:1,bass:.84,air:.04,direction:.65},strikeAge:.039};
const pose=impactPose(p),side=impactPose({...p,strike:{...p.strike,bass:.09,air:.74,direction:-.81}});
assert(pose.reach>.6&&side.open>.8);
const base=newCreation(),fluid=normalizeCreation({...base,cellMagnet:1,cellMorph:1,cellPull:0});
assert(impactScene(fluid,pose,1).cellPull>.8);
assert(impactScene(fluid,side,1).cellPull<-.7);
assert.equal(impactScene(fluid,pose,0),fluid);
assert.equal(musicScene(fluid,{...p,active:false}),fluid);
assert.equal(impactScene({...fluid,controlLocks:['cellPull']},pose,1).cellPull,0);
assert.equal(impactScene({...fluid,motions:{cellPull:{enabled:true}}},pose,1).cellPull,0);
assert.equal(impactScene(fluid,pose,1,'A',[{target:'cellPull',deck:'A'}]).cellPull,0);
const flow=normalizeFlow({enabled:true,musicAuto:true,mood:'organic',mode:'single',seed:82});
let tested=0;
const failed=[];
for(const {file,slug} of REFERENCE_PRESETS){
 const s=normalizeCreation(JSON.parse(fs.readFileSync(new URL('../'+file,import.meta.url))).state);
 const before=JSON.stringify(s);
 if(slug==='ferrofluido-213')assert(audioPreviewState(s,{low:1,mid:0,high:0,all:1,onset:1}).cellPull>.2);
 const a=scoreEditorPulse(s,p,1000+tested*16,tested);
 const b=new FlowMusic().sample({state:s},'B',p,.016,flow,musicSettings);
 for(const [pack,editor] of [[a,true],[b,false]]){
  const scene=musicScene(s,pack,editor,editor?undefined:'B');
  const off=musicScene(s,{...pack,impactGain:0},editor,editor?undefined:'B');
  for(const [k,v] of Object.entries(scene))if(typeof v==='number')assert(Number.isFinite(v),slug+' '+k);
  if(!Object.keys(scene).some(k=>typeof scene[k]==='number'&&Math.abs(scene[k]-off[k])>.0001))failed.push([slug,editor?'editor':'flow']);
 }
 assert.equal(JSON.stringify(s),before);
 tested++;
}
console.log({tested,failed,firstMs:(first.time-.16)*1000});
assert.equal(failed.length,0);

const modes=new PulseMeter(48000);
const pull=[],energy=[],quiet=[];
for(let i=0;i<1300;i++){
 const t=i*128/48000;
 for(let j=0;j<128;j++){
  const u=t+j/48000;
  block[j]=(u<.22?.0004:u<1.6?.4:0)*Math.sin(2*Math.PI*72*u);
 }
 const m=modes.block([block]);
 if(!m)continue;
 const impulse=impactPose({liquid:m.liquid});
 const view=impactScene(fluid,impulse,1);
 for(const x of Object.values(m.liquid))assert.ok(Number.isFinite(x));
 if(t<.22)quiet.push(view.cellPull);
 if(t>.22&&t<1.6)pull.push(view.cellPull);
 if(t>3.1)energy.push(Math.abs(view.cellPull)+Math.abs(view.cellLean));
}
assert.ok(Math.max(...quiet)<.02);
assert.ok(Math.max(...pull)>.75&&Math.min(...pull)<-.12);
assert.ok(Math.max(...energy)<.02);
console.log('Liquid attack, transverse response and rest verified');

// The same age curves are used by the original plant preset and new projects.
const {sampleFrame}=await import('../solid-renderer.js');
const plant=normalizeCreation(JSON.parse(fs.readFileSync(new URL('../previews/crescita-botanica.prisma.json',import.meta.url))).state);
const band={bass:.94,body:.82,air:.78,bloom:.85,tail:.5};
const attack={...pose,articulation:band},retract={...pose,articulation:{bass:-.85,body:-.9,air:-.87,bloom:-.8,tail:.35}};
const phase=4.2;
for(const [part,key,dimension] of [
 ['stem','botGrowth','botStemLength'],['branch','botBranchGrowth','botBranchLength'],
 ['leaf','botLeafGrowth','botLeafSize'],['flower','botFlowerGrowth','botFlowerSize']
]){
 const sample=(gesture,settings={},source=plant,links=[])=>sampleFrame(impactScene(source,gesture,1,'A',links,settings),phase);
 const idle=sampleFrame(plant,phase),up=sample(attack),down=sample(retract);
 assert.ok(up[key]>idle[key]&&down[key]<idle[key],key+' range '+[up[key],idle[key],down[key]]);
 assert.ok(up[dimension]>down[dimension],dimension);
 const muted=sample(attack,{[part+'Impact']:0});
 assert.equal(muted[key],idle[key]);assert.equal(muted[dimension],idle[dimension]);
 assert.equal(sample(attack,{},{...plant,controlLocks:[key]})[key],idle[key]);
 assert.equal(sample(attack,{},plant,[{target:key,deck:'both'}])[key],idle[key]);
 assert.equal(sample(attack,{},{...plant,parameterRoutes:[{target:key}]})[key],idle[key]);
}
assert(!Object.hasOwn(plant,'_musicGrowth'));
console.log('Botanical growth, four independent channels and manual overrides verified');

const softMeter=new PulseMeter(48000),quietPull=[],softPull=[];
for(let i=0;i<1400;i++){
 const t=i*128/48000;
 for(let j=0;j<128;j++){
  const u=t+j/48000;
  block[j]=(u<1?.0006:.008)*Math.sin(2*Math.PI*96*u);
 }
 const m=softMeter.block([block]);
 if(m)(t<1?quietPull:softPull).push(impactScene(fluid,impactPose({liquid:m.liquid}),1).cellPull);
}
assert.ok(Math.max(...quietPull.map(Math.abs))<.01);
assert.ok(Math.max(...softPull)>.3);
console.log('Quiet input and low-level sustained music verified');