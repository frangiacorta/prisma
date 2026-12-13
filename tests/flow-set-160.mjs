import assert from 'node:assert/strict';
import {actAt} from '../flow-recipe.js?v=71db4f107e1f';
import {flowPalette,flowTiming,normalizeFlow} from '../flow-model.js?v=71db4f107e1f';
import {SetPhrasing} from '../flow-set.js?v=71db4f107e1f';
import {liveVariation} from '../flow-ready.js?v=71db4f107e1f';
import {flowScene} from '../playground-flow.js?v=71db4f107e1f';
import {META} from '../model.js?v=71db4f107e1f';
import {implicitGeometryKey,lightRigProfile} from '../solid-renderer.js?v=71db4f107e1f';
import {ParticleMedium,mediumSource} from '../particle-medium.js?v=71db4f107e1f';
import {ParticleRenderer} from '../particle-renderer.js?v=71db4f107e1f';
const modes=['electric','calm','organic','atmosphere'];
const roles=new Set(),lengths=new Set(),returns=new Set(),odd=new Map();
let comparisons=0,same=0,stages=0;
for(const mood of modes){
 const base={seed:9853,mood,enabled:true};
 for(let i=0;i<720;i++){
  const settings=normalizeFlow({...base,step:i});
  const act=actAt(settings),time=flowTiming(settings);
  assert.deepEqual(act,actAt(normalizeFlow(JSON.parse(JSON.stringify(settings)))));
  assert(act.energy>=0&&act.energy<=1&&act.progress>=0&&act.progress<=1);
  assert(time.hold>0&&time.transition>0);
  const palette=flowPalette(settings);
  assert(palette.every(x=>/^#[0-9a-f]{6}$/.test(x)));
  if(i&&act.index)assert.equal(act.motif,actAt(settings,i-1).motif);
  if(act.index===0){assert.equal(act.role,'open');stages++;}
  if(act.index===act.peak)assert.equal(act.role,'crest');
  if(act.index===act.length-1)assert.equal(act.role,'echo');
  roles.add(act.role);lengths.add(act.length);
 }
}
assert.equal(roles.size,5);assert(lengths.size>=5);
const hot=s=>{
 const p=Object.create(ParticleRenderer.prototype);p.configureFields(s,{});
 let volume=null;
 if(s.pVolumeContinuity>0){
  const m=new ParticleMedium({program:()=>({}),float:true});
  m.updateTarget=()=>{};
  m.prepare(s,{preview:true,quality:'fast',liveDynamics:true});
  volume=[mediumSource(s),...m.variants.keys()];
 }
 return JSON.stringify([implicitGeometryKey(s),lightRigProfile(s),p.featureKey,p.guideVariant,volume]);
};
for(let i=0;i<120;i++){
 const settings=normalizeFlow({step:i,seed:i*2489+201,mood:modes[i%4]});
 const start=flowScene(settings),s=start.state,sig=hot(s),before=JSON.stringify(s);
 for(let j=1;j<=4;j++){
  const take=liveVariation(start,{...settings,step:i+3*j},null);
  const t=take.state;
  if(hot(t)!==sig){if(!same)console.log(start.name,sig,hot(t));same++;}
  for(const [k,[,lo,hi]] of Object.entries(META)){
   const v=t[k];if(typeof v!=='number'||s[k]===v)continue;
   if(!Number.isFinite(v)||v<lo-1e-6||v>hi+1e-6)odd.set(k,[lo,v,hi]);
  }
  if(t.forcePaths?.some(p=>p.mode==='follow'))assert.notDeepEqual(t.forcePaths,s.forcePaths);
  assert.deepEqual(t.palette,flowPalette({...settings,step:i+3*j}));
  returns.add(take.score.recipe.contour||take.score.recipe.topology);
  comparisons++;
 }
 assert.equal(JSON.stringify(s),before);
}
console.log({stages,lengths:[...lengths],returns:[...returns],comparisons,changedPrograms:same,limits:[...odd]});
assert.equal(odd.size,0);assert.equal(same,0);
const p=new SetPhrasing(),f=normalizeFlow({enabled:true});
const run=(a,t)=>{for(let i=0;i<t*60;i++)p.listen({active:true,epoch:1,density:a,all:a,low:a,accent:a},1/60)};
run(.12,12);
const low=p.pace(f),long=p.length(4,120,false,f);
run(.94,2);
assert(p.pace(f)>low&&p.length(4,120,false,f)<long);
assert(p.cue(1.16,{},f).due);
p.listen(null,1);assert.equal(p.active,false);assert.equal(p.pace(f),1);
const register=upper=>{
 const q=new SetPhrasing();
 for(let i=0;i<600;i++)q.listen({active:true,epoch:1,density:.48,all:.5,low:.38,high:upper},1/60);
 return q.pace(f);
};
assert(register(.83)>register(.18)+.12);


