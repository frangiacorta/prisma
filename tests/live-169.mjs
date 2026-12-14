import assert from 'node:assert/strict';
import {evolveScene} from '../flow-evolution.js?v=d005e4a1d5ec';
import {evolutionPlan} from '../music-evolution.js?v=d005e4a1d5ec';
import {ParticleMedium} from '../particle-medium.js?v=d005e4a1d5ec';
import {PerformanceTake,openTake} from '../performance-take.js?v=d005e4a1d5ec';
import {InstrumentMasks,PhraseMemory} from '../music-structure.js?v=d005e4a1d5ec';
import {newCreation} from '../creative-model.js?v=d005e4a1d5ec';
import {normalizeFlow} from '../flow-model.js?v=d005e4a1d5ec';
import {openingSculpture} from '../playground-flow.js?v=d005e4a1d5ec';
import {ArtDirection} from '../flow-vision.js?v=d005e4a1d5ec';
import {journeyAt} from '../flow-journey.js?v=d005e4a1d5ec';
import {sources} from '../music-matrix.js?v=d005e4a1d5ec';
import {pickLocal} from '../scene-pick.js?v=d005e4a1d5ec';
import {readPreset} from '../preset-files.js?v=d005e4a1d5ec';
import {analyticShape} from '../solid-renderer.js?v=d005e4a1d5ec';
const f=normalizeFlow({enabled:true,seed:417});
const A={name:'Ink',ratio:1,lastScene:newCreation()},B={name:'Bloom',ratio:16/9,lastScene:openingSculpture(f,16/9).state};
assert(analyticShape(B.lastScene));assert(B.lastScene.shellRing>.4);
const recorder=new PerformanceTake();
A.lastScene.audioClip='unused confidential';
for(let n=0;n<=900;n++){
 A.phase=n*.01;B.phase=n*.02;
 A.lastScene._musicShell=[n/900,.5,.5,.6];
 B.lastScene.motions.rotateY.amplitude=n/10;
 A.lastScene.lights[0].power=n*.003;
 recorder.sample(n*.05,{A,B},{mix:n/900,transition:'swirl',flow:{enabled:true},flowSignal:{low:.6},master:.8},{finishRgb:n>500},[1,1]);
}
const data=recorder.document(16/9),raw=JSON.stringify(data);
assert(!raw.includes('confidential'));assert.equal(data.frames.length,601);
const opened=openTake(JSON.parse(raw));
for(const [i,row] of opened.frames.entries()){
 const n=i+300;
 assert.equal(row.at,n*.05-15);assert.equal(opened.state(row.A).state.shellRing,n/900);
 assert.equal(opened.state(row.B).state.motions.rotateY.amplitude,n/10);
 assert.equal(row.mix.mix,n/900);assert.equal(row.fx.finishRgb,n>500);
}
const project=readPreset(JSON.stringify(opened.project(300))).state.playground;
assert.equal(project.mix,2/3);assert.equal(project.decks.B.name,'Bloom');
assert.equal(project.decks.A.phase,6);
const f0=data.frames[0];
Object.assign(f0.mix,{resolution:1080,flowMixStyle:{id:'grain',source:[.35,.8],target:[.32,.42],angle:.63,seed:1.55,amount:.84,reverse:true}});
f0.A.playing=false;f0.fx={finishRgb:true,finishRgbMix:.43};
const recalled=readPreset(JSON.stringify(openTake(data).project(0))).state.playground;
assert.equal(recalled.liveFx.output.rgb,.43);
assert.equal(recalled.transition,'grain');assert.equal(recalled.recalledMix.style.angle,.63);
assert.equal(recalled.recalledMix.style.reverse,true);assert.equal(recalled.recalledMix.signal.low,.6);
assert.equal(recalled.decks.A.playing,false);assert.equal(recalled.resolution,1080);
assert.throws(()=>openTake({...data,frames:[data.frames[2],data.frames[0]]}));
assert.deepEqual(pickLocal({...newCreation(),scale:2,rotateX:0,rotateY:0,rotateZ:0},[.6,-.4,1],false),[.3,-.2,.5]);
const eye=new ArtDirection(),pixels=new Uint8Array(48*27*4);
for(let n=0;n<2000;n++){
 if(n%7===0)pixels.fill(n%255);
 eye.accept(pixels,n*1.25);
}
assert(eye.archive.length<=240&&eye.history.length<=36);
const mask=new InstrumentMasks(),mag=new Float32Array(241),out={};
mag[3]=16;mag[21]=28;
for(let i=0;i<30;i++)mask.split(mag,out);
assert(out.bassLine>.5&&out.harmonic>.7&&out.drums<.05);
mag.fill(4);mask.split(mag,out);
assert(out.drums>.4&&out.cymbals>.1);
const mem=new PhraseMemory();
for(let i=0;i<64;i++)mem.feed(i/2,120,i%8<4?.9:.2,{},0);
assert(mem.level>.8&&mem.direction===1);
mem.feed(32,0,0,{},0);assert.equal(mem.level,0);
for(const k of ['bassLine','harmonic','drums','cymbals','anticipation','releaseCue']){
 assert(k in sources);assert.notDeepEqual(journeyAt(f,23).pose,journeyAt(f,23,null,{[k]:1}).pose);
}
const locked={...newCreation(),shellRing:.32,controlLocks:['shellRing'],motions:{shellRoll:{enabled:true}}};
const moving=evolveScene(locked,{...f,matrix:.7},12);
assert.equal(moving._musicShell[0],.32);
assert.equal(moving._musicShell[2],0);
assert.notEqual(moving._musicShell[1],0);
assert.deepEqual(evolutionPlan(locked,{},new Set(),42).channels,[false,true,false,true]);
const medium=Object.create(ParticleMedium.prototype);
const sizes=new Set();
medium.updateTarget=(name,w,h)=>sizes.add([name,w,h].join('/'));
for(let i=0;i<600;i++){
 const p=.55+.05*Math.sin(i/15);
 const {atlas,width}=medium.prepareTargets({pVolumePorosity:p},1920,1080,{preview:true,quality:'fast',liveDynamics:true});
 assert(atlas[0]>=Math.round(48+30*p));assert(width>=Math.round(320+160*p));
}
assert(sizes.size<=4);
assert.equal(medium.prepareTargets({pVolumePorosity:.5},1920,1080,{}).atlas[0],140);
console.log('601 paired frames, 30 seconds · editable project, 2000 image probes, spectral masks and learned phrase OK');
