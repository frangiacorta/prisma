import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url);
const origin='http://localhost:8378/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  if(file==='inspection.html')return route.fulfill({body:'<!doctype html>'});
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin+'inspection.html');
 const results=await page.evaluate(async()=>{
  const {composePanel,animationMarkup}=await import('./workflow-panels.js');
  const {buildPanel}=await import('./panels.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const {particleCreation}=await import('./particle-model.js');
  const {forcePanel}=await import('./particle-forces.js');
  const section=(name,body)=>'<details><summary>'+name+'</summary>'+body+'</details>';
  const template=document.createElement('template');
  const h={section,details:section,icon:()=>'',
   slider:key=>'<div class="param"><div class="param-line"><label>'+key+'</label></div><input data-param="'+key+'"></div>',
   check:(key,label)=>'<label class="check"><input data-check="'+key+'">'+label+'</label>',
   colorField:(key,label)=>'<label class="color-field"><input data-color="'+key+'">'+label+'</label>'
  };
  const names=['reticolo-giunzioni','membrana-ricircolo'];
  const projects=await Promise.all(names.map(async name=>[name,normalizeCreation((await(await fetch('./previews/'+name+'.prisma.json')).json()).state)]));
  projects.push(['base',newCreation()],['particles',particleCreation(newCreation())],['tessuto',{...particleCreation(newCreation()),pLiving:2}],['legacy veil',{...particleCreation(newCreation()),pLiving:4}]);
  return projects.map(([project,state])=>{
   const helpers={...h,forcePanel:()=>forcePanel(state,null)};
   const raw=id=>buildPanel(id,state,helpers,state.lights[0]?.id);
   const fields=new Set(),duplicates=[],paths={},headings={},badIds=[],ids=new Set();
   let negativeEditor=false,botanicalEditors=false;
   for(const tab of ['shape','material','color','light','background','photo','motion','fields']){
    template.innerHTML=composePanel(tab,raw,state);const root=template.content;
    headings[tab]=Array.from(root.children).filter(el=>el.tagName==='DETAILS').map(el=>el.firstElementChild.textContent);
    ids.clear();
    for(const el of root.querySelectorAll('[id]')){
     if(el.id&&ids.has(el.id))badIds.push(tab+': '+el.id);ids.add(el.id);
    }
    for(const attr of ['data-param','data-check','data-color','data-particle-select','data-finish-select','data-path','data-path-select','data-path-check','data-path-color']){
     for(const el of root.querySelectorAll('['+attr+']')){
      const key=attr+'='+el.getAttribute(attr);if(fields.has(key))duplicates.push(key);fields.add(key);
      const path=[tab];let p=el.closest('details');while(p){path.splice(1,0,p.firstElementChild.textContent);p=p.parentElement?.closest('details');}
      paths[key]=path.join('/');
     }
    }
    if(tab==='shape')botanicalEditors=['botGrowth','botShoots','botAttach','botBranching','botSpread','botBloom','botBloomDelay','botLeaves','botFlowerSize','stemRadius','structWeaveReach'].every(key=>root.querySelector('[data-animate-open="'+key+'"]'));
    if(tab==='photo')negativeEditor=!!root.querySelector('[data-animate-open="finishPrintNegative"]');
   }
   const markup=animationMarkup('motions.finishPrintNegative',raw);
   return {project,duplicates,badIds,botanicalEditors,count:fields.size,headings,paths:Object.fromEntries(['botGrowth','structWeaveReach','stemRadius','filWind','pSize','cellPearl','iridShift','pAttract','pTravel','pSurfaceBind','pElastic','filPhase','structWeaveCradle','finishGlitchAmount'].map(k=>[k,paths['data-param='+k]])),negativeEditor:negativeEditor&&markup.includes('motions.finishPrintNegative.enabled')};
  });
 });
 for(const r of results){
  assert.deepEqual(r.duplicates,[],r.project+' duplicate controls');
  assert.deepEqual(r.badIds,[],r.project+' duplicate actions or destinations');
  assert.equal(new Set(r.headings.material).size,r.headings.material.length);
  assert.equal(r.paths.cellPearl,'material/Madreperla');
  assert.match(r.paths.finishGlitchAmount,/^photo\/Distorsione e persistenza\/Glitch$/);
  assert(r.botanicalEditors,r.project+' opens the shared botanical tracks');
  assert.equal(r.paths.botGrowth,'shape/Fibre e ramificazioni/Crescita botanica/Sviluppo');
  assert.equal(r.paths.stemRadius,'shape/Fibre e ramificazioni/Dimensioni degli steli');
  assert.equal(r.paths.structWeaveReach,r.paths.stemRadius);
  assert.equal(r.paths.filWind,'motion/Movimento della forma/Vento');
  assert(r.negativeEditor,r.project+' uses the automation editor for imprint negative');
  assert.match(r.paths.structWeaveCradle,/^shape\/Fibre e ramificazioni\/Reticolo di fibre/);
  if(r.project!=='legacy veil'){
   assert.deepEqual(r.headings.shape,['Forma di base','Granelli, connessioni e scie','Campo spaziale','Deformazioni e ritagli','Strutture','Fibre e ramificazioni']);
   assert.match(r.paths.pSize,/^shape\/Granelli, connessioni e scie\/Granelli$/);
   assert.match(r.paths.pAttract,/^fields\/Poli del campo$/);
   assert.match(r.paths.pTravel,/^motion\/Movimento dei granelli\/Orbite$/);
  }
  console.log(r.project+': '+r.count+' distinct controls, '+r.headings.shape.length+' shape groups');
 }
 const particles=results.find(r=>r.project==='particles'),tissue=results.find(r=>r.project==='tessuto');
 for(const key of ['pSurfaceBind','pElastic']){
  assert(particles.paths[key]);assert.equal(tissue.paths[key],particles.paths[key]);
 }
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.goto(origin);
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:90000});
 await page.locator('#tabs [data-tab=fields]').first().click();
 assert.equal(await page.locator('#controls #force-controls,#controls #guide-controls').count(),2);
 assert.equal(await page.locator('#controls [data-param=pAttract]').count(),1);
 const search=page.locator('#control-search');
 await search.fill('ricircolo');
 const result=page.locator('.control-search-result').filter({hasText:'Movimento dei granelli › Orbite › Rotazione e ricircolo'}).first();
 await result.click();
 await page.locator('#controls .search-highlight').waitFor({state:'visible'});
 const selected=await page.locator('#controls .search-highlight [data-param]').getAttribute('data-param');
 assert(['pVortex','pCounterflow','pReentry'].includes(selected));
 await page.locator('#tabs [data-tab=photo]').first().click();
 await page.locator('#control-level').selectOption('simple');
 const rack=page.locator('#controls .finish-order');
 assert.equal(await rack.locator('[data-finish-open]').count(),10);
 await rack.locator('[data-finish-open="glitch"]').click();
 assert(await page.locator('#controls [data-check=finishGlitch]').isVisible());
 assert.deepEqual(errors,[]);
 console.log('Search opens a live parameter at the displayed path');
}finally{await browser.close();}
