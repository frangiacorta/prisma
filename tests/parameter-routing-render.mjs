import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const files=new URL('../',import.meta.url),origin='http://localhost:8417/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(origin+'**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  return name?route.fulfill({path:fileURLToPath(new URL(name,files))}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {Renderer}=await import('/renderer.js'),{newCreation}=await import('/creative-model.js');
  const r=new Renderer(document.querySelector('canvas')),result=[];
  try{
   const base={...newCreation(),grainSource:'body',pCount:5000,pOpacity:.85,pSize:3,gloss:.5};
   for(const [name,state,target,manual,curve] of [
    ['superficie',{...base,sceneGrains:0},'positionX',.675],
    ['granelli',{...base,sceneGrains:1},'positionX',.675],
    ['ibrido',{...base,sceneGrains:.5},'positionX',.675],
    ['filtro',{...base,sceneGrains:0,finishEnabled:true,finishMosaic:true,finishMosaicMix:0,finishCellX:22,finishCellY:22},'finishMosaicMix',.5],
    ['filtro · prima metà',{...base,gloss:.25,sceneGrains:0,finishEnabled:true,finishMosaic:true,finishMosaicMix:0,finishCellX:22,finishCellY:22},'finishMosaicMix',.5,'early']
   ]){
    const routed={...state,parameterRoutes:[{source:'gloss',target,depth:target==='positionX'?.15:1,curve,enabled:true}]};
    for(const mode of ['live','export']){
     async function frame(input){
      const options={preview:mode==='live',quality:mode==='live'?'fit':'final',cooperative:false,trackTiming:false,samples:1};
      if(!await r.prepareAsync(input,.8,options))throw Error('Preparazione incompleta');
      const ok=mode==='live'?r.draw(input,.8,144,96,options):await r.drawAccumulated(input,.8,144,96,options);
      if(!ok||!await r.waitForGpu(options))throw Error('Render incompleto');
      return r.pixels().slice();
     }
     const before=await frame(state),withRoute=await frame(routed),withControl=await frame({...state,[target]:manual});
     let changed=0,different=0;
     for(let i=0;i<before.length;i+=4){
      if([0,1,2].some(k=>Math.abs(before[i+k]-withRoute[i+k])>2))changed++;
      if([0,1,2].some(k=>Math.abs(withControl[i+k]-withRoute[i+k])>1))different++;
     }
     result.push({name,mode,changed,different});
    }
   }
  }finally{r.dispose();}
  return result;
 });
 console.table(results);
 for(const row of results){assert.ok(row.changed>15,row.name+' '+row.mode+' deve cambiare il render');assert.equal(row.different,0);}
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
