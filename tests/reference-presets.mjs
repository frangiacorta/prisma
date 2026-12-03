import assert from 'node:assert/strict';
import {readFile, readdir, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {REFERENCE_PRESETS} from '../reference-presets.js';
import {PRESET_FAMILIES} from '../preset-families.js';
import {readPreset} from '../preset-files.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const family=new Set(PRESET_FAMILIES.map(([key])=>key));
const presets=new Map();
for(const entry of REFERENCE_PRESETS){
 assert(!presets.has(entry.file),entry.file);
 assert(family.has(entry.family),entry.family);
 const project=readPreset(await readFile(path.join(root,entry.file),'utf8'));
 const image=await stat(path.join(root,entry.image));
 assert(image.isFile()&&image.size>200,entry.image);
 presets.set(entry.file,project);
}
const files=await readdir(path.join(root,'previews'));
assert.deepEqual([...presets.keys()].sort(),files.filter(file=>file.endsWith('.prisma.json')).map(file=>'previews/'+file).sort());
console.log(`${presets.size} reconstructions have valid editable projects and thumbnails`);

if(process.argv.includes('--ui')){
 const {chromium}=await import('playwright');
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const origin='http://localhost:8378/';
  await page.route(origin+'**',async route=>{
   const url=new URL(route.request().url()),file=url.pathname.slice(1)||'index.html';
   if(file.startsWith('api/'))return route.fulfill({status:404});
   // Allow resize and layout work while an editable recipe is in flight.
   if(file==='previews/reticolo-granelli.prisma.json')await new Promise(r=>setTimeout(r,1400));
   try{await route.fulfill({path:path.join(root,file)});}catch{await route.fulfill({status:404});}
  });
  await page.goto(origin);
  await page.waitForFunction(()=>window.prismaReady,null,{timeout:45000});
  await page.locator('#tabs [data-tab="library"]').click();
  const filter=page.getByRole('combobox',{name:'Mostra',exact:true});
  const search=page.getByRole('searchbox',{name:'Cerca preset o esempio',exact:true});
  await filter.selectOption('reference');
  assert.equal(await page.locator('#controls .preset:visible').count(),REFERENCE_PRESETS.length);
  const familyFilter=page.getByRole('combobox',{name:'Famiglia delle scene'});
  await familyFilter.selectOption('fibres');
  assert.equal(await page.locator('#controls .preset:visible').count(),REFERENCE_PRESETS.filter(r=>r.family==='fibres').length);
  await familyFilter.selectOption('');
  await search.fill('reticolo granelli');
  const card=page.getByRole('button',{name:'Carica Reticolo di fibre sui granelli',exact:true});
  assert.equal(await page.locator('#controls .preset:visible').count(),1);
  await card.locator('img').evaluate(img=>img.decode());
  await card.click();
  await page.setViewportSize({width:1390,height:900});
  const recipe=presets.get('previews/reticolo-granelli.prisma.json');
  await page.waitForFunction(name=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.name===name,recipe.name);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')));
  assert.equal(saved.state.grainSource,recipe.state.grainSource);
  assert.equal(saved.ratio,recipe.ratio);
  assert.deepEqual(errors,[]);
  console.log('Preset library filter, family, lazy poster and editable particle recipe exercised in Chrome');
 }finally{await browser.close();}
}
