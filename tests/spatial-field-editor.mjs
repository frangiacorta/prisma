import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {SPATIAL_META,SPATIAL_DEFAULTS} from '../spatial-field.js';
import {parameterUnits} from '../parameter-units.js';
import {presetDocument,readPreset} from '../preset-files.js';
import {routeCatalog,applyParameterRoutes} from '../parameter-routing.js';
import {sampleFrame} from '../solid-renderer.js';

const state=newCreation(),continuous=Object.keys(SPATIAL_META).filter(k=>k!=='fieldPattern'&&k!=='fieldSeed');
for(const key of Object.keys(SPATIAL_META))assert.equal(normalizeCreation({})[key],SPATIAL_DEFAULTS[key]);
const field=normalizeCreation({...state,fieldPattern:2,fieldTint:-.61,fieldTilt:-12.5});
field.motions.fieldX={...field.motions.fieldX,enabled:true,mode:'points',points:[
 {at:0,offset:0,shape:'linear'},{at:.5,offset:1.75,shape:'linear'}]};
field.parameterRoutes=[{source:'fieldTint',target:'fieldFiberLength',depth:.5}];
const doc=presetDocument({name:'Campo verificato',state:field});
const saved=readPreset(JSON.stringify(doc)).state;
assert.equal(saved.fieldTilt,-12.5);assert.equal(saved.fieldTint,-.61);assert.equal(saved.motions.fieldX.points.length,2);
assert.equal(sampleFrame(saved,Math.PI).fieldX,1.75);assert.equal(sampleFrame(saved,2*Math.PI).fieldX,0);
assert.ok(applyParameterRoutes(saved).fieldFiberLength>0);
const paths=routeCatalog(saved).map(e=>e.path);
for(const key of continuous)assert.ok(paths.includes(key),key);
for(const key of ['fieldFiberLength','fieldGrainSize','fieldDensity','fieldTint']){
 const u=parameterUnits(key,SPATIAL_META[key]);assert.ok(u.bipolar);assert.equal(u.inputNumber(-.61),-61);assert.equal(u.toFraction(0),.5);
}
const browser=await chromium.launch({channel:'chrome',headless:true});
const root=process.argv[2]?path.resolve(process.argv[2]):fileURLToPath(new URL('../',import.meta.url));
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000},serviceWorkers:'block'}),origin='http://localhost:8417/',errors=[];
 page.setDefaultTimeout(14000);page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
 await page.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1))||'index.html';
  return r.fulfill({path:path.join(root,file)}).catch(()=>r.fulfill({status:404}));
 });
 async function ready(){await page.waitForFunction(()=>window.prismaReady,null,{timeout:85000});}
 async function shape(){await page.locator('#tabs [data-tab="shape"]').click();}
 async function open(){
  const d=page.locator('#controls details').filter({has:page.locator('.spatial-slice')}).last();
  if(!await d.locator('.spatial-slice canvas').isVisible())await d.locator(':scope > summary').click();
  return d;
 }
 await page.goto(origin);await ready();await shape();
 await page.locator('#control-level').selectOption('simple');
 let d=await open();
 assert.equal(await d.locator('[data-param="fieldRadius"]').count(),1);
 assert.equal(await d.locator('[data-param="fieldTilt"]').isVisible(),false);
 const select=page.locator('[data-finish-select="fieldPattern"]');
 await select.selectOption('1');d=await open();
 assert.equal(await d.locator('[data-param="fieldTilt"]').count(),1);
 assert.equal(await d.locator('[data-param="fieldSeed"]').count(),0);
 await page.locator('#control-level').selectOption('expert');
 await select.selectOption('2');d=await open();
 assert.equal(await d.locator('[data-param="fieldSeed"]').count(),1);
 const input=key=>d.locator('[data-number="'+key+'"]');
 for(const [key,value] of [['fieldTint','-61'],['fieldFiberLength','78'],['fieldTilt','-12.5']]){
  await input(key).fill(value);await input(key).press('Tab');
 }
 const canvas=d.locator('canvas');await canvas.scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>document.querySelector('.spatial-slice canvas')?.getContext('2d').getImageData(15,9,1,1).data[3]===255);
 const box=await canvas.boundingBox();
 await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();
 await page.mouse.move(box.x+box.width*.59,box.y+box.height*.68,{steps:4});await page.mouse.up();
 await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('prisma-current-v2')||'{}').state;return s?.fieldTint===-.61&&s?.fieldX>.1&&s?.fieldY<-.1;});
 const values=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
 await page.reload();await ready();d=await open();
 assert.equal(Number(await input('fieldX').inputValue()),values.fieldX);
 assert.equal(Number(await input('fieldY').inputValue()),values.fieldY);
 assert.equal(Number(await input('fieldTilt').inputValue()),-12.5);
 await page.locator('#tabs [data-tab="motion"]').click();
 const group=page.locator('#add-animation optgroup[label="Campo spaziale"] option');
 assert.equal(await group.count(),continuous.length);
 await page.locator('#project-file').setInputFiles({name:'campo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')||'{}').state?.motions?.fieldX?.points?.length===2);
 await shape();d=await open();assert.equal(Number(await input('fieldTint').inputValue()),-61);
 if(process.env.PRISMA_FIELD_SCREENSHOT){
  await page.goto(origin+'?preset=previews/campo-spaziale.prisma.json');await ready();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')||'{}').state?.pVolumeContinuity>0);
  await shape();d=await open();
  await page.waitForFunction(()=>document.querySelector('#render-error')?.hidden,null,{timeout:85000});
  await d.evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:process.env.PRISMA_FIELD_SCREENSHOT});
 }
 assert.deepEqual(errors,[]);
 console.log('Campo spaziale: tre profili, trascinamento XY, coordinate, segno, '+continuous.length+' tracce, instradamento, preset, salvataggio e ricarica verificati in Chrome.');
}finally{await browser.close();}
