import assert from 'node:assert/strict';
import {newCreation,normalizeCreation,hasMotion} from '../creative-model.js?v=6b251bbf4cf8';
import {routeCatalog,routeProblem,normalizeRoutes,applyParameterRoutes,routeResponse,ROUTE_CURVES} from '../parameter-routing.js?v=6b251bbf4cf8';
import {routedScene,sampleFrame} from '../renderer.js?v=6b251bbf4cf8';
import {animationPhase} from '../animation-clock.js?v=6b251bbf4cf8';
import {nextSceneItemId} from '../path-meta.js?v=6b251bbf4cf8';
import {defaultPlayground,normalizePlayground} from '../playground-model.js?v=6b251bbf4cf8';

const route=(source,target,depth=1,enabled=true)=>({source,target,depth,enabled});
const s=newCreation();
assert.equal(routedScene(s),s);
const paths=routeCatalog(s).map(e=>e.path);
assert.ok(['deform','pCount','cellPearl','botFlowerGrowth','finishWarpMix','lights.1.power'].every(p=>paths.includes(p)));
assert.equal(paths.length,new Set(paths).size);
const rows=[route('roughness','metal',.5),route('deform','roughness',.5),route('gloss','metal',-.25)];
assert.deepEqual(normalizeRoutes([...rows,route('metal','deform'),route('deform','roughness'),route('doesNotExist','metal'),route('constructor','metal')]),rows);
assert.ok(routeProblem(rows,route('deform','deform')));
assert.ok(routeProblem([route('deform','metal',1,false)],route('metal','deform')));
Object.assign(s,{deform:.375,roughness:.5,gloss:.5,metal:.1,parameterRoutes:rows});
assert.equal(routedScene(s).roughness,.75);
assert.equal(routedScene(s).metal,.35);
assert.equal(s.roughness,.5);
s.parameterRoutes=[...rows].reverse();
assert.equal(routedScene(s).metal,.35);
s.motions.deform={...s.motions.deform,enabled:true,amplitude:.08};
s.motions.roughness={...s.motions.roughness,enabled:true,amplitude:.02};
for(const phase of [0,Math.PI/2,Math.PI*2,.3]){
 const sampled=sampleFrame(s,animationPhase(s,phase)),routed=routedScene(s,phase);
 const expected=sampled.roughness+sampled.deform/.75*.5;
 assert.ok(Math.abs(sampleFrame(routed,animationPhase(s,phase)).roughness-expected)<1e-10);
 assert.deepEqual(normalizeCreation(JSON.parse(JSON.stringify(s))).parameterRoutes,s.parameterRoutes);
}
s.forcePoints=[{id:7,enabled:true,strength:0,radius:1,swirl:0,x:0,y:0,z:0}];
s.parameterRoutes=[route('deform','forcePoints.7.strength',.5),route('forcePoints.7.strength','lights.2.power',.1)];
const saved=normalizeCreation(s),light=saved.lights.find(l=>l.id===2);
const applied=routedScene(saved);
assert.equal(applied.forcePoints[0].strength,1.5);
assert.ok(Math.abs(applied.lights.find(l=>l.id===2).power-light.power-.45)<1e-10);
assert.equal(saved.forcePoints[0].strength,0);
saved.lights.reverse();
assert.equal(routedScene(saved).lights[0].power,applied.lights.find(l=>l.id===2).power);
saved.forcePoints=[];
assert.equal(routedScene(saved),saved);
assert.equal(nextSceneItemId({lights:[{id:1}],parameterRoutes:s.parameterRoutes},'lights'),3);
s.parameterRoutes=[route('deform','metal',0),route('deform','roughness',.25,false)];
assert.equal(applyParameterRoutes(s),s);
const smoke=newCreation();
Object.assign(smoke,{deform:.75,parameterRoutes:[route('deform','dynAmount')]});
assert.equal(hasMotion(smoke),true);
const old=newCreation();delete old.parameterRoutes;
assert.deepEqual(normalizeCreation(old).parameterRoutes,[]);
const edited={...old,gloss:1,metal:0,parameterRoutes:[route('gloss','metal',.1)]};
assert.equal(routedScene(edited).metal,.1);
edited.parameterRoutes[0].depth=.45;
assert.equal(routedScene(edited).metal,.45);
edited.parameterRoutes[0].enabled=false;
assert.equal(routedScene(edited),edited);
for(const [curve] of ROUTE_CURVES){
 assert.equal(routeResponse(0,curve),0);assert.equal(routeResponse(1,curve),1);
}
assert.equal(routeResponse(.25,'smooth'),.15625);
const pair={...old,gloss:.25,metal:0,coat:0,parameterRoutes:[
 {...route('gloss','metal'),curve:'early'},{...route('gloss','coat'),curve:'late'}]};
assert.equal(routedScene(pair).metal,.5);
assert.equal(routedScene(pair).coat,0);
const reprise=normalizeCreation(JSON.parse(JSON.stringify(pair)));
reprise.gloss=.75;
assert.equal(routedScene(reprise).metal,1);
assert.equal(routedScene(reprise).coat,.5);
const windowed={...route('gloss','metal'),inputStart:.25,inputEnd:.75,bend:1};
const windowScene={...old,gloss:.5,metal:0,parameterRoutes:[windowed]};
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} ≠ ${expected}`);
near(routedScene(windowScene).metal,1/9);
windowed.bend=-1;
near(routedScene(windowScene).metal,8/9);
windowed.inputStart=.5;
assert.equal(routedScene(windowScene).metal,0);
windowed.inputEnd=.25;
windowScene.gloss=.25;
assert.equal(routedScene(windowScene).metal,1);
windowed.inputEnd=.5;
for(const [input,output] of [[.49,0],[.5,1],[.51,1]]){
 windowScene.gloss=input;assert.equal(routedScene(windowScene).metal,output);
}
assert.deepEqual(normalizeRoutes([{...windowed,inputStart:NaN,inputEnd:Infinity,bend:10}]),[{...route('gloss','metal'),bend:1}]);
assert.deepEqual(normalizeRoutes([{...windowed,inputStart:-3,inputEnd:9,bend:0}]),[route('gloss','metal')]);
assert.deepEqual(normalizeCreation(JSON.parse(JSON.stringify(windowScene))).parameterRoutes,[windowed]);
const live=defaultPlayground({name:'Soglia di luce',state:windowScene,phase:0,ratio:16/9});
for(const deck of Object.values(normalizePlayground(JSON.parse(JSON.stringify(live))).decks)){
 assert.deepEqual(deck.state.parameterRoutes,[windowed]);
 near(routedScene(normalizeCreation(deck.state)).metal,1);
}
const mapped={...route('rotateY','gloss'),inputStart:.25,inputEnd:.75,curve:'smooth',bend:-.5};
for(const grains of [0,.5,1]){
 const body={...newCreation(),sceneGrains:grains,gloss:0,parameterRoutes:[mapped]};
 body.motions.rotateY={...body.motions.rotateY,enabled:true,amplitude:160};
 for(const phase of [0,1.3,3.8,Math.PI*2]){
  const y=sampleFrame(body,animationPhase(body,phase)).rotateY;
  near(routedScene(body,phase).gloss,routeResponse((y+180)/360,mapped.curve,.25,.75,-.5));
 }
}
const echo=newCreation();
Object.assign(echo,{gloss:0,metal:0,rotateY:0,duration:6,speed:1.5,keepMotionSpeed:false,
 parameterRoutes:[{...route('rotateY','gloss'),delayMs:250},{...route('gloss','metal'),delayMs:500}]});
echo.motions.rotateY={...echo.motions.rotateY,clock:'loop',enabled:true,mode:'wave',amplitude:120,cycles:1};
const signal=(s,time,delay)=>(sampleFrame(s,animationPhase(s,time-delay/1000*2*Math.PI*s.speed/s.duration)).rotateY+180)/360;
for(const p of [2.4,0,Math.PI*2,.1,2.4]){
 const frame=routedScene(echo,p);
 near(frame.gloss,signal(echo,p,250));near(frame.metal,signal(echo,p,750));
}
echo.parameterRoutes[0].delayMs=75;
near(routedScene(echo,.2).metal,signal(echo,.2,575));
assert.deepEqual(normalizeCreation(JSON.parse(JSON.stringify(echo))).parameterRoutes,echo.parameterRoutes);
console.log('Routing di scena verificato · '+paths.length+' percorsi, ritardi in cascata e ricerca arbitraria nel loop.');
