import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);

const capture=process.argv.includes('--screenshots');
const built=process.env.PRISMA_TEST_ROOT;
const output=path.resolve(process.env.PRISMA_SHOTS||'local/prisma-ui-v118');
const server=await startCreativeServer(0,built?{studioRoot:path.resolve(built)}:{});
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];
const page=await browser.newPage({viewport:{width:1480,height:940},deviceScaleFactor:1});
page.on('pageerror',error=>errors.push(error.message));
page.setDefaultTimeout(20000);
async function screenshot(name){
 if(capture){await mkdir(output,{recursive:true});await page.screenshot({path:path.join(output,'playground-118-'+name+'.png')});}
}
const ready=()=>page.waitForFunction(()=>['A','B'].every(id=>prismaPlayground.getStatus()?.decks[id]?.frames>0),null,{timeout:100000});
const config=()=>page.evaluate(()=>prismaPlayground.getSnapshot());
const tab=name=>page.locator('button[data-pg-view="'+name+'"]');
try{
 await page.goto(server.url+'?playground=1');await ready();
 assert.equal((await config()).bindings['fx.output.glitch'].input.code,'Digit1');
 const stage=page.locator('#playground-output');
 const stageClick=async()=>stage.click({position:{x:10,y:10}});
 await stageClick();
 await page.keyboard.down('Digit1');
 await page.waitForFunction(()=>prismaPlayground.engine.config.liveFx.output.glitch>0||prismaPlayground.engine.heldFx.output.glitch>0);
 await page.keyboard.up('Digit1');
 await page.waitForFunction(()=>!prismaPlayground.engine.config.liveFx.output.glitch&&!prismaPlayground.engine.heldFx.output.glitch);
 await page.evaluate(()=>prismaPlayground.setControl('fx.output.glitch',.28));
 await page.keyboard.down('Digit1');await page.keyboard.up('Digit1');
 assert.equal((await config()).liveFx.output.glitch,.28);
 await page.evaluate(()=>prismaPlayground.setControl('fx.output.glitch',0));
 await page.keyboard.press('KeyQ');assert((await config()).lfos.sine.enabled);
 await page.keyboard.press('KeyQ');assert(!(await config()).lfos.sine.enabled);
 const box=await stage.boundingBox();
 await page.mouse.move(box.x+box.width*.1,box.y+box.height*.48);await page.mouse.down();
 await page.mouse.move(box.x+box.width*.75,box.y+box.height*.35,{steps:8});await page.mouse.up();
 assert((await config()).mix>.1,'Il trascinamento sull’anteprima controlla il mix');

 // Use procedural scenes with contrasting materials for the live monitor checks.
 await page.evaluate(async()=>{
  const {flowScene}=await import('./playground-flow.js');
  const {normalizeFlow}=await import('./flow-model.js');
  const live=prismaPlayground, a=flowScene(normalizeFlow({seed:17,mood:'calm',colors:'ocean',engines:'solid',variety:1})),
   b=flowScene(normalizeFlow({seed:28,mood:'electric',colors:'warm',engines:'particles',variety:1}));
  a.name='Nastro · petrolio';b.name='Granelli · ambra';
  Object.assign(a.state,{scale:1.04,palette:['#103c68','#2aaba7','#b8e3d6'],metal:.63,roughness:.22});
  Object.assign(b.state,{scale:.87,pSize:2.6,palette:['#452336','#f18348','#ffd996']});
  await live.loadScene('A',a);await live.loadScene('B',b);live.setControl('mix',.31);
 });
 await ready();
 await page.waitForFunction(()=>document.querySelector('[data-channel="A"]').textContent.includes('69%'));
 await screenshot('mixer');
 const separator=page.getByRole('separator',{name:'Dimensione anteprima'});
 const initialWidth=(await stage.boundingBox()).width;
 await separator.focus();await page.keyboard.press('Shift+ArrowLeft');
 await page.waitForFunction(w=>document.querySelector('#playground-output').getBoundingClientRect().width<w-10,initialWidth);
 await page.keyboard.press('Shift+ArrowRight');
 await tab('fx').click();await screenshot('effetti');
 await tab('mod').click();
 await stageClick();await page.keyboard.press('KeyQ');await page.keyboard.press('KeyR');await page.keyboard.press('KeyS');
 await page.waitForFunction(()=>[...document.querySelectorAll('.pg-lfo-strip')].every(node=>node.classList.contains('is-playing')&&node.querySelector('path')?.getAttribute('d')));
 await screenshot('modulazione');
 await page.keyboard.press('KeyS');await page.keyboard.press('KeyR');await page.keyboard.press('KeyQ');
 const firstLfo=page.locator('[data-oscillator=sine]');
 await firstLfo.getByLabel('Collega LFO 1 a…').selectOption('fx.output.edge');
 await firstLfo.getByRole('button',{name:'Collega',exact:true}).click();
 assert((await config()).modulations.some(route=>route.source==='sine'&&route.target==='fx.output.edge'));
 await firstLfo.getByRole('button',{name:'Scollega LFO 1 da Contorni · Uscita'}).click();
 await page.getByRole('button',{name:'Carica Ritmo base'}).click();
 const rhythm=await config();
 assert(rhythm.lfos.sine.enabled&&rhythm.lfos.triangle.enabled&&rhythm.sequence.enabled);
 assert.deepEqual(rhythm.sequence.tracks.map(track=>track.target),['fx.output.mosaic','fx.output.edge']);
 await page.getByRole('button',{name:'Sequencer',exact:true}).click();
 const track2=page.locator('[data-sequence-track="1"]');
 await page.waitForFunction(()=>document.querySelector('.pg-step-current'));
 await screenshot('sequencer');
 await stageClick();await page.keyboard.press('KeyK');
 assert((await config()).sequence.tracks[0].muted);
 await page.keyboard.press('KeyK');
 await track2.getByRole('button',{name:'Traccia 2 · passo 6'}).click();
 await track2.getByLabel('Controllo della traccia 2').selectOption('fx.output.scan');
 assert((await config()).sequence.tracks[0].steps[5]);
 await stageClick();await page.keyboard.press('KeyS');await page.keyboard.press('KeyQ');await page.keyboard.press('KeyR');
 await page.getByRole('button',{name:'Mappature',exact:true}).click();
 const dialog=page.locator('dialog[open]');
 assert(await dialog.getByText('Performance · tastiera e mouse',{exact:true}).count()>0);
 await screenshot('mappature');await dialog.getByRole('button',{name:'Chiudi',exact:true}).click();
 await page.locator('[data-pg-mode=flow]').click();
 await page.waitForFunction(()=>prismaPlayground.getStatus()?.flowSettings.enabled);
 await stageClick();await page.keyboard.press('KeyR');assert((await config()).lfos.triangle.enabled);
 await page.keyboard.press('KeyR');await page.keyboard.press('KeyH');assert((await config()).flow.paused);
 await screenshot('flow');
 await tab('mod').click();
 await page.setViewportSize({width:390,height:844});await screenshot('mobile');
 assert(await page.locator('#playground').evaluate(el=>el.scrollWidth<=innerWidth),'Nessuno scorrimento laterale sul telefono');
 await page.setViewportSize({width:1480,height:940});
 await page.locator('[data-pg-mode=manual]').click();await ready();
 await page.getByRole('button',{name:'Mappature',exact:true}).click();
 await page.locator('dialog[open]').getByRole('button',{name:'Chiudi',exact:true}).click();
 const menu=page.locator('.pg-menu');
 const save=page.getByRole('button',{name:'Salva nella libreria',exact:true});
 if(!await save.isVisible())await menu.locator('summary').click();
 await save.click();
 await page.waitForFunction(async()=>{
  const db=await new Promise((ok,no)=>{const req=indexedDB.open('prisma-preset-library');req.onsuccess=()=>ok(req.result);req.onerror=no;});
  try{return await new Promise(resolve=>{const req=db.transaction('records').objectStore('records').getAll();req.onsuccess=()=>resolve(req.result.some(row=>row.item?.openIn==='playground'&&row.item.state.playground));});}finally{db.close();}
 });
 await page.evaluate(()=>prismaPlayground.close());await page.locator('#gallery-open').click();
 await page.locator('button[data-favorite-id]').first().click();await ready();
 assert.equal((await config()).bindings['lfo.2.enabled'].input.code,'KeyR');
 assert.equal((await config()).sequence.tracks[0].target,'fx.output.scan');
 assert((await config()).sequence.tracks[0].steps[5]);
 assert((await config()).decks.B.state.engine==='particles');
 // Also exercise the published Flow entry, independent of stored browser state.
 await page.goto(server.url+'?playground=flow');await ready();
 await page.waitForFunction(()=>prismaPlayground.getStatus()?.flowSettings.enabled);
 assert.deepEqual(errors,[]);
 console.log('PASS · tastiera, mouse, LFO, layout mobile, libreria, riapertura di entrambe le scene e ingresso Flow');
}finally{
 await browser.close();server.server.closeAllConnections();await new Promise(resolve=>server.server.close(resolve));
}
