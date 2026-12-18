import assert from 'node:assert/strict';
import {DEFAULTS,mutate,brain,parameters,ultraParameters} from '../ultra.js';
import {RULES} from '../ultra-rules.js';
import {newCreation,hasMotion,normalizeCreation} from '../creative-model.js';
import {parameterCatalog,normalizePlayground,writeParameter,readParameter} from '../playground-model.js';
import {routeCatalog,applyParameterRoutes} from '../parameter-routing.js';
import {exportLoop} from '../animation-clock.js';
assert.equal(Object.keys(RULES).length,151);
for(const [key,r] of Object.entries(RULES)){
 assert.equal(r.rule.length,120,key);
 assert.ok(brain(r.rule,.4).every(Number.isFinite),key);
}
const s=newCreation(),u=s.ultra={...DEFAULTS,enabled:true,config:structuredClone(RULES[DEFAULTS.name])};
assert.equal(hasMotion(s),true);
assert.equal(exportLoop(s).smooth,true);
const a=mutate(u),b=mutate(u);
assert.notDeepEqual(a.config.rule,b.config.rule);
assert.equal(new Set([u.seed,a.seed,b.seed]).size,3);
assert.deepEqual(normalizeCreation(JSON.parse(JSON.stringify(s))).ultra,u);
const pair=normalizePlayground({decks:{A:{state:s},B:{state:{...s,ultra:a}}},ultraBanks:{A:u,B:a}});
assert.deepEqual(pair.decks.B.state.ultra.config.rule,a.config.rule);
assert.deepEqual(pair.ultraBanks.A,u);
for(const param of ultraParameters(u)){
 const entry=parameterCatalog(s).find(e=>e.path===param.path);
 assert.ok(entry&&routeCatalog(s).some(e=>e.path===param.path),param.path);
 const clone=structuredClone(s);
 assert.ok(writeParameter(clone,entry,param.max));
 assert.equal(readParameter(clone,param.path),param.max);
}
const length=u.length;
s.parameterRoutes=[{source:'scale',target:'ultra.length',depth:.5}];
assert.notEqual(applyParameterRoutes(s).ultra.length,length);
assert.equal(u.length,length);
const plain=parameters(s,1),beat=parameters({...s,_ultraAudio:[1,.8,.6,1]},1);
assert.notEqual(plain.config.physics.axial_force,beat.config.physics.axial_force);
assert.notEqual(plain.length,beat.length);
s.ultra.freeze=12;
assert.equal(parameters(s,2).tick,parameters(s,1).tick);
console.log('151 regole, '+ultraParameters(u).length+' destinazioni, progetto, banchi, audio e loop verificati');

// Regression: the cost of one bank must not force a permanent reduction.
const {liveBankHeight}=await import('../playground-engine.js');
const deck={state:{},ratio:16/9,canvas:{height:410},renderer:{timerExtension:true,gpuSample:1,gpuMilliseconds:152}};
assert.equal(liveBankHeight(deck,true,true,0),Infinity);
deck.renderer.gpuSample++;
const lower=liveBankHeight(deck,true,true,50);
assert(lower>=120&&lower<410);
deck.canvas.height=lower;deck.renderer.gpuMilliseconds=9;
for(let i=1;i<=9;i++){deck.renderer.gpuSample++;liveBankHeight(deck,true,true,500+i*16);}
assert(deck.liveBudget.height>lower);
assert.equal(liveBankHeight(deck,false,true,800),Infinity);
assert(!parameterCatalog(newCreation()).some(e=>e.path.endsWith('.pulse.mode')));
assert.deepEqual(parameterCatalog(newCreation()).find(e=>e.path==='lights.0.orbit.curve').values,['sine','triangle','soft']);

// Crossing a field threshold twice must restore compiled programs, never
// the previous scene, and eviction must release unfinished and parked work.
import {ParticleRenderer} from '../particle-renderer.js';
{
const freed=[];
const cache=Object.assign(Object.create(ParticleRenderer.prototype),{
 gl:{isContextLost:()=>false,deleteProgram:p=>freed.push(p)},pendingPrograms:new Set(),fieldProgramKey:'A'
});
const a={program:1,ready:true},b={program:2,ready:true},partial={program:3,ready:false};
cache.points=a;cache.lines=partial;cache.pendingPrograms.add(partial);
cache.swapFieldPrograms('B');cache.fieldProgramKey='B';
assert.deepEqual(freed,[3]);assert.equal(cache.pendingPrograms.size,0);
assert.equal(cache.points,null);cache.points=b;
cache.swapFieldPrograms('A');cache.fieldProgramKey='A';
assert.equal(cache.points,a);assert.equal(cache.lines,null);
cache.swapFieldPrograms('C');assert.deepEqual(freed,[3,2]);
cache.releaseFieldPrograms();cache.releaseFieldPrograms();
assert.deepEqual(freed,[3,2,1]);
}
