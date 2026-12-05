import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(p=>new URL(p,import.meta.url)).find(u=>existsSync(new URL('renderer.js',u)));
const origin='http://localhost:8413/',browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}):route.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 page.on('console',message=>console.log(message.text()));
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const [{Renderer},{newCreation,normalizeCreation}]=await Promise.all([import('./renderer.js'),import('./creative-model.js')]);
  const w=176,h=128,r=new Renderer(document.createElement('canvas'));
  const base={...newCreation(),rotateX:0,rotateY:0,rotateZ:0,stretchX:1,stretchY:1,stretchZ:1,scale:.97,
   palette:['#ff7848','#3174ff'],background:'#000000',grain:0,pLinks:0,pTrailCount:0,animateRotation:false,
   pSize:3.4,pSizeVar:.2,pSizeSpread:0,pCount:4000,pOpacity:.78,pTravel:0,pReentry:0,grainMotion:false};
  async function render(s,final=false,phase=0){
   const o={preview:!final,quality:final?'final':'fit',cooperative:false,geometryBudget:1,samples:1};
   if(!await r.prepareAsync(s,phase,o))throw Error('Preparazione interrotta');
   const ok=final?await r.drawTiled(s,phase,w,h,o):r.draw(s,phase,w,h,o);
   if(!ok||!await r.waitForGpu(o)||r.gl.getError())throw Error('Rendering incompleto');
   return r.pixels().slice();
  }
  function diff(a,b){
   let pixels=0,centerX=0;
   for(let i=0;i<a.length;i+=4){
    if(Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))<=4)continue;
    pixels++;centerX+=(i/4%w+.5)/w;
   }
   return {pixels,centerX:centerX/Math.max(1,pixels)};
  }
  const cloud={grainSource:'cloud',sceneGrains:1,engine:'particles'};
  const strands={filLength:.26,filCount:420,filWidth:.014,filCore:0,filVariation:.35,filBend:.13,filFrizz:.04};
  const scenes={surface:{},grains:cloud,bodyGrains:{sceneGrains:1,grainSource:'body'},surfaceHair:strands,cloudHair:{...cloud,...strands,pCount:480}};
  const images={};
  try{
   for(const [name,settings] of Object.entries(scenes)){
    const state=normalizeCreation({...base,scale:.82,baseForm:2,stretchX:1.28,stretchY:.75,pFamily:1,...settings});
    const s={...state,fieldX:.48,fieldY:.26,fieldRadius:1.5,fieldSoftness:.7,fieldAngle:30,fieldTilt:-12};
    const normal=await render(s);
    const shift=await render({...s,fieldShift:.6}),twist=await render({...s,fieldTwist:95});
    const both={...s,fieldShift:.6,fieldTwist:95};
    const mixed=await render(both),outside=await render({...both,fieldX:25});
    const off=await render({...s,fieldX:-25});
    const motion={enabled:true,amplitude:.75,cycles:1,phase:0,direction:1,curve:'sine',pace:0,pacePhase:0,hold:0,mode:'wave',clock:'loop'};
    const animated={...s,fieldTwist:40,motions:{...s.motions,fieldShift:motion},_timelinePhase:0};
    const frame1=await render(animated),quarter=await render({...animated,_timelinePhase:Math.PI/2},false,Math.PI/2);
    const frameEnd=await render({...animated,_timelinePhase:Math.PI*2},false,Math.PI*2);
    const plainExport=await render(s,true),fieldExport=await render(both,true);
    const distantExport=name==='surface'?await render({...both,fieldX:25},true):null;
    images[name]={shift:diff(normal,shift).pixels,twist:diff(normal,twist).pixels,both:diff(normal,mixed).pixels,
     outside:diff(normal,outside).pixels,off:diff(normal,off).pixels,quarter:diff(frame1,quarter).pixels,loop:diff(frame1,frameEnd).pixels,
     loopBytes:frame1.reduce((n,value,i)=>n+(value!==frameEnd[i]),0),
     outsideBytes:normal.reduce((n,value,i)=>n+(value!==outside[i]),0),
     distantExportBytes:distantExport?plainExport.reduce((n,value,i)=>n+(value!==distantExport[i]),0):0,
     neutralBytes:normal.reduce((n,value,i)=>n+(value!==off[i]),0),
     exported:diff(plainExport,fieldExport).pixels,background:fieldExport.slice(0,3).join(',')};
    console.log(JSON.stringify({name,...images[name]}));
   }
  }finally{r.dispose();}
  return images;
 });
 console.log(JSON.stringify(results));
 for(const [name,row] of Object.entries(results)){
  assert.ok(row.shift>40&&row.twist>40&&row.both>40&&row.quarter>40&&row.exported>40,name+' '+JSON.stringify(row));
  if(name==='surface'){assert.equal(row.outsideBytes,0,name+' distant field');assert.equal(row.distantExportBytes,0,name+' distant export');}
  assert.equal(row.outside,0,name+' distant field');assert.equal(row.background,'0,0,0',name+' export background');
  assert.equal(row.neutralBytes,0,name+' neutral');assert.equal(row.loopBytes,0,name+' animated loop');
 }
}finally{await browser.close();}
