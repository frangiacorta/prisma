import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

// Probe the material positions drawn by the production vertex shader. Stub
// records collapse a segment onto a single endpoint for transform feedback.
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
 const report=await page.evaluate(async()=>{
  const {Renderer}=await import('/renderer.js'),{newCreation}=await import('/creative-model.js');
  const {BotanicalWebAnchors}=await import('/botanical-web-anchors.js');
  const s={...newCreation(),engine:'particles',grainSource:'cloud',sceneGrains:1,pCount:0,
   pOpacity:0,botAttach:0,botGrowth:1,botBranchGrowth:1,botLeafGrowth:1,botFlowerGrowth:1,botBloom:1,
   botBranching:1,botLeaves:1,botBloomDelay:0,filWind:0,botShoots:1,scale:1,rotateX:0,rotateY:0,rotateZ:0,
   stretchX:1,stretchY:1,stretchZ:1,volume:1,deform:0,twist:0,waves:0,stemBend:0,motions:{}};
  const r=new Renderer(document.querySelector('canvas'));
  try{
   await r.drawAccumulated(s,0,96,96,{quality:'final',samples:1});
   const web=r.impl.surfaceWeb,o=web.owner,p=new BotanicalWebAnchors(o,web.common);
   let ordinal=0;
   const fork=[.05,1.15,.04,0],tip=[.31,1.42,.09],twig=[.39,1.56,.19];
   const stem=(a,b,trunk)=>[...a,0,...b,.2,.01,.004,-1,.6,0,0,0,+trunk];
   const sample=(record,organ,frame,f=fork)=>{
    const data=Float32Array.from(record),forks=Float32Array.from(f);
    const graph=organ?{stems:[],organs:data,organForks:forks}:{organs:[],stems:data,stemForks:forks};
    p.configure(graph,++ordinal,1,1);
    const sample=p.sample({...s,...frame},0,o.seedTexture,{rest:true});
    return Array.from(sample);
   };
   const distance=(a,b)=>Math.hypot(...a.slice(0,3).map((v,i)=>v-b[i]));
   try{
    const result=[];
    for(const frame of [
     {},{botStemDirection:-1,botStemLength:6,botStemAzimuth:-170,botBranchLength:.05,botBranchDirection:1},
     {botStemDirection:-.5,botStemWidth:6,botStemLength:.05,botStemAzimuth:93,botBranchDirection:-1,botBranchAzimuth:70,botBranchLength:6,botBranchBend:1},
     {botStemVariation:.96,botBranchVariation:1,botFlowerVariation:.85,botBranchLength:6,botFlowerDirection:1,botFlowerAzimuth:177,botFlowerDepth:6},
     {stemBend:-3,botStemAzimuth:-87,botBranchDirection:1},
     {stemBend:3,botStemAzimuth:87,botBranchDirection:-1}
    ]){
     const joint=fork.slice(0,3);
     const trunk=sample(stem(joint,joint,true),false,frame);
     const base=sample(stem(joint,joint,false),false,frame);
     const branch=sample(stem(tip,tip,false),false,frame);
     const flower=sample([...tip,.02,0,0,0,0,.03,.91,-1,.72,1,.5,0,.3],true,frame);
     const further=sample(stem(twig,twig,false),false,frame);
     if([trunk,base,branch,flower,further].some(row=>!row.every(Number.isFinite)||row[3]<=0))throw Error('missing point');
     result.push([distance(trunk,base),distance(branch,flower),branch[1]-base[1],further[1]-base[1]]);
    }
    const spine=web.botanical.graph.spine;
    const chordErrors=[];
    for(const frame of [{stemBend:-3,botStemLength:6,botStemAzimuth:90},{stemBend:2.8,botStemDirection:-.7,botStemLength:4}]){
     for(const index of [1,8,14,20]){
      const a=Array.from(spine.slice(3*index,3*index+3));
      const b=Array.from(spine.slice(3*index+3,3*index+6));
      const t=.37,joint=a.map((v,i)=>v+(b[i]-v)*t);
      const parentA=sample(stem(a,a,true),false,frame,[...a,0]);
      const parentB=sample(stem(b,b,true),false,frame,[...b,0]);
      const child=sample(stem(joint,joint,false),false,frame,[...joint,0]);
      chordErrors.push(distance(parentA.map((v,i)=>v+(parentB[i]-v)*t),child));
     }
    }
    const tipPoint=(height,frame)=>sample(stem([0,height,0],[0,height,0],true),false,frame,[0,height,0,0]);
    const a=tipPoint(2.77,{stemBend:3}),b=tipPoint(2.72,{stemBend:3});
    const rotated=tipPoint(2.77,{stemBend:3,botStemAzimuth:90});
    const legacy=tipPoint(2.77,{stemBend:1}),limit=tipPoint(2.77,{stemBend:1.00001});
    return {joints:result,maxChordError:Math.max(...chordErrors),bend:{tipSlope:(a[1]-b[1])/.05,
     basePlane:a.slice(0,3),rotatedPlane:rotated.slice(0,3),transition:distance(legacy,limit)}};
   }finally{p.dispose();}
  }finally{r.dispose();}
 });
 console.log(report);
 for(const [a,b] of report.joints)assert(a<.00001&&b<.00001,'The branch and calyx must stay attached');
 assert(report.maxChordError<.00001,'Branch insertion must lie on the drawn internode');
 assert(report.joints[1][2]>0&&report.joints[1][3]>0,'Branches can point up on a descending stem');
 assert(report.bend.tipSlope<0&&report.bend.transition<.0001,'A hooked stem must bend continuously past 90 degrees');
 assert(Math.abs(report.bend.basePlane[0]+report.bend.rotatedPlane[2])<.0001,'Azimuth rotates the plane of the bend');
}finally{await browser.close();}
