import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {normalizePlayground,modTarget} from '../playground-model.js';
import {flowModulationAllowed} from '../playground-signals.js';

const legacy=normalizePlayground({version:2});
assert.equal(legacy.bDesaturation,0);assert.equal(legacy.bSignal,1);assert.equal(legacy.previewB,false);
for(const key of ['bSignal','bDesaturation'])assert.ok(modTarget(key)&&flowModulationAllowed(key));
const root=process.env.PRISMA_STUDIO_ROOT||fileURLToPath(new URL('../',import.meta.url));
const origin=process.env.PRISMA_MIXER_URL||'http://localhost:8418/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1510,height:945},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
 page.setDefaultTimeout(75000);
 await page.addInitScript(()=>localStorage.setItem('prisma-still-refinement','off'));
 if(!process.env.PRISMA_MIXER_URL)await page.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1))||'index.html';
  return r.fulfill({path:path.join(root,file)}).catch(()=>r.fulfill({status:404}));
 });
 await page.goto(origin);await page.locator('#playground-open').click();
 await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B);
 console.log('Mixer aperto');
 await page.evaluate(async()=>{
  const p=window.prismaPlayground,e=p.engine;
  for(const id of ['A','B']){
   const state=structuredClone(e.decks[id].state);
   Object.assign(state,{background:id==='A'?'#192039':'#0b633d',bgMode:'solid',palette:[id==='A'?'#e98d7f':'#9bec58'],
    lobeAmount:id==='A'?.33:.45,lobes:id==='A'?7:4,stretchY:id==='A'?.75:1,roughness:.3});
   await p.loadScene(id,{name:id==='A'?'Corallo':'Smeraldo',state,ratio:16/9,phase:0,playing:false});
  }
  e.config.autoQuality=false;e.config.resolution=360;p.setControl('mix',0);
  window.pixels=canvas=>{
   const out=document.createElement('canvas');out.width=64;out.height=36;
   const ctx=out.getContext('2d');ctx.drawImage(canvas,0,0,64,36);
   return Array.from(ctx.getImageData(0,0,64,36).data);
  };
 });
 const pg=page.locator('#playground'),program=pg.locator('#playground-output'),monitor=pg.locator('.pg-b-monitor canvas');
 console.log('Scene in A e B');
 const image=locator=>locator.evaluate(el=>window.pixels(el));
 await pg.getByRole('button',{name:'Controlli scena B'}).click();
 await pg.locator('[data-pg-deck=B]').getByRole('button',{name:'Monitor B',exact:true}).click();
 await pg.locator('[data-pg-deck=B]').getByRole('button',{name:'Colore di B'}).click();
 await page.waitForFunction(()=>{
  const e=prismaPlayground.engine;
  return e.decks.A.frames>0&&e.decks.B.frames>0&&e.outputMix===0&&document.querySelector('.pg-b-monitor canvas').height===360;
 });
 const waitColor=amount=>page.waitForFunction(x=>Math.abs(prismaPlayground.getStatus().bColor.amount-x)<.00001,amount);
 const setNumber=async(name,value)=>{
  const n=pg.getByRole('spinbutton',{name});await n.fill(String(value));await n.press('Tab');
 };
 const originalProgram=await image(program),originalB=await image(monitor);
 await setNumber(/Desaturazione massima/,80);await setNumber(/Segnale di modulazione/,0);
 await waitColor(.4);
 const middleB=await image(monitor);assert.notDeepEqual(middleB,originalB);
 await setNumber(/Segnale di modulazione/,1);await waitColor(.8);
 const treatedB=await image(monitor);assert.notDeepEqual(treatedB,middleB);
 assert.deepEqual(await image(program),originalProgram);
 await page.evaluate(()=>prismaPlayground.setControl('mix',1));
 await page.waitForFunction(()=>prismaPlayground.getStatus().outputMix===1);
 const bOnAir=await image(program);
 const maxByteError=Math.max(...bOnAir.map((x,i)=>Math.abs(x-treatedB[i])));
 assert.ok(maxByteError<=1,'B preview versus program '+maxByteError);
 await setNumber(/Segnale di modulazione/,-1);await waitColor(0);
 assert.deepEqual(await image(monitor),originalB);
 await pg.locator('.pg-menu').filter({has:page.locator('.pg-header-mapping')}).locator('summary').click();
 await pg.getByRole('button',{name:'Mappature',exact:true}).click();
 const mapping=pg.locator('dialog[open]');
 await mapping.getByRole('combobox',{name:'Controllo',exact:true}).selectOption('bSignal');
 await mapping.getByRole('button',{name:'Rotella',exact:true}).click();
 await page.keyboard.press('Escape');
 await page.evaluate(()=>{
  const p=prismaPlayground,e=p.engine;
  p.setControl('mix',0);p.setControl('bSignal',.5);
  e.config.modulations=[{source:'sine',target:'bSignal',depth:1,rate:1}];
  e.config.lfos.sine={enabled:true,rate:1,depth:1};
 });
 const samples=await page.evaluate(async()=>{
  const values=[];for(let i=0;i<32;i++){await new Promise(r=>setTimeout(r,45));values.push(prismaPlayground.getStatus().bColor.amount);}return values;
 });
 assert.ok(Math.max(...samples)-Math.min(...samples)>.15,'Effective LFO range '+Math.min(...samples)+'..'+Math.max(...samples));
 const snapshot=await page.evaluate(()=>prismaPlayground.getSnapshot());
 const copy=normalizePlayground(JSON.parse(JSON.stringify(snapshot)));
 assert.equal(copy.bDesaturation,.8);assert.equal(copy.previewB,true);
 assert.equal(copy.bSignal,0);assert.equal(copy.modulations[0].target,'bSignal');
 assert.equal(copy.bindings.bSignal.input.control,'wheel');
 if(process.env.PRISMA_AB_MONITOR_SHOT)await page.screenshot({path:process.env.PRISMA_AB_MONITOR_SHOT});
 await pg.getByRole('button',{name:'Schermo intero per il monitor B'}).click();
 await page.waitForFunction(()=>document.fullscreenElement?.classList.contains('pg-b-monitor'));
 assert.deepEqual(await image(program),originalProgram);
 await page.evaluate(()=>document.exitFullscreen());
 const frames=await page.evaluate(()=>{
  const p=prismaPlayground,e=p.engine,d=e.decks.B;
  d.state.motions.rotateY={...d.state.motions.rotateY,enabled:true,amplitude:360,cycles:1,clock:'loop',mode:'cycle',direction:1};
  e.refresh('B');p.setControl('play:B',1);return d.frames;
 });
 await page.waitForFunction(n=>prismaPlayground.engine.decks.B.frames>=n+3,frames);
 assert.deepEqual(await image(program),originalProgram);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,publicProgramUnchanged:true,maxPreviewVsProgramByteError:maxByteError,
  modulatedRange:[Math.min(...samples),Math.max(...samples)],restoredSignal:copy.bSignal}));
}finally{await browser.close();}
