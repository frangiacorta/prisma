import assert from 'node:assert/strict';
import {FlowDirector,flowScene} from '../playground-flow.js?v=1f81210cfd04';
import {normalizeFlow,FLOW_MOODS} from '../flow-model.js?v=1f81210cfd04';
import {FlowMusic,scoreFlowMusic,musicRowLabel} from '../flow-music.js?v=1f81210cfd04';
import {musicScene,musicSettings,normalizeMusic} from '../pc-music.js?v=1f81210cfd04';
import {stepLinks,sources} from '../music-matrix.js?v=1f81210cfd04';
import {routeTarget} from '../parameter-routing.js?v=1f81210cfd04';
import {readPreset,presetDocument} from '../preset-files.js?v=1f81210cfd04';
import {newCreation} from '../creative-model.js?v=1f81210cfd04';

const pole={active:true,bpm:120,links:[],motion:1,routes:{body:.48,orbit:.4,speedUp:.3}};
for(const name of Object.keys(sources))pole[name]=.87;
const model=new FlowMusic(),defaults=normalizeMusic();
const measure=(s,r)=>r.collection?s[r.collection]?.find(l=>l.id===r.id)?.[r.key]:s[r.path];
let count=0,assignments=0;
const controls=new Set(),inputs=new Set(),plans=new Set(),kinds=new Set();
for(const [mood] of FLOW_MOODS){
 for(let step=0;step<40;step++){
  const config=normalizeFlow({enabled:true,mood,seed:1741,step,colors:step%9?'auto':'mono',cameraMode:step%6?'auto':'forward'});
  const deck=flowScene(config),s=deck.state,recipe=deck.score.recipe;
  const before=JSON.stringify(s);
  const rows=scoreFlowMusic(s,config,'A',defaults,recipe);
  assert.ok(scoreFlowMusic(s,config,'A',defaults,recipe,{low:.7}).length>0);
  assert.deepEqual(rows,scoreFlowMusic(s,config,'A',defaults,recipe));
  assert.ok(rows.length>=5&&rows.length<=6);
  assert.equal(new Set(rows.map(r=>r.target)).size,rows.length);
  plans.add(rows.map(r=>r.source+'-'+r.target).join('/'));kinds.add(recipe.medium);
  const p=model.sample(deck,'A',{...pole},1/60,config,defaults,recipe);
  assert.equal(p.motion,0);assert.deepEqual(p.routes,{});
  const frame=musicScene(s,p,false,'A');
  assert.notDeepEqual(frame,s);
  assert.equal(musicScene(s,p,false,'B'),s);
  assert.equal(JSON.stringify(s),before);
  if(config.colors==='mono')assert.equal(frame.saturation,0);
  for(const entry of p.links){
   const {row}=entry,t=routeTarget(row.target);
   assert.ok(row.label&&musicRowLabel(row).length>3);
   assert.ok(Object.hasOwn(sources,row.source));
   const initial=measure(s,t),final=measure(frame,t);
   assert.ok(Number.isFinite(initial)&&Number.isFinite(final),t.path);
   assert.ok(final>=t.min&&final<=t.max,t.path);
   const loud=musicScene(s,{...p,links:[{row,depth:row.amount/100}]},false,'A');
   assert.notEqual(measure(loud,t),initial,t.path+' should have room to move');
   if(t.path.startsWith('finish'))assert.equal(s[t.path.slice(0,-3)],true);
   controls.add(t.path);inputs.add(row.source);assignments++;
  }
  count++;
 }
}
assert.equal(kinds.size,3);assert.ok(plans.size>145);assert.ok(controls.size>30);assert.ok(inputs.size>=12);

const engine={config:{flow:normalizeFlow({enabled:true})}},flow=new FlowDirector(engine);
const scene=flowScene(flow.settings),deck={state:scene.state},other={state:structuredClone(scene.state)};
flow.scores.set(deck,scene.score);flow.scores.set(other,scene.score);
assert.equal(flow.audioPulse(deck,'A',null,1/60),null);
const one=flow.audioPulse(deck,'A',pole,1/60),two=flow.audioPulse(other,'B',pole,1/60);
assert.equal(flow.music.elapsed,1/60);
assert.ok(one.links.every(x=>x.row.deck==='A')&&two.links.every(x=>x.row.deck==='B'));
const previous=one.links[0].row.release;
const slow=flow.audioPulse(deck,'A',{...pole,bpm:60},1/60);
assert.ok(slow.links[0].row.release>previous);
const target=one.links[0].row.target;
const manual={target,deck:'A',source:'mid',amount:-25};
musicSettings.links=normalizeMusic({links:[manual]}).links;
const override=stepLinks(musicSettings.links,pole,500);
const adaptive=flow.audioPulse(deck,'A',{...pole,links:override},1/60);
assert.deepEqual(adaptive.links.filter(x=>x.row.target===target),override);
assert.ok(flow.audioAssignments(other,'B').rows.some(r=>r.target===target));
const oldRows=flow.audioAssignments(deck,'A').rows;
musicSettings.links=normalizeMusic({links:[{...manual,amount:32}]}).links;
assert.equal(flow.audioAssignments(deck,'A').rows,oldRows);
assert.equal(flow.audioPulse(deck,'A',null,1/60),null);
assert.equal(flow.music.last,null);
musicSettings.links=[];
flow.settings.intensity=0;
assert.equal(musicScene(deck.state,flow.audioPulse(deck,'A',pole,1/60),false,'A'),deck.state);
flow.settings.intensity=.8;
flow.audioPulse(deck,'A',pole,1/60);
let tail=flow.audioPulse(deck,'A',{active:false,links:[]},1/60);
assert.ok(tail.active);
for(let i=0;i<100;i++)tail=flow.audioPulse(deck,'A',{active:false,links:[]},.15);
assert.ok(!tail.active);
flow.settings.musicAuto=false;
assert.equal(flow.audioPulse(deck,'A',pole,1/60),pole);
flow.settings.musicAuto=true;flow.settings.enabled=false;
assert.equal(flow.audioPulse(deck,'A',pole,1/60),pole);
for(const musicAuto of [false,true]){
 const state={...newCreation(),playground:{flow:{...flow.settings,musicAuto},decks:{A:deck,B:other}}};
 const preset=readPreset(JSON.stringify(presetDocument({name:'Flow',state,pcMusic:normalizeMusic({links:[manual]}),openIn:'playground'})));
 assert.equal(preset.state.playground.flow.musicAuto,musicAuto);
 assert.deepEqual(preset.pcMusic.links,normalizeMusic({links:[manual]}).links);
}
assert.equal(normalizeFlow({}).musicAuto,true);
console.log({scenes:count,assignments,signals:inputs.size,destinations:controls.size,unique:plans.size});
