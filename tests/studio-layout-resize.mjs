import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url),origin='http://localhost:8418/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];
const capture=process.argv.includes('--screenshots');
async function snapshot(page,name){
 if(!capture)return;
 const directory='local/prisma-ui-v123-layout';
 await mkdir(directory,{recursive:true});
 await page.locator('#render-error').waitFor({state:'hidden',timeout:85000});
 await page.evaluate(()=>document.activeElement?.blur());
 await page.screenshot({path:directory+'/'+name+'.png',animations:'disabled'});
}
async function setup(viewport,hasTouch=false){
 const page=await browser.newPage({viewport,hasTouch,deviceScaleFactor:1});
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin);
 await page.waitForFunction(()=>window.prismaReady&&document.querySelector('.desk-monitor-edge'));
 return page;
}
async function drag(page,selector,dx,dy){
 const handle=page.locator(selector);
 await handle.scrollIntoViewIfNeeded();
 const r=await handle.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:5});await page.mouse.up();
}
const preview=p=>p.locator('#viewport').boundingBox();
const inspector=p=>p.locator('.studio-desk>.inspector').boundingBox();
async function verifyAspect(page){
 await page.waitForFunction(()=>{
  const board=document.querySelector('#artboard'),viewport=document.querySelector('#viewport');
  const ratio=parseFloat(getComputedStyle(viewport).getPropertyValue('--board-ratio'));
  return Math.abs(board.clientWidth/board.clientHeight-ratio)<.035&&board.offsetWidth<=viewport.clientWidth&&board.offsetHeight<=viewport.clientHeight;
 });
}
try{
 const desktop=await setup({width:1500,height:940});
 const nav=await desktop.locator('#tabs').boundingBox(),initial=await preview(desktop),panelInitial=await inspector(desktop);
 assert(nav.y+nav.height<=initial.y&&nav.y+nav.height<=panelInitial.y,'I moduli stanno sopra entrambe le colonne');
 await drag(desktop,'.viewport>.desk-resize-corner',-155,-84);
 const shrunk=await preview(desktop);
 assert(shrunk.width<initial.width-105&&shrunk.height<initial.height-62,'L’angolo riduce entrambi gli assi dell’anteprima');
 await drag(desktop,'.viewport>.desk-resize-corner',80,45);
 const adjusted=await preview(desktop);
 assert(adjusted.width>shrunk.width+65&&adjusted.height>shrunk.height+30,'L’angolo ingrandisce entrambi gli assi dell’anteprima');
 await verifyAspect(desktop);
 await drag(desktop,'.inspector .inspector-width',-75,0);
 assert((await inspector(desktop)).width>panelInitial.width+65,'Il bordo allarga il pannello');
 const panelHeight=desktop.getByRole('separator',{name:'Altezza pannello parametri'});
 await panelHeight.press('Shift+ArrowUp');
 const adjustedPanel=await inspector(desktop);
 assert(adjustedPanel.height<panelInitial.height-40,'Il pannello può essere accorciato');
 await desktop.getByRole('separator',{name:'Larghezza timeline'}).press('Shift+ArrowLeft');
 const rack=await desktop.locator('#desk-timeline').boundingBox();
 await desktop.reload();await desktop.waitForFunction(()=>window.prismaReady&&document.querySelector('.desk-monitor-edge'));
 for(const [a,b] of [[await preview(desktop),adjusted],[await inspector(desktop),adjustedPanel],[await desktop.locator('#desk-timeline').boundingBox(),rack]]){
  assert(Math.abs(a.width-b.width)<2&&Math.abs(a.height-b.height)<2,'Chrome conserva le dimensioni indipendenti');
 }
 await snapshot(desktop,'desktop');
 await desktop.getByRole('button',{name:'Dimensioni anteprima'}).press('Home');
 assert(await desktop.locator('#viewport').evaluate(el=>!el.classList.contains('desk-monitor-sized')&&!el.parentElement.style.getPropertyValue('--desk-monitor-w')),
  'Home ripristina la dimensione automatica');
 await desktop.locator('#fullscreen').click();
 await desktop.waitForFunction(()=>document.fullscreenElement?.id==='viewport');
 assert(!(await desktop.locator('.viewport>.desk-resize-corner').isVisible()),'Le maniglie non coprono il render a schermo intero');
 await desktop.evaluate(()=>document.exitFullscreen());
 await desktop.close();

 const phone=await setup({width:390,height:844},true);
 const stage=await preview(phone),grip=phone.getByRole('separator',{name:'Altezza anteprima'});
 await grip.scrollIntoViewIfNeeded();
 const r=await grip.boundingBox(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
 const cdp=await phone.context().newCDPSession(phone);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+46}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert((await preview(phone)).height>stage.height+30,'Il bordo risponde al trascinamento su touch');
 await phone.getByRole('separator',{name:'Larghezza anteprima'}).press('Shift+ArrowLeft');
 assert((await preview(phone)).width<stage.width-35,'Larghezza indipendente anche sul telefono');
 await verifyAspect(phone);
 await phone.getByRole('separator',{name:'Larghezza pannello parametri'}).press('Shift+ArrowRight');
 assert((await inspector(phone)).width<390-35,'Il pannello si riduce anche sul telefono');
 assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'La pagina mobile rimane nella finestra');
 await phone.evaluate(()=>window.scrollTo(0,0));await snapshot(phone,'mobile');
 await phone.close();
 assert.deepEqual(errors,[]);
 console.log('Anteprima, timeline e parametri ridimensionabili in Chrome, con pannelli in alto e formato immagine conservato.');
}finally{await browser.close();}
