import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newCreation} from '../creative-model.js';
import {defaultPlayground,normalizePlayground} from '../playground-model.js';
import {PlaygroundInputs} from '../playground-inputs.js';
import {sequenceControl,mappedSequenceControl,sequenceUnit,setSequenceUnit} from '../playground-signals.js';
import {FACTORY_MAP,exportMapping,importMapping,installRhythmShortcuts,renameMapping,saveMappingAs,selectMapping,unlistMapping} from '../playground-mapping.js';

const fresh=()=>defaultPlayground({state:newCreation(),name:'Prova',phase:0,ratio:1});
const source=fresh(), factory=structuredClone(source.bindings);
assert.equal(Object.keys(factory).length,43);
assert.equal(factory['flow.steer'].input.code,'ArrowUp');
assert.equal(factory['cue.generate'].input.code,'KeyO');
assert.equal(factory['cue.load'].input.code,'BracketRight');
assert.equal(new Set(Object.values(factory).map(b=>JSON.stringify(b.input))).size,Object.keys(factory).length);
assert.equal(factory['flow.cameraMode'].input.code,'KeyG');
const rhythmKeys=['sequence.1.muted','sequence.2.muted','sequence.3.muted','sequence.division','sequence.depth','cue.generate','cue.load'];
const previous={...source,bindings:Object.fromEntries(Object.entries(factory).filter(([key])=>!rhythmKeys.includes(key)))};
assert.deepEqual(normalizePlayground(previous).bindings,factory);
assert.equal(source.modulations.length,2);
assert.equal(source.lfos.sine.enabled,false);
const original=structuredClone(source);
delete original.mappingProfiles;delete original.mappingPreset;
original.bindings=Object.fromEntries(['take.A','take.B','blackout'].map(k=>[k,factory[k]]));
assert.deepEqual(normalizePlayground(original).bindings,factory);
original.bindings={};
assert.deepEqual(normalizePlayground(original).bindings,{});
original.bindings.master={input:{kind:'key',code:'KeyI'},mode:'hold',pickup:false};
const custom=normalizePlayground(original);
assert.equal(Object.keys(custom.bindings).length,1);
assert.equal(custom.mappingProfiles[0].bindings.master.input.code,'KeyI');
assert.equal(installRhythmShortcuts(custom),11);
assert.equal(custom.bindings.master.input.code,'KeyI');
assert.equal(custom.bindings['sequence.depth'],undefined);
assert.equal(custom.bindings['sequence.3.muted'].input.code,'KeyL');
const name='Live · prova',saved=saveMappingAs(source,name);
assert.equal(saved.name,name);
const transferable=exportMapping(source);
assert.deepEqual(Object.keys(transferable).sort(),['bindings','name','prismaMapping']);
const destination=fresh(),before=JSON.stringify(destination.decks);
importMapping(destination,JSON.parse(JSON.stringify(transferable)));
assert.equal(JSON.stringify(destination.decks),before);
assert.deepEqual(normalizePlayground(destination).bindings,destination.bindings);
assert.equal(renameMapping(destination,name).name,name);assert.equal(renameMapping(destination,'Tour').name,'Tour');
const prior=structuredClone(destination.bindings);
assert(unlistMapping(destination));assert.deepEqual(destination.bindings,prior);assert.equal(destination.mappingProfiles.length,0);
assert.equal(normalizePlayground(destination).mappingProfiles.length,0);
assert.throws(()=>importMapping(destination,{prismaMapping:1,bindings:JSON.parse('{"__proto__":{}}')}));
assert.deepEqual(selectMapping(destination,FACTORY_MAP),true);
{
 // Exercise the same input dispatch as key, MIDI and wheel events without
 // attaching listeners, requesting hardware or starting a graphics context.
 globalThis.document={hidden:false};
 try{
  const config=fresh(),keyboard={kind:'key',code:'KeyI'},wheel={kind:'pointer',control:'wheel'};
  const inputs=Object.assign(Object.create(PlaygroundInputs.prototype),{
   config,previous:new Map(),picked:new Set(),held:new Map(),pressedKeys:new Set(),
   targets:key=>{
    if(key==='mix')return {kind:'value',get:()=>config.mix,set:v=>config.mix=v};
    const {track,field}=mappedSequenceControl(config.sequence,key);
    return {kind:'value',get:()=>sequenceUnit(track,field),set:v=>setSequenceUnit(track,field,v),steps:field==='division'?4:undefined};
   }
  });
  const switches=['sequence'];
  for(let track=0;track<3;track++){
   switches.push(sequenceControl(track,'muted'));
   for(let i=0;i<16;i++)switches.push(sequenceControl(track,i));
  }
  for(const key of switches){
   const target=inputs.targets(key);
   config.bindings={[key]:{input:keyboard,mode:'step'}};
   target.set(0);
   inputs.receive(keyboard,1);inputs.receive(keyboard,0);
   assert.equal(target.get(),1,key);
   inputs.receive(keyboard,1);inputs.receive(keyboard,0);
   assert.equal(target.get(),0,key);
   config.bindings={[key]:{input:wheel}};
   inputs.receive(wheel,.02);assert.equal(target.get(),1,key);
   inputs.receive(wheel,-.02);assert.equal(target.get(),0,key);
  }
  config.bindings={'sequence.division':{input:keyboard,mode:'step'}};
  for(const division of [8,1,2,4]){
   inputs.receive(keyboard,1);inputs.receive(keyboard,0);
   assert.equal(config.sequence.division,division);
  }
  config.bindings={mix:{input:keyboard,mode:'hold'}};
  config.mix=.37;inputs.receive(keyboard,1);
  assert.equal(config.mix,1);assert.equal(inputs.snapshot(structuredClone(config)).mix,.37);
  inputs.manual('mix');config.mix=.64;inputs.receive(keyboard,0);inputs.release();
  assert.equal(config.mix,.64);assert.equal(inputs.held.size,0);
 }finally{delete globalThis.document;}
}
console.log('PASS unique factory inputs, old defaults migrate, custom keys survive rhythm setup, mapping-only JSON round trip');

if(process.argv.includes('--ui')){
 const {chromium}=await import('playwright');
 const {startRegiaServer}=await import('../pc/server.mjs'); const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
 const server=await startCreativeServer(0,{});let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
  const page=await browser.newPage({viewport:{width:1360,height:840}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000);
  await page.goto(server.url);await page.waitForFunction(()=>window.prismaReady,null,{timeout:120000});
  await page.getByRole('button',{name:'Playground',exact:true}).click();
  await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B,null,{timeout:120000});
  const map=page.getByRole('dialog',{name:'Mappature'}),show=()=>page.getByRole('button',{name:'Mappature',exact:true}).click();
  const profiles=map.getByLabel('Mappatura attiva'),tools=map.getByText('Salva o trasferisci una mappatura',{exact:true});
  const snapshot=()=>page.evaluate(()=>prismaPlayground.getSnapshot());
  await show();await tools.click();
  await map.getByLabel('Nome della mappatura').fill(name);
  await map.getByRole('button',{name:'Salva con nome'}).click();
  await map.locator('[data-binding-target="master"]').click();
  await map.getByLabel('Tasti e pulsanti').selectOption('hold');
  await map.getByRole('button',{name:'Impara assegnazione'}).click();await page.keyboard.press('KeyQ');
  const revised=await snapshot();
  assert.equal(revised.bindings.master.mode,'hold');assert.equal(revised.bindings.master.input.code,'KeyQ');
  assert.equal(revised.bindings['lfo.1.enabled'],undefined);
  await map.getByRole('button',{name:'Chiudi',exact:true}).click();
  await page.evaluate(()=>prismaPlayground.setControl('master',.31));
  await page.keyboard.down('KeyQ');
  assert.equal(await page.evaluate(()=>prismaPlayground.engine.config.master),1);
  assert.equal((await snapshot()).master,.31);
  await page.keyboard.up('KeyQ');
  assert.equal(await page.evaluate(()=>prismaPlayground.engine.config.master),.31);
  await show();await tools.click();
  const download=page.waitForEvent('download');await map.getByRole('button',{name:'Esporta mappatura'}).click();
  const file=await download;assert(file.suggestedFilename().endsWith('.prisma-map.json'));
  const json=JSON.parse(await readFile(await file.path(),'utf8'));assert.deepEqual(Object.keys(json).sort(),['bindings','name','prismaMapping']);
  await profiles.selectOption('performance');assert.equal((await snapshot()).bindings.master.input.control,'wheel');
  await tools.click();await map.getByLabel('File di mappatura').setInputFiles({name:file.suggestedFilename(),mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))});
  await page.waitForFunction(()=>prismaPlayground.engine.config.bindings.master.input.code==='KeyQ');
  await map.getByRole('button',{name:'Chiudi',exact:true}).click();
  await page.evaluate(()=>prismaPlayground.close());await page.evaluate(()=>prismaPlayground.open());
  const restored=await snapshot();assert.equal(restored.bindings.master.input.code,'KeyQ');assert.equal(restored.mappingProfiles.length,2);
  assert.equal(restored.mappingProfiles[1].name,name+' (2)');assert.deepEqual(errors,[]);
  await show();await tools.click();await map.getByLabel('Nome della mappatura').fill('Tour');await map.getByRole('button',{name:'Rinomina'}).click();
  await tools.click();await map.getByRole('button',{name:'Rimuovi dalla lista'}).click();
  const removed=await snapshot();assert.equal(removed.mappingProfiles.length,1);assert.equal(removed.mappingPreset,'');assert.equal(removed.bindings.master.input.code,'KeyQ');
  console.log('PASS Chrome normal buttons: save named map, rebind a used key, held key restores baseline, export physical JSON, restore factory, import and reopen');
 }finally{
  await browser?.close();server.server.closeAllConnections();await new Promise(r=>server.server.close(r));
 }
}
