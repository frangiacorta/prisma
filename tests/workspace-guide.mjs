import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../');
const url=process.env.PRISMA_GUIDE_URL||'http://localhost:8418/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1480,height:940},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.setDefaultTimeout(45000);
 if(!process.env.PRISMA_GUIDE_URL)await page.route(url+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1))||'index.html';
  return r.fulfill({path:path.join(root,file)}).catch(()=>r.fulfill({status:404}));
 });
 await page.goto(url);await page.waitForFunction(()=>window.prismaReady);
 const guide=page.locator('#prisma-guide'),jump=guide.getByLabel('Capitolo della guida');
 const cmd=(name)=>guide.getByRole('button',{name,exact:true});
 await page.locator('#guide-open').click();
 const original=await page.locator('#art-name').innerText();
 await cmd('Inizia da una sfera').click();
 assert.equal(await page.locator('#art-name').innerText(),'Studio del campo');
 const number=guide.getByRole('spinbutton',{name:/Altezza/});
 await number.fill('0.7');await number.press('Tab');
 async function setNumber(pattern,value){
  const input=guide.getByRole('spinbutton',{name:pattern});await input.fill(String(value));await input.press('Tab');
 }
 await setNumber(/Rilievo dei lobi/,.42);
 await jump.selectOption('surface');
 await guide.getByRole('spinbutton',{name:/Granelli sulla forma/}).fill('45');
 await guide.getByRole('spinbutton',{name:/Granelli sulla forma/}).press('Tab');
 await setNumber(/Lunghezza dei fili/,.13);
 await jump.selectOption('field');await page.locator('#guided-field-fieldPattern').selectOption('1');await setNumber(/Spostamento/,.45);
 await jump.selectOption('light');await page.locator('#guided-light-color').fill('#78b7df');
 await setNumber(/Metallicità/,.62);
 await jump.selectOption('curve');await cmd('Aggiungi i punti alla curva').click();
 await jump.selectOption('signal');await cmd('Collega campo e rugosità').click();
 await jump.selectOption('composite');await cmd('Aggiungi il ramo di luce').click();
 await page.waitForFunction(()=>{
  const s=JSON.parse(localStorage.getItem('prisma-current-v2'))?.state;
  return s?.imageGraph?.nodes?.length>=2&&s.sceneGrains===.45&&s.stretchY===.7&&s.parameterRoutes.length===1&&s.motions.fieldShift.enabled;
 });
 if(process.env.PRISMA_GUIDE_SHOT){
  await page.waitForFunction(()=>document.querySelector('#render-error').hidden&&/\d+ × \d+/.test(document.querySelector('#preview-size').textContent),null,{timeout:120000});
  await page.screenshot({path:process.env.PRISMA_GUIDE_SHOT});
 }
 await jump.selectOption('desktop');
 const channel=guide.getByLabel('Valore del canale TouchDesigner');
 await channel.focus();await channel.press('Home');await channel.press('ArrowRight');
 const editedRoughness=Number(await channel.inputValue());assert.ok(editedRoughness<.1);
 await page.waitForFunction(v=>Math.abs(JSON.parse(localStorage.getItem('prisma-current-v2')).state.roughness-v)<.00001,editedRoughness);
 await cmd('Apri il collegamento al PC').click();
 await page.locator('#td-dialog[open] form button').click();
 await jump.selectOption('cue');await cmd('Apri il mixer manuale').click();
 await page.waitForFunction(()=>window.prismaPlayground?.getStatus()?.mode==='manual');
 const status=()=>page.evaluate(()=>window.prismaPlayground.getStatus());
 await guide.locator('#guided-cue-cueMood').selectOption('electric');
 await page.waitForFunction(()=>window.prismaPlayground.getStatus().cueSettings.mood==='electric');
 await cmd('Genera una proposta').click();
 await page.waitForFunction(()=>window.prismaPlayground.getStatus().cue.status==='ready',null,{timeout:150000});
 if(process.env.PRISMA_CUE_SHOT)await page.screenshot({path:process.env.PRISMA_CUE_SHOT});
 assert.equal((await status()).mix,0);await cmd('Carica sul banco fuori onda').click();
 assert.equal((await status()).mix,0);
 await jump.selectOption('mix');await guide.locator('#guided-mix-transition').selectOption('wipe');
 const duration=guide.getByRole('spinbutton',{name:/Durata/});await duration.fill('0.3');await duration.press('Tab');
 await cmd('Transizione verso B').click();
 await page.waitForFunction(()=>window.prismaPlayground.getStatus().mix>.999);
 await jump.selectOption('live-routing');await cmd('Apri LFO e sequencer').click();
 await jump.selectOption('flow');await cmd('Avvia Flow').click();
 await guide.locator('#guided-flow-hold').check();
 assert.equal((await status()).flowSettings.paused,true);
 await jump.selectOption('passages');await guide.locator('#guided-passages-camera').selectOption('forward');
 assert.equal((await status()).flowSettings.cameraMode,'forward');
 await cmd('Torna al mix manuale').click();await page.waitForFunction(()=>window.prismaPlayground.getStatus().mode==='manual');
 await jump.selectOption('project');
 const [download]=await Promise.all([page.waitForEvent('download'),cmd('Esporta il progetto JSON').click()]);
 const exported=JSON.parse(await readFile(await download.path(),'utf8'));
 assert.equal(exported.state.roughness,editedRoughness);assert.equal(exported.state.playground.transition,'wipe');
 assert.equal(exported.state.motions.fieldShift.enabled,true);
 await cmd('Chiudi').click();
 await page.locator('[data-pg-guide]').click();assert.equal(await jump.inputValue(),'cue');
 await page.reload();await page.waitForFunction(()=>window.prismaReady);
 await page.locator('#guide-open').click();await cmd('Torna al progetto precedente').click();
 assert.equal(await page.locator('#art-name').innerText(),original);
 assert.deepEqual(errors,[]);console.log('Guida verificata in Chrome: scena, automazione, effetti, collegamento TD, proposta fuori onda, transizione, Flow, ripristino dopo ricarica.');
}finally{await browser.close();}
