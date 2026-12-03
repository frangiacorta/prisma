import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url),origin='http://localhost:8416/';
const out=path.resolve(process.env.PRISMA_DESK_SCREENSHOTS||'local/prisma-ui-v116');
const project=JSON.parse(await readFile(new URL('previews/membrana-ricircolo.prisma.json',studio),'utf8'));
const capture=process.argv.includes('--screenshots');
if(capture)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[];
async function setup(mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1500,height:940},hasTouch:mobile,deviceScaleFactor:1});
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.addInitScript(doc=>{if(!localStorage.getItem('prisma-current-v2')){
  localStorage.setItem('prisma-current-v2',JSON.stringify({...doc,phase:2.55}));
  localStorage.setItem('prisma-preview-quality','detail');
 }},project);
 await page.goto(origin);await page.waitForFunction(()=>window.prismaReady,null,{timeout:85000});
 await page.locator('#render-error').waitFor({state:'hidden',timeout:110000});
 return page;
}
async function snap(page,name){if(capture){await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});}}
function check(test,message){assert(test,message);console.log('OK '+message);}
try{
 const page=await setup(false);
 await page.locator('[data-tab=material]').first().click();
 const overview=page.locator('#rack-body');
 check(await overview.isVisible(),'Timeline desktop visibile');
 check(await page.locator('.rack-lane').count()>10,'Tracce del preset lette dalla scena');
 // Use one existing material family; keep the shot clear of temporary popovers.
 const parent=page.locator('#controls details').filter({has:page.locator('summary',{hasText:'Madreperla'})}).first();
 if(await parent.count())await parent.evaluate(el=>el.open=true);
 await page.evaluate(()=>document.activeElement?.blur());await snap(page,'studio-desktop');
 const before=await page.locator('#viewport').boundingBox(),divider=await page.locator('.desk-divider').boundingBox();
 await page.mouse.move(divider.x+25,divider.y+4);await page.mouse.down();await page.mouse.move(divider.x+25,divider.y-54,{steps:5});await page.mouse.up();
 check((await page.locator('#viewport').boundingBox()).height<before.height-20,'La divisione tra anteprima e timeline è ridimensionabile');
 const exposureLane=page.locator('.rack-lane[data-lane="motions.exposure"]');
 const exposureSwitch=exposureLane.getByRole('switch');
 const exposureStrip=exposureLane.locator('.rack-strip');
 await exposureSwitch.click();
 check(await exposureSwitch.getAttribute('aria-checked')==='false','La traccia disattivata resta nella timeline');
 await exposureSwitch.click();
 check(await exposureSwitch.getAttribute('aria-checked')==='true','La traccia si riattiva dalla timeline');
 const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.exposure.points);
 const originalPoints=await snapshot();
 if(originalPoints?.length>1){
  await exposureStrip.scrollIntoViewIfNeeded();
  const p=exposureStrip.locator('.rack-point[data-repeat="0"]').nth(1);
  const p0=await p.boundingBox();
  await page.mouse.move(p0.x+p0.width/2,p0.y+p0.height/2);
  await page.mouse.down();await page.mouse.move(p0.x+p0.width/2+14,p0.y+p0.height/2+10,{steps:5});await page.mouse.up();
  await page.waitForFunction(old=>JSON.stringify(JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.exposure.points)!==JSON.stringify(old),originalPoints);
  const place=await exposureStrip.evaluate(strip=>{
   const area=strip.getBoundingClientRect();
   for(const fy of [.12,.87,.27])for(const fx of [.83,.62,.49,.37,.31]){
    const x=area.x+area.width*fx,y=area.y+area.height*fy;
    if(document.elementFromPoint(x,y)===strip)return {x,y};
   }
  });
  check(!!place,'Spazio per inserire un punto nella corsia');
  await page.mouse.click(place.x,place.y);
  await page.waitForFunction(n=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.exposure.points.length>n,originalPoints.length);
  check(await exposureStrip.locator('.rack-point').count()>originalPoints.length,'Punti aggiunti e spostati direttamente sulla timeline');
 }
 await exposureLane.locator('.rack-name').click();
 let editor=page.locator('#animation-editor');await editor.waitFor({state:'visible'});
 const drag=await editor.locator('.dialog-head h2').boundingBox(),previous=await editor.boundingBox();
 await page.mouse.move(drag.x+20,drag.y+12);await page.mouse.down();await page.mouse.move(drag.x+95,drag.y-75,{steps:5});await page.mouse.up();
 check((await editor.boundingBox()).x>previous.x+55,'La finestra della curva segue il trascinamento');
 await page.locator('#tabs [data-tab=shape]').click();await editor.waitFor({state:'visible'});
 check(await editor.getAttribute('data-track')==='motions.exposure','La curva rimane aperta cambiando pannello');
 if(capture){
  await editor.getByLabel('Tipo di automazione',{exact:true}).selectOption('steps');
  await editor.getByLabel('Numero di passi').selectOption('16');
  const steps=editor.locator('.mod-steps');await steps.scrollIntoViewIfNeeded();const box=await steps.boundingBox();
  const levels=[.32,.56,.70,.79,.64,.48,.30,.15,.24,.46,.58,.72,.83,.63,.42,.27];
  for(const [i,y] of levels.entries())await page.mouse.click(box.x+(i+.5)*box.width/levels.length,box.y+y*box.height);
  await snap(page,'studio-sequencer');
 }
 await editor.getByRole('button',{name:'Riduci automazione'}).click();
 check(await editor.locator('.dialog-body').isHidden(),'Finestra ridotta');
 await editor.getByRole('button',{name:'Espandi automazione'}).click();
 await page.locator('.rack-time').press('Home');await page.locator('.rack-time').press('ArrowRight');
 check(+(await page.locator('#timeline').inputValue())===10,'Il righello sposta la testina della scena');
 await editor.getByRole('button',{name:'Chiudi editor'}).click();
 await page.locator('.desk-icon').click();check(await page.locator('.inspector').isHidden(),'Chiusura pannello parametri');
 await page.locator('#tabs [data-tab=photo]').click();check(await page.locator('.inspector').isVisible(),'Riapertura dai moduli');
 await page.close();
 const phone=await setup(true);
 check(await phone.locator('#rack-body').isHidden(),'La timeline parte raccolta sul telefono');
 const grip=phone.getByRole('separator',{name:'Altezza anteprima'}),h=(await phone.locator('#viewport').boundingBox()).height;
 await grip.press('ArrowDown');check((await phone.locator('#viewport').boundingBox()).height>h+8,'Ridimensionamento anteprima sul telefono');
 await grip.press('Home');
 await phone.locator('#tabs [data-tab=material]').tap();await phone.evaluate(()=>scrollTo(0,0));await snap(phone,'studio-mobile');
 await phone.locator('.rack-toggle').tap();await phone.locator('.rack-lane[data-lane="motions.exposure"] .rack-name').tap();await phone.locator('.desk-editor').waitFor({state:'visible'});
 await phone.evaluate(()=>scrollTo(0,0));await snap(phone,'studio-mobile-curva');
 check(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Nessuno scorrimento orizzontale della pagina mobile');
 await phone.close();assert.deepEqual(errors,[]);
}finally{await browser.close();}
