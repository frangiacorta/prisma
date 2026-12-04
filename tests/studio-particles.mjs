import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {PARTICLE_META,PARTICLE_STUDIES,PARTICLE_DEFAULTS,PARTICLE_GROUPS,particleCreation,varyParticles,varyParticleMotion} from '../particle-model.js';
import {presetDocument,readPreset} from '../preset-files.js';
import {interpretDescription,applyDescriptionPlan} from '../description.js';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {normalizeForcePoints,screenToForce,forceToScreen,addForcePoint,MAX_FORCE_POINTS} from '../particle-forces.js';
const start=particleCreation(newCreation());
const legacySilk=structuredClone(start);delete legacySilk.pFiberSheen;delete legacySilk.pFiberSpread;
assert.equal(normalizeCreation(legacySilk).pFiberSheen,0,'Old presets keep their previous reflection');
const silkPreset={...start,pFiberSheen:.87,pFiberSpread:.62};
const silkRoundtrip=readPreset(JSON.stringify(presetDocument({state:silkPreset,name:'Seta',ratio:1,phase:0}))).state;
assert.equal(silkRoundtrip.pFiberSheen,.87);assert.equal(silkRoundtrip.pFiberSpread,.62);
for(const aspect of [1,16/9,9/16])for(const z of [-4,0,4])for(const [x,y]of [[.1,.8],[.5,.5],[.98,.02]]){const p={...screenToForce(x,y,aspect,z),z,radius:1},q=forceToScreen(p,aspect);assert.ok(Math.abs(q.x-x)<1e-10&&Math.abs(q.y-y)<1e-10);}
const forceState=structuredClone(start);for(let i=0;i<MAX_FORCE_POINTS;i++)assert.ok(addForcePoint(forceState,i%2?'repel':'attract',.3,.4,16/9));assert.equal(addForcePoint(forceState,'attract'),null);
assert.deepEqual(readPreset(JSON.stringify(presetDocument({state:forceState,name:'Campi',ratio:16/9,phase:0}))).state.forcePoints,forceState.forcePoints);
assert.deepEqual(varyParticleMotion(forceState,9876).forcePoints,forceState.forcePoints);
const sanitized=normalizeForcePoints([null,{x:Infinity,y:999,z:-30,radius:0,strength:99,swirl:NaN},...Array(20).fill({})]);assert.equal(sanitized.length,8);assert.equal(sanitized[0].x,0);assert.equal(sanitized[0].y,12);assert.equal(sanitized[0].z,-4);assert.equal(sanitized[0].radius,.1);assert.equal(sanitized[0].strength,3);
for(const [key,[,min,max]]of Object.entries(PARTICLE_META))assert.ok(Number.isFinite(start[key])&&start[key]>=min&&start[key]<=max,key);
for(let i=0;i<PARTICLE_STUDIES.length;i++){
 const s=particleCreation(newCreation(),i);const doc=presetDocument({state:s,name:'Test',ratio:16/9,phase:1.7});const q=readPreset(JSON.stringify(doc));
 assert.equal(q.state.engine,'particles');assert.equal(q.ratio,16/9);assert.equal(q.phase,1.7);
 for(const key of Object.keys(PARTICLE_META))assert.equal(q.state[key],s[key],'roundtrip '+key);
}
for(let seed=0;seed<80;seed++){
 const a=varyParticles(start,seed,.9,'all',seed%2===0);assert.deepEqual(a,varyParticles(start,seed,.9,'all',seed%2===0));
 for(const [key,[,lo,hi,step]]of Object.entries(PARTICLE_META)){assert.ok(Number.isFinite(a[key])&&a[key]>=lo&&a[key]<=hi,key);if(step>=1)assert.equal(a[key],Math.round(a[key]),key);}
 assert.equal(a.pFamily,0);assert.equal(a.pTarget,0);assert.equal(a.pMorph,0);
}
for(const [text,expect]of [
 ['Più vivo e neuronale',{pLife:.45,pNeural:.3,pSignal:.4}],
 ['Particelle finissime, meno scie',{pSize:.25,pTrailCount:200}],
 ['Vitalità 80%, durata 30 secondi',{pLife:.8,duration:30}],
 ['Dimensione particelle 0.12 px, repulsione 1.2',{pSize:.12,pRepel:1.2}],
 ['Senza fasci esterni, scie sottili',{pOuter:0,pTrailWidth:.2}],
 ['Fibre setose, riflessi diffusi',{pFiberSheen:.75,pFiberSpread:.8}],
 ['Riflesso setoso 85%, larghezza del riflesso 20%',{pFiberSheen:.85,pFiberSpread:.2}],
 ['Senza riflessi setosi',{pFiberSheen:0}],
 ]){const plan=interpretDescription(text,start);assert.deepEqual(plan.unrecognized,[],text);const {state}=applyDescriptionPlan(start,plan);for(const [key,value]of Object.entries(expect))assert.equal(state[key],value,text+' '+key);}
assert.ok(interpretDescription('Teletrasporto quantistico',start).unrecognized.length);
const choreography=varyParticleMotion(start,897423,.65);
assert.notEqual(choreography.pMotionSeed,start.pMotionSeed);
for(const key of Object.keys(start))if(!PARTICLE_GROUPS.motion.includes(key))assert.deepEqual(choreography[key],start[key],'Motion-only must preserve '+key);
const old={format:'prisma/pathfinder',version:2,parameters:{seed:41,duration:60,density:.7,outerStrength:0,outerReach:.4,prisma:{pointSize:.6}}};
const migrated=readPreset(JSON.stringify(old));assert.equal(migrated.state.engine,'particles');assert.equal(migrated.state.duration,60);assert.equal(migrated.state.pOuter,0);assert.equal(migrated.state.pSize,.6);
assert.equal(normalizeCreation(newCreation()).engine,'solid');
const invalid=normalizeCreation({...start,pCount:1e20,pSize:-10,pNodes:7.2,pDirection:0});assert.equal(invalid.pCount,2_000_000);assert.equal(invalid.pSize,.08);assert.equal(invalid.pNodes,7);assert.equal(invalid.pDirection,1);
// Exercise the real panel composition and inspector inside the unified desktop workspace.
const origin='http://localhost:8419/',studio=new URL('../',import.meta.url);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(origin+'**',async route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.addInitScript(state=>{
  localStorage.setItem('prisma-current-v2',JSON.stringify({name:'Granelli',state,ratio:16/9,phase:0}));
  localStorage.setItem('prisma-control-level','"expert"');
 },{...start,pCount:4000});
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
 const examples={
  shape:['sceneGrains','pCount','pSize','pTrailWidth','pTrailLength'],
  material:['roughness','cellPearl'],color:['gradientAngle','pColorScatter'],
  light:['pLighting'],motion:['duration','pTravel'],background:['scale'],photo:['finishGlitchAmount']
 };
 for(const [tab,keys] of Object.entries(examples)){
  await page.locator('#tabs [data-tab="'+tab+'"]').first().click();
  const inspector=page.locator('#controls');
  assert(await inspector.isVisible(),tab);
  const numbers=await inspector.locator('[data-number]').evaluateAll(inputs=>Object.fromEntries(inputs.map(input=>[input.dataset.number,input.valueAsNumber])));
  assert(Object.values(numbers).every(Number.isFinite),tab+' has a missing numeric value');
  for(const key of keys)assert(Object.hasOwn(numbers,key),tab+' should expose '+key);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
console.log(`PASS: ${Object.keys(PARTICLE_META).length} controls; ${PARTICLE_STUDIES.length} roundtrips; 80 seeded variations; language; legacy migration; all panels.`);
