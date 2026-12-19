import assert from 'node:assert/strict';
import {readyGarden,releaseGarden} from '../growth-pass.js?v=3946676ab150';
import {BIO_DEFAULTS} from '../growth-model.js?v=3946676ab150';
const previous=globalThis.Worker;
let instance,calls=0,released=0;
globalThis.Worker=class {
 constructor(){instance=this;}
 postMessage(config){calls++;this.config=config;}
 terminate(){released++;}
};
const g={},notify=()=>{},sphere={...BIO_DEFAULTS,seed:4};
const tree={...sphere,bioTree:.9},coral={...sphere,bioCoral:.6};
try {
 assert.equal(readyGarden(g,tree,false,notify),false);
 const a=instance;
 for(let i=0;i<60;i++){
  assert.equal(readyGarden(g,sphere,false,notify,true),true);
  assert.equal(readyGarden(g,tree,false,notify),false);
 }
 assert.equal(calls,1);assert.equal(released,0);
 a.onmessage({data:{vertices:new Float32Array(24)}});
 assert.equal(readyGarden(g,tree,false,notify),true);
 assert.equal(readyGarden(g,coral,false,notify),false);
 for(let i=0;i<60;i++){
  assert.equal(readyGarden(g,tree,false,notify,true),true);
  assert.equal(readyGarden(g,coral,false,notify,true),false);
  assert.equal(readyGarden(g,sphere,false,notify,false,true),true);
 }
 assert.equal(calls,2);assert.equal(released,0);
 const wait=readyGarden(g,coral,true);
 a.onmessage({data:{vertices:new Float32Array(32)}});
 assert.equal(await wait,true);
 assert.equal(readyGarden(g,coral,false,notify),true);
 assert.equal(readyGarden(g,sphere,false,notify),true);
 assert.equal(released,1);
 console.log('Growth worker survives 120 interim frames and returns the exact requested mesh.');
} finally {
 releaseGarden(g);
 if(previous===undefined)delete globalThis.Worker;else globalThis.Worker=previous;
}
