import assert from 'node:assert/strict';
import {PlaygroundEngine} from '../playground-engine.js?v=56856eb9f2f4';
import {FlowDirector} from '../playground-flow.js?v=56856eb9f2f4';
import {LiveBank} from '../flow-ready.js?v=56856eb9f2f4';
import {newCreation} from '../creative-model.js?v=56856eb9f2f4';

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const deck=()=>({state:newCreation(),revision:0,phase:0,playing:true});
const mock=()=>({
 config:{flow:{enabled:true,seed:417},mix:0,autoQuality:true,quantize:true},
 clock:0,ratio:16/9,closed:false,decks:{A:deck(),B:deck()},pending:{A:false,B:false},
 generation:{A:0,B:0},job:null,notify(){},
 take(to){this.job={to,start:this.clock,curve:'out'};return true;}
});
let disposed=0;
const renderer=()=>({dispose(){disposed++;},gl:{isContextLost:()=>false}});

// A waiting candidate must not allocate a context if superseded. Errors
// must not strand following jobs, and a manual cold start is independent.
{
 const e=Object.assign(Object.create(PlaygroundEngine.prototype),mock());
 const started=[];
 let release;
 e.prepareCandidate=async id=>{
  started.push(id);
  if(id===1)await new Promise(resolve=>{release=resolve;});
  if(id===3)throw Error('candidate failed');
  return id;
 };
 let stale=false;
 const tasks=[1,2,3,4].map(id=>e.prepareScene(id,()=>id===2&&stale));
 assert.deepEqual(started,[1]);stale=true;release();
 const results=await Promise.allSettled(tasks);
 assert.deepEqual(started,[1,3,4]);
 assert.equal(results[1].value,false);assert.equal(results[2].status,'rejected');
 assert.equal(results[3].value,4);assert.equal(e.queued,0);assert.equal(e.preparing,null);
}
{
 const e=mock(),bank=new LiveBank();
 let finish;
 e.prepareScene=async source=>{
  if(source===3)await new Promise(resolve=>{finish=resolve;});
  return {renderer:renderer()};
 };
 const job=bank.warm(e,[1,2,3,4]);await wait(0);
 assert.equal(bank.done,2);bank.skip();finish();await job;
 assert.equal(bank.status,'off');assert.equal(bank.slots.length,2);
 assert.equal(disposed,1);bank.close();assert.equal(disposed,3);
}
{
 const e=mock(),flow=new FlowDirector(e);
 e.startupMs=2700;
 e.prepareScene=async()=>({renderer:renderer()});
 const seeds=new Set(),motion=new Set(),families=new Set();
 e.load=async(id,d)=>{
  assert.ok(d.slot?.renderer);
  const old=e.decks[id];
  e.decks[id]={...d,renderer:d.slot.renderer,revision:0};
  d.slot.renderer=null;
  if(old.slot)assert(flow.bank.park(old));
  seeds.add(d.state.seed);families.add(d.score.recipe.medium);
  motion.add(d.score.recipe.movement);return true;
 };
 flow.tick(.016);assert.equal(flow.requested,true);
 flow.tick(.016);assert.equal(flow.bank.status,'building');
 for(let i=0;i<100&&flow.bank.status==='building';i++)await wait(5);
 assert.equal(flow.bank.status,'ready');
 for(let i=0;i<36;i++){
  flow.tick(.016);await Promise.resolve();
  assert.equal(flow.phase,'ready');flow.next();flow.tick(.016);
  assert.equal(e.job.curve,'smooth');assert.equal(e.config.quantize,false);
  e.config.mix=e.job.to;e.job=null;flow.tick(.016);
  assert.equal(flow.bank.slots.length,4);assert.equal(flow.cycles,i+1);
 }
 assert.equal(seeds.size,36);assert.equal(families.size,3);assert.ok(motion.size>=4);
 flow.stop();assert.equal(flow.phase,'idle');assert.equal(flow.bank.slots.length,0);
}
console.log('PASS 158 · serial GPU queue, cancellation, skip, 36 generated A/B takes, smooth curve, no external clock');

{
 // The second worker must start scene 3 before a slow first shader completes.
 const e=mock(),bank=new LiveBank(),started=[];
 e.flow={phase:'hold',cycles:0};
 let unlock,jobs=0,running=0,peak=0;
 const stalled=new Promise(r=>unlock=r);
 e.scheduleGpu=async(cancelled,defer,work)=>{jobs++;return await work();};
 e.prepareCandidate=async source=>{
  running++;peak=Math.max(peak,running);started.push(source);
  if(source===1)await stalled;
  running--;return {renderer:renderer()};
 };
 const job=bank.warm(e,[1,2,3,4]);
 await wait(0);
 assert.deepEqual(started,[1,2,3,4]);
 assert.equal(bank.done,3);
 assert.equal(peak,2);assert.equal(jobs,1);
 unlock();await job;
 assert.deepEqual(bank.slots.map(x=>x.source),[1,2,3,4]);
 assert.equal(bank.status,'ready');
 bank.close();
}
{
 const e=mock(),bank=new LiveBank();
 e.flow={phase:'hold',cycles:0};e.scheduleGpu=(_c,_d,work)=>work();
 const existing=disposed,finish=[];
 e.prepareCandidate=async source=>{
  await new Promise(resolve=>finish.push(resolve));return {renderer:renderer()};
 };
 const job=bank.warm(e,[1,2,3,4]);await wait(0);
 bank.skip();
 for(const cb of finish)cb();
 await job;
 assert.equal(finish.length,2);
 assert.equal(disposed-existing,2);
 assert.equal(bank.status,'off');
 assert.equal(bank.slots.length,0);
}
