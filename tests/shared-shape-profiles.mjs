import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {newCreation} from '../creative-model.js';
import {GeometryShapeProfiles} from '../geometry-shape-profiles.js';

const profiles=new GeometryShapeProfiles(null),state=newCreation();
assert.equal(profiles.update(state),false);
Object.assign(state,{cellMorph:.7,cellBubbles:1,cellSpines:1});
assert.equal(profiles.update(state),true);
const rawCells=Float32Array.from(profiles.pixels);
state.cellMorph=.3;
assert.equal(profiles.update(state),false,'Animare la miscela non deve rigenerare il profilo');
state.cellSpineBend=.91;
assert.equal(profiles.update(state),true);
assert.notDeepEqual(profiles.pixels,rawCells);
state.fractalAmount=.75;
assert.equal(profiles.update(state),true);
const bulb=Float32Array.from(profiles.pixels);
state.fractalKind=1;
assert.equal(profiles.update(state),true);
assert.notDeepEqual(profiles.pixels,bulb);
assert.equal(profiles.update(state),false);

const studio=new URL('../',import.meta.url),origin='http://localhost:8378/';
const args=process.argv.includes('--software')?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[];
const browser=await chromium.launch({channel:'chrome',headless:true,args});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 page.on('console',message=>{if(message.type()==='error'||message.type()==='warning')console.error(message.text());else if(process.argv.includes('--verbose'))console.log(message.text());});
 await page.route(origin+'**',route=>route.fulfill({
  path:fileURLToPath(new URL(new URL(route.request().url()).pathname.slice(1)||'index.html',studio))
 }).catch(()=>route.fulfill({status:404})));
 await page.route(origin+'__profiles',route=>route.fulfill({
  contentType:'text/html',body:'<!doctype html><canvas></canvas>'
 }));
 await page.goto(origin+'__profiles');
 const result=await page.evaluate(async()=>{
  const {Renderer}=await import('/renderer.js');
  const {newCreation}=await import('/creative-model.js');
  const {normalizeCreation}=await import('/creative-model.js');
  const renderer=new Renderer(document.querySelector('canvas'));
  const diff=(a,b)=>a.reduce((sum,value,i)=>sum+Math.abs(value-b[i]),0)/a.length;
  const results={};
  try{
   const base={...newCreation(),engine:'particles',grainSource:'cloud',sceneGrains:1,grainMotion:false,
    pCount:3800,pSize:5,pOpacity:.85,pLinks:0,pTrailCount:0,finishEnabled:false,rotateY:18};
   for(const mode of ['cloud','botanical']){
    console.log('Preparazione '+mode);
    const seed=normalizeCreation(mode==='cloud'?base:{...base,pOpacity:0,botAttach:0,botShoots:3,
     botGrowth:.96,botBranchGrowth:.96,botLeafGrowth:.96,botFlowerGrowth:.96,botBloom:1});
    const effects=[
     ['neutral',{petalLength:1.75,cellCore:.4,fractalKind:1}],
     ['cells',{cellMorph:1,cellSize:1.25,cellSpineLength:1.6}],
     ['fractal',{fractalAmount:.85,fractalKind:1,fractalFold:1.2}],
     ['petals',{petalAmount:1,petalLength:1.4,petalCoverage:1,petalRows:4,petalCount:6}],
     ['combined',{cellMorph:.5,fractalAmount:.6,petalAmount:.8,petalCoverage:.7,petalCount:8,petalFlow:.7,petalFlowPhase:.2}]
    ];
    const draw=async patch=>{
     const complete=await renderer.drawAccumulated({...seed,...patch},.8,256,144,{samples:1,quality:'final'});
     if(!complete||renderer.gl.getError()!==renderer.gl.NO_ERROR)throw new Error('Fotogramma non valido: '+mode);
     return renderer.pixels();
    };
    const reference=await draw({});
    results[mode]={};
    for(const [name,patch] of effects){console.log(mode+' · '+name);results[mode][name]=diff(reference,await draw(patch));}
   }
  }finally{renderer.dispose();}
  return results;
 });
 for(const [mode,results] of Object.entries(result)){
  assert.equal(results.neutral,0,mode+' neutral');
  for(const name of ['cells','fractal','petals','combined'])assert.ok(results[name]>.03,mode+' '+name);
 }
 console.log(JSON.stringify(result,null,2));
}finally{await browser.close();}
