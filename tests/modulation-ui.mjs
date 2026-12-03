import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {trackSampler,sequenceLength,sequencePoints,tracePath} from '../modulation-view.js';
import {sampleFrame} from '../solid-renderer.js';
import {animationPhase} from '../animation-clock.js';

const s=newCreation(),studio=new URL('../',import.meta.url),origin='http://localhost:8378/';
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
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const errors=[];
 const capture=process.argv.includes('--screenshots');
 if(capture)await mkdir('local/prisma-studio-v116/modulation',{recursive:true});
 for(const mobile of [false,true]){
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
  const old=await view.locator('.mod-wave').getAttribute('d');
  await view.getByRole('button',{name:'Triangolo'}).click();
  assert.notEqual(await view.locator('.mod-wave').getAttribute('d'),old);
  await page.getByLabel('Scorri la forma d’onda').fill('3500');
  assert((await view.locator('output').textContent()).startsWith('3,5 s'));
  if(capture&&!mobile)await view.screenshot({path:'local/prisma-studio-v116/modulation/lfo.png'});
  await mode.selectOption('steps');const seq=page.locator('.mod-sequence');
  assert.equal(await seq.locator('.mod-step').count(),8);
  await seq.getByLabel('Numero di passi').selectOption('16');
  assert.equal(await seq.locator('.mod-step').count(),16);
  const step=seq.getByRole('slider',{name:'Passo 5',exact:true});await step.scrollIntoViewIfNeeded();
  if(mobile)await step.tap({position:{x:4,y:65}});else await step.click({position:{x:4,y:75}});
  const input=seq.getByLabel('Valore del passo 5',{exact:true});
  await input.fill('-.65');await input.press('Tab');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.motions.exposure.points[4].offset===-.65);
  if(capture&&!mobile)await seq.screenshot({path:'local/prisma-studio-v116/modulation/sequenza.png'});
  await page.reload();await page.waitForFunction(()=>window.prismaReady);await motion();
  assert.equal(await mode.inputValue(),'steps');
  assert.equal((await stored()).motions.exposure.points[4].shape,'hold');
  const close=page.getByRole('button',{name:'Chiudi editor',exact:true});if(await close.count())await close.click();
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
 console.log('Chrome desktop and touch: wave selection, seek, draw step, edit its actual value, reload, filter rack and order.');
}finally{await browser.close();}
