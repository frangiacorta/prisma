import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

// Keep the full production camera, botanical shaders, optics and compositing.
// One enlarged floret makes changes to individual petals measurable without
// neighbouring flowers obscuring its centre or filling its silhouette.
const files=new URL('../',import.meta.url),origin='http://localhost:8417/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(origin+'**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  return name?route.fulfill({path:fileURLToPath(new URL(name,files))}):
   route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {Renderer}=await import('/renderer.js'),{readPreset}=await import('/preset-files.js');
  const preset=readPreset(await fetch('/previews/crescita-botanica.prisma.json').then(r=>r.json())).state;
  const s={...preset,motions:{},botGrowth:1,botBranchGrowth:1,botLeafGrowth:1,botFlowerGrowth:1,botBloom:1,
   botBloomDelay:0,botAttach:0,botShoots:1,botFlowerSize:1,botFlowerDepth:1,filWind:0,pCount:0,
   rotateX:0,rotateY:0,rotateZ:0,scale:1.55,positionX:0,positionY:0,structWeaveReach:1,
   palette:['#467641','#e2bed9','#853070'],pOpacity:0,focusBlur:0,bgMode:'solid',background:'#000000',
   background2:'#000000',transparency:0,finishEnabled:false};
  const r=new Renderer(document.querySelector('canvas')),opts={quality:'final',samples:1,trackTiming:false,cooperative:false};
  try{
   await r.prepareAsync(s,0,opts);
   const pass=r.impl.surfaceWeb.botanical;
   const empty=new Uint32Array(96),one=new Uint32Array(96).fill(1);
   const blossom=Float32Array.from([0,1.38,0,0,0,0,1,0,.68,Math.PI/2,-1,.5,1,.65,0,.36]);
   pass.seed=s.seed;pass.graph={organs:blossom,organForks:new Float32Array(4),stems:new Float32Array(0),
    stemForks:new Float32Array(0),counts:[empty,one]};
   pass.leaves={records:new Float32Array(0),forks:new Float32Array(0),counts:empty};
   pass.reduced=new Map();pass.fields=new Map();
   async function frame(changes={},phase=0){
    if(!await r.drawAccumulated({...s,...changes},phase,192,192,opts))throw Error('Fotogramma incompleto');
    if(r.gl.getError())throw Error('Errore WebGL');
    return r.pixels().slice();
   }
   function difference(a,b){
    let count=0;
    for(let i=0;i<a.length;i+=4){
     if(Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))>3)count++;
    }
    return count;
   }
   const original=await frame(),blank=await frame({botBloom:0}),core=await frame({botPetalOpacity:0});
   const hidden={botPetalOpacity:0,botPetalTintColor:'#0022ff',botPetalTintAmount:1,botPetalColorVariation:1,
    botPetalCount:11,botPetalWidth:2,botPetalTip:1,botPetalFoldVariation:-1,botPetalSizeVariation:1};
   const controls={botPetalCount:2,botPetalTip:1,botPetalWidth:.37,botPetalSizeVariation:1,botPetalFoldVariation:1,
    botPetalColorVariation:1,botPetalOpacity:.3,botPetalTintAmount:1};
   const changed={};
   for(const [key,value] of Object.entries(controls)){
    changed[key]=difference(original,await frame({[key]:value,botPetalTintColor:'#278aca'}));
   }
   const sculpted={botPetalCount:8,botPetalWidth:.82,botPetalSizeVariation:.82,botPetalFoldVariation:.91,botPetalColorVariation:.68};
   const sculpt=await frame(sculpted),loop=await frame(sculpted,2*Math.PI);
   return {changed,loop:difference(sculpt,loop),repeat:difference(sculpt,await frame(sculpted)),
    uniformSize:difference(original,await frame({botPetalSizeVariation:-1})),
    uniformFold:difference(original,await frame({botPetalFoldVariation:-1})),
    untouchedCore:difference(core,await frame(hidden)),corePixels:difference(core,blank),petalPixels:difference(original,core),
    tips:difference(await frame({botPetalTip:-1}),await frame({botPetalTip:1})),
    side:difference(await frame({rotateY:84}),await frame({rotateY:84,botPetalFoldVariation:1})),
    singletonPalette:difference(await frame({palette:['#b164ac']}),await frame({palette:['#b164ac'],botPetalColorVariation:1})),
    hiddenTint:difference(original,await frame({botPetalTintColor:'#0022ff',botPetalTintAmount:0}))};
  }finally{r.dispose();}
 });
 console.log(results);
 for(const [key,n] of Object.entries(results.changed))assert(n>15,key+' must alter the rendered petals');
 assert(results.uniformSize>30&&results.uniformFold>30,'Equalising natural size or fold must alter each macro floret');
 assert(results.corePixels>5&&results.petalPixels>results.corePixels,'Transparent petals must expose an intact calyx and anthers');
 assert(results.tips>50&&results.side>30&&results.singletonPalette>25,'Shape, side profile and pigment must remain distinguishable');
 for(const key of ['loop','repeat','untouchedCore','hiddenTint'])assert.equal(results[key],0,key);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
