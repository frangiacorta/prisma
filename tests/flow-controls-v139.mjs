import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const {normalizePlayground}=await import(pathToFileURL(path.join(source,'playground-model.js')));
const {factoryBindings}=await import(pathToFileURL(path.join(source,'playground-mapping.js')));
const oldBindings=factoryBindings();
delete oldBindings['flow.cameraMode'];
assert.equal(normalizePlayground({}).flow.cameraMode,'auto');
assert.equal(normalizePlayground({flow:{cameraMode:'invalid'}}).flow.cameraMode,'auto');
assert.equal(normalizePlayground({flow:{cameraMode:'forward'}}).flow.cameraMode,'forward');
assert.equal(normalizePlayground({mappingPreset:'performance',bindings:oldBindings}).bindings['flow.cameraMode'].input.code,'KeyG');
oldBindings.blackout.input.code='KeyG';
assert.equal(normalizePlayground({mappingPreset:'performance',bindings:oldBindings}).bindings['flow.cameraMode'],undefined);
assert.equal(normalizePlayground({mappingPreset:'',bindings:oldBindings}).bindings['flow.cameraMode'],undefined);

const hosted=process.argv.slice(2).find(arg=>arg.startsWith('http')),base=hosted||'http://localhost:8418/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 if(!hosted)await page.route(base+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:path.join(source,file)}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(base+'?v=139&playground=forward',{waitUntil:'domcontentloaded'});
 const snapshot=()=>page.evaluate(()=>prismaPlayground.getSnapshot());
 const waitMode=mode=>page.waitForFunction(mode=>prismaPlayground.getSnapshot?.()?.flow?.cameraMode===mode,mode,{timeout:120000});
 await waitMode('forward');
 const camera=page.getByRole('combobox',{name:'Camera',exact:true});
 assert.equal(await camera.inputValue(),'forward');
 await camera.selectOption('auto');await waitMode('auto');
 await page.locator('.pg-stage').click();
 await page.keyboard.press('g');await waitMode('forward');
 await page.getByRole('combobox',{name:'Mood',exact:true}).selectOption('calm');
 assert.equal((await snapshot()).flow.mood,'calm');
 assert.equal((await snapshot()).flow.cameraMode,'forward');
 await page.getByRole('button',{name:'Mappature',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Mappature'});await dialog.waitFor();
 await dialog.locator('[data-binding-target="flow.cameraMode"]').click();
 await dialog.getByRole('button',{name:'Impara assegnazione'}).click();await page.keyboard.press('KeyO');
 await dialog.getByRole('button',{name:'Chiudi',exact:true}).click();
 const saved=normalizePlayground(JSON.parse(JSON.stringify(await snapshot())));
 assert.equal(saved.flow.cameraMode,'forward');assert.equal(saved.bindings['flow.cameraMode'].input.code,'KeyO');
 await page.getByRole('button',{name:'Pausa viaggio',exact:true}).click();
 const stopped=await page.evaluate(()=>prismaPlayground.getStatus().flow.distance);
 await page.waitForTimeout(300);
 assert.equal(await page.evaluate(()=>prismaPlayground.getStatus().flow.distance),stopped);
 await page.getByRole('button',{name:'Riprendi viaggio',exact:true}).click();
 await page.waitForFunction(d=>prismaPlayground.getStatus().flow.distance>d,stopped);
 if(process.argv.includes('--live')){
  await page.getByRole('combobox',{name:'Mood',exact:true}).selectOption('electric');
  await page.evaluate(()=>prismaPlayground.setControl('flow.speed',1));
  const first=await page.evaluate(()=>prismaPlayground.getStatus().flow);
  const cycles=[];
  for(let n=1;n<=3;n++){
   await page.waitForFunction(c=>prismaPlayground.getStatus().flow.cycles>=c,first.cycles+n,{timeout:120000});
   const sample=await page.evaluate(()=>{
    const e=prismaPlayground.engine,deck=e.decks[e.config.mix<.5?'A':'B'];
    return {scene:deck.name,frames:deck.frames,distance:e.flow.status().distance,error:e.flow.error||e.lastRenderError};
   });
   assert(!sample.error);assert(sample.frames>0);assert(sample.distance>(cycles.at(-1)?.distance??first.distance));
   cycles.push(sample);
  }
  assert(new Set(cycles.map(row=>row.scene)).size>=2);
  console.log('Live transitions in Chrome:',cycles);
 }
 await page.locator('[data-pg-mode=manual]').click();
 assert.equal((await snapshot()).flow.enabled,false);
 assert.deepEqual(errors,[]);
 console.log('Verified direct link, camera menu, live keyboard mapping, saved Flow settings and manual takeover.');
}finally{await browser.close();}
