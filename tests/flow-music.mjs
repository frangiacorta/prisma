import assert from 'node:assert/strict';
import {FlowDirector,flowScene} from '../playground-flow.js?v=61c03b1cfc28';
import {normalizeFlow,FLOW_MOODS} from '../flow-model.js?v=61c03b1cfc28';
import {FlowMusic,scoreFlowMusic,musicRowLabel} from '../flow-music.js?v=61c03b1cfc28';
import {musicScene,musicSettings,normalizeMusic} from '../pc-music.js?v=61c03b1cfc28';
import {stepLinks,sources} from '../music-matrix.js?v=61c03b1cfc28';
import {routeTarget} from '../parameter-routing.js?v=61c03b1cfc28';
import {readPreset,presetDocument} from '../preset-files.js?v=61c03b1cfc28';
import {newCreation} from '../creative-model.js?v=61c03b1cfc28';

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
  assert.ok(rows.length>=8&&rows.length<=10);
  assert.ok(rows.some(x=>x.role==='matter')&&rows.some(x=>x.role==='motion'));
  assert.ok(!rows.some(x=>/^(rotate[XYZ]|scale|lightPower)$/.test(x.target)));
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
   if(t.path.startsWith('finish')){
    const filter=t.path==='finishCellX'?'finishMosaic':t.path.match(/^finish(Rgb|Scan|Edge|Glitch|Glyph|Palette|Feedback|Glass|Warp|Mosaic)/)[0];
    assert.equal(s[filter],true);
   }
   controls.add(t.path);inputs.add(row.source);assignments++;
  }
  count++;
 }
}
assert.equal(kinds.size,3);assert.ok(plans.size>145);assert.ok(controls.size>95);assert.ok(inputs.size>=15);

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

// Run the same score against the complete gallery. Inspect the renderers'
// variant selectors and medium dimensions without allocating a WebGL context.
import {readFileSync} from 'node:fs';
import {REFERENCE_PRESETS} from '../reference-presets.js?v=61c03b1cfc28';
import {Renderer} from '../renderer.js?v=61c03b1cfc28';
import {ParticleMedium,mediumSource} from '../particle-medium.js?v=61c03b1cfc28';
import {ParticleRenderer} from '../particle-renderer.js?v=61c03b1cfc28';
import {Renderer as SolidRenderer,implicitGeometryKey,analyticShape,sampleFrame,lightRigProfile,weaveLayerProfile} from '../solid-renderer.js?v=61c03b1cfc28';
const compositor=Object.create(Renderer.prototype);
const solid=Object.assign(Object.create(SolidRenderer.prototype),{gl:{getExtension:()=>true}});
const opts={preview:true,quality:'fast',liveDynamics:true};
function renderPath(state){
 const phase=.39;
 const plan=compositor.layerPlan(state,phase);
 const visible=plan?.surface||plan?.body||state;
 const draw=sampleFrame(visible,phase);
 const grains=plan?.grains||state;
 const particle=Object.create(ParticleRenderer.prototype);
 particle.configureFields(grains,{plannedAttachment:plan?.attach});
 const path={layers:[!!plan?.surface,!!plan?.body,!!plan?.grains,!!plan?.attach,!!plan?.fieldOnly],
  grainProgram:particle.featureKey,light:lightRigProfile(visible),web:weaveLayerProfile(visible,opts),
  analytic:analyticShape(draw),geometry:implicitGeometryKey(visible),implicit:solid.canUseImplicit(visible,opts),
  filters:compositor.activeFilters(state)};
 if(grains.pVolumeContinuity>0){
  const medium=new ParticleMedium({program:()=>({}),float:true});
  medium.updateTarget=()=>{};
  medium.prepare(grains,opts);
  path.volume=[mediumSource(grains),...medium.variants.keys(),medium.prepareTargets(grains,1280,720,opts)];
 }
 return path;
}
const gallery=new Map(),types=new Set();
let bipolar=0,comparisons=0;
const loudSettings={...defaults,strength:150};
function checkScore(deck,recipe,name){
 const settings=normalizeFlow({enabled:true,mood:'electric',intensity:1});
 const baseline=deck.state,initial=JSON.stringify(baseline),path=renderPath(baseline);
 const tracker=new FlowMusic(),roles=new Set(),depths=new Map();
 for(let i=0;i<32;i++){
  const phase=i%2?.83:.25;
  const pulse={...pole,phase,signal:true,active:true,epoch:1,bpm:120};
  const frame=tracker.sample(deck,'A',pulse,.25,settings,loudSettings,recipe);
  assert.ok(frame.links.length>=8,name+' assignment count');
  for(const entry of frame.links){
   const key=entry.row.target;
   roles.add(entry.row.role);
   if(!depths.has(key))depths.set(key,[]);
   depths.get(key).push(entry.depth);
   if(baseline.pLinks>0)assert.ok(!['stretchX','stretchY','stretchZ','pOpening','pThickness','pClumps'].includes(key),'readback '+key);
  }
  if(i%4===0||i===31){
   const state=musicScene(baseline,frame,false,'A');
   assert.notDeepEqual(state,baseline);
   assert.deepEqual(renderPath(state),path,name+' changed program at '+i+' '+frame.links.map(x=>x.row.target).join(' '));
   comparisons++;
  }
 }
 assert.equal(JSON.stringify(baseline),initial);
 assert.ok(roles.has('matter')&&roles.has('motion'),name+' geometry');
 assert.ok(roles.has('surface')&&roles.has('field'),name+' material and interaction');
 let movement=0;
 for(const values of depths.values()){
  const min=Math.min(...values),max=Math.max(...values);
  if(min<0&&max>0)bipolar++;
  if(new Set(values.map(v=>v.toFixed(7))).size>=6)movement++;
 }
 assert.ok(movement>=6,name+' needs more than on/off accents');
}
for(const entry of REFERENCE_PRESETS){
 const doc=readPreset(readFileSync(new URL('../'+entry.file,import.meta.url),'utf8'));
 checkScore(doc,undefined,entry.slug);
 gallery.set(entry.family,(gallery.get(entry.family)||0)+1);
}
checkScore({state:newCreation()},undefined,'initial sphere');
for(let step=0;step<100;step++){
 const scene=flowScene(normalizeFlow({enabled:true,seed:497,step}));
 const key=scene.score.recipe.topology;
 if(types.has(key))continue;
 types.add(key);checkScore(scene,scene.score.recipe,key);
}
assert.ok(gallery.size>=7&&types.size>=14);assert.ok(bipolar>75);
console.log({presets:REFERENCE_PRESETS.length,families:gallery.size,topologies:types.size,bipolar,comparisons});
