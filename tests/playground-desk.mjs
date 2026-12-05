import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);

const server=await startCreativeServer(0,{studioRoot:path.resolve(process.env.PRISMA_STUDIO_ROOT||'.')});
const shots=process.env.PRISMA_PLAYGROUND_SHOTS;
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:840}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(server.url);
 await page.locator('#assistant-section > summary').click();
 await page.locator('#description-engine').selectOption('quick');
 const requests=['Rugosità 35%','Rugosità 45%'];
 for(const [index,request] of requests.entries()){
  await page.locator('#creation-description').fill(request);
  await page.locator('#description-apply').click();
  await page.waitForFunction(count=>document.querySelectorAll('#assistant-change-list > li').length===count,index+1);
 }
 await page.locator('#playground-open').click();
 await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B?.frames>0,null,{timeout:150000});
 const shell=page.locator('#playground'),rail=page.getByRole('tablist',{name:'Pannelli Playground'});
 const view=key=>rail.locator('[data-pg-view="'+key+'"]');
 async function shot(name){if(shots){await mkdir(shots,{recursive:true});await page.screenshot({path:path.join(shots,'playground-'+name+'.png')});}}
 const measure=()=>page.locator('.pg-stage').boundingBox();
 assert(await page.locator('#pg-panel-mix').isVisible());
 await shot('mixer');const initial=await measure();
 const grip=page.getByRole('separator',{name:'Dimensione anteprima'});
 await grip.focus();await page.keyboard.press('Shift+ArrowLeft');assert((await measure()).width<initial.width-30);
 await page.keyboard.press('Shift+ArrowRight');
 await page.getByRole('button',{name:'Controlli scena B'}).click();assert.equal(await shell.getAttribute('data-pg-view'),'scenes');
 await page.getByLabel('Nome scena B').fill('Scena prova');await page.keyboard.press('Tab');
 await page.locator('.pg-channel[data-channel=B] strong').getByText('Scena prova').waitFor();
 await view('macros').click();assert(await page.getByRole('group',{name:'Pad XY · controlli macro'}).isVisible());
 await view('fx').click();assert(await page.getByRole('button',{name:'Tieni Mosaico'}).isVisible());
 await view('mod').click();await shell.getByRole('button',{name:'Sequencer',exact:true}).click();
 const step12=shell.locator('[data-sequence-step="11"]').first();await step12.waitFor();
 await page.evaluate(()=>window.manualRenderers=Object.values(prismaPlayground.engine.decks).map(d=>d.renderer));
 await page.locator('[data-pg-mode=flow]').click();const flowPlot=page.locator('#pg-panel-flow .pg-flow-frame');await flowPlot.waitFor();
 assert(await view('fx').isVisible());assert(!(await view('mix').isVisible()));
 await page.locator('[data-flow-pause]').click();await shot('flow');
 await view('mod').click();await step12.waitFor();
 assert(!(await flowPlot.isVisible()));await view('flow').click();
 await page.locator('#director-toggle').click();assert(await page.getByLabel('Direzione della regia AI').isVisible());
 assert.equal(await shell.getAttribute('data-desk-mode'),'director');
 await page.locator('[data-pg-mode=manual]').click();await page.locator('#pg-panel-mix').waitFor();
 assert(await page.evaluate(()=>Object.values(prismaPlayground.engine.decks).every((d,i)=>d.renderer===manualRenderers[i])),
  'Rientrando in Manuale si riutilizzano entrambi i renderer già preparati.');
 await page.setViewportSize({width:390,height:844});const height=(await measure()).height;
 await grip.focus();await page.keyboard.press('Shift+ArrowDown');assert((await measure()).height>height+25);
 await page.keyboard.press('Shift+ArrowUp');await shot('mobile');
 assert(await shell.evaluate(n=>n.scrollWidth<=innerWidth));assert(await view('mod').isVisible());
 await page.setViewportSize({width:1366,height:840});
 await shell.locator('.pg-menu > summary').click();
 await shell.getByRole('button',{name:'Salva nella libreria'}).click();
 await shell.getByText(/^Salvato nella libreria · /).waitFor();
 await page.getByRole('button',{name:'Controlli scena B'}).click();
 const deckB=shell.locator('.pg-deck').filter({has:page.getByLabel('Nome scena B')});
 await deckB.getByRole('button',{name:'Modifica nell’editor'}).click();
 assert.equal(await page.locator('#assistant-change-list > li').count(),2,'Edit a deck keeps the containing project transcript');
 await page.locator('#gallery-open').click();
 await page.locator('#gallery-tab-saved').click();
 const download=page.waitForEvent('download');
 await page.locator('[data-export-favorite]').click();
 const saved=JSON.parse(await readFile(await (await download).path(),'utf8'));
 assert.deepEqual(saved.assistantHistory.map(entry=>entry.request),requests,'a saved performance exports its complete transcript');
 assert(saved.assistantHistory.every(entry=>entry.outcome==='applied'&&entry.changes.length>0));
 assert.deepEqual(errors,[]);console.log('PASS desktop/mobile racks, live channels, Flow graph, Regia panel, keyboard resize and saved assistant history after editing a deck');
}finally{await browser.close();server.server.closeAllConnections();await new Promise(r=>server.server.close(r));}
