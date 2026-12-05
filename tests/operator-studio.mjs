import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createImageNode,normalizeImageGraph,planImageGraph,sampleImageGraph,removeImageNode,canConnectImageNode,imageGraphRecipe,imageGraphAnimates} from '../image-graph.js';
import {newCreation,normalizeCreation,hasMotion} from '../creative-model.js';
import {flowScene} from '../playground-flow.js';
import {normalizeFlow} from '../flow-model.js';
import {parameterCatalog,readParameter,writeParameter} from '../playground-model.js';
import {presetDocument,readPreset} from '../preset-files.js';

const graph=imageGraphRecipe('weave');
const merge=graph.nodes.at(-1),shift=graph.nodes.find(n=>n.op==='displace');
assert.equal(canConnectImageNode(graph,shift.id,0,merge.id),false);
assert.equal(canConnectImageNode(graph,shift.id,1,'scene'),true);
const spare=createImageNode('noise','unused');graph.nodes.push(spare);
assert.ok(!sampleImageGraph(graph,0).nodes.some(n=>n.id===spare.id));
const disabled={...graph,enabled:false};
assert.equal(planImageGraph(disabled).output,'scene');
assert.equal(removeImageNode(graph,shift.id).nodes.find(n=>n.op==='edge').inputs[0],'scene');
const damaged=structuredClone(graph);damaged.nodes.reverse();
damaged.nodes.find(n=>n.op==='displace').inputs[0]=merge.id;
for(const n of normalizeImageGraph(damaged).nodes)assert.ok(!n.inputs.some(id=>id===n.id));
const repairs=planImageGraph(normalizeImageGraph(damaged));
for(const [i,n] of repairs.nodes.entries())for(const source of n.inputs)
 assert.ok(source==='scene'||repairs.nodes.slice(0,i).some(n=>n.id===source));
const zero=imageGraphRecipe('light');zero.nodes.at(-1).params.mix=0;
assert.deepEqual(sampleImageGraph(zero,0),{output:'scene',nodes:[]});
const hiddenNoise=imageGraphRecipe('weave');
Object.assign(hiddenNoise.nodes.at(-1),{inputs:['scene','map']});
hiddenNoise.nodes.at(-1).params.mix=0;
assert.equal(imageGraphAnimates(hiddenNoise),false);
hiddenNoise.nodes.at(-1).drivers.mix={source:'roughness',depth:1};
assert.equal(imageGraphAnimates(hiddenNoise),true);
const pts=[{at:0,offset:0,shape:'linear'},{at:.5,offset:12,shape:'linear'}];
shift.drivers.amountX={source:'roughness',depth:20};
shift.tracks.amountX={enabled:true,mode:'points',points:pts,cycles:1,phase:0,amplitude:0};
const signal=()=>.5,at=p=>sampleImageGraph(graph,p,signal).nodes.find(n=>n.id===shift.id).params.amountX;
assert.equal(at(0),shift.params.amountX+10);assert.equal(at(Math.PI),at(0)+12);assert.equal(at(2*Math.PI),at(0));
const scene=normalizeCreation({...newCreation(),imageGraph:graph});
assert.ok(hasMotion(scene));assert.deepEqual(readPreset(JSON.stringify(presetDocument({name:'Rete',state:scene}))).state.imageGraph,scene.imageGraph);
const param=parameterCatalog(scene).find(p=>p.path==='imageGraph.node.shift.amountX');
assert.equal(param.group,'filters');
const live={...scene};assert.ok(writeParameter(live,param,-52));assert.equal(readParameter(live,param.path),-52);
assert.equal(readParameter(scene,param.path),shift.params.amountX);
live.imageGraph.nodes.reverse();assert.equal(readParameter(live,param.path),-52);
const signatures=new Set(),topologies=new Set(),operators=new Set();let firstFlow;
for(let step=0;step<24;step++){
 const settings=normalizeFlow({seed:410,step,variety:1,intensity:.73});
 const def=flowScene(settings,1),g=def.state.imageGraph;
 if(g?.nodes.length){
  firstFlow??=def;
  signatures.add(JSON.stringify(g.nodes.map(n=>[n.op,n.params])));
  topologies.add(JSON.stringify(g.nodes.map(n=>[n.op,n.inputs])));
  for(const n of g.nodes)operators.add(n.op);
  assert.deepEqual(sampleImageGraph(g,0),sampleImageGraph(g,Math.PI*2));
 }
}
assert.ok(signatures.size>=5,'Flow must generate distinct editable networks');
assert.ok(topologies.size>=5);
assert.equal(operators.size,9);
console.log('Flow',signatures.size,'different networks in 24 scenes,',topologies.size,'distinct wirings,',operators.size,'operator types');
if(process.argv.includes('--model'))process.exit(0);

const root=process.env.PRISMA_STUDIO_ROOT||fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8416/';
 await page.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  return file?r.fulfill({path:path.join(root,file)}):r.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async({raw,flow})=>{
  const [{Renderer},{newCreation,normalizeCreation},{PlaygroundEngine},{defaultPlayground},{imageGraphRecipe}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./playground-engine.js','./playground-model.js','./image-graph.js'].map(u=>import(u)));
  const base={...normalizeCreation(raw),pCount:2800,pOpacity:.85,pSize:2.1,sceneGrains:0,grainSource:'body',
   finishEnabled:true,finishMosaic:true,finishCellX:96,finishCellY:68,finishOrder:['mosaic','rgb'],
   deform1Kind:1,deform1Gain:.8,deform1Width:.8,stretchY:.65,twist:.5,roughness:.43,palette:['#152b36','#f98a64']};
  const r=new Renderer(document.createElement('canvas')),rows=[];
  function diff(a,b){let max=0,changed=0;for(let i=0;i<a.length;i+=4){let d=0;for(let c=0;c<4;c++)d=Math.max(d,Math.abs(a[i+c]-b[i+c]));max=Math.max(max,d);if(d>2)changed++;}return {max,changed};}
  try{
   for(const sceneGrains of [0,.5,1])for(const preview of [true,false]){
    const o={preview,quality:preview?'fit':'final',cooperative:false,trackTiming:false,samples:1};
    async function draw(graph,p){
     const s={...base,sceneGrains,imageGraph:graph};if(!await r.prepareAsync(s,p,o))throw Error('prepare');
     const ok=preview?r.draw(s,p,160,120,o):await r.drawAccumulated(s,p,160,120,o);
     if(!ok||!await r.waitForGpu(o))throw Error('draw');
     return r.pixels().slice();
    }
    const g=base.imageGraph,a=await draw(g,0),stats=r.lastImageGraphStats;
    const b=await draw({...g,after:'scene'},0),off=await draw({...g,enabled:false},0);
    const motion=await draw(g,Math.PI*.61),end=await draw(g,Math.PI*2);
    rows.push({sceneGrains,preview,order:diff(a,b).changed,bypass:diff(a,off).changed,
     moved:diff(a,motion).changed,seam:diff(a,end).max,calls:stats.drawCalls});
   }
  }finally{r.dispose();}
  const aDef={name:'Lente',ratio:1,phase:0,state:{...newCreation(),imageGraph:imageGraphRecipe('lens')},playing:false};
  const config=defaultPlayground(aDef);config.resolution=120;
  const engine=new PlaygroundEngine(document.querySelector('canvas'),config);
  cancelAnimationFrame(engine.raf);engine.animationWindow={requestAnimationFrame:()=>0,cancelAnimationFrame:()=>{}};
  try{
   // Keep the generated effect, geometry and palette while limiting the particle budget of this runtime test.
   flow.state.pCount=Math.min(5000,flow.state.pCount);flow.state.filCount=Math.min(512,flow.state.filCount||0);
   if(!await engine.load('A',aDef)||!await engine.load('B',flow))throw Error('Deck load failed');
   const before=engine.decks.A.renderer.pixels().slice(),addr='imageGraph.node.detail.zoom';
   engine.config.macros[0].routes=[{deck:'A',path:addr,min:1,max:4}];engine.macro(0,.8);
   const a=engine.decks.A;
   await a.renderer.prepareAsync(a.state,0,{preview:true,quality:'fast',cooperative:false});
   a.renderer.draw(a.state,0,a.canvas.width,a.canvas.height,{preview:true,quality:'fast',cooperative:false});
   await a.renderer.waitForGpu();
   const change=diff(before,a.renderer.pixels()).changed;
   const saved=engine.snapshot(),bg=engine.decks.B.renderer.lastImageGraphStats;
   return {rows,macroValue:a.state.imageGraph.nodes.find(n=>n.id==='detail').params.zoom,macroChanged:change,
    savedMapping:saved.macros[0].routes[0].path,deckBGpuCalls:bg?.drawCalls||0};
  }finally{engine.dispose();}
 },{raw:scene,flow:firstFlow});
 console.log(JSON.stringify(results));
 for(const r of results.rows){
  for(const key of ['order','bypass','moved'])assert.ok(r[key]>30,JSON.stringify(r));
  assert.equal(r.seam,0,JSON.stringify(r));assert.ok(r.calls>=3);
 }
 assert.ok(Math.abs(results.macroValue-3.4)<1e-10);assert.ok(results.macroChanged>15);
 assert.equal(results.savedMapping,'imageGraph.node.detail.zoom');assert.ok(results.deckBGpuCalls>1);
}finally{await browser.close();}
