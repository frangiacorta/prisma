import assert from 'node:assert/strict';
import {PerformanceTake,openTake} from '../performance-take.js?v=3dcaee3e2cdf';
import {InstrumentMasks,PhraseMemory} from '../music-structure.js?v=3dcaee3e2cdf';
import {newCreation} from '../creative-model.js?v=3dcaee3e2cdf';
import {normalizeFlow} from '../flow-model.js?v=3dcaee3e2cdf';
import {openingSculpture} from '../playground-flow.js?v=3dcaee3e2cdf';
import {ArtDirection} from '../flow-vision.js?v=3dcaee3e2cdf';
import {journeyAt} from '../flow-journey.js?v=3dcaee3e2cdf';
import {sources} from '../music-matrix.js?v=3dcaee3e2cdf';
import {pickLocal} from '../scene-pick.js?v=3dcaee3e2cdf';
import {readPreset} from '../preset-files.js?v=3dcaee3e2cdf';
import {analyticShape} from '../solid-renderer.js?v=3dcaee3e2cdf';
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
console.log('601 paired frames, 30 seconds · editable project, 2000 image probes, spectral masks and learned phrase OK');
