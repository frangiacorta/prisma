import assert from 'node:assert/strict';
import {ArtDirection} from '../flow-vision.js?v=69a7898a0337';
import {JourneyMusic,journeyAt} from '../flow-journey.js?v=69a7898a0337';
import {normalizeFlow} from '../flow-model.js?v=69a7898a0337';
import {evolveScene} from '../flow-evolution.js?v=69a7898a0337';
import {newCreation} from '../creative-model.js?v=69a7898a0337';
import {PhraseMemory} from '../music-structure.js?v=69a7898a0337';
const dark=new Uint8Array(48*27*4),hot=dark.slice().fill(255),detail=dark.slice();
for(let i=0;i<48*27;i++)if(i%48>15&&i%48<35)detail.fill(180,i*4,i*4+3);
for(const [pixels,name,sign] of [[dark,'fill',1],[hot,'shade',-1]]){
 const q=new ArtDirection(),m=new JourneyMusic(),f=normalizeFlow({enabled:true,mode:'single',elapsed:9});
 q.composition(0);
 for(let i=0;i<=3;i++)q.accept(pixels,i*1.25);
 const before=journeyAt(f,9);
 m.redirect(f,q.intervention(f));
 assert.equal(q.lastMove,name);
 assert.equal(Math.sign(f.steering.goal[11]),sign);
 assert.deepEqual(before,journeyAt(f,9));
 for(let i=0;i<90;i++)m.advance(f,1/60);
 assert(Math.sign(journeyAt(f,9).lamp-before.lamp)===sign);
 q.accept(detail,6.25);
 assert.equal(q.learned.size,1);assert([...q.learned.values()][0]>0);
 q.intervention(f);q.composition(1);
 assert.equal(q.trial,null);assert(q.archive.length>0);
 const off={...f,lightDepth:0,finishDepth:0,turnDepth:0,shapeDepth:0,colors:'current'};
 q.accept(pixels,20);assert.deepEqual(q.intervention(off),[]);
}
const f=normalizeFlow({mode:'single',elapsed:10,enabled:true});
for(const props of [{botGrowth:1,botAttach:0},{filLength:.5},{pLiving:4},{grainSource:'cloud',sceneGrains:1},{pVolumeContinuity:1}]){
 const s=Object.assign(newCreation(),props,{shellRing:.45,shellWave:.05,controlLocks:['shellWave']});
 const r=evolveScene(s,f,10);
 assert(r._musicShell&&r._flowProfile);
 assert.equal(r._flowProfile[2],.05);
 assert.notDeepEqual(r._musicShell,evolveScene(s,f,18)._musicShell);
}
const p=new PhraseMemory();
for(let i=0;i<42;i++)p.feed(i*.5,120,.05+.02*i,{},0);
assert.equal(p.rest,0);p.feed(23,120,.1,{},0);assert.equal(p.history.length,0);
console.log('Exposure, feedback, deck change, continuous steering, profiles, locks and ramp OK');
