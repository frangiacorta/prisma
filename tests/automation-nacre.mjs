import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {normalizeCreation,newCreation} from '../creative-model.js';
import {readPreset,presetDocument} from '../preset-files.js';
import {sampleFrame} from '../solid-renderer.js';
import {normalizeMotionPoints,motionPointOffset} from '../motion-keyframes.js';
import {nacreStrength} from '../cellular-form.js';
import {animationPhase} from '../animation-clock.js';

const studio=new URL('../',import.meta.url),origin='http://localhost:8378/';
const recipe=async slug=>JSON.parse(await readFile(new URL('previews/'+slug+'.prisma.json',studio),'utf8'));
const membrane=await recipe('membrana-ricircolo'),reticolo=await recipe('reticolo-giunzioni');
const nacre=await recipe('nacre-traslucida');
const baseline=newCreation();
assert.equal(baseline.cellPearl,0);
assert.equal(nacreStrength(normalizeCreation({...nacre.state,cellMorph:0})),0);
assert.equal(nacreStrength(normalizeCreation(nacre.state)),nacre.state.cellPearl);
const old=.5*nacre.state.cellPearl;
assert.equal(nacreStrength(normalizeCreation({...nacre.state,cellMorph:.5})),old);
const points=normalizeMotionPoints([
 {at:0,offset:-.8,shape:'ease',tension:.66},{at:.32,offset:.35,shape:'hold'},
 {at:.55,offset:-.3,shape:'smooth',tension:-.45}
],['Esposizione',-3,3,.01]);
assert.equal(motionPointOffset(points,.5),.35);
assert.equal(motionPointOffset(points,1),-.8);
assert(motionPointOffset(points,.16)<-.4);
const setup={...baseline,exposure:0,duration:20,motionPeriod:7,keepMotionSpeed:true,motions:{...baseline.motions,exposure:{
 enabled:true,mode:'points',clock:'loop',points
}}};
const reopened=readPreset(JSON.stringify(presetDocument({state:setup}))).state;
assert.deepEqual(reopened.motions.exposure.points,points);
assert.equal(reopened.motions.exposure.clock,'loop');
assert.equal(sampleFrame(reopened,animationPhase(reopened,Math.PI)).exposure,.35);
const legacy=readPreset(JSON.stringify({...membrane,state:{...membrane.state,duration:40,motionPeriod:20}})).state;
const a=sampleFrame(legacy,animationPhase(legacy,Math.PI/2)),b=sampleFrame(legacy,animationPhase(legacy,3*Math.PI/2));
assert(Math.abs(a.dispersion-b.dispersion)<1e-8);

const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];
function wire(page){
 page.on('pageerror',err=>errors.push(err.message));
 return page.route(origin+'**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(name,studio))}).catch(()=>route.fulfill({status:404}));
 });
}
try{
 let images={};
 if(!process.argv.includes('--ui')){
 const lab=await browser.newPage({serviceWorkers:'block'});await wire(lab);
 await lab.route(origin+'blank.html',route=>route.fulfill({body:'<!doctype html>'}));
 await lab.goto(origin+'blank.html');
 console.log('Chrome: rendering the coating cases');
 images=await lab.evaluate(async source=>{
  const {Renderer}=await import('/renderer.js'),{sampleFrame}=await import('/solid-renderer.js');
  const {normalizeCreation}=await import('/creative-model.js');
  const canvas=document.createElement('canvas'),out=document.createElement('canvas'),r=new Renderer(canvas);
  out.width=out.height=144;
  const ctx=out.getContext('2d',{willReadFrequently:true}),values={};
  try{
   for(const zone of ['solid','cloud','body','mix']){
    const base=normalizeCreation({...source,baseForm:2,cellMorph:0,cellPearl:0,cellColorSpread:.85,
     scale:.86,engine:zone==='cloud'?'particles':'solid',grainSource:zone==='cloud'?'cloud':'body',
     sceneGrains:{solid:0,cloud:1,body:1,mix:.5}[zone],pCount:22000,pSize:4,pOpacity:.78,pLighting:1,
     transparency:0,roughness:.36,palette:['#acafb1']});
    const snapshot=async patch=>{
      await r.drawAccumulated({...base,...patch},0,144,144,{samples:1,quality:'fast',preview:false});
      ctx.drawImage(canvas,0,0,144,144);
      const pixels=ctx.getImageData(0,0,144,144).data;
      if(r.gl.getError())throw Error('WebGL '+zone);
      return pixels;
    };
    const off=await snapshot({}),on=await snapshot({cellPearl:.9}),shift=await snapshot({cellPearl:.9,cellFilm:615});
    const variation=await snapshot({cellPearl:.9,cellColorSpread:0});
    const diff=(a,b)=>a.reduce((d,v,i)=>d+(i%4!==3?Math.abs(v-b[i]):0),0)/a.length;
    values[zone]={nacre:diff(off,on),thickness:diff(on,shift),variation:diff(on,variation)};
   }
   return values;
  }finally{r.dispose();}
 },baseline);
 console.log(JSON.stringify(images));
 for(const [kind,result] of Object.entries(images)){
  assert(result.nacre>.2&&result.thickness>.035&&result.variation>.02,kind+JSON.stringify(result));
 }

 await lab.close();
 }
 if(!process.argv.includes('--materials')){
 const capture=process.argv.includes('--screenshots');
 if(capture)await mkdir('local/prisma-automation-v115',{recursive:true});
 for(const [doc,key,mobile] of [[membrane,'exposure',false],[reticolo,'scale',true]]){
  const page=await browser.newPage({viewport:mobile?{width:391,height:844}:{width:1390,height:875},hasTouch:mobile,serviceWorkers:'block'});
  await wire(page);
  await page.addInitScript(project=>{
   if(!localStorage.getItem('prisma-current-v2')){
    localStorage.setItem('prisma-current-v2',JSON.stringify(project));
    localStorage.setItem('prisma-preview-quality','fluid');
   }
  },doc);
  await page.goto(origin);
  await page.waitForFunction(()=>window.prismaReady,{},{timeout:90000});
  if(await page.locator('#play').getAttribute('aria-label')==='Metti in pausa')await page.locator('#play').click();
  await page.locator('#tabs [data-tab=motion]').last().evaluate(b=>b.click());
  const trigger=page.locator('[data-animate-path="motions.'+key+'"]').first();
  await trigger.evaluate(b=>b.click());
  const plot=page.locator('#animation-editor svg.automation-graph');
  await plot.waitFor({state:'visible'});
  console.log(doc.name+': editing the curve');
  const selected=page.locator('.automation-selected');
  assert(await plot.locator('[data-at]').count()>10);
  const duration=doc.state.duration/doc.state.speed;
  await page.locator('.automation-transport input').fill('5000');
  const status=await page.locator('.automation-time').textContent();
  assert(status.includes((duration/2).toLocaleString('it-IT')),status+' expected '+duration/2);
  await selected.getByLabel('Curva in uscita').selectOption('ease');
  await plot.locator('[data-tension]').waitFor({state:'visible'});
  const tension=plot.locator('[data-tension]');
  // Keyboard editing keeps focus and commits in one reversible step.
  if(mobile)await selected.getByLabel('Regola pendenza').fill('25');else await tension.press('ArrowDown');
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions[k].points[0].tension===.25,key);
  const number=selected.locator('[data-automation-value]');
  await number.fill(key==='exposure'?'-0.43':'1.4');await number.press('Tab');
  await page.waitForFunction(k=>Math.abs(JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions[k].points[0].offset)>0.03,key);
  const count=await plot.locator('[data-at]').count();
  const bounds=await plot.boundingBox();
  assert(bounds.width>240);
  await plot.scrollIntoViewIfNeeded();
  const position=await plot.evaluate(svg=>{
   const rect=svg.getBoundingClientRect();
   const marks=[...svg.querySelectorAll('[data-at],[data-tension]')].map(el=>el.getBoundingClientRect());
   let best={distance:-1};
   for(const fx of [.24,.35,.46,.57,.68,.78])for(const fy of [.19,.33,.51,.69,.79]){
    const x=rect.width*fx,y=rect.height*fy;
    const distance=Math.min(...marks.map(m=>Math.hypot(rect.left+x-m.left-m.width/2,rect.top+y-m.top-m.height/2)));
    if(distance>best.distance)best={x,y,distance};
   }
   return {x:best.x,y:best.y};
  });
  if(mobile)await plot.tap({position});else await plot.click({position});
  assert.equal(await plot.locator('[data-at]').count(),count+1);
  if(!mobile){
   const initial=await plot.locator('.automation-key[aria-pressed=true]').boundingBox();
   await page.mouse.move(initial.x+initial.width/2,initial.y+initial.height/2);
   await page.mouse.down();
   await page.mouse.move(initial.x+initial.width/2+6,initial.y+initial.height/2+17,{steps:5});
   await page.mouse.up();
   assert.equal(await plot.locator('[data-at]').count(),count+1);
  }
  await page.getByRole('button',{name:'Ingrandisci curva'}).click();
  assert.equal(await page.locator('.automation-expanded').count(),1);
  if(capture)await page.locator('.automation-expanded').screenshot({path:'local/prisma-automation-v115/'+(mobile?'mobile':'desktop')+'.png'});
  await page.getByRole('button',{name:'Riduci curva'}).click();
  await page.reload({waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>window.prismaReady,null,{timeout:90000});
  const stored=await page.evaluate(k=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions[k].points[0],key);
  assert(stored.shape==='ease'&&stored.tension===.25);
  await page.close();
 }
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({nacre:images,automation:'Desktop and mobile, import and reload, seek, segment tension and signed value'}));
}finally{await browser.close();}
