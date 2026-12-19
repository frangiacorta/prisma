import assert from 'node:assert/strict';
import {mkdir, readFile, readdir, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {CREATION_GROUPS,REFERENCE_FAMILIES,REFERENCE_PRESETS} from '../reference-presets.js';
import {readPreset} from '../preset-files.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const family=new Set(REFERENCE_FAMILIES.map(([key])=>key));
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
// These two comparison downloads are complete live performances. They
// cannot be applied as a single reference to a deck. Verify both imports.
const performances=['due-ritmi-flusso','due-ritmi-profilo'].map(slug=>'previews/'+slug+'.prisma.json');
for(const file of performances){
 const live=readPreset(await readFile(path.join(root,file),'utf8'));
 assert.equal(live.openIn,'playground',file);
 assert.equal(Object.keys(live.state.playground.decks).length,2,file);
}
assert.deepEqual([...presets.keys(),...performances].sort(),files.filter(file=>file.endsWith('.prisma.json')).map(file=>'previews/'+file).sort());
const latestFiles=CREATION_GROUPS[0][2].map(entry=>entry.file);
assert.deepEqual(CREATION_GROUPS.flatMap(([, ,entries])=>entries.map(entry=>entry.file)).sort(),[...presets.keys()].sort());
console.log(`${presets.size} reconstructions have valid editable projects and thumbnails`);

if(process.argv.includes('--ui')){
 const {chromium}=await import('playwright');
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const screenshotDir=process.env.PRISMA_QA_SHOTS;
 if(screenshotDir)await mkdir(screenshotDir,{recursive:true});
 const catalogFiles=[...presets.keys()].sort();
 const catalogCards=root=>root.locator('button[data-recipe-file]:visible');
 async function checkCatalog(container){
  const files=await catalogCards(container).evaluateAll(cards=>cards.map(b=>b.dataset.recipeFile));
  assert.deepEqual(files.slice(0,latestFiles.length),latestFiles,'Latest creations appear first');
  assert.deepEqual(files.sort(),catalogFiles,'Every editable reference appears exactly once');
 }
 async function current(page,name){
  await page.waitForFunction(name=>JSON.parse(localStorage.getItem('prisma-current-v2'))?.name===name,name);
  return page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')));
 }
 async function checkAdopted(page,file){
  const recipe=presets.get(file);
  const saved=await current(page,recipe.name);
  for(const key of ['engine','seed','scale','grainSource'])assert.equal(saved.state[key],recipe.state[key],file+' '+key);
  assert.equal(saved.ratio,recipe.ratio,file+' ratio');
 }
 async function verify({mobile,engine}){
  const viewport=mobile?{width:390,height:844}:{width:1366,height:900};
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  const errors=[],origin='http://localhost:8378/';
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(origin+'**',async route=>{
   const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
   if(file.startsWith('api/'))return route.fulfill({status:404});
   // Exercise the guard that allows layout changes while a recipe is loading.
   if(['previews/reticolo-granelli.prisma.json','previews/mosaico-finestre.prisma.json'].includes(file))
    await new Promise(r=>setTimeout(r,700));
   try{await route.fulfill({path:path.join(root,file)});}catch{await route.fulfill({status:404});}
  });
  try{
   await page.goto(origin+'?engine='+engine,{waitUntil:'domcontentloaded',timeout:90000});
   await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
   await page.locator('#tabs').getByRole('button',{name:'Libreria',exact:true}).click();
   const openGallery=async()=>{
    const button=page.locator('#gallery-open');
    if(await button.isVisible())return button.click();
    await page.locator('#pr-tools').click();
    await page.locator('#pr-project').getByRole('button',{name:'Apri o importa preset',exact:true}).click();
   };
   const library=page.locator('#controls');
   await checkCatalog(library);
   if(!mobile&&engine==='solid'){
    const loaded=await catalogCards(library).locator('img').evaluateAll(async images=>{
     for(const image of images)image.loading='eager';
     await Promise.all(images.map(image=>image.decode()));
     return images.filter(image=>image.naturalWidth>0&&image.naturalHeight>0).length;
    });
    assert.equal(loaded,REFERENCE_PRESETS.length,'Every catalog thumbnail decodes in Chrome');
   }
   if(screenshotDir&&engine==='solid'&&!mobile){
    await page.locator('#render-error').waitFor({state:'hidden',timeout:45000});
    await page.screenshot({path:path.join(screenshotDir,'libreria-desktop.png')});
   }
   const filter=library.getByRole('combobox',{name:'Mostra',exact:true});
   await filter.selectOption('material');
   assert(await library.locator('[data-library-category="material"] [data-library-item]:visible').count()>0,'Material ingredients stay accessible');
   assert.equal(await catalogCards(library).count(),0);
   await filter.selectOption('reference');
   const family=library.getByRole('combobox',{name:'Famiglia delle scene'});
   await family.selectOption('fibres');
   assert.equal(await catalogCards(library).count(),REFERENCE_PRESETS.filter(r=>r.family==='fibres').length);
   await family.selectOption('');
   const librarySearch=library.getByRole('searchbox',{name:'Cerca preset o esempio',exact:true});
   await librarySearch.fill('Contorni FM');
   assert(await library.locator('[data-recipe-file="previews/linee-modulate.prisma.json"]').isVisible(),'Library search recognises the moodboard title');
   await librarySearch.fill('Planet X');
   assert(await library.locator('[data-recipe-file="previews/filamenti-macro.prisma.json"]').isVisible(),'Library search includes original artwork titles');
   await librarySearch.fill('reticolo granelli');
   const card=library.getByRole('button',{name:'Carica Reticolo di fibre sui granelli',exact:true});
   assert.equal(await catalogCards(library).count(),1);
   await card.scrollIntoViewIfNeeded();
   await card.locator('img').evaluate(img=>img.decode());
   await card.click();
   await page.setViewportSize({...viewport,height:viewport.height-10});
   await checkAdopted(page,'previews/reticolo-granelli.prisma.json');

   await openGallery();
   const dialog=page.locator('#gallery-dialog'),grid=dialog.locator('#gallery-reference-grid');
   const referenceTab=dialog.locator('#gallery-tab-reference'),savedTab=dialog.locator('#gallery-tab-saved');
   assert(await referenceTab.isVisible());
   assert.match(await referenceTab.textContent(),/preset prisma/i);
   await checkCatalog(grid); // On first use the empty private store must not hide the catalog.
   if(screenshotDir&&engine==='particles'&&mobile)await page.screenshot({path:path.join(screenshotDir,'preset-telefono.png')});
   await dialog.locator('#gallery-reference-family').selectOption('filters');
   assert.equal(await catalogCards(grid).count(),REFERENCE_PRESETS.filter(r=>r.family==='filters').length);
   await dialog.locator('#gallery-reference-family').selectOption('');
   const gallerySearch=dialog.locator('#gallery-reference-search');
   await gallerySearch.fill('Contorni FM');
   assert(await grid.locator('[data-recipe-file="previews/linee-modulate.prisma.json"]').isVisible(),'Preset search recognises the moodboard title');
   await gallerySearch.fill('Planet X');
   assert(await grid.locator('[data-recipe-file="previews/filamenti-macro.prisma.json"]').isVisible(),'Preset search includes original artwork titles');
   await gallerySearch.fill('mosaico riquadri');
   const mosaicFile='previews/mosaico-finestre.prisma.json';
   const mosaic=grid.locator('[data-recipe-file="'+mosaicFile+'"]');
   await mosaic.scrollIntoViewIfNeeded();
   await mosaic.locator('img').evaluate(img=>img.decode());
   if(!mobile&&engine==='solid'){
    const pending=page.waitForResponse(response=>new URL(response.url()).pathname==='/'+mosaicFile);
    await mosaic.click();
    await savedTab.click();
    await (await pending).finished();
    await page.waitForFunction(()=>!document.querySelector('#gallery-reference-grid [aria-busy=true]'));
    assert(await dialog.isVisible(),'Switching away while a recipe loads preserves the open preset browser');
    assert.equal(await page.locator('#art-name').textContent(),presets.get('previews/reticolo-granelli.prisma.json').name);
    await referenceTab.click();
   }
   await mosaic.click();
   await checkAdopted(page,mosaicFile);
   await dialog.waitFor({state:'hidden'});
   if(mobile!==(engine==='particles')){
    assert.deepEqual(errors,[]);
    console.log('Both catalogs, live filters and editable projects verified: '+(mobile?'mobile':'desktop')+' '+engine);
    return;
   }

   // Import through the file chooser, save the scene, and confirm the private
   // entry is accessible separately while the built-in catalog still works.
   await openGallery();
   const sample={prismaProject:2,name:'Scena personale di prova',ratio:1,phase:0,state:{engine,volume:.7,scale:.64,seed:217,transparency:.1,pCount:180}};
   const chooser=page.waitForEvent('filechooser');
   await dialog.locator('#project-import').click();
   await (await chooser).setFiles({name:'progetto.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
   await current(page,sample.name);
   await page.locator('#favorite').click();
   await page.locator('#save-scene input').fill(sample.name);
   await page.locator('#save-scene [value=save]').click();
   await page.waitForFunction(()=>document.getElementById('favorite').textContent.includes('Salvato'),null,{timeout:10000});
   await openGallery();
   await savedTab.click();
   const record=dialog.locator('#gallery-grid [data-favorite-id]');
   await record.waitFor();
   assert.equal(await record.count(),1,'Loading references never added personal records');
   const favoriteName=await dialog.locator('[data-favorite-name]').inputValue();
   assert(favoriteName.startsWith(sample.name));
   await referenceTab.click();
   await dialog.locator('#gallery-reference-search').fill('');
   await checkCatalog(grid);
   assert.equal(await dialog.locator('[data-favorite-id]:visible').count(),0);
   await savedTab.click();await record.click();
   const restored=await current(page,favoriteName);
   assert.equal(restored.state.seed,sample.state.seed);
   await page.goto(origin+'?library=reference',{waitUntil:'commit',timeout:90000});
   await dialog.waitFor();
   await checkCatalog(grid);
   assert.equal(new URL(page.url()).searchParams.has('library'),false);
   assert.equal((await current(page,favoriteName)).state.scale,sample.state.scale,'Direct catalog link preserves the open project');
   await gallerySearch.fill('nessun risultato qui');
   await dialog.locator('#gallery-tab-palette').click();
   await dialog.getByRole('button',{name:'Chiudi galleria'}).click();
   await openGallery();
   assert.equal(await referenceTab.getAttribute('aria-selected'),'true','Preset opens creations despite personal entries or a previous palette visit');
   assert.equal(await gallerySearch.inputValue(),'');
   await checkCatalog(grid);
   if(!mobile)for(const file of latestFiles){
    await grid.locator('[data-recipe-file="'+file+'"]').click();
    await checkAdopted(page,file);
    await dialog.waitFor({state:'hidden'});
    await openGallery();
   }
   assert.deepEqual(errors,[]);
   console.log('Libreria, Preset and private import/save verified: '+(mobile?'mobile':'desktop')+' '+engine);
  }finally{await page.close();}
 }
 try{
  for(const engine of ['solid','particles'])for(const mobile of [false,true])await verify({mobile,engine});
 }finally{await browser.close();}
}
