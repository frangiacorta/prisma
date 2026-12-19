import assert from 'node:assert/strict';
import {FlowCost} from '../flow-cost.js?v=8ebd98b0900c';
import {backgroundOf,liveBackdrop,adjustBackdrop,RandomStandby,drawTicket} from '../flow-stage.js?v=8ebd98b0900c';

const source={filLength:0,filCount:18000,transparency:.75,scale:.92,background:'#100022',bgMode:'solid',bgAngle:125};
const slow={...source,filLength:.82,filWidth:.0037};
{
 const cost=new FlowCost(),all=Array(9).fill(.8);
 cost.departing={...source,botGrowth:.22,structWeaveNodes:.5};
 const peaks=all.slice();
 cost.continueLayers(peaks,{...source,filLength:.3,motions:{cellMorph:{enabled:true}},controlLocks:['bioCubes']});
 assert.deepEqual(peaks,[0,0,.8,.8,.8,.8,0,0,.8]);
 cost.reset();const fresh=all.slice();cost.continueLayers(fresh,source);
 assert.deepEqual(fresh,all);
}
function exercise(base,frame,delta){
 const control=new FlowCost();
 let previous=0;
 for(let i=0;i<120;i++){
  const gap=typeof delta==='function'?delta(i):delta;
  previous+=gap;control.advance(gap/1000);control.sample(previous,base,frame);
 }
 const score=new Array(9).fill(.8);control.weigh(score,base);return score;
}
const expectStable=new Array(9).fill(.8);
const slowRoute=exercise(source,slow,40);
assert(slowRoute[2]<.3);
assert.deepEqual(slowRoute.filter((v,i)=>i!==2),expectStable.slice(1));
for(const base of [slow,{...source,controlLocks:['filLength']},{...source,motions:{filLength:{enabled:true}}}]){
 assert.deepEqual(exercise(base,slow,48),expectStable);
}
assert.deepEqual(exercise(source,slow,i=>i===6?910:15),expectStable);
assert.deepEqual(exercise(source,slow,16.67),expectStable);
assert.equal(source.filLength,0);assert.equal(slow.filCount,18000);
const alt={...slow,background:'#123456',motions:{bgAngle:{enabled:true},scale:{enabled:true}}};
const e={outputMix:0,config:{flow:{enabled:true}},decks:{A:{presented:source,revision:0},B:{presented:alt,revision:0}}};
const f=e.config.flow;
adjustBackdrop(e,true);
assert.deepEqual(f.backgroundStyle,backgroundOf(source));
const merged=liveBackdrop(alt,f);
assert.equal(merged.background,source.background);
assert(!merged.motions.bgAngle.enabled);assert(merged.motions.scale.enabled);
assert(alt.motions.bgAngle.enabled);
adjustBackdrop(e,'shuffle',()=>.5);
assert.equal(f.backgroundStyle.bgMode,'gradient');
assert.equal(liveBackdrop(source,f).background,liveBackdrop(alt,f).background);
assert.equal(alt.filLength,merged.filLength);
adjustBackdrop(e,'#f91c55');
assert.equal(liveBackdrop(alt,f).background,'#f91c55');
adjustBackdrop(e,false);
assert.equal(liveBackdrop(alt,f),alt);
e.outputMix=.99;adjustBackdrop(e,true);
assert.equal(f.backgroundStyle.background,alt.background);
console.log('Full fidelity, isolated bank costs, deadlines, locks and reversible A/B backdrops OK');
// Each manual draw consumes a new seed, whether the user takes it while
// linking or after its first render. Never install an obsolete background.
const standby=new RandomStandby();
let seed=0,prepared=0,retired=0;
const make=()=>({state:{seed:++seed}}),stage={
 config:{flow:{enabled:true}},decks:{A:{frames:9}},stats:{ms:5},pending:{},
 prepareScene(scene){prepared++;return {scene,renderer:{gl:{isContextLost:()=>false},dispose(){retired++}}};}
};
standby.offer(stage,make,true,0);
stage.stats.ms=19;
standby.offer(stage,make,true,890);
assert.equal(seed,0);
stage.stats.ms=6;
standby.offer(stage,make,true,980);
const first=standby.take(stage,make);
assert.equal((await first[drawTicket].work).scene.state.seed,first.state.seed);
assert.equal(prepared,1);
standby.offer(stage,make,true,6000);
await standby.item.work;
assert(standby.offer(stage,make,true,6500));
stage.config.flow.moodX=.65;
const replacement=standby.take(stage,make);
assert.equal(replacement.state.seed,3);assert.equal(retired,1);
standby.offer(stage,make,true,11900);
const work=standby.item.work;
standby.offer(stage,make,false,12000);
assert.equal(await work,null);assert.equal(retired,2);
assert.equal(standby.item,null);
