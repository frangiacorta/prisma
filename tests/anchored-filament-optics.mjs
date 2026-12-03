import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url),origin='http://localhost:8418/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}):
   route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {Renderer}=await import('/renderer.js');
  const {newCreation,normalizeCreation}=await import('/creative-model.js');
  const renderer=new Renderer(document.querySelector('canvas'));
  const base=normalizeCreation({...newCreation(),engine:'particles',grainSource:'cloud',sceneGrains:1,
   seed:1717,motions:{},grainMotion:false,pCount:180,pOpacity:.8,pSize:1.1,pLinks:0,pTrailCount:0,
   filLength:.65,filCount:4200,filBranchAmount:.66,filWidth:.014,filOpacity:1,filCore:0,
   filTintColor:'#ffffff',filTintAmount:.65,filCurl:.3,palette:['#a4a8ba','#d8c3b4'],
   metal:1,roughness:.06,gloss:1,transparency:0,emission:0,environmentPower:.7,pLighting:.65,
   iridescence:0,iridShift:.79,iridScale:1.65,pFilm:0,thinFilm:0,filmChroma:.8,filmPattern:.82,
   nacreIndependent:true,cellMorph:0,cellPearl:0,cellFilm:395,cellColorSpread:1,scale:.95,
   bgMode:'transparent',glow:0});
  const flowers={...base,pCount:0,pOpacity:0,botAttach:0,botShoots:1,botBranching:.9,
   botGrowth:0,botBranchGrowth:0,botLeafGrowth:0,botFlowerGrowth:.70,botBloom:1};
  async function render(s,phase=0){
   if(!await renderer.drawAccumulated(s,phase,180,180,{quality:'full',preview:false,samples:1}))throw Error('Incomplete filament frame');
   assertContext(renderer.gl.getError());
   return renderer.pixels().slice();
  }
  function assertContext(error){if(error)throw Error('WebGL '+error);}
  function difference(a,b){
   let pixels=0,color=0;
   for(let i=0;i<a.length;i+=4){
    const r=a[i]-b[i],g=a[i+1]-b[i+1],blue=a[i+2]-b[i+2];
    if(Math.max(Math.abs(r-g),Math.abs(blue-g),Math.abs(r-blue))>3)pixels++;
    color+=Math.abs(r-g)+Math.abs(blue-g);
   }
   return {pixels,color};
  }
  const rows=[];
  try{
   for(const [name,state] of [['grain',base],['flower',flowers]]){
    const blank=await render({...state,filOpacity:0});
    const neutral=await render(state);
    const pearl=await render({...state,cellPearl:.69});
    const iridescent=await render({...state,iridescence:1});
    const coated=await render({...state,thinFilm:1,pFilm:1});
    const both=await render({...state,thinFilm:1,pFilm:1,iridescence:1});
    const silk=await render({...state,pFiberSheen:1});
    const narrow={...state,filWidth:.0015};
    const narrowA=await render(narrow),narrowB=await render({...narrow,pFilm:1,thinFilm:1,cellPearl:.69,iridescence:1});
    const filmTrack={enabled:true,mode:'points',clock:'loop',points:[{at:0,offset:0},{at:.5,offset:1}]};
    const animated=await render({...state,motions:{thinFilm:filmTrack}},Math.PI);
    const filmProgram=renderer.implementations?.particles||renderer.impl;
    const coatingValue=()=>{const p=filmProgram.surfaceWeb.filaments.program;return renderer.gl.getUniform(p.program,filmProgram.loc(p,'uFilmLayer'))[0];};
    const animatedAmount=coatingValue();
    const legacy=await render({...state,motions:{pFilm:filmTrack}},Math.PI);
    const legacyAmount=coatingValue();
    const staticFilm=await render({...state,pFilm:1,thinFilm:1},Math.PI);
    rows.push({name,blankAlpha:blank.reduce((alpha,value,i)=>alpha+(i%4===3?value:0),0),
     animatedAmount,legacyAmount,
     animatedMatchesFilm:difference(animated,staticFilm),legacyMatchesFilm:difference(legacy,staticFilm),
     pearl:difference(neutral,pearl),iridescence:difference(neutral,iridescent),film:difference(neutral,coated),
     iridescenceThroughFilm:difference(coated,both),silk:difference(neutral,silk),thin:difference(narrowA,narrowB)});
   }
   return rows;
  }finally{renderer.dispose();}
 });
 console.log(JSON.stringify(results,null,2));
 for(const row of results){
  assert.equal(row.blankAlpha,0,row.name+' check must isolate the hair');
  assert.equal(row.animatedAmount,1,row.name+' shared film automation');
  assert.equal(row.legacyAmount,1,row.name+' legacy film automation');
  assert(row.animatedMatchesFilm.pixels<3&&row.legacyMatchesFilm.pixels<3,row.name+' rendered animated film');
  for(const key of ['pearl','iridescence','film','iridescenceThroughFilm','silk','thin']){
   assert(row[key].pixels>10&&row[key].color>150,row.name+' '+key+' must change colour on the visible strands');
  }
 }
}finally{await browser.close();}
