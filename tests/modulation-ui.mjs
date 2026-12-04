import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {trackSampler,sequenceLength,sequencePoints,tracePath} from '../modulation-view.js';
import {sampleFrame} from '../solid-renderer.js';
import {animationPhase} from '../animation-clock.js';
import {parameterUnits} from '../parameter-units.js';
import {META} from '../model.js';

const s=newCreation(),studio=new URL('../',import.meta.url),origin='http://localhost:8378/';
const signedSampler={base:2,range:META.focusDepth,bipolar:true,valueAt:t=>1+t};
const traced=tracePath(signedSampler,{width:200,height:45});
assert.equal(traced.min,0,'zero stays readable for a positive-only section of a signed curve');
assert.equal(tracePath({...signedSampler,base:-2,valueAt:t=>-1-t},{width:200,height:45}).max,0);
const continuous=tracePath({...signedSampler,base:0,range:META.rotateY,valueAt:t=>720*t},{width:200,height:45});
assert(continuous.max>=719.99,'a continuous rotation remains visible beyond the nominal angular range');
assert.equal(parameterUnits('rotateY',META.rotateY).format(-42),'-42°');
assert.equal(parameterUnits('pSize',META.pSize).format(4.5),'4,5 px');
assert.equal(parameterUnits('volume',META.volume).format(.8),'0,8');
assert.equal(parameterUnits('transparency',META.transparency).format(.2,{offset:true}),'+20 pp');
s.duration=20;s.motionPeriod=5;s.keepMotionSpeed=true;s.speed=2;
for(const key of ['volume','exposure','filLength','finishPaletteMap']){
 const path='motions.'+key,track=s.motions[key];
 Object.assign(track,{enabled:true,mode:'wave',amplitude:.35,cycles:2,phase:22,pace:.36,hold:.18,curve:'soft'});
 const mod=trackSampler(s,path);
 assert(tracePath(mod,{width:200,height:45}).d.length>500);
 for(let i=0;i<48;i++){
  const u=i/48,value=sampleFrame(s,animationPhase(s,2*Math.PI*u))[key];
  assert.equal(mod.valueAt(u),value,key);
 }
 const points=sequencePoints(s,path,16);
 Object.assign(track,{points,clock:'loop',mode:'points'});
 assert.equal(sequenceLength(track),16);
 const loaded=normalizeCreation(s);assert.deepEqual(loaded.motions[key].points,points,key);
 for(let i=0;i<16;i++){
  const t=(i+.4)/16;assert(Math.abs(trackSampler(loaded,path).valueAt(t)-mod.base-points[i].offset)<1e-8);
 }
}
const l=s.lights[0];Object.assign(l.pulse,{enabled:true,clock:'loop',mode:'points',points:[{at:0,offset:1,shape:'hold'},{at:.5,offset:-.3,shape:'hold'}]});
const loaded=normalizeCreation(s);
for(const u of [.1,.45,.65,.95]){
 assert.equal(trackSampler(loaded,'lights.'+l.id+'.pulse').valueAt(u),sampleFrame(loaded,animationPhase(loaded,u*2*Math.PI)).lights[0].power);
}
if(process.argv.includes('--model')){console.log('Wave, sequence, light, reload and loop-time sampling passed.');process.exit(0);}
// A two-period exposure envelope makes each subdivision legible in the
// desktop and touch checks; the repeated legacy clock was exercised above.
s.motionPeriod=20;Object.assign(s.motions.exposure,{cycles:2,amplitude:2.1,phase:20,pace:.22,hold:0});
s.rotateY=150;s.transparency=.45;
Object.assign(s.motions.rotateY,{enabled:true,mode:'points',clock:'loop',points:[{at:0,offset:50},{at:.5,offset:-30}]});
Object.assign(s.motions.transparency,{enabled:true,mode:'points',clock:'loop',points:[{at:0,offset:.35},{at:.5,offset:-.2}]});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const errors=[];
 const capture=process.argv.includes('--screenshots');
 if(capture)await mkdir('local/prisma-studio-v116/modulation',{recursive:true});
 for(const mobile of process.argv.includes('--desktop')?[false]:[false,true]){
  const page=await browser.newPage({viewport:mobile?{width:391,height:844}:{width:1400,height:910},hasTouch:mobile,serviceWorkers:'block'});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route(origin+'**',route=>{
   const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
   return route.fulfill({path:fileURLToPath(new URL(name,studio))}).catch(()=>route.fulfill({status:404}));
  });
  await page.addInitScript(project=>{if(!localStorage.getItem('prisma-current-v2')){
   localStorage.setItem('prisma-current-v2',JSON.stringify({name:'Sequenza',state:project,ratio:16/9,phase:0}));
   localStorage.setItem('prisma-preview-quality','fluid');
  }},s);
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
  async function motion(){
   await page.locator('#tabs [data-tab=motion]').last().evaluate(b=>b.click());
   await page.locator('#add-animation').selectOption('motions.exposure');
  }
  await page.goto(origin);await page.waitForFunction(()=>window.prismaReady,null,{timeout:90000});await motion();
  const mode=page.getByLabel('Tipo di automazione',{exact:true});
  await mode.selectOption('wave');
  const view=page.locator('.mod-oscillator');
  assert.equal(await view.locator('.mod-yzero').textContent(),'0 EV');
  const old=await view.locator('.mod-wave').getAttribute('d');
  await view.getByRole('button',{name:'Triangolo'}).click();
  assert.notEqual(await view.locator('.mod-wave').getAttribute('d'),old);
  await page.getByLabel('Scorri la forma d’onda').fill('3500');
  assert((await view.locator('output').textContent()).startsWith('3,5 s'));
  if(capture&&!mobile)await view.screenshot({path:'local/prisma-studio-v116/modulation/lfo.png'});
  await mode.selectOption('steps');const seq=page.locator('.mod-sequence');
  assert.equal(await seq.locator('.mod-yzero').textContent(),'0 EV');
  assert.equal(await seq.locator('.mod-steps').evaluate(el=>el.style.getPropertyValue('--step-zero')),'50%');
  assert.equal(await seq.locator('.mod-step').count(),8);
  await seq.getByLabel('Numero di passi').selectOption('16');
  assert.equal(await seq.locator('.mod-step').count(),16);
  const step=seq.getByRole('slider',{name:'Passo 5',exact:true});await step.scrollIntoViewIfNeeded();
  if(mobile)await step.tap({position:{x:4,y:65}});else await step.click({position:{x:4,y:75}});
  const input=seq.getByLabel('Valore del passo 5 (EV)',{exact:true});
  await input.fill('-.65');await input.press('Tab');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.exposure.points[4].offset===-.65);
  if(capture&&!mobile)await seq.screenshot({path:'local/prisma-studio-v116/modulation/sequenza.png'});
  await page.reload({waitUntil:'domcontentloaded',timeout:85000});await page.waitForFunction(()=>window.prismaReady,null,{timeout:85000});await motion();
  assert.equal(await mode.inputValue(),'steps');
  assert.equal((await stored()).motions.exposure.points[4].shape,'hold');
  const close=page.getByRole('button',{name:'Chiudi editor',exact:true});if(await close.count())await close.click();
  await page.locator('#add-animation').selectOption('motions.rotateY');
  const graph=page.locator('.automation-graph'),base=page.locator('.automation-reference');
  await graph.waitFor({state:'visible'});
  assert.equal(await base.textContent(),'Valore base · +150°');
  assert((await graph.locator('.automation-axis-value').allTextContents()).every(t=>t.endsWith('°')));
  const value=page.locator('[data-automation-value]');
  assert.equal(await value.inputValue(),'-160');
  const delta=page.getByRole('button',{name:'Scarto dal valore base',exact:true});
  await delta.click();assert.equal(await value.inputValue(),'50');
  assert((await graph.locator('[data-at="0"]').getAttribute('aria-label')).includes('+50°'));
  await value.fill('60');await value.press('Tab');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.rotateY.points[0].offset===60);
  await delta.click();assert.equal(await value.inputValue(),'-150');
  await page.getByRole('button',{name:'Ingrandisci curva',exact:true}).click();
  const allTicksVisible=()=>graph.evaluate(svg=>Array.from(svg.querySelectorAll('.automation-axis-value'))
   .every(el=>el.getBBox().x>=0&&el.getBBox().y>=0&&el.getBBox().y+el.getBBox().height<=svg.viewBox.baseVal.height));
  assert(await allTicksVisible());
  await page.getByRole('button',{name:'Riduci curva',exact:true}).click();
  if(await close.count())await close.click();
  await page.locator('#add-animation').selectOption('motions.transparency');
  await graph.waitFor({state:'visible'});
  assert.equal(await base.textContent(),'Valore base · 45%');
  assert.equal(await value.inputValue(),'80');
  await delta.click();
  assert.equal(await value.inputValue(),'35');
  assert((await graph.locator('[data-at="0"]').getAttribute('aria-label')).includes('+35 pp'));
  await value.fill('-10');await value.press('Tab');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.transparency.points[0].offset===-.1);
  if(await close.count())await close.click();
  await page.locator('#tabs [data-tab=photo]').last().evaluate(b=>b.click());
  const rack=page.locator('.finish-order-list');
  assert.equal(await rack.locator('.finish-look').count(),10);
  assert.equal(await rack.locator('[role=meter]').count(),10);
  const rgb=rack.locator('[data-finish-toggle=rgb]');await rgb.click();assert.equal(await rgb.getAttribute('aria-pressed'),'true');
  await rack.locator('[data-finish-move=rgb][data-step="-1"]').click();
  assert.equal(await rack.locator('li').first().getAttribute('data-finish-row'),'rgb');
  if(capture&&!mobile)await rack.screenshot({path:'local/prisma-studio-v116/modulation/effetti.png'});
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log((process.argv.includes('--desktop')?'Chrome desktop':'Chrome desktop and touch')+' · LFO, sequenze, punti, asse zero, unità, riapertura e ordine dei filtri verificati.');
}finally{await browser.close();}
