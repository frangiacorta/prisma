import assert from 'node:assert/strict';
import {LoopResolution} from '../still-preview.js?v=f68a925f3a0f';
import {PreviewQuality} from '../preview-quality.js?v=f68a925f3a0f';
import {FlowDirector} from '../playground-flow.js?v=f68a925f3a0f';
import {LiveBank,liveVariation} from '../flow-ready.js?v=f68a925f3a0f';
import {passageLens} from '../flow-camera.js?v=f68a925f3a0f';
import {musicClock} from '../pc-music.js?v=f68a925f3a0f';

assert.ok(passageLens({passage:'grains',topology:'sheet'}).limit<1);
assert.ok(passageLens({passage:'grains',topology:'cloud'}).limit>1);
const loop=new LoopResolution();
for(let i=0;i<32;i++)loop.update('view',i*16,6,25);
assert.equal(loop.gain,1.5);
assert.equal(loop.update('view',1300,7,25,false),1.5);
assert.equal(loop.update('view',1316,29,25),1.5);
assert.equal(loop.update('view',1332,31,25),1.5);
assert.equal(loop.update('view',1348,31,25),1.25);
assert.equal(loop.update(null,1364,12,25),1);
const q=new PreviewQuality();
q.size(1280,720,1,true);
q.inheritStill(1920,1080);
assert.deepEqual(q.size(1280,720,1,true),[1280,720]);
const clock={bpm:123,beats:10};
for(const pulse of [null,{bpm:128},{phase:NaN,bpm:120},{phase:.3,bpm:Infinity}])
 assert.equal(musicClock(clock,pulse,10,.016,false),clock);
assert.ok(Number.isFinite(musicClock(clock,{bpm:123,phase:.7},NaN,.016,false).beats));

const engine={config:{flow:{seed:417,enabled:true}},ratio:16/9,notify(){}};
const flow=new FlowDirector(engine);
let defs;
flow.bank.warm=(e,d)=>{defs=d;};
await flow.prime();
const kinds=defs.map(d=>d.score.recipe.medium);
assert.equal(new Set(kinds).size,3);
assert.equal(defs.length,4);
const base=structuredClone(defs[0]);
const takes=Array.from({length:32},(_,step)=>liveVariation(base,{...flow.settings,step}));
assert.equal(new Set(takes.map(t=>t.state.seed)).size,32);
assert.deepEqual(base,defs[0]);
assert.deepEqual(takes[4],liveVariation(base,{...flow.settings,step:4}));
let disposed=0;
engine.prepareScene=async()=>({renderer:{dispose(){disposed++;},gl:{isContextLost:()=>false}}});
const bank=new LiveBank();
await bank.warm(engine,defs);
assert.equal(bank.status,'ready');
const active=[];
for(let step=0;step<48;step++){
 const d=bank.pick({...flow.settings,step},[]);
 assert.ok(d?.slot.renderer);
 const renderer=d.slot.renderer;
 d.slot.renderer=null;
 active.push({slot:d.slot,renderer});
 if(active.length>2)assert.equal(bank.park(active.shift()),true);
}
bank.close();
assert.equal(disposed,2);
assert.equal(bank.park(active[0]),false);
assert.equal(bank.status,'off');
console.log('OK · risoluzione, clock, 32 variazioni, 48 scambi, rilascio risorse',kinds);

