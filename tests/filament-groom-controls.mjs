import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url),origin='http://localhost:8419/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 page.on('console',message=>{if(message.text().startsWith('Filaments · '))console.log(message.text());});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(!file)return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,studio))});
 });
 await page.goto(origin);
 const results=await page.evaluate(async selected=>{
  const {Renderer}=await import('/renderer.js');
  const {newCreation,normalizeCreation}=await import('/creative-model.js');
  const renderer=new Renderer(document.querySelector('canvas'));
  const state=normalizeCreation({...newCreation(),seed:1717,motions:{},scale:.9,emission:.45,
   bgMode:'solid',background:'#000000',palette:['#888888','#ffffff'],filLength:.48,filCount:420,
   filBranchAmount:.25,filWidth:.035,filColor:1,filCurl:.75,filVariation:.25,filRootShade:0,
   filBaseBlend:0,filCore:1,transparency:0,metal:0,iridescence:0,roughness:.7,gloss:.18});
  const cloud={...state,engine:'particles',grainSource:'cloud',sceneGrains:1,pCount:180,pSize:16,
   pOpacity:.8,pLinks:0,pTrailCount:0,filCount:1200,pLighting:1};
  const flowers={...cloud,pCount:0,pOpacity:0,botAttach:0,botShoots:1,botBranching:.9,
   botGrowth:0,botBranchGrowth:0,botLeafGrowth:0,botFlowerGrowth:.70,botBloom:1,filCount:2200};
  async function render(scene,preview){
   const options={preview,quality:preview?'fast':'full',samples:1};
   if(!await renderer.drawAccumulated(scene,0,180,180,options))throw Error('Incomplete filament frame');
   const glError=renderer.gl.getError();
   if(glError)throw Error('WebGL '+glError);
   return renderer.pixels().slice();
  }
  function difference(a,b){
   let pixels=0,absolute=0;
   for(let i=0;i<a.length;i+=4){
    const change=Math.max(...[0,1,2,3].map(channel=>Math.abs(a[i+channel]-b[i+channel])));
    if(change>3)pixels++;
    absolute+=change;
   }
   return {pixels,absolute};
  }
  function tintResponse(a,b){
   let red=0,blue=0;
   for(let i=0;i<a.length;i+=4){red+=a[i]-b[i];blue+=b[i+2]-a[i+2];}
   return {red,blue};
  }
  const alphaSum=frame=>frame.reduce((sum,value,i)=>sum+(i%4===3?value:0),0);
  const rows=[];
  try{
   const scenes=[
    ['opaque tubes',state,false],
    ['thin strands',{...state,filWidth:.004,filCount:1400},true],
    ['film',{...state,filCore:0,transparency:.5,thinFilm:.8,iridescence:.6,bgMode:'transparent'},false],
    ['grain anchors',cloud,true],['flower anchors',flowers,true]
   ];
   for(const [name,scene,preview] of scenes.filter(([label])=>!selected.length||selected.includes(label))){
    console.log('Filaments · '+name);
    const bare=await render({...scene,filLength:0},preview);
    const hidden=await render({...scene,filOpacity:0,filCore:1},preview);
    const full=await render(scene,preview);
    const faded=await render({...scene,filOpacity:.25},preview);
    const turns=await render({...scene,filCurlTurns:3.75},preview);
    const red=await render({...scene,filTintAmount:1,filTintColor:'#ff2200'},preview);
    const varied=await render({...scene,filTintAmount:1,filTintColor:'#ff2200',filColorScatter:1},preview);
    const blue=await render({...scene,filTintAmount:1,filTintColor:'#0033ff'},preview);
    const inactive=await render({...scene,filTintColor:'#ed1ddc'},preview);
    const legacy={...scene};
    for(const key of ['filTintColor','filTintAmount','filCurlTurns','filOpacity'])delete legacy[key];
    const previous=await render(legacy,preview);
    const row={name,untouchedHost:difference(bare,hidden),opacity:difference(full,faded),
     tint:tintResponse(red,blue),variation:difference(red,varied),inactiveTint:difference(full,inactive),legacy:difference(full,previous),
     curl:difference(full,turns)};
    if(name==='film'){
     row.alpha=[alphaSum(faded),alphaSum(full)];
    }
    if(name==='flower anchors'){
     const onlyHair={...scene,filCore:0,bgMode:'transparent'};
     const hiddenHair=await render({...onlyHair,filOpacity:0},false);
     const visibleHair=await render({...onlyHair,filOpacity:.6},false);
     row.flowerExport=[alphaSum(hiddenHair),alphaSum(visibleHair)];
    }
    rows.push(row);
    console.log('Filaments · '+JSON.stringify(row));
   }
   const straight={...cloud,filCurl:0};
   const a=await render(straight,true),b=await render({...straight,filCurlTurns:.25},true);
   return {rows,straight:difference(a,b)};
  }finally{renderer.dispose();}
 },process.argv.slice(2));
 for(const row of results.rows){
  assert.equal(row.untouchedHost.absolute,0,row.name+' host changed at zero opacity');
  assert.equal(row.inactiveTint.absolute,0,row.name+' inactive tint changed the image');
  assert.equal(row.legacy.absolute,0,row.name+' legacy state differs');
  assert(row.opacity.pixels>20,row.name+' opacity');
  assert(row.curl.pixels>20,row.name+' curl');
  assert(row.tint.red>100&&row.tint.blue>100,row.name+' independent red and blue tints');
  assert(row.variation.pixels>20,row.name+' color variation of individually dyed strands');
  if(row.alpha)assert(row.alpha[0]>0&&row.alpha[0]<row.alpha[1],row.name+' transparent export');
  if(row.flowerExport)assert(row.flowerExport[0]===0&&row.flowerExport[1]>100,'isolated flower hair in transparent export');
 }
 assert.equal(results.straight.absolute,0,'Changing turns must leave straight hairs intact');
}finally{await browser.close();}
