import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(path=>new URL(path,import.meta.url)).find(url=>existsSync(new URL('renderer.js',url)));
const {deformationRows,deformPoint}=await import(new URL('deformation-stack.js',studio));
const {newCreation,normalizeCreation}=await import(new URL('creative-model.js',studio));
const {presetDocument,readPreset}=await import(new URL('preset-files.js',studio));
const controls={deform1Kind:1,deform1Axis:1,deform1Gain:.95,deform1Width:.8,deform2Kind:2,deform2Axis:2,deform2Gain:-.72,deform2Width:.9,deform2Center:.25,deform3Kind:3,deform3Axis:0,deform3Gain:.8,deform3Width:.66};
assert.deepEqual(deformationRows(normalizeCreation({})),[]);
const state=normalizeCreation({...newCreation(),...controls,deformOrder:4});
state.motions.deform1Gain.enabled=true;
const restored=readPreset(JSON.stringify(presetDocument({name:'Ordine 3D',state}))).state;
assert.equal(restored.motions.deform1Gain.enabled,true);assert.equal(restored.deformOrder,4);
for(const [key,value] of Object.entries(controls))assert.equal(restored[key],value);
for(let order=0;order<6;order++){
 const rows=deformationRows({...state,deformOrder:order});
 for(let i=0;i<80;i++){
  const p=[Math.sin(i*.32)*1.8,Math.cos(i*.51)*1.2,Math.sin(i*.74)];
  const back=deformPoint(deformPoint(p,rows),rows,true);
  assert.ok(Math.hypot(...p.map((x,j)=>x-back[j]))<1e-10);
 }
}
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8418/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404})):route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async controls=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const renderer=new Renderer(document.querySelector('canvas'));
  const base={...newCreation(),palette:['#57beef','#c68957'],seed:153,stretchX:1.35,stretchY:.75,stretchZ:.68,
   pTravel:0,pSignal:0,pPulse:0,pBreath:0,pVortex:0,grain:0,pLinks:0,pTrailCount:0,background:'#000000'};
  const cloud={...base,engine:'particles',grainSource:'cloud',sceneGrains:1,pCount:4000,pOpacity:.75,pSize:2};
  const scenes={surface:{...base,baseForm:2},grains:cloud,filaments:{...base,filCore:0,filLength:.55,filWidth:.014,filCount:700},
   volume:{...cloud,pOpacity:0,pVolumeContinuity:1,pVolumeSource:2,pVolumeDensity:2.1,pVolumeFilaments:.4,pVolumeTurbulence:.45,pVolumeShadow:.55}};
  async function render(s,phase,final=false){
   const opts={quality:'balanced',preview:!final,cooperative:false,geometryBudget:1};
   if(!await renderer.prepareAsync(s,phase,opts))throw Error('Preparazione interrotta');
   const drawn=final?await renderer.drawTiled(s,phase,112,96,opts):renderer.draw(s,phase,112,96,opts);
   if(!drawn||renderer.gl.getError())throw Error('Rendering incompleto');
   return renderer.pixels().slice();
  }
  function diff(a,b){
   let pixels=0,peak=0;
   for(let i=0;i<a.length;i+=4){
    const change=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    if(change>4)pixels++;peak=Math.max(peak,change);
   }
   return {pixels,peak};
  }
  const report={};
  for(const [name,settings] of Object.entries(scenes)){
   const base=normalizeCreation(settings),s={...base,...controls};
   const neutral=await render(base,0),first=await render(s,0),reversed=await render({...s,deformOrder:5},0);
   const animated={...s,motions:{...s.motions,deform1Gain:{...s.motions.deform1Gain,enabled:true,amplitude:.65,cycles:1,clock:'loop'}}};
   const a=await render(animated,0),b=await render(animated,Math.PI*1.5),end=await render(animated,2*Math.PI);
   const reference=await render(s,0,true),changed=await render({...s,deformOrder:5},0,true);
   report[name]={enabled:diff(neutral,first),order:diff(first,reversed),animated:diff(a,b),loop:diff(a,end),exportOrder:diff(reference,changed)};
  }
  renderer.dispose();return report;
 },controls);
 console.log(JSON.stringify(results,null,2));
 for(const [shape,test] of Object.entries(results)){
  for(const check of ['enabled','order','animated','exportOrder'])assert.ok(test[check].pixels>10,JSON.stringify({shape,check,...test[check]}));
  assert.ok(test.loop.pixels===0,shape+' loop '+JSON.stringify(test.loop));
 }
 await page.goto(origin+'index.html');
 await page.locator('#tabs [data-tab="motion"]').click();
 const menu=key=>page.locator('#controls select[data-finish-select="'+key+'"]');
 const open=control=>control.evaluate(el=>{for(let node=el.closest('details');node;node=node.parentElement.closest('details'))node.open=true;});
 for(const [key,value] of [['deform1Kind','1'],['deform2Kind','2'],['deform2Axis','2'],['deformOrder','2']]){
  await open(menu(key));await menu(key).selectOption(value);
 }
 const amount=page.locator('#controls input[data-number="deform2Gain"]');
 await open(amount);await amount.fill('-48');await amount.press('Tab');
 await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('prisma-current-v2'))?.state;return s?.deformOrder===2&&s.deform2Gain===-.48;});
 const keys=['deform1Gain','deform1Center','deform1Width','deform2Gain','deform2Center','deform2Width'];
 for(const key of keys)assert.equal(await page.locator('#add-animation option[value="motions.'+key+'"]').count(),1,key);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state);
 assert.deepEqual([saved.deform1Kind,saved.deform2Kind,saved.deform2Axis,saved.deformOrder,saved.deform2Gain],[1,2,2,2,-.48]);
 console.log('Editor: due operazioni, ordine, asse, intensità e sei destinazioni di animazione verificati.');
}finally{await browser.close();}
