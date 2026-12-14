import assert from 'node:assert/strict';
import {LiveBank} from '../flow-ready.js?v=5122460bb209';

const current=Object.getOwnPropertyDescriptor(globalThis,'navigator');
try{
 for(const [cores,ram,khr,n] of [[4,8,true,2],[8,4,true,2],[12,8,false,2],[12,8,true,3]]){
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{hardwareConcurrency:cores,deviceMemory:ram}});
  for(const cancel of [true,false]){
   let release,disposed=0,jobs=0;
   const pending=new Promise(resolve=>release=resolve);
   const started=[],bank=new LiveBank(),gl={getExtension:k=>khr&&k==='KHR_parallel_shader_compile'};
   const engine={
    flow:{phase:'hold',cycles:0},config:{flow:{enabled:true}},closed:false,decks:{A:{renderer:{gl}}},
    notify(){},scheduleGpu:(_cancel,_defer,work)=>{jobs++;return work()},
    async prepareCandidate(d){
     started.push(d.index);
     if(!d.score.recipe.analyticOpening)await pending;
     return {renderer:{dispose(){disposed++}}};
    }
   };
   const defs=['intro','botanical','cloud','body','cloud'].map((medium,index)=>({index,score:{recipe:{medium,analyticOpening:index===0}}}));
   const job=bank.warm(engine,defs);
   await new Promise(resolve=>setTimeout(resolve,0));
   assert.deepEqual(started,n===3?[0,3,2,4]:[0,1,2]);
   assert.equal(jobs,2);
   if(cancel)bank.close();
   release();await job;
   if(cancel)assert.equal(started.length,n+1);
   else assert.deepEqual(bank.slots.map(x=>x.source),defs);
   bank.close();assert.equal(disposed,started.length);
  }
 }
}finally{
 if(current)Object.defineProperty(globalThis,'navigator',current);else delete globalThis.navigator;
}
console.log('PASS warmup, capability limits, cancellation, opening and order');
