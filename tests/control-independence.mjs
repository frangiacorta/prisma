import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {conditionPlan} from '../control-help.js';
import {newCreation} from '../creative-model.js';
import {particleCreation} from '../particle-model.js';
import {applyDescriptionPlan,interpretDescription} from '../description.js';
import {assistantCatalog} from '../assistant-model.js';

const origin='http://localhost:8418/';
const studio=new URL('../',import.meta.url);
const storage='prisma-current-v2';
const browser=await chromium.launch({channel:'chrome',headless:true});

async function setNumber(page,key,value){
 await page.locator(`[data-number="${key}"]`).evaluate((input,value)=>{
  input.value=value;
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.dispatchEvent(new Event('change',{bubbles:true}));
 },value);
}
const saved=page=>page.evaluate(storage=>JSON.parse(localStorage.getItem(storage)).state,storage);
async function waitNumber(page,key,value){
 await page.waitForFunction(({storage,key,value})=>JSON.parse(localStorage.getItem(storage)).state[key]===value,{storage,key,value});
}

try{
 for(const [name,state] of [['Superficie',newCreation()],['Granelli',particleCreation(newCreation())]]){
  const plant={...state,botGrowth:.8,botAttach:0,baseForm:4,twist:.5};
  for(const [text,value] of [['usa un cubo come supporto',2],['imposta la forma di supporto a sfera',0]]){
   const plan=interpretDescription(text,plant);
   assert.deepEqual(plan.unrecognized,[]);
   assert.deepEqual(applyDescriptionPlan(plant,plan).state,{...plant,baseForm:value});
  }
  assert.ok(assistantCatalog(plant).parameters.baseForm);
  const page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  // With visible trails pCount still drives the material at zero point opacity.
  if(name==='Granelli')assert.equal(conditionPlan({...state,pOpacity:0},'pCount').condition,'');
  Object.assign(state,{pTrailCount:0,pCount:1800,transparency:.65,grainMotion:false,grainDispersal:0,pTravel:0});
  Object.assign(state.motions.sceneGrains,{enabled:false,mode:'points',amplitude:.31,phase:44,points:[{at:0,offset:0},{at:.5,offset:.28}]});
  await page.route(origin+'**',route=>{
   const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
   return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
  });
  await page.addInitScript(({storage,name,state})=>{
   localStorage.setItem(storage,JSON.stringify({name,state,ratio:16/9,phase:0}));
   localStorage.setItem('prisma-control-level','"expert"');
  },{storage,name,state});
  await page.goto(origin,{waitUntil:'domcontentloaded',timeout:120_000});
  await page.waitForFunction(()=>window.prismaReady,null,{timeout:120_000});
  await page.locator('#tabs [data-tab="material"]').last().click();
  await setNumber(page,'thickness',.37);
  await page.locator('[data-check="thinShellMode"]').evaluate(input=>{if(!input.checked)input.click();});
  await setNumber(page,'fullness',40);
  await waitNumber(page,'fullness',.4);
  assert.equal((await saved(page)).thinShell,1,name+' conserva lamina attiva');
  assert.equal((await saved(page)).thickness,.37,name+' conserva lo spessore ottico');
  await page.locator('[data-check="thinShellMode"]').evaluate(input=>input.click());
  await setNumber(page,'fullness',1);
  await waitNumber(page,'fullness',.01);
  assert.equal((await saved(page)).thinShell,0,name+' conserva lamina disattivata');
  assert.equal((await saved(page)).thickness,.37,name+' conserva lo spessore ottico anche con una parete sottile');
  await page.locator('#tabs [data-tab="motion"]').last().click();
  const play=page.locator('#play');
  if(await play.getAttribute('aria-label')==='Metti in pausa')await play.evaluate(button=>button.click());
  await page.locator('[data-grain-motion]').evaluate(input=>input.click());
  assert.equal((await saved(page)).grainMotion,true);
  assert.equal((await saved(page)).grainDispersal,0);
  assert.equal((await saved(page)).pTravel,0);
  assert.equal(await play.getAttribute('aria-label'),'Avvia animazione');
  const original=await saved(page);
  await page.locator('#tabs [data-tab="shape"]').last().click();
  await page.locator('#controls [data-animate-path="motions.sceneGrains"]').evaluate(button=>button.click());
  await page.waitForFunction(storage=>JSON.parse(localStorage.getItem(storage)).state.motions.sceneGrains.enabled,storage);
  const after=await saved(page);
  assert.equal(after.sceneGrains,original.sceneGrains);
  assert.deepEqual(after.motions.sceneGrains,{...original.motions.sceneGrains,enabled:true,inTimeline:true});
  if(name==='Granelli'){
   await page.locator('#animation-editor [aria-label="Chiudi editor"]').evaluate(button=>button.click());
   await setNumber(page,'pOpacity',0);
   await waitNumber(page,'pOpacity',0);
   assert.equal(await page.locator('#controls [data-param="pOpacity"]').count(),1);
   const controls=await page.locator('#controls [data-param="pCount"]').evaluate(input=>{
    const section=input.closest('details');
    return [...section.querySelectorAll('input[data-param]')].slice(0,3).map(item=>item.dataset.param);
   });
   assert.deepEqual(controls,['pCount','pSize','pOpacity']);
   const hint=page.locator('#controls .param').filter({has:page.locator('[data-param="pCount"]')}).locator('.condition-note');
   assert.match(await hint.textContent(),/Aumenta Opacità dei granelli/);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',name,'ottica, moto dei granelli e automazione indipendenti');
  await page.close();
 }
}finally{await browser.close();}
