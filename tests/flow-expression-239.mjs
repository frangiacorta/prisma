import assert from 'node:assert/strict';
import {flowChoice,flowMood,flowTiming,normalizeFlow,randomFlowSettings,sceneSeed,setFlowMood} from '../flow-model.js?v=3946676ab150';
import {journeyAt} from '../flow-journey.js?v=3946676ab150';
import {evolveMatter,evolveScene} from '../flow-evolution.js?v=3946676ab150';
import {liveVariation} from '../flow-ready.js?v=3946676ab150';
import {manualFlowScene,openingSculpture} from '../playground-flow.js?v=3946676ab150';
import {normalizePlayground} from '../playground-model.js?v=3946676ab150';
import {newCreation} from '../creative-model.js?v=3946676ab150';
import {shellKeys} from '../phrase-shell.js?v=3946676ab150';
import {implicitGeometryKey} from '../solid-renderer.js?v=3946676ab150';

const backgroundStyle={background:'#030509',background2:'#0a172b',bgMode:'gradient',bgAngle:27,
 bgHeight:-.35,bgSoftness:1,bgWash:.3,bgShade:.28};
const f=normalizeFlow({enabled:true,mode:'single',step:29,deckSteps:{A:28,B:27},manualBlend:true,
 holdEvolution:true,elapsed:352,backgroundLock:true,backgroundStyle});
for(const name of ['electric','calm','organic','atmosphere']){
 setFlowMood(f,name);
 assert.equal(f.mood,name);
 assert.deepEqual(flowMood(f),flowMood(normalizeFlow({mood:name})));
}
setFlowMood(f,.4123,.6876);
assert.deepEqual(flowMood(f),{x:.4123,y:.6876});
assert.deepEqual(normalizePlayground(JSON.parse(JSON.stringify({flow:f}))).flow,f);
assert.equal(normalizeFlow({...f,mode:'mix'}).manualBlend,false);
assert.deepEqual(normalizeFlow({step:911}).deckSteps,{A:911,B:911});
assert.deepEqual(flowMood({moodX:-3,moodY:7}),{x:0,y:1});
assert.deepEqual(f.backgroundStyle,backgroundStyle);
assert.equal(normalizeFlow({backgroundStyle:{background:'url(X)'}}).backgroundStyle.background,'#000000');
const original=structuredClone(f);
const fresh=randomFlowSettings(f,788);
assert.deepEqual(fresh.deckSteps,{A:0,B:0});
assert.equal(fresh.elapsed,0);
assert.deepEqual(manualFlowScene(fresh,16/9),manualFlowScene(randomFlowSettings(f,788),16/9));
assert.notEqual(manualFlowScene(fresh,16/9).state.seed,manualFlowScene(randomFlowSettings(f,789),16/9).state.seed);
assert.deepEqual(f,original);

// Keep the score, geometry and source exposure fixed. A continuous pad
// must move the live sculpture even when its nearest legacy name is fixed.
const s=newCreation();
const track=(x,y)=>setFlowMood(normalizeFlow({seed:947,mode:'single',elapsed:76}),x,y);
for(const axis of ['x','y']){
 const poses=new Set(),moods=new Set();
 for(let i=0;i<80;i++){
  const u=i/1000,a=track(.73+(axis==='x'?u:0),.55+(axis==='y'?u:0));
  const frame=evolveScene(s,a,a.elapsed);
  poses.add(JSON.stringify([frame._musicShell,frame._flowProfile,frame.roughness,frame.palette]));
  moods.add(a.mood);
 }
 assert.equal(moods.size,1);
 assert.equal(poses.size,80,axis);
}
assert(flowTiming(track(.5,0)).hold>flowTiming(track(.5,1)).hold*2);
const stats=(x,y)=>{
 const pieces={body:0,cloud:0,botanical:0},topologies=new Set(),score=new Set();
 for(let i=0;i<512;i++){
  const r=flowChoice(randomFlowSettings(track(x,y),i));
  pieces[r.medium]++;topologies.add(r.topology);
  score.add([r.id,r.lighting,r.camera,r.movement].join('/'));
 }
 assert.equal(topologies.size,14);
 assert(score.size>475);
 assert(pieces.cloud<160&&pieces.cloud>45);
 return pieces;
};
const centre=stats(.5,.5),organic=stats(1,.85),angular=stats(0,.85);
assert(organic.botanical>angular.botanical*3);
assert(angular.body>organic.body);

// In a newly generated scene the deck seed equals the current scene seed.
// XOR of two copies of that seed previously yielded the same stream for all.
const journey=journeyAt(f,61),streams=new Set();
const layers=['sceneGrains','pVolumeContinuity','filLength','structWeaveCradle','botGrowth','cellMorph','veilAmount','bioCubes'];
for(let i=0;i<64;i++){
 const a={...randomFlowSettings(f,i),elapsed:61},body={...s,seed:sceneSeed(a)};
 const apply=overlap=>evolveMatter(body,{...body},a,journey,null,overlap);
 const alone=apply(),half=apply(.5),enter=apply(.000001);
 assert.deepEqual(alone,apply(0));
 for(const key of layers){
  assert(Math.abs((alone[key]??0)-(enter[key]??0))<1e-6,key);
  assert((half[key]??0)<=(alone[key]??0)+1e-10,key);
 }
 assert(layers.filter(k=>half[k]>.001).length<=1);
 streams.add(JSON.stringify(layers.map(k=>alone[k])));
 const locked=evolveMatter(body,{...body},{...a,grainMix:0},journey);
 assert.equal(locked.sceneGrains,body.sceneGrains);
}
assert(streams.size>40);
// The warm analytic bank changes both section and outline while staying
// on the same GPU geometry program, without touching its original deck.
const opening=openingSculpture(f,16/9),before=structuredClone(opening);
const outlines=new Set(),profiles=new Set();
for(let step=0;step<64;step++){
 const take=liveVariation(opening,{...f,step},null);
 assert.equal(implicitGeometryKey(take.state),implicitGeometryKey(opening.state));
 outlines.add(take.score.recipe.contour);
 profiles.add(JSON.stringify(shellKeys.map(k=>take.state[k])));
}
assert.deepEqual(opening,before);
assert.equal(outlines.size,5);
assert.equal(profiles.size,64);
console.log({centre,organic,angular,streams:streams.size,warmContours:outlines.size});
