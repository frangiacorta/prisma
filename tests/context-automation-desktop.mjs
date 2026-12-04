import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../studio/','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const origin='http://localhost:8417/',capture=process.argv.includes('--screenshots');
const project=JSON.parse(await readFile(new URL('previews/membrana-ricircolo.prisma.json',studio),'utf8'));
project.state.transparency=.4;
project.state.motions.transparency={mode:'points',clock:'loop',enabled:true,points:[{at:.15,offset:-.2,shape:'linear'},{at:.75,offset:.4,shape:'linear'}]};
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1460,height:940}});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.addInitScript(project=>{
  if(location.pathname!=='/')return;
  if(location.search==='?empty'){
   localStorage.removeItem('prisma-current-v2');localStorage.removeItem('prisma-desk-muted-tracks');
   localStorage.setItem('prisma-desk-timeline','true');
  }else localStorage.setItem('prisma-current-v2',JSON.stringify(project));
 },project);
 await page.goto(origin);await page.waitForFunction(()=>window.prismaReady,null,{timeout:85000});
 const lane=page.locator('[data-lane="motions.transparency"]'),strip=lane.locator('.rack-strip');
 const editor=page.locator('#animation-editor'),graph=editor.locator('.automation-graph');
 const menu=page.getByRole('menu').filter({has:page.getByRole('menuitem')});
 const action=name=>menu.getByRole('menuitem',{name,exact:typeof name==='string'}).click();
 const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.transparency);
 const pointCount=n=>page.waitForFunction(n=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.transparency.points.length===n,n);
 async function keyboardMenu(target){await target.focus();await page.keyboard.press('Shift+F10');await menu.waitFor();}
 async function clickAt(element,fx,fy){await element.scrollIntoViewIfNeeded();const r=await element.boundingBox();await element.click({button:'right',position:{x:fx*r.width,y:fy*r.height}});await menu.waitFor();}
 await lane.scrollIntoViewIfNeeded();
 const start=await snapshot(),first=strip.locator('[data-point="0"]').first();
 await keyboardMenu(first);assert(await menu.getByRole('menuitem',{name:'Elimina punto'}).isDisabled());
 await page.keyboard.press('Escape');assert(await first.evaluate(el=>document.activeElement===el));
 await clickAt(strip,.45,.17);await action('Inserisci punto sulla curva');
 await pointCount(3);
 const added=(await snapshot()).points.find(p=>p.at>.4&&p.at<.5);
 assert(added&&Math.abs(added.offset-.1)<.01,'Il nuovo nodo deve cadere sulla curva esistente');
 const newly=strip.locator('[data-point="1"]').first();
 await keyboardMenu(newly);await action('Modifica tempo e valore');
 const value=editor.locator('[data-automation-value]');
 await value.waitFor();assert(await value.evaluate(el=>el===document.activeElement));assert.equal(Number(await value.inputValue()),Number(((.4+added.offset)*100).toFixed(2)));
 const point=graph.locator('[data-at="'+added.at+'"]');
 await keyboardMenu(point);await action('Modifica valore');
 await value.fill('67');await value.press('Enter');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.transparency.points.some(p=>Math.abs(p.offset-.27)<.00001));
 const target=graph.locator('[data-at="'+added.at+'"]');
 await target.click({button:'right'});const old=await snapshot();await page.keyboard.press('Escape');assert.deepEqual(await snapshot(),old);
 await clickAt(graph,.59,.47);await action('Modifica curva del segmento');const shape=editor.getByRole('combobox',{name:'Curva in uscita'});assert(await shape.evaluate(el=>el===document.activeElement));
 await shape.selectOption('hold');
 await page.waitForFunction(at=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.transparency.points.find(p=>p.at===at)?.shape==='hold',added.at);
 await clickAt(graph,.56,.25);await action(/^Inserisci al valore /);await pointCount(4);
 await keyboardMenu(target);await action('Elimina punto');await pointCount(3);
 await clickAt(graph,.56,.27);await action(/Annulla ultima modifica/);await pointCount(4);
 await editor.getByRole('button',{name:'Chiudi editor'}).click();
 await keyboardMenu(lane.locator('.rack-name'));await action('Disattiva traccia');
 await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.transparency.enabled);
 await keyboardMenu(lane.locator('.rack-name'));await action('Attiva traccia');
 const ruler=page.locator('.rack-time');await clickAt(ruler,.31,.4);
 await action(/^Porta la testina a /);await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.rack-time').getAttribute('aria-valuenow'))/Number(document.querySelector('.rack-time').getAttribute('aria-valuemax'))-.31)<.02);
 await keyboardMenu(strip.locator('[data-point="0"]').first());await action('Sposta il punto alla testina');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.transparency.points.some(p=>Math.abs(p.at-.31)<.01));
 await keyboardMenu(lane.locator('.rack-name'));await action('Apri automazione');await editor.waitFor();
 await keyboardMenu(graph.locator('[data-at]').first());
 if(capture){
  await page.locator('#render-error').waitFor({state:'hidden',timeout:115000});
  await mkdir('local/prisma-ui-131',{recursive:true});await page.screenshot({path:'local/prisma-ui-131/automazione-menu.png'});
 }
 await page.keyboard.press('Escape');
 const mode=editor.getByRole('combobox',{name:'Tipo di automazione'});
 await mode.selectOption('steps');const step=editor.locator('.mod-step').nth(1);
 await keyboardMenu(step);await action('Modifica valore del passo');
 const stepValue=editor.getByRole('spinbutton',{name:'Valore del passo 2 (%)'});
 await stepValue.fill('73');await stepValue.press('Enter');
 await page.waitForFunction(()=>document.querySelectorAll('.mod-step')[1]?.getAttribute('aria-valuetext')==='73%');
 await mode.selectOption('wave');const seek=editor.getByRole('slider',{name:'Scorri la forma d’onda'});
 await keyboardMenu(seek);await action('Forma d’onda · Triangolo');
 assert.equal(await editor.getByRole('button',{name:'Triangolo'}).getAttribute('aria-pressed'),'true');
 await page.goto(origin+'?empty');await page.waitForFunction(()=>window.prismaReady,null,{timeout:85000});
 const empty=page.locator('.rack-empty');await empty.waitFor();await keyboardMenu(empty);await action('Aggiungi traccia');
 assert(await page.locator('#add-animation').evaluate(el=>el===document.activeElement));
 assert.deepEqual(errors,[]);assert.equal(start.points.length,2);
 console.log('Timeline desktop: menu contestuali, tastiera e focus, inserimento XY/sulla curva, valori percentuali, segmento, eliminazione minima, storico, traccia e righello verificati.');
}finally{await browser.close();}
