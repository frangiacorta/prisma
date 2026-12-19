import assert from 'node:assert/strict';
import {ArtDirection,inspectImage} from '../flow-vision.js?v=6b251bbf4cf8';
import {FlowDirector} from '../playground-flow.js?v=6b251bbf4cf8';
import {defaultPlayground} from '../playground-model.js?v=6b251bbf4cf8';
import {newCreation} from '../creative-model.js?v=6b251bbf4cf8';

const s=newCreation(),snapshot=JSON.stringify(s);
const engine={config:defaultPlayground({state:s,phase:0,ratio:1}),decks:{A:{},B:{}}};
const dir=new FlowDirector(engine),eye=dir.vision,{A,B}=engine.decks;
const f=dir.settings;
Object.assign(f,{enabled:true,mode:'single',intensity:.65,lightDepth:1,elapsed:12,vision:true});
function frame(level,blue=false){
 const pixels=new Uint8Array(48*27*4);
 for(let i=0;i<48*27;i++)if(i%48>15&&i%48<35){
  if(blue)pixels[i*4+2]=level;
  else pixels.fill(level,i*4,i*4+3);
 }
 return pixels;
}
let clock=0;
function feed(image,d=A){
 eye.accept(image,++clock);
 eye.expose(d);
 for(let i=0;i<60;i++)eye.meter(d,1/60,true);
 return dir.renderState(s,d).exposure;
}
eye.composition(0);
assert.equal(feed(frame(18)),0);
assert(feed(frame(20))>.4);
for(let i=0;i<4;i++)feed(frame(20));
assert(dir.renderState(s,A).exposure>2);
assert.equal(dir.renderState(s,B).exposure,0);
for(const partial of [{controlLocks:['exposure']},{motions:{exposure:{enabled:true}}},{finishTone:false},{finishEnabled:false},{finishCompare:true}]){
 assert.equal(dir.renderState({...s,...partial},A).exposure,0);
}
f.lightDepth=0;assert.equal(dir.renderState(s,A).exposure,0);f.lightDepth=1;
eye.composition(1);
for(const [level,blue] of [[255,true],[255,true],[0],[0],[250],[25],[200]])assert.equal(feed(frame(level,blue),B),0);
assert(inspectImage(frame(255,true)).ceiling>.52);
feed(frame(255),B);assert(feed(frame(255),B)<-.45);
for(let i=0;i<420;i++)eye.meter(A,1/60,false);
assert(Math.abs(dir.renderState(s,A).exposure)<.0002);
assert.equal(JSON.stringify(s),snapshot);
console.log('Exposure range, persistence, fades, animation, locks, neon, black, deck isolation OK');
