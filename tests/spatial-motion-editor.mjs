import assert from 'node:assert/strict';
import path from 'node:path';import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {SPATIAL_META} from '../spatial-field.js';
import {parameterUnits} from '../parameter-units.js';
import {flowScene} from '../playground-flow.js';
import {normalizeFlow} from '../flow-model.js';
import {defaultPlayground,normalizePlayground,parameterCatalog} from '../playground-model.js';
import {routeCatalog} from '../parameter-routing.js';
import {sampleFrame} from '../solid-renderer.js';
import {presetDocument,readPreset} from '../preset-files.js';

const keys=['fieldShift','fieldTwist'],old=normalizeCreation({name:'Versione precedente'}),s=newCreation();
for(const key of keys){
 assert.equal(old[key],0);assert.equal(s[key],0);
 const units=parameterUnits(key,SPATIAL_META[key]);assert.ok(units.bipolar);assert.equal(units.toFraction(0),.5);
 assert.ok(routeCatalog(s).some(e=>e.path===key));assert.ok(parameterCatalog(s).some(e=>e.path===key));
}
assert.equal(parameterUnits('fieldShift',SPATIAL_META.fieldShift).inputNumber(-.75),-75);
const rates={},media=new Set(),gestures=new Set();
for(const mood of ['calm','organic','electric','atmosphere']){
 let enabled=0,sum=0;
 for(let step=0;step<40;step++){
  const {state,score}=flowScene(normalizeFlow({mood,step,seed:14708,intensity:.78,variety:.93}));
  const key=keys.find(k=>state.motions[k]?.enabled);if(!key)continue;
  enabled++;media.add(score.recipe.medium);gestures.add(key+':'+state.motions[key].mode);
  const values=Array.from({length:13},(_,i)=>sampleFrame(state,Math.PI*i/6)[key]);
  assert.ok(Math.max(...values)-Math.min(...values)>.02);
  assert.ok(Math.abs(values[0]-values.at(-1))<1e-8);
  sum+=Math.abs(state[key])/(key==='fieldTwist'?180:1);
 }
 assert.ok(enabled>12);rates[mood]={enabled,meanBase:sum/enabled};
}
assert.equal(media.size,3);assert.ok(gestures.size>=3);
const live=defaultPlayground({name:'Prova campo',state:s,phase:0,ratio:1});
live.macros[0]={name:'Spinta',value:.25,routes:['A','B'].map(deck=>({deck,path:'fieldShift',min:-1,max:1}))};
const testScene={...s,fieldShift:-.5,fieldTwist:-68,playground:live};
const doc=presetDocument({name:'Torsione locale',state:testScene}),saved=readPreset(JSON.stringify(doc));
assert.equal(saved.state.fieldShift,-.5);assert.equal(saved.state.fieldTwist,-68);
assert.deepEqual(normalizePlayground(saved.state.playground).macros[0].routes.map(r=>r.path),['fieldShift','fieldShift']);
console.log('Flow',JSON.stringify({rates,media:[...media],gestures:[...gestures]}));
const root=process.argv[2]||fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({serviceWorkers:'block'}),u='http://localhost:8418/',errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
 await p.route(u+'**',r=>r.fulfill({path:path.join(root,decodeURIComponent(new URL(r.request().url()).pathname.slice(1))||'index.html')}).catch(()=>r.fulfill({status:404})));
 await p.goto(u);await p.waitForFunction(()=>window.prismaReady);await p.locator('#tabs [data-tab="shape"]').click();
 const area=p.locator('#controls details').filter({has:p.locator('.spatial-slice')}).last(),graph=area.locator('canvas');
 if(!await graph.isVisible())await area.locator(':scope > summary').click();
 const input=k=>area.locator('[data-number="'+k+'"]');
 assert.equal(await input('fieldAngle').isVisible(),false);
 async function edit(key,value){await input(key).fill(String(value));await input(key).press('Tab');}
 await edit('fieldShift',-70);await input('fieldAngle').waitFor({state:'visible'});
 const map=()=>graph.evaluate(c=>c.toDataURL());const first=await map();
 await edit('fieldTilt',72);await edit('fieldTwist',93);
 await p.waitForFunction(src=>document.querySelector('.spatial-slice canvas').toDataURL()!==src,first);
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.fieldTwist===93);
 await p.reload();await p.waitForFunction(()=>window.prismaReady);if(!await graph.isVisible())await area.locator(':scope > summary').click();
 assert.equal(await input('fieldShift').inputValue(),'-70');assert.equal(await input('fieldTwist').inputValue(),'93');
 await p.locator('#tabs [data-tab="motion"]').click();
 for(const key of keys)assert.equal(await p.locator('#add-animation optgroup[label="Campo spaziale"] option[value="motions.'+key+'"]').count(),1);
 await p.locator('#project-file').setInputFiles({name:'field.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.fieldTwist===-68);
 assert.deepEqual(errors,[]);console.log('Chrome: assi, mappa deformata, controlli, ricarica, import, Timeline verificati.');
}finally{await browser.close();}
