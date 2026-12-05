import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)))
 .find(dir=>existsSync(path.join(dir,'renderer.js')));
const at=name=>import(pathToFileURL(path.join(source,name)));
const [{flowRecipe},{flowScene},{normalizeFlow},{normalizeCreation}]=await Promise.all(
 ['flow-recipe.js','playground-flow.js','flow-model.js','creative-model.js'].map(at));
const settings={seed:311,mood:'organic',colors:'auto',variety:.85,intensity:.62,speed:1};
const forward=step=>normalizeFlow({...settings,step,cameraMode:'forward'});
const kinds=new Set(),topologies=new Set(),formKeys=new Set();
let autoMacro=0;
for(let step=0;step<72;step++){
 const f=forward(step),def=flowScene(f),r=def.score.recipe,s=def.state;
 assert(r.passage);kinds.add(r.passage);topologies.add(r.topology);
 const saved=normalizeCreation(JSON.parse(JSON.stringify(s)));
 assert.equal(saved.hole,s.hole);assert.equal(saved.pVolumeSource,s.pVolumeSource);
 assert.deepEqual(saved.forcePaths,normalizeCreation(s).forcePaths);
 if(r.passage==='smoke'){
  assert.equal(s.pVolumeSource,1);assert(s.pVolumeSmoke>.4&&s.pVolumeDensity>.60);
  assert(s.lights[2].range>0&&s.lights[2].z<0&&s.lights[0].z>0);
 }else if(r.passage==='cavity'){
  assert(s.hole>=.27&&s.hole<=.50);assert(Math.abs(s.rotateY)<=14);
 }else if(r.passage==='canopy')assert(s.botShoots>=3);
 else{
  const depths=s.forcePaths.map(p=>p.z);
  assert(Math.max(...depths)-Math.min(...depths)>1);
 }
 formKeys.add([r.topology,r.structure,r.detail].join('/'));
 const automatic=flowRecipe({...f,cameraMode:'auto'});
 if(automatic.camera==='macro'){assert(automatic.passage);autoMacro++;}
 else assert.equal(automatic.passage,null);
}
assert.equal(kinds.size,5);assert(topologies.size>=10);assert(formKeys.size>40);
assert(autoMacro>0&&autoMacro<50);
console.log({passages:[...kinds],topologies:topologies.size,constructions:formKeys.size,autoMacro});

if(process.argv.includes('--render')){
 const out=path.resolve('local/flow-passages-139');
 const images=process.argv.includes('--images');
 if(images)await mkdir(out,{recursive:true});
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage(),host='http://localhost:8416/';
  await page.route(host+'**',route=>{
   const file=new URL(route.request().url()).pathname.slice(1);
   return file?route.fulfill({path:path.join(source,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
  });
  await page.goto(host);
  const selected=process.argv.filter(arg=>arg.startsWith('--step=')).map(arg=>Number(arg.slice(7)));
  for(const step of [2,3,4,6,0]){
   if(selected.length&&!selected.includes(step))continue;
   const result=await page.evaluate(async({flow,images})=>{
    const [{flowScene},{Renderer},{normalizeCreation}]=await Promise.all(
     ['./playground-flow.js','./renderer.js','./creative-model.js'].map(url=>import(url)));
    const d=flowScene(flow),s=normalizeCreation(d.state);
    const canvas=document.createElement('canvas'),renderer=new Renderer(canvas),width=288,height=162;
    renderer.flowPlayback=true;
    const opts={preview:true,quality:'fast',liveDynamics:true,geometryBudget:1,cooperative:false};
    const frames=[];let prior;
    try{
     for(const travel of [.28,.68,.94]){
      s.flowCameraDepth=travel;
      if(!await renderer.prepareAsync(s,d.phase,opts)||!renderer.draw(s,d.phase,width,height,opts)
       ||!await renderer.waitForGpu(opts)||renderer.gl.getError())throw Error('Incomplete scene');
      const pixels=new Uint8Array(width*height*4);
      renderer.gl.readPixels(0,0,width,height,renderer.gl.RGBA,renderer.gl.UNSIGNED_BYTE,pixels);
      let sum=0,squares=0,diff=0;
      for(let i=0;i<pixels.length;i+=4){
       const value=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
       sum+=value;squares+=value*value;
       if(prior)diff+=Math.abs(pixels[i]-prior[i])+Math.abs(pixels[i+1]-prior[i+1])+Math.abs(pixels[i+2]-prior[i+2]);
      }
      const n=width*height;
      frames.push({travel,mean:sum/n,contrast:Math.sqrt(Math.max(0,squares/n-(sum/n)**2)),
       diff:diff/(3*n),image:images?canvas.toDataURL('image/png').split(',')[1]:null});
      prior=pixels;
     }
    } finally {renderer.dispose();}
    return {passage:d.score.recipe.passage,seed:s.seed,frames};
   },{flow:forward(step),images});
   for(const f of result.frames){
    if(images)await writeFile(path.join(out,result.passage+'-'+f.travel+'.png'),Buffer.from(f.image,'base64'));
    delete f.image;
   }
   console.log(result.passage,result.frames.map(f=>[f.travel,+f.contrast.toFixed(2),+f.diff.toFixed(2)]));
   assert(result.frames.every(f=>f.contrast>2),'Blank macro view in '+result.passage);
   assert(result.frames.slice(1).every(f=>f.diff>2),'Static camera in '+result.passage);
  }
 }finally{await browser.close();}
}
