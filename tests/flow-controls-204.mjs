// Run with a fresh Chrome context. No microphone, system audio or live account.
import {chromium} from 'playwright';
import {stat,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({viewport:{width:1366,height:768},permissions:[],acceptDownloads:true});
 const errors=[];
 page.setDefaultTimeout(7500);
 page.on('pageerror',err=>{errors.push(err.message);console.log('error',err.message)});
 await page.addInitScript(()=>{
  window.uses=0;
  for(const key of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[key]=async()=>{uses++;throw Error('capture blocked')};
  window.AudioContext=class{constructor(){uses++;throw Error('audio blocked')}};
 });
 await page.goto(process.env.PRISMA_URL||server.url,{timeout:60000});
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
 await page.evaluate(async()=>{
  const entry=new URL('./playground-engine.js',document.baseURI);
  const app=document.querySelector('link[rel=modulepreload][href*="app.js"]');
  if(app&&!app.href.includes('regia-online'))entry.search=new URL(app.href).search;
  const {PlaygroundEngine:E}=await import(entry),original=E.prototype.captureManual;
  E.prototype.captureManual=function(){
   window.d=this;window.c=this.config;window.f=c.flow;
   return original.call(this);
  };
  window.delays=[];window.dragTimes=[];
  document.addEventListener('input',e=>{
   if(e.target.type==='range'){
    const start=performance.now();
    requestAnimationFrame(()=>delays.push(performance.now()-start));
    window.eventStart=start;
   }
  },true);
  document.addEventListener('input',e=>{if(e.target.type==='range')dragTimes.push(performance.now()-eventStart)});
 });
 const q=x=>page.locator('#playground '+x).first(),ev=(fn,arg)=>page.evaluate(fn,arg),click=x=>q(x).click(),panel=key=>click('[data-pg-view='+key+']');
 const wait=(fn,arg,timeout=20000)=>page.waitForFunction(fn,arg,{timeout});
 const ok=(v,msg)=>{if(!v){errors.push(msg);console.log('FAIL',msg)}};
 await page.click('#playground-open');
 await click('[data-pg-mode=flow]');
 await wait(()=>window.d?.decks.A&&d.decks.B&&!d.pending.A&&!d.pending.B,null,65000);
 const get=key=>ev(k=>{
  const [type,id,field]=k.split('.');
  if(type==='flow')return f[id];
  if(type==='sequence')return id==='depth'?c.sequence.depth:c.sequence.tracks[id-2].depth;
  if(type==='lfo')return c.lfos[Object.keys(c.lfos)[id-1]][field];
  return c[k];
 },key);
 let count=0;
 async function slide(k){
  const n=q('input[type=range][data-control="'+k+'"]:visible');
  await n.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const box=await n.boundingBox();
  assert(box&&box.width>15,k+' not visible');
  const {min,max,start}=await n.evaluate(el=>({min:+el.min,max:+el.max,start:+el.value}));
  const y=box.y+box.height/2;
  await page.mouse.move(box.x+box.width*.22,y);
  await page.mouse.down();
  const low=await n.evaluate(e=>+e.value);
  await page.mouse.move(box.x+box.width*.77,y,{steps:4});
  await page.mouse.up();
  const high=await n.evaluate(e=>+e.value);
  ok((high-low)/(max-min)>.45,k+' drag '+low+' '+high);
  const check=async v=>{
   const actual=await get(k);
   const num=await n.evaluate(el=>+el.closest('.pg-control').querySelector('[type=number]').value);
   ok(Math.abs(v-num)<.052&&Math.abs((max===100?v/100:v)-actual)<.00051,k+' state '+[v,num,actual]);
  };
  await check(high);
  for(const [key,val] of [['Home',min],['End',max]]){
   await n.press(key);await check(val);
  }
  const num=n.locator('xpath=ancestor::div[contains(@class,"pg-control")][1]').locator('[type=number]');
  await num.fill(String(start));await num.press('Tab');await check(start);
  count++;
 }
 const btn=(name,root='.pg-flow-panel')=>page.locator('#playground '+root).getByRole('button',{name,exact:true}).first();
 const mode=async id=>{await click('[data-flow-mode='+id+']');await wait(id=>f.mode===id,id)};
 const act=k=>click('[data-action="flow.'+k+'"]');
 const press=async (selector,test)=>{
  const was=await ev(test);await click(selector);ok(await ev(test)!==was,selector+' on');
  await click(selector);ok(await ev(test)===was,selector+' off');
 };
 await mode('single');
 for(const id of ['single','mix']){
  if(id==='mix')await mode(id);
  await click('.pg-evolution-depths summary');
  await click('.pg-variants summary');
  if(id==='mix')await q('.pg-variants input[type=checkbox]').uncheck();
  await press('[data-flow-pause]',()=>f.paused);
  await press('[data-vision]',()=>f.vision);
  await press('[data-flow-music]',()=>f.musicAuto);
  await press('[data-control="flow.fxEnabled"]',()=>f.fxEnabled);
  for(const mood of ['calm','electric','atmosphere','organic']){
   await click('[data-mood='+mood+']');ok(await ev(()=>f.mood)===mood,mood);
  }
  for(const s of await page.locator('#playground .pg-flow-panel select[data-control]:visible').all()){
   const key=await s.getAttribute('data-control'),vals=await s.evaluate(el=>Array.from(el.options,x=>x.value));
   for(const v of new Set([vals.at(-1),vals[1],vals[0]])){
    await s.selectOption(v);ok(await get(key)===v,key+' '+v);
   }
  }
  const keys=await page.locator('#playground .pg-flow-panel input[type=range]:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.control));
  assert.equal(keys.length,id==='single'?10:13);
  for(const key of keys)await slide(key);
  const num=q('.pg-flow-panel input[data-control="flow.intensity"]').locator('xpath=ancestor::div[contains(@class,"pg-control")][1]').locator('[type=number]');
  await num.fill('33.333');await num.press('Enter');ok(await ev(()=>Math.abs(f.intensity-.333)<.0001),'snap '+id);
  await num.fill('90');await num.press('Escape');ok(await ev(()=>Math.abs(f.intensity-.333)<.0001),'escape '+id);
  console.log(id,count,errors);
  await click('.pg-flow-panel .pg-live-take summary');
  const pad=q('.pg-flow-panel .pg-pad-xy');
  await pad.scrollIntoViewIfNeeded();
  await pad.click({position:{x:16,y:20}});
  await pad.press('ArrowRight');
  const y=await ev(()=>f.speed);
  await pad.press('ArrowUp');ok(await ev(()=>f.speed)>y,'pad up '+id);
  await pad.press('ArrowDown');ok(Math.abs(await ev(()=>f.speed)-y)<.00001,'pad down '+id);
  ok(await ev(()=>f.intensity<.25&&f.speed>1.3),'XY '+id);
  await act('steer');
  if(id==='single'){
   await panel('fx');
   const buses=await q('[data-rack=fx] select').locator('option').evaluateAll(ns=>ns.map(n=>n.value));
   ok(buses.length===2&&buses.includes('output')&&buses.includes(await ev(()=>f.singleDeck)),'single FX');
   await panel('flow');
   await act('next');ok(await ev(()=>f.elapsed<.6),'restart');
   await click('[data-solo-edit]');await q('.pg-parameter-search').waitFor();
   await page.keyboard.press('Escape');
   await btn('Dall’editor').click();await wait(()=>!d.pending[f.singleDeck],null,50000);
  }
 }
 await click('[data-flow-pause]');
 await q('.pg-variants input[type=checkbox]').check();
 await q('[data-control="flow.speed"]').press('Home');
 await q('[data-control="flow.mixLength"]').press('End');
 if(!await ev(()=>d.job))await act('next');
 else await click('[data-flow-pause]');
 await wait(()=>!f.paused&&!!d.job&&!d.job.ready,null,65000);
 await click('[data-flow-pause]');
 const value=await ev(()=>c.mix);await page.waitForTimeout(300);
 ok(Math.abs(await ev(()=>c.mix)-value)<.002,'pause during mix');
 const old=await ev(()=>d.job.seconds);
 await q('[data-control="flow.mixLength"]').press('Home');
 await wait(old=>d.job?.seconds<old,old,3000);
 await page.waitForTimeout(140);
 const shortened=await ev(()=>d.job.seconds);
 ok(Math.abs(shortened*8-old)<.002,'duration '+old+' '+shortened);
 await q('[data-control="flow.speed"]').press('End');
 await page.waitForTimeout(180);
 ok(Math.abs(await ev(()=>d.job.seconds)*12-shortened)<.002,'speed during mix');
 ok(Math.abs(await ev(()=>c.mix)-value)<.002,'hold playhead');
 const cycles=await ev(()=>d.flow.cycles);
 await act('next');
 await wait(n=>d.flow.cycles>n,cycles,6000);
 if(await ev(()=>f.fxEnabled))await click('[data-control="flow.fxEnabled"]');
 await panel('fx');
 await click('[data-restore-fx]');
 ok(await ev(()=>f.fxEnabled&&f.fxAmount>0),'reactivate FX');
 for(const id of ['A','B']){
  await click('[data-channel='+id+']');
  ok(await q('[data-rack=fx] select').inputValue()===id,'channel '+id);
 }
 for(const [name,test] of [['blackout',()=>c.blackout],['freeze',()=>c.freeze],['strobe',()=>c.strobe],['invert',()=>c.invert]])await press('[data-rack=fx] [data-performance='+name+']',test);
 for(const name of ['impact','flash']){
  await click('[data-performance='+name+']');
  ok(await ev(name=>d[name+'Until']>d.clock,name),name);
 }
 let fx=0;
 for(const bus of ['output','A','B']){
  await q('[data-rack=fx] select').selectOption(bus);
  if(bus==='B'){await press('[data-rack=fx] [data-b-monitor]',()=>c.previewB);await slide('bSignal');await slide('bDesaturation')}
  for(const n of await page.locator('#playground [data-effect]').all()){
   const key=await n.getAttribute('data-effect'),[,id,filter]=key.split('.');
   const level=()=>ev(([id,filter])=>c.liveFx[id][filter],[id,filter]);
   const start=await level();await n.click();
   ok(await level()!==start&&id===bus,key);
   if(bus==='output')await wait(k=>d.liveLevels.output[k]>0,filter,2500);
   await n.click();ok(await level()===start,key+' off');
   const hold=n.locator('..').getByRole('button',{name:/Tieni/});
   await hold.focus();await page.keyboard.down('Space');
   ok(await ev(([id,k])=>d.heldFx[id][k]>0,[id,filter]),key+' hold');
   await page.keyboard.up('Space');ok(await ev(([id,k])=>d.heldFx[id][k]===0,[id,filter]),key+' release');
   fx++;
  }
 }
 console.log('fx',fx,errors);
 await click('[data-performance=rewind]');
 ok(await ev(()=>Object.values(d.decks).every(x=>!x||x.phase<.65)),'rewind');
 await panel('mod');
 for(const id of [1,2]){
  await click('[data-performance="lfo.'+id+'.enabled"]');
  const card=page.locator('#playground .pg-lfo-strip').nth(id-1);
  const route=card.locator('.pg-link-line input[type=range]:enabled').first();
  const depth=await route.inputValue();
  const patch=()=>ev(i=>c.modulations.find(r=>r.source===Object.keys(c.lfos)[i]).depth,id-1);
  await route.press('Home');ok(await patch()===-1,'route -100 '+id);
  await route.press('End');ok(await patch()===1,'route +100 '+id);
  await route.fill(depth);
  const picker=card.locator('select').last(),total=await ev(()=>c.modulations.length);
  const chosen=await picker.locator('optgroup option:enabled').first().getAttribute('value');
  await picker.selectOption(chosen);await card.getByRole('button',{name:'Collega',exact:true}).click();
  ok(await ev(()=>c.modulations.length)===total+1,'connect '+id);
  await card.locator('.pg-link-remove').last().click();ok(await ev(()=>c.modulations.length)===total,'remove '+id);
  await slide('lfo.'+id+'.rate');await slide('lfo.'+id+'.depth');
 }
 await btn('Sequencer','.pg-mod-toolbar').click();
 await press('[data-performance=sequence]',()=>c.sequence.enabled);
 const division=q('[data-sequence-division]');
 for(const v of await division.locator('option').evaluateAll(ns=>ns.map(n=>n.value))){
  await division.selectOption(v);ok(await ev(()=>c.sequence.division)===+v,'division '+v);
 }
 let steps=0;
 for(const [i,row] of (await page.locator('#playground .pg-track').all()).entries()){
  const mute=row.locator('.pg-track-mute');
  const read=()=>ev(i=>[c.sequence,...c.sequence.tracks][i],i);
  const picker=row.locator('select');
  const current=(await read()).target;
  await picker.selectOption('master');ok((await read()).target==='master','track destination '+i);await picker.selectOption(current);
  const before=await read();await mute.click();ok((await read()).muted!==before.muted,'mute '+i);await mute.click();
  await row.locator('summary').click();await slide(i?'sequence.'+(i+1)+'.depth':'sequence.depth');
  await row.getByText('Svuota passi',{exact:true}).click();
  for(const n of await row.locator('[data-sequence-step]').all()){await n.click();steps++}
  ok((await read()).steps.every(Boolean),'steps '+i);
  await row.getByText('Ogni 4 passi',{exact:true}).click();
  ok((await read()).steps.filter(Boolean).length===4,'pattern '+i);
 }
 await click('.pg-rhythm-preset');ok(await ev(()=>c.sequence.enabled),'rhythm base');
 await btn('Matrice','.pg-mod-toolbar').click();
 await q('.pg-route-matrix table').waitFor();
 ok(!await q('.pg-route-matrix table').getByText('Mix',{exact:true}).count(),'matrix mix');
 ok(!await page.locator('#playground [data-rack=mod] optgroup option[value="mix"]:enabled').count(),'hidden Mix routes');
 const add=q('.pg-route-matrix td button[aria-label^=Collega]');
 const before=await ev(()=>c.modulations.length);
 const index=await add.evaluate(el=>[el.closest('tr').rowIndex,el.parentElement.cellIndex]);
 await add.click();
 const matrixCell=q('.pg-route-matrix tr:nth-child('+(index[0]+1)+') td:nth-child('+(index[1]+1)+')');
 const depth=matrixCell.locator('input');
 await depth.fill('-61');await depth.press('Tab');
 ok(await ev(()=>c.modulations.at(-1)?.depth)===-.61,'negative patch');
 await depth.press('Delete');ok(await ev(()=>c.modulations.length)===before,'disconnect');
 await btn('LFO','.pg-mod-toolbar').click();
 await panel('out');await slide('master');
 const resolution=q('[data-rack=out] select');await resolution.selectOption('360');ok(await ev(()=>c.resolution===360),'resolution');
 for(const [i,name] of ['autoQuality','alphaOutput'].entries()){
  const n=page.locator('#playground [data-rack=out] input[type=checkbox]').nth(i);
  const a=await ev(k=>c[k],name);await n.click();ok(await ev(k=>c[k],name)!==a,name);await n.click();
 }
 console.log('output',errors);
 await panel('flow');await mode('single');await click('.pg-header-mapping');await page.keyboard.press('Escape');
 const more=q('.pg-flow-panel .pg-live-take');
 if(!await more.evaluate(e=>e.open))await more.locator('summary').click();
 const download=async n=>{
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:12500}),n.click()]);
  const path=await file.path(),bytes=(await stat(path)).size;
  console.log(file.suggestedFilename(),bytes);
  ok(bytes>200,'empty '+file.suggestedFilename());
  return path;
 };
 await click('.pg-flow-evolution');
 await q('.pc-music-panel:popover-open').waitFor();
 await page.keyboard.press('Escape');
 if(!await ev(()=>f.vision))await click('[data-vision]');
 for(const sign of [1,-1,0]){
  await click('[data-flow-vote="'+sign+'"]');
  ok(await ev(()=>f.votes.length)===(sign===-1?2:1),'vote '+sign);
 }
 const record=q('[data-flow-record]');
 await record.click();await page.waitForTimeout(2600);
 ok(await record.getAttribute('aria-pressed')==='true','record video');
 await download(record);
 for(const name of ['Salva scena','Salva curve','Salva A/B'])await download(btn(name));
 const closeReview=async()=>{
  const dialog=page.locator('dialog.prisma-review[open]');
  await dialog.waitFor();await dialog.locator('input[type=range]').press('End');
  await dialog.locator('header button').click();
 };
 await btn('Rivedi A/B').click();await closeReview();
 const set=q('.pg-flow-panel [data-record-set]');
 await set.click();await page.waitForTimeout(1200);
 const file=await download(set);
 const [fileInput]=await Promise.all([page.waitForEvent('filechooser'),btn('Apri A/B').click()]);
 await fileInput.setFiles({name:'prova.prisma',mimeType:'application/octet-stream',buffer:await readFile(file)});await closeReview();
 await mode('mix');
 const seed=await ev(()=>f.seed);
 if(!await q('.pg-variants').evaluate(e=>e.open))await click('.pg-variants summary');
 await btn('Nuova sequenza').click();ok(await ev(()=>f.seed)!==seed,'seed');
 const prep=q('[data-flow-preflight]'),bank=()=>ev(()=>d.flow.requested||d.flow.bank.active);
 const initial=await bank();await prep.click();ok((await bank())!==initial,'preflight');await prep.click();ok((await bank())===initial,'cancel');
 const refine=q('button[aria-label="Rifinisci immagini ferme e loop"]');
 const state=await refine.getAttribute('aria-pressed');await refine.click();
 ok(await refine.getAttribute('aria-pressed')!==state,'refine');await refine.click();
 await click('.pg-screen-menu summary');await btn('Solo scena','.pg-screen-menu').click();
 ok(await page.locator('#playground').evaluate(n=>n.classList.contains('pg-clean')),'clean');
 await page.keyboard.press('Escape');
 await click('.pg-screen-menu summary');await btn('Schermo intero','.pg-screen-menu').click();
 await wait(()=>!!document.fullscreenElement||document.querySelector('.pg-status').textContent.includes('Schermo intero non'),null,3500);
 if(!await ev(()=>!!document.fullscreenElement)){
  console.log('fullscreen retry',await ev(()=>[document.fullscreenEnabled,document.hasFocus(),document.querySelector('.pg-status').textContent]));
  await page.bringToFront();await page.waitForTimeout(1400);await click('.pg-screen-menu summary');await btn('Schermo intero','.pg-screen-menu').click();
 }
 await wait(()=>!!document.fullscreenElement,null,3500);await ev(()=>document.exitFullscreen());
 await panel('out');
 const [program]=await Promise.all([page.waitForEvent('popup'),btn('Apri programma senza controlli','[data-rack=out]').click()]);
 await program.waitForLoadState('domcontentloaded');await program.waitForSelector('canvas:visible',{timeout:30000});
 await program.close();await page.bringToFront();
 await panel('flow');
 await click('.pg-menu summary');await download(btn('Esporta progetto JSON','.pg-menu'));
 const was=await ev(()=>f.paused);await page.keyboard.press('h');ok(await ev(()=>f.paused)!==was,'pause shortcut');await page.keyboard.press('h');
 await click('.pg-studio-return');
 await page.locator('#playground').waitFor({state:'hidden'});
 console.log({count,steps,fx,errors,stats:await ev(()=>{
  const p95=a=>a.sort((x,y)=>x-y)[Math.floor(a.length*.95)];
  return [dragTimes.length,p95(dragTimes),p95(delays),uses,d.lastRenderError];
 })});
 assert.equal(await ev(()=>uses),0);assert.equal(fx,30);assert.equal(steps,48);assert.deepEqual(errors,[]);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
