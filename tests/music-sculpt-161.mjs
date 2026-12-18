import assert from 'node:assert/strict';
import {sculptTargets,isPlainBody} from '../music-sculpt.js?v=4aa2be1b3402';
import {routeTarget} from '../parameter-routing.js?v=4aa2be1b3402';
import {applyLinks} from '../music-matrix.js?v=4aa2be1b3402';
import {readPreset} from '../preset-files.js?v=4aa2be1b3402';
import {newCreation} from '../creative-model.js?v=4aa2be1b3402';
import {flowScene} from '../playground-flow.js?v=4aa2be1b3402';
import {normalizeFlow} from '../flow-model.js?v=4aa2be1b3402';
import {readFileSync} from 'node:fs';
import {REFERENCE_PRESETS} from '../reference-presets.js?v=4aa2be1b3402';
import {Renderer} from '../renderer.js?v=4aa2be1b3402';
import {ParticleMedium,mediumSource} from '../particle-medium.js?v=4aa2be1b3402';
import {ParticleRenderer} from '../particle-renderer.js?v=4aa2be1b3402';
import {Renderer as SolidRenderer,implicitGeometryKey,analyticShape,sampleFrame,lightRigProfile,weaveLayerProfile} from '../solid-renderer.js?v=4aa2be1b3402';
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
  filters:compositor.activeFilters(state),
  wrapped:!!state.filWrap,
  thinLoop:state.loopAmount>0&&state.loopTube*(1-.86*state.loopFlat)<.025};
 if(grains.pVolumeContinuity>0){
  const medium=new ParticleMedium({program:()=>({}),float:true});
  medium.updateTarget=()=>{};
  medium.prepare(grains,opts);
  path.volume=[mediumSource(grains),...medium.variants.keys(),medium.prepareTargets(grains,1280,720,opts)];
 }
 return path;
}

const axes=['open','curl','fold','reach','split','drift'];
let count=0,min=Infinity,tests=0;const controls=new Set();
function check(s,name,recipe){
 const before=JSON.stringify(s),path=renderPath(s);
 const targets=sculptTargets(s,recipe,s.seed);
 const unique=new Set(targets.map(t=>t.key));
 min=Math.min(min,targets.length);
 if(targets.length<4)console.log('small',name,targets.map(t=>t.key));
 assert.equal(unique.size,targets.length,name);
 if(s.pLinks>0)for(const k of ['stretchX','stretchY','stretchZ','volume','pOpening','pThickness','pClumps','pLobeDepth'])assert(!unique.has(k),name+' GPU readback '+k);
 for(const t of targets){
  assert(axes.includes(t.axis));assert(Number.isFinite(t.span)&&t.span&&t.max>t.min);
  controls.add(t.key);
 }
 let changed=false;
 for(let tick=0;tick<8;tick++){
  const rows=targets.map(t=>{
   const range=routeTarget(t.key);
   const v=tick<2?2*tick-1:Math.sin(axes.indexOf(t.axis)*.9+tick);
   return {row:{target:t.key,role:'sculpt',enabled:true,min:t.min,max:t.max},depth:t.span*v/(range.max-range.min)};
  });
  const result=applyLinks(s,rows);
  changed||=result!==s;
  for(const t of targets){
   const info=routeTarget(t.key),v=info.collection?result[info.collection].find(x=>x.id===info.id)[info.key]:result[t.key];
   assert(v>=t.min&&v<=t.max,name+' '+t.key+' '+v);
  }
  assert.deepEqual(renderPath(result),path,name+' changed GPU path '+tick+' '+[...unique].join(' '));
  tests++;
 }
 assert(changed,name+' static');
 assert.equal(JSON.stringify(s),before);
 count++;
}
const sphere=newCreation();
assert(isPlainBody(sphere));assert(!isPlainBody({...sphere,baseForm:2}));
for(let baseForm=0;baseForm<14;baseForm++)check({...sphere,baseForm},'base '+baseForm);
for(const entry of REFERENCE_PRESETS){
 const doc=readPreset(readFileSync(new URL('../'+entry.file,import.meta.url),'utf8'));
 check(doc.state,entry.slug);
}
for(let step=0;step<144;step++){
 const scene=flowScene(normalizeFlow({enabled:true,seed:497+step,step,mood:['electric','calm','organic','atmosphere'][step%4]}));
 check(scene.state,scene.name,scene.score.recipe);
}
console.log({count,min,tests,targets:controls.size});
