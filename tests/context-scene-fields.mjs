import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {newCreation} from '../creative-model.js';
import {ellipseKnots,newForcePath} from '../particle-paths.js';
import {screenToForce} from '../particle-forces.js';

const studio=['../','../studio/','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const origin='http://localhost:8416/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1480,height:940}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 const initial=newCreation();
 Object.assign(initial,{pCount:600,forcePoints:[],forcePaths:[]});
 const points=ellipseKnots({x:-1,y:-.54},{x:1,y:.54});
 const seedPath=newForcePath(initial,points,'follow',true);seedPath.z=1.2;
 initial.forcePaths.push(seedPath);
 await page.addInitScript(s=>{
  if(location.pathname!=='/')return;
  s.sceneGrains=location.search==='?grains'?1:0;
  s.grainSource=location.search==='?grains'?'cloud':'body';
  localStorage.setItem('prisma-current-v2',JSON.stringify({prismaProject:2,name:'Verifica campi',state:s,ratio:16/9,phase:0}));
 },initial);
 const action=name=>page.getByRole('menuitem',{name}).click();
 const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
 async function waitState(condition){
  await page.waitForFunction(fn=>Function('s','return '+fn)(JSON.parse(localStorage.getItem('prisma-current-v2')).state),condition);
  return snapshot();
 }
 async function menuAt(x,y){await page.mouse.click(x,y,{button:'right'});}
 async function keyboardMenu(target){await target.focus();await target.press('Shift+F10');}
 async function curveMenu(at=.08){
  const coords=await page.locator('.guide-hit').first().evaluate((el,f)=>{
   const p=el.getPointAtLength(el.getTotalLength()*f).matrixTransform(el.getScreenCTM());
   return {x:p.x,y:p.y};
  },at);
  await menuAt(coords.x,coords.y);return coords;
 }
 for(const search of ['','?grains']){
  await page.goto(origin+search);
  await page.waitForFunction(()=>window.prismaReady,null,{timeout:85000});
  const canvas=page.locator('#art'),frame=await canvas.boundingBox();
  const cx=frame.x+frame.width*.24,cy=frame.y+frame.height*.32;
  await menuAt(cx,cy);await action('Aggiungi attrattore qui');
  let state=await waitState('s.forcePoints.length===1');
  const expected=screenToForce(.24,.32,frame.width/frame.height,0,state),actual=state.forcePoints[0];
  assert.ok(Math.hypot(expected.x-actual.x,expected.y-actual.y)<.045,'campo al punto cliccato');
  const handle=page.locator('.force-handle').first();
  await handle.click({button:'right'});await action('Rendi repulsore');
  await waitState('s.forcePoints[0].strength<0');
  await keyboardMenu(handle);await action('Disattiva campo');await waitState('!s.forcePoints[0].enabled');
  await keyboardMenu(handle);await action(/^Annulla/);await waitState('s.forcePoints[0].enabled');
  await keyboardMenu(handle);await page.keyboard.press('Escape');
  assert.ok(await handle.evaluate(el=>document.activeElement===el),'Escape conserva il focus');
  await keyboardMenu(handle);await action('Elimina campo');await waitState('s.forcePoints.length===0');
  await keyboardMenu(canvas);await action('Aggiungi repulsore al centro');
  state=await waitState('s.forcePoints.length===1&&s.forcePoints[0].strength<0');
  assert.ok(Math.abs(state.forcePoints[0].x)+Math.abs(state.forcePoints[0].y)<1e-8);
  await keyboardMenu(canvas);await action('Disegna un percorso…');
  const hit=page.locator('.guide-hit').first();
  const click=await curveMenu(.06);
  await action('Inserisci nodo qui');state=await waitState('s.forcePaths[0].points.length===9');
  const rect=await canvas.boundingBox();
  const expectedKnot=screenToForce((click.x-rect.x)/rect.width,(click.y-rect.y)/rect.height,rect.width/rect.height,seedPath.z,state);
  const inserted=state.forcePaths[0].points[1];
  assert.ok(Math.hypot(inserted.x-expectedKnot.x,inserted.y-expectedKnot.y)<.045,'inserimento sul tratto cliccato e alla sua profondità');
  await keyboardMenu(page.locator('[data-guide-knot="1"]'));await action('Rimuovi nodo');
  state=await waitState('s.forcePaths[0].points.length===8');
  assert.deepEqual(state.forcePaths[0].points,points);
  await keyboardMenu(hit);await action('Apri percorso');await waitState('!s.forcePaths[0].closed');
  await keyboardMenu(hit);await action('Chiudi percorso');await waitState('s.forcePaths[0].closed');
  await keyboardMenu(hit);await action('Inverti verso di percorrenza');await waitState('s.forcePaths[0].direction===-1');
  await keyboardMenu(hit);await action('Respingi dal percorso');await waitState('s.forcePaths[0].mode==="avoid"');
  await keyboardMenu(hit);await action(/^Annulla/);await waitState('s.forcePaths[0].mode==="follow"');
  await keyboardMenu(hit);await action('Disattiva percorso');await waitState('!s.forcePaths[0].enabled');
  await keyboardMenu(hit);await action('Attiva percorso');await waitState('s.forcePaths[0].enabled');
  await keyboardMenu(hit);await action('Elimina percorso');await waitState('s.forcePaths.length===0');
  await page.locator('#undo').click();await waitState('s.forcePaths.length===1&&s.forcePaths[0].points.length===8');
 }
 assert.deepEqual(errors,[]);
 console.log('Campi e percorsi verificati in Chrome su superficie e granelli con clic destro, tastiera, inserimento a profondità 3D e Annulla.');
}finally{await browser.close();}
