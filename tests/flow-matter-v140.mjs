import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

const source=['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url)))
 .find(p=>existsSync(path.join(p,'renderer.js')));
const at=file=>import(pathToFileURL(path.join(source,file)));
const [{flowScene},{normalizeFlow,flowTiming},{normalizeCreation}]=await Promise.all(
 ['playground-flow.js','flow-model.js','creative-model.js'].map(at));
const palette=['#162330','#99757c','#efd4b3'];
const keys={pleats:'pVolumePleat',billow:'pVolumeRoll',winding:'pSheetRoll'};
const samples=[];
for(const cameraMode of ['auto','forward']){
 for(const mood of ['organic','atmosphere']){
  const values=new Map(Object.keys(keys).map(k=>[k,new Set()]));
  for(let step=0;step<120;step++){
   const f=normalizeFlow({seed:667,step,mood,cameraMode,colors:'custom',palette});
   const scene=flowScene(f),r=scene.score.recipe,s=scene.state;
   assert(Number.isFinite(flowTiming(f).transition));assert.deepEqual(s.palette,palette);
   if(mood==='atmosphere')assert(r.matter,'Atmospheric scene missing its material');
   if(!r.matter)continue;
   const k=keys[r.matter];
   if(mood==='atmosphere'&&values.get(r.matter).size===0)samples.push(f);
   values.get(r.matter).add(s[k]);assert(Math.abs(s[k])>.45);
   assert(s.motions[k].enabled&&s.motions[k].points.length>3);
   const saved=normalizeCreation(JSON.parse(JSON.stringify(s)));
   assert.equal(saved[k],s[k]);assert.equal(saved.motions[k].points.length,s.motions[k].points.length);
   if(step%6===0){
    for(const grainMix of [0,.45,1])assert.equal(flowScene({...f,grainMix}).state.sceneGrains,grainMix);
   }
  }
  const counts=Object.fromEntries([...values].map(([k,v])=>[k,v.size]));
  assert(Object.values(counts).every(n=>n>1));console.log(cameraMode,mood,counts);
 }
}

if(process.argv.includes('--render')){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage(),host='http://localhost:8413/';
  await page.route(host+'**',route=>{
   const file=new URL(route.request().url()).pathname.slice(1);
   return file?route.fulfill({path:path.join(source,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
  });
  await page.goto(host);
  for(const sample of samples){
   const result=await page.evaluate(async f=>{
    const [{Renderer},{flowScene},{normalizeCreation}]=await Promise.all(
     ['./renderer.js','./playground-flow.js','./creative-model.js'].map(k=>import(k)));
    const def=flowScene(f),s=normalizeCreation(def.state),canvas=document.createElement('canvas'),renderer=new Renderer(canvas);
    const opts={preview:true,quality:'fast',liveDynamics:true,geometryBudget:1};
    renderer.flowPlayback=true;
    const frames=[],w=256,h=144;
    try{
     for(const t of [.18,.47]){
      s.flowCameraDepth=f.cameraMode==='forward'?t:0;
      const phase=t*Math.PI*2;
      if(!await renderer.prepareAsync(s,phase,opts)||!renderer.draw(s,phase,w,h,opts)||!await renderer.waitForGpu(opts))throw Error('Frame incompleto');
      const gl=renderer.gl,rgba=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      if(gl.getError())throw Error('Errore di rendering');
      frames.push(rgba.filter((_,i)=>i%4!==3));
     }
    }finally{renderer.dispose();}
    const mean=a=>a.reduce((x,v)=>x+v,0)/a.length;
    const a=frames[0],b=frames[1],avg=mean(a);
    const contrast=Math.sqrt(a.reduce((x,v)=>x+(v-avg)**2,0)/a.length);
    const movement=a.reduce((x,v,i)=>x+Math.abs(v-b[i]),0)/a.length;
    return {matter:def.score.recipe.matter,camera:f.cameraMode,contrast,movement};
   },sample);
   console.log(result);assert(result.contrast>3);assert(result.movement>1);
  }
 }finally{await browser.close();}
}
