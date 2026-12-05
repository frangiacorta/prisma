import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {normalizeFlow} from '../flow-model.js';
import {flowScene} from '../playground-flow.js';
import {newCreation} from '../creative-model.js';
import {CREATION_GROUPS,REFERENCE_PRESETS} from '../reference-presets.js';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {chromium} from 'playwright';

for(const [engines,expected] of [['both',null],['solid',0],['particles',1]]){
 const settings=normalizeFlow({engines});
 assert.equal(settings.grainMix,expected);
 assert.deepEqual(normalizeFlow(settings),settings);
 if(expected!==null)assert.equal(flowScene(settings).state.sceneGrains,expected);
}
for(const grainMix of [0,.45,1]){
 const project=flowScene(normalizeFlow({grainMix,seed:901,step:5}));
 assert.equal(project.state.sceneGrains,grainMix);
}
if(!process.argv.includes('--ui')){console.log('PASS continuous Flow representation and legacy project import');process.exit(0);}

const server=await startCreativeServer(0,{studioRoot:path.resolve(process.env.PRISMA_STUDIO_ROOT||'.')});
const browser=await chromium.launch({channel:'chrome',headless:true});
const shots=process.env.PRISMA_QA_SHOTS;
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(server.url+'?engine=particles',{waitUntil:'domcontentloaded'});
 const canvas=page.locator('#art');await canvas.waitFor();
 await page.waitForFunction(()=>!new URL(location.href).searchParams.has('engine'));
 assert.equal(await page.locator('#art-name').innerText(),'Sfera semplice');
 await canvas.focus();await page.keyboard.press('Shift+F10');
 await page.getByRole('menuitem',{name:'Centra la scena'}).waitFor();
 await page.keyboard.press('Escape');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'art');
 await canvas.click({button:'right'});
 await page.getByRole('menuitem',{name:'Modifica le luci'}).click();
 assert.equal(await page.locator('[data-tab=light][aria-pressed=true]').count()>0,true);
 await page.addInitScript(project=>{if(new URL(location.href).searchParams.get('engine')==='solid')localStorage.setItem('prisma-current-v2',JSON.stringify(project));},{
  state:{...newCreation(),grainSource:'body',sceneGrains:.37,twist:.77},name:'Scena mista di prova',ratio:16/9,phase:1.75});
 await page.goto(server.url+'?engine=solid',{waitUntil:'domcontentloaded'});
 await page.getByText('Scena mista di prova',{exact:true}).first().waitFor();
 await page.locator('#playground-open').click();
 await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B?.frames>0,null,{timeout:150000});
 const shell=page.locator('#playground'),tabs=shell.getByRole('tablist');
 await tabs.getByRole('tab',{name:'Transizioni',exact:true}).focus();await page.keyboard.press('ArrowRight');
 assert.equal(await tabs.getByRole('tab',{selected:true}).innerText(),'Scene');
 const card=page.locator('.pg-channel[data-channel=A]');
 await card.click({button:'right'});await page.getByRole('menuitem',{name:'Parametri della scena A'}).click();
 const dialog=page.getByRole('dialog',{name:'Parametri della scena A'});
 const search=dialog.getByRole('searchbox');
 await search.fill('granelli');assert(await dialog.locator('[data-parameter]').count()>0);
 await search.fill('qzxqzx');await dialog.getByText('Nessun parametro trovato').waitFor();
 await page.keyboard.press('Escape');
 const source=page.locator('[data-pg-deck=A] .pg-source');
 await source.locator('summary').click();
 const picker=source.getByRole('combobox',{name:'Preset dalla moodboard · scena A'});
 assert.equal(await picker.locator('option').count()-1,REFERENCE_PRESETS.length);
 const firstGroup=picker.locator('optgroup').first();
 assert.equal(await firstGroup.getAttribute('label'),'Ultime creazioni');
 assert.deepEqual(await firstGroup.locator('option').evaluateAll(options=>options.map(o=>o.value)),CREATION_GROUPS[0][2].map(entry=>entry.file));
 const recipe=REFERENCE_PRESETS.find(r=>r.slug==='filamenti-macro');
 await picker.selectOption(recipe.file);
 await page.waitForFunction(name=>window.prismaPlayground?.engine.decks.A?.name===name,recipe.name,{timeout:150000});
 await tabs.getByRole('tab',{name:'Transizioni',exact:true}).click();
 const mix=shell.locator('[data-control=mix]').first();await mix.click({button:'right'});
 await page.getByRole('menuitem',{name:'Assegna un comando…'}).click();
 assert(await page.locator('.pg-mapping-dialog[open]').isVisible());await page.keyboard.press('Escape');
 if(shots){await mkdir(shots,{recursive:true});await page.screenshot({path:path.join(shots,'playground-desktop.png')});}
 await shell.locator('[data-pg-mode=flow]').click();
 const variants=shell.locator('.pg-variants');await variants.locator('summary').click();
 await variants.getByRole('checkbox',{name:'Distribuzione automatica'}).uncheck();
 await variants.locator('input[data-control="flow.grainMix"]').fill('74');
 assert.equal(await page.evaluate(()=>window.prismaPlayground.engine.config.flow.grainMix),.74);
 assert(!/Solo forma|Solo particelle|Forma e particelle/.test(await shell.innerText()));
 await shell.getByRole('button',{name:'Torna allo Studio'}).click();
 assert.equal(await shell.isVisible(),false);
 assert.equal(await page.locator('#art-name').textContent(),'Scena mista di prova');
 assert.deepEqual(errors,[]);
 console.log('PASS Studio, saved scenes, keyboard and context menus, live mapping, all reference options, Flow and return to Studio');
}finally{await browser.close();server.server.closeAllConnections();await new Promise(r=>server.server.close(r));}
