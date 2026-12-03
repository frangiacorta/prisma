import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);

const server=await startCreativeServer(0,{studioRoot:path.resolve(process.env.PRISMA_STUDIO_ROOT||'.')});
const shots=process.env.PRISMA_PLAYGROUND_SHOTS;
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:840}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(server.url+'?playground=1');
 await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B?.frames>0,null,{timeout:150000});
 const shell=page.locator('#playground'),rail=page.getByRole('navigation',{name:'Pannelli Playground'});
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
 await view('mod').click();assert(await page.getByRole('button',{name:'Passo 12',exact:true}).isVisible());
 await page.locator('[data-pg-mode=flow]').click();const flowPlot=page.locator('#pg-panel-flow .pg-flow-frame');await flowPlot.waitFor();
 assert(await view('fx').isVisible());assert(!(await view('mix').isVisible()));
 await page.locator('[data-flow-pause]').click();await shot('flow');
 await view('mod').click();assert(await page.getByRole('button',{name:'Passo 12',exact:true}).isVisible());
 assert(!(await flowPlot.isVisible()));await view('flow').click();
 await page.locator('#director-toggle').click();assert(await page.getByLabel('Direzione della regia AI').isVisible());
 assert.equal(await shell.getAttribute('data-desk-mode'),'director');
 await page.locator('[data-pg-mode=manual]').click();await page.locator('#pg-panel-mix').waitFor();
 await page.setViewportSize({width:390,height:844});const height=(await measure()).height;
 await grip.focus();await page.keyboard.press('Shift+ArrowDown');assert((await measure()).height>height+25);
 await page.keyboard.press('Shift+ArrowUp');await shot('mobile');
 assert(await shell.evaluate(n=>n.scrollWidth<=innerWidth));assert(await view('mod').isVisible());
 assert.deepEqual(errors,[]);console.log('PASS desktop/mobile racks, live channels, Flow graph, Regia panel, keyboard resize');
}finally{await browser.close();server.server.closeAllConnections();await new Promise(r=>server.server.close(r));}
