// node checks/flow-control-access.mjs [--browser]
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {newCreation} from '../creative-model.js';
import {colonyDefaults} from '../ultra.js';
import {parameterCatalog,readParameter,normalizePlayground,numericTarget} from '../playground-model.js';
import {exportMapping,importMapping,selectMapping} from '../playground-mapping.js';
import {PlaygroundEngine} from '../playground-engine.js';
import {flowControlAllowed,flowModulationAllowed,directorOverlayControl} from '../playground-signals.js';

const source=newCreation();
source.ultra=colonyDefaults({enabled:true,rtx:true});
source.filLength=1;
source.parameterRoutes=[{source:'volume',target:'roughness',depth:.2,enabled:true}];
const catalog=parameterCatalog(source),entries=catalog.filter(p=>p.kind!=='color');
assert.ok(entries.length>700);
assert.ok(entries.some(p=>p.path==='ultra.config.physics.sensor_gain'));
assert.ok(entries.some(p=>p.path==='signal:volume:roughness:depth'));
for(const id of ['A','B'])for(const {path} of entries){
 const key='param:'+id+':'+path;
 assert.ok(flowControlAllowed(key),key);
 assert.ok(flowControlAllowed(key,id),key);
 assert.equal(flowControlAllowed(key,id==='A'?'B':'A'),false,key);
}
for(const key of ['mix','macro:0','variant.B','take.A','param:C:speed','param:B:']){
 assert.equal(flowControlAllowed(key),false,key);
}
assert.ok(flowControlAllowed('fx.output.rgb','B'));
assert.equal(flowControlAllowed('fx.A.rgb','B'),false);
assert.equal(flowModulationAllowed('macro:0'),false);
assert.equal(directorOverlayControl('param:B:deform'),false);
console.log('Flow mix and single deck binding access',entries.length,'paths per deck');

// Exercise the real writer and catalog without creating a graphics context.
function freshDeck(){
 const state={...newCreation(),pTrailCount:0};
 return {state,phase:0,catalog:parameterCatalog(state)};
}
const A=freshDeck(),B=freshDeck();
const config={macros:[{value:0,routes:[]}]};
const engine=Object.assign(Object.create(PlaygroundEngine.prototype),{config,decks:{A,B},refresh(){},notify(){}});
const route=(path,min=0,max=1)=>({deck:'A',path,min,max});
// Every destination, including colors reached through macros, must modify its
// own address in a temporary frame without mutating the authored scene.
const reference=structuredClone(source),deck={state:source,catalog};
for(const key of ['finishPaletteColors.0','lights.0.type','perfectLoop','keepMotionSpeed','thinShellMode','environment']){
 assert.ok(catalog.some(p=>p.path===key),key);
}
for(const p of catalog){
 const to='#9988ff';
 config.macros[0].routes=[{...route(p.path,p.min,p.max),from:'#999999',to}];
 const start=readParameter(source,p.path);
 const high=p.kind==='color'?to:p.kind==='enum'?p.values.at(-1):p.kind==='boolean'?true:p.max;
 const next=engine.modulatedDeck('A',deck,{'macro:0':start===high?0:1});
 const after=readParameter(next,p.path);
 assert.notEqual(after,undefined,p.path);
 assert.notEqual(after,start,p.path);
}
assert.deepEqual(source,reference);
console.log('Temporary macro writes verified',catalog.length,'destinations');

// LFOs and sequence steps address the same numeric controls and must not
// mutate nested state or borrow values from the opposite deck.
const numeric=catalog.filter(e=>e.kind==='number');
for(const {path} of numeric){
 const key='param:A:'+path;
 assert.ok(numericTarget(key)&&flowModulationAllowed(key),key);
 const original=readParameter(source,path);
 assert.ok([1,-1].some(amount=>{
  const next=engine.modulatedDeck('A',deck,{[key]:amount});
  const changed=readParameter(next,path);
  return Number.isFinite(changed)&&changed!==original;
 }),key);
 assert.equal(engine.modulatedDeck('B',deck,{[key]:1}),source,key);
}
assert.deepEqual(source,reference);
const locked={state:{...source,controlLocks:['twist']},catalog};
assert.equal(engine.modulatedDeck('A',locked,{'param:A:twist':.5}),locked.state);
for(const path of ['param:A:__proto__','param:A:pVeilMorph','param:X:twist','param:A:ultra.x'])assert.ok(!numericTarget(path),path);
const linked=normalizePlayground({
 modulations:[{source:'sine',target:'param:A:twist',depth:.45,rate:1},{source:'sine',target:'param:B:twist',depth:.45,rate:1}],
 sequence:{enabled:true,target:'param:A:roughness',depth:.7,steps:[true]}
});
linked.flow.enabled=true;linked.flow.singleDeck='A';linked.lfos.sine={rate:1,depth:1,enabled:true};
const performer=Object.assign(Object.create(PlaygroundEngine.prototype),{config:linked,flow:{single:true},lfoTurns:{sine:.25,triangle:.25},beats:0,clock:0});
const solo=performer.modulations(0);
assert.ok(solo['param:A:twist']&&solo['param:A:roughness']);
assert.ok(!solo['param:B:twist']);
performer.flow.single=false;
assert.ok(performer.modulations(0)['param:B:twist']);
assert.equal(normalizePlayground(linked).sequence.target,'param:A:roughness');
console.log('Direct LFO and sequence modulation',numeric.length,'numeric targets, locks and A/B isolation');

const sensor='ultra.config.physics.sensor_gain',gravity='ultra.config.settings.gravity_force';
config.macros[0].routes=[route(sensor,0,10),route(gravity,-2,2),route('lights.0.orbit.amplitude',0,40),
 {...route('palette.0'),from:'#000000',to:'#ffffff'}];
const original=structuredClone(A.state);
const frame=engine.modulatedDeck('A',A,{'macro:0':.75});
assert.equal(readParameter(frame,sensor),7.5);
assert.equal(readParameter(frame,gravity),1);
assert.equal(frame.lights[0].orbit.amplitude,30);
assert.equal(frame.palette[0],'#bfbfbf');
assert.deepEqual(A.state,original);
assert.equal(config.ultraBanks,undefined);
assert.ok(engine.setParameter('A',sensor,5));
assert.equal(config.ultraBanks.A,A.state.ultra);
assert.equal(config.ultraBanks.A.config.physics.sensor_gain,5);
assert.equal(config.ultraBanks.B,undefined);
assert.equal(B.state.ultra,undefined);
engine.macro(0,.35);
assert.equal(config.ultraBanks.A,A.state.ultra);
assert.equal(config.ultraBanks.A.config.physics.sensor_gain,3.5);
assert.equal(engine.modulatedDeck('A',A,{'macro:0':.15}).ultra.config.physics.sensor_gain,5);
assert.equal(config.ultraBanks.A.config.physics.sensor_gain,3.5);
const hasLength=()=>A.catalog.some(e=>e.path==='ultra.length');
assert.equal(hasLength(),false);
config.macros[0].routes=[route('filLength'),route('ultra.length',0,40)];
engine.macro(0,.5);
assert.ok(hasLength());
assert.equal(A.state.ultra.length,20);
const before=A.catalog;
engine.macro(0,.8);
assert.equal(A.catalog,before);
assert.ok(engine.setParameter('A','filLength',0));
assert.equal(hasLength(),false);
console.log('Nested modulation, per-deck persistence and fibre routing passed');

const oldBindings={
 'param:A:pFilm':{input:{kind:'key',code:'KeyR'},mode:'hold'},
 'param:B:light2Power':{input:{kind:'axis',index:0},invert:true},
 'param:A:pLargeSize':{input:{kind:'cc',index:1},range:[40,10]},
 'param:B:pLinkNodeSize':{input:{kind:'cc',index:2}}
};
const legacy=normalizePlayground({
 decks:{A:{state:{pSize:2}},B:{state:{pSize:4}}},
 mappingPreset:'old',mappingProfiles:[{id:'old',name:'Old',bindings:oldBindings}],bindings:oldBindings,
 macros:[{routes:[route('pFilm'),route('pLargeSize',40,10),{deck:'B',path:'light2Color'}]}]
});
const canonical=structuredClone(legacy.bindings);
assert.equal(canonical['param:A:thinFilm'].mode,'hold');
assert.equal(canonical['param:B:lights.1.power'].invert,true);
assert.deepEqual(canonical['param:A:pSizeRatio'].range,[20,5]);
assert.deepEqual(canonical['param:B:pNodeRatio'].range,[0,64]);
assert.deepEqual(legacy.macros[0].routes.map(r=>r.path),['thinFilm','pSizeRatio','lights.1.color']);
assert.deepEqual(legacy.mappingProfiles[0].bindings,canonical);
assert.ok(selectMapping(legacy,'old'));
assert.deepEqual(legacy.bindings,canonical);
const imported=importMapping(legacy,{prismaMapping:1,name:'Import',bindings:oldBindings});
assert.deepEqual(imported.bindings,canonical);
assert.deepEqual(exportMapping(legacy).bindings,canonical);
assert.deepEqual(normalizePlayground(legacy).bindings,canonical);
console.log('Legacy profiles, active mappings, macros and imports retained');

if(process.argv.includes('--browser')){
 const {chromium}=await import('playwright');
 const root=path.resolve(process.env.PRISMA_STUDIO_ROOT||fileURLToPath(new URL('../',import.meta.url)));
 const origin='http://127.0.0.1:8418/';
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const page=await b.newPage({viewport:{width:1510,height:945},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
  await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.origin+'/'!==origin)return r.abort();
   const file=path.resolve(root,decodeURIComponent(url.pathname.slice(1))||'index.html');
   return file.startsWith(root+path.sep)?r.fulfill({path:file}).catch(()=>r.fulfill({status:404})):r.abort();
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.prismaReady);
  await page.locator('#playground-open').click();
  await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B,null,{timeout:75000});
  const manualSpeed=await page.evaluate(()=>{
   const p=prismaPlayground;
   const initial=p.engine.decks.A.state.speed;
   p.setControl('flow.enabled',1);p.setControl('flow.paused',1);
   p.setControl('param:A:speed',.2);p.setControl('param:B:speed',.8);
   p.setControl('param:B:ultra.config.physics.sensor_gain',.6);
   p.openMapping('param:B:speed');
   return initial;
  });
  const read=()=>page.evaluate(()=>{
   const {A,B}=prismaPlayground.engine.decks;
   return [A.state.speed,B.state.speed,B.state.ultra?.config?.physics?.sensor_gain].map(x=>Number(x?.toFixed(3)));
  });
  assert.deepEqual(await read(),[.6,1.65,6]);
  const dialog=page.locator('dialog.pg-mapping-dialog');
  assert.equal(await dialog.locator('select[aria-label=Controllo]').inputValue(),'param:B:speed');
  await dialog.getByRole('button',{name:'Impara assegnazione'}).click();
  await page.keyboard.press('KeyJ');
  await dialog.getByRole('button',{name:'Chiudi'}).click();
  await page.keyboard.press('KeyJ');
  assert.deepEqual(await read(),[.6,.25,6]);
  await page.evaluate(()=>{
   const p=prismaPlayground;
   p.engine.pending.B=true;
   try{p.setControl('param:B:speed',1);}finally{p.engine.pending.B=false;}
   p.setControl('flow.mode',1);
   p.setControl('flow.paused',1);
   p.setControl('param:A:speed',.4);
  });
  await page.keyboard.press('KeyJ');
  assert.deepEqual(await read(),[.95,.25,6]);
  assert.equal(await page.evaluate(()=>prismaPlayground.getSnapshot().bindings['param:B:speed'].input.code),'KeyJ');
  await page.evaluate(()=>{
   const {bindings}=prismaPlayground.engine.config;
   bindings['param:A:speed']={input:{kind:'key',code:'KeyK'},mode:'hold'};
  });
  await page.keyboard.down('KeyK');
  assert.equal((await read())[0],2);
  await page.evaluate(()=>prismaPlayground.setControl('flow.enabled',0));
  await page.keyboard.up('KeyK');
  assert.equal((await read())[0],manualSpeed);
  assert.equal(await page.evaluate(()=>prismaPlayground.engine.config.ultraBanks?.B),undefined);
  await page.evaluate(()=>prismaPlayground.close());
  assert.deepEqual(errors,[]);
  console.log('Chrome: A/B, simulation, controller assignment, loading guard, solo isolation, manual restore and held key release passed');
 }finally{await b.close();}
}
