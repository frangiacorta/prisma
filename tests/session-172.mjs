import {echoIndex} from '../performance-echo.js?v=83d1e9538365';
import {SessionRecorder,openSession} from '../performance-session.js?v=83d1e9538365';
import {PerformanceTake} from '../performance-take.js?v=83d1e9538365';
import {newCreation} from '../creative-model.js?v=83d1e9538365';
import assert from 'node:assert/strict';
const tape=new PerformanceTake(),ratio=16/9;
tape.session=new SessionRecorder(ratio);
const deck=name=>({ratio,phase:0,lastScene:{...newCreation(),audioClip:'secret',assistantHistory:'private'},name});
const A=deck('A'),B=deck('B');
const count=72*120+1;
for(let i=0;i<count;i++){
 A.phase=i*.125;B.phase=i*.1;
 B.lastScene.twist=Math.sin(i/50);A.lastScene.fieldX=Math.cos(i/145);
 tape.sample(18+i/60,{A,B},{mix:(i%103)/102},{finishRgb:i%10===0},[1,1]);
}
const data=await tape.session.finish(),set=await openSession(data);
assert.equal(set.duration,144);assert.equal(set.count,count);assert(tape.duration<=30);
for(const index of [count-1,70,72,71,0,2345,5031,1]){
 const {take,i,time}=await set.at(index);
 assert(Math.abs(time-index/60)<1e-8);
 assert.equal(take.frames[i].mix.mix,(index%103)/102);
 assert.equal(take.state(take.frames[i].A).phase,index*.125);
 assert.equal(take.state(take.frames[i].B).state.twist,Math.sin(index/50));
 assert.equal(take.state(take.frames[i].A).state.fieldX,Math.cos(index/145));
 assert.equal(take.frames[i].fx.finishRgb,index%10===0);
 assert(!JSON.stringify(take.project(i)).includes('secret'));
 assert(!JSON.stringify(take.project(i)).includes('private'));
 assert(take.project(i).state.playground.decks.B);
}
await assert.rejects(openSession(data.slice(0,-1)));
assert.equal(set.echo,null);
const tiny=await new Response(new Blob([new Uint8Array(64).fill(127)]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
const item=['A',4,4,1,tiny.size];
assert.throws(()=>echoIndex([item,item],new Blob([tiny,tiny]),0));
assert.throws(()=>echoIndex([['B',4096,4096,1,tiny.size]],tiny,0));
assert.throws(()=>echoIndex([['bad',4,4,1,tiny.size]],tiny,0));
assert.throws(()=>echoIndex([item],tiny.slice(0,-1),0));
for(const [id,n] of [['A',3],['mix',5],['B-print',4]]){
 await assert.rejects(echoIndex([[id,n,n,1,tiny.size]],tiny,0)());
}
const recovered=await echoIndex([item],tiny,0)();
assert.equal(recovered.A.base.length,64);
assert(recovered.A.base.every(x=>x===127));
console.log({frames:set.count,duration:set.duration,bytes:data.size,version:1});
