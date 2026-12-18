import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newCreation} from '../creative-model.js?v=970cbfa3be5f';
import {evolveScene} from '../flow-evolution.js?v=970cbfa3be5f';
import {flowScene} from '../playground-flow.js?v=970cbfa3be5f';
import {normalizeFlow} from '../flow-model.js?v=970cbfa3be5f';
import {MUSIC_STYLES,musicStyleProfile} from '../music-style.js?v=970cbfa3be5f';
import {readPreset} from '../preset-files.js?v=970cbfa3be5f';
import {REFERENCE_PRESETS} from '../reference-presets.js?v=970cbfa3be5f';
import {Renderer} from '../renderer.js?v=970cbfa3be5f';
import {ParticleMedium,mediumSource} from '../particle-medium.js?v=970cbfa3be5f';
import {ParticleRenderer} from '../particle-renderer.js?v=970cbfa3be5f';
import {Renderer as SolidRenderer,implicitGeometryKey,analyticShape,sampleFrame,lightRigProfile,weaveLayerProfile} from '../solid-renderer.js?v=970cbfa3be5f';

const compositor=Object.create(Renderer.prototype);
const solid=Object.assign(Object.create(SolidRenderer.prototype),{
 gl:{getExtension:()=>true},programs:{has:()=>true},finishVariant(){},
 variant(key){this.tags.push(key);return {ready:true};}
});
const options={preview:true,quality:'fast',liveDynamics:true,liveBotany:true};
// Check the same program selection as the actual renderer, including
// compact point lighting, particle attachments and the volume bake.
function programs(s){
 const phase=.39,plan=compositor.layerPlan(s,phase),body=plan?.surface||plan?.body||s;
 const opts=plan?{...options,layers:{}}:options;
 const implicit=solid.canUseImplicit(body,opts);
 solid.tags=[];
 if(!implicit&&!body.growthAmount&&!solid.hiddenSurface(body,opts))solid.prepare(body,phase,opts);
 const material=['coat','iridescence','subsurface','textureWrinkles','textureFolds','textureWear','textureRipples','textureRandomness','textureWarp','texturePatch','growthAmount'];
 const grain=plan?.grains||s,particles=Object.create(ParticleRenderer.prototype);
 particles.configureFields(grain,{plannedAttachment:plan?.attach});
 const paths={
  layers:[!!plan?.surface,!!plan?.body,!!plan?.grains,!!plan?.attach,!!plan?.fieldOnly],
  particles:particles.featureKey,light:lightRigProfile(body),web:weaveLayerProfile(body,opts),
  analytic:analyticShape(sampleFrame(body,phase)),geometry:implicitGeometryKey(body),implicit,
  surface:solid.tags,material:material.map(k=>!!body[k]),
  filters:compositor.activeFilters(s),wrapped:!!s.filWrap,
  thinLoop:s.loopAmount>0&&s.loopTube*(1-.86*s.loopFlat)<.025
 };
 if(grain.pVolumeContinuity>0){
  const medium=new ParticleMedium({program:()=>({}),float:true});
  medium.updateTarget=()=>{};medium.prepare(grain,opts);
  paths.volume=[mediumSource(grain),...medium.variants.keys(),medium.prepareTargets(grain,1280,720,opts)];
 }
 return paths;
}

const flow=normalizeFlow({mode:'single',enabled:true});
const sphere=newCreation(),styles=MUSIC_STYLES.map(([id])=>musicStyleProfile(id));
const near=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
assert.deepEqual(evolveScene(sphere,flow,0),sphere);
assert.deepEqual(evolveScene(sphere,{...flow,intensity:0},120),sphere);
assert.deepEqual(evolveScene(sphere,flow,312.6),evolveScene(sphere,flow,312.6));
assert.deepEqual(evolveScene({...sphere,_musicShell:[0,0,0,0]},flow,6),evolveScene(sphere,flow,6));
assert.deepEqual(evolveScene(sphere,flow,11,{...musicStyleProfile('metal'),weight:0,
 intensity:1,fold:1,attack:1,travel:1,impact:1,detail:1,swirl:1,light:1,groove:1}),evolveScene(sphere,flow,11));
const locked={...sphere,controlLocks:['palette','lights','stretchX','roughness','rotateY','hole']};
const result=evolveScene(locked,flow,41);
for(const key of locked.controlLocks)assert.deepEqual(result[key],locked[key]);
assert.equal(result._musicShell,undefined);
assert.deepEqual(evolveScene(sphere,{...flow,colors:'current'},3).palette,sphere.palette);
assert.notDeepEqual(evolveScene(sphere,flow,41,musicStyleProfile('metal'))._musicShell,
 evolveScene(sphere,flow,41,musicStyleProfile('classical'))._musicShell);
const samples=[];
for(let t=0;t<=360;t+=1/30){
 const current=evolveScene(sphere,flow,t)._musicShell||[0,0,0,0];
 if(samples.length)assert(near(samples.at(-1),current)<.16,'abrupt shape change at '+t);
 samples.push(current);
}
assert(Math.max(...samples.map(v=>v[0]))>.96&&samples.some(v=>v[0]<.15&&Math.abs(v[1])>.65));
for(let t=12;t<200;t+=12){
 const a=evolveScene(sphere,flow,t-.00001),b=evolveScene(sphere,flow,t+.00001);
 for(let i=0;i<a.palette.length;i++)for(const p of [1,3,5])
  assert(Math.abs(parseInt(a.palette[i].slice(p,p+2),16)-parseInt(b.palette[i].slice(p,p+2),16))<=2);
}

const fixed=['seed','baseForm','engine','grainSource','sceneGrains','pCount','filCount','botShoots','botBranchDepth','botPetalCount','growthAge','growthSeed','growthFeed','growthKill','growthDiffusion'];
const rest=['volume','stretchX','stretchY','stretchZ','pOpening','pThickness','pClumps','pLobeDepth','pGrainSpacing','pGroupSpacing','pDistributionCells'];
let scenes=0,frames=0;
const controls=new Set();
function check(state,name){
 const original=JSON.stringify(state),expected=programs(state),keys=new Set();
 for(let i=0;i<styles.length;i++){
  const s=evolveScene(state,{...flow,intensity:i%3===0?.55:1,variety:i%2},.8+3.55*i,styles[i]);
  for(const key of fixed)assert.equal(s[key],state[key],name+' '+key);
  if(state.pLinks>0)for(const key of rest)assert.equal(s[key],state[key],name+' rest graph '+key);
  for(const k of Object.keys(s))if(typeof s[k]==='number'&&s[k]!==state[k]){
   assert(Number.isFinite(s[k]),name+' '+k);controls.add(k);keys.add(k);
  }
  assert.deepEqual(programs(s),expected,name+' changed render path at '+i+' '+[...keys]);
  frames++;
 }
 assert(keys.size>4,name+' not moving');
 assert.equal(JSON.stringify(state),original,name+' mutated original');
 scenes++;
}
for(let baseForm=0;baseForm<14;baseForm++)check({...sphere,baseForm},'base '+baseForm);
check({...sphere,transparency:.78,scattering:.4,pVolumeContinuity:.96,forcePoints:[{enabled:true,id:1,radius:.7,x:1,y:0,z:0,strength:1.2,swirl:0}]},'transparent volume with field');
for(const e of REFERENCE_PRESETS)check(readPreset(readFileSync(new URL('../'+e.file,import.meta.url),'utf8')).state,e.slug);
for(let step=0;step<48;step++){
 const scene=flowScene(normalizeFlow({enabled:true,seed:497+step,step,mood:['electric','calm','organic','atmosphere'][step%4]}));
 check(scene.state,scene.name);
}
console.log({scenes,frames,controls:controls.size,seconds:360});
