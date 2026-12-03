import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const directory=new URL('../',import.meta.url),origin='http://localhost:8418/';
const input=process.argv.find(arg=>arg.startsWith('--project='));
const project=input?JSON.parse(await readFile(input.slice(10),'utf8')):null;
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,directory))}):
   route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async supplied=>{
  const {Renderer}=await import('/renderer.js'),{readPreset}=await import('/preset-files.js');
  const project=readPreset(supplied||await (await fetch('/previews/filamenti-macro.prisma.json')).json());
  const state=supplied?project.state:{...project.state,filCount:700,filLength:1.4,filWidth:.0015,filCore:.02,scale:2.56,
   filTintAmount:.65,filTintColor:'#ffffff',metal:1,roughness:.06,gloss:1,emission:0,coat:.54,
   cellPearl:.69,cellColorSpread:1,cellFilm:395,nacreIndependent:true,iridescence:1,thinFilm:1,
   filmThickness:420,iridShift:.79,iridScale:1.65,filmPattern:.82,filmChroma:.8,filmIslands:.85,
   background:'#000000',bgMode:'solid',exposure:.5};
  const r=new Renderer(document.querySelector('canvas'));
  async function frame(current,preview){
   const w=384,h=Math.round(w/(project.ratio||16/9));
   if(!await r.drawAccumulated(current,project.phase||0,w,h,{samples:1,quality:preview?'fast':'final',preview}))throw Error('Incomplete filament frame');
   assertGl(r.gl);return r.pixels().slice();
  }
  function assertGl(gl){const error=gl.getError();if(error)throw Error('WebGL '+error);}
  function difference(a,b){
   let pixels=0,chromaticPixels=0,chromaticDistance=0;
   for(let i=0;i<a.length;i+=4){
    const r=a[i]-b[i],g=a[i+1]-b[i+1],bDiff=a[i+2]-b[i+2];
    if(Math.max(Math.abs(r),Math.abs(g),Math.abs(bDiff))>4)pixels++;
    const colorChange=Math.max(r,g,bDiff)-Math.min(r,g,bDiff);
    if(colorChange>5)chromaticPixels++;
    chromaticDistance+=colorChange;
   }
   return {pixels,chromaticPixels,meanChromaChange:chromaticDistance/(a.length/4)};
  }
  const rows=[];
  try{
   // The private project's geometry, animation phase and composition are kept in the first case.
   // Removing the host and other primitives in the remaining cases isolates the strand BRDF.
   for(const [label,s,preview] of [
    ['project',state,true],
    ['hair preview',{...state,filCore:0,botGrowth:0,botBranchGrowth:0,botLeafGrowth:0,botFlowerGrowth:0,motions:{},pCount:0},true],
    ['hair export',{...state,filCore:0,botGrowth:0,botBranchGrowth:0,botLeafGrowth:0,botFlowerGrowth:0,motions:{},pCount:0},false],
   ]){
    const raw=await frame(s,preview),uncoated=await frame({...s,cellPearl:0,iridescence:0,thinFilm:0},preview);
    const noPearl=await frame({...s,cellPearl:0},preview);
    const bare=await frame({...s,cellPearl:0,iridescence:0,thinFilm:0,cellFilm:700,iridShift:.2,filmThickness:800},preview);
    const row={label,combined:difference(raw,uncoated),nacre:difference(raw,noPearl),
     interference:difference(noPearl,uncoated),uncoated:difference(bare,uncoated)};
    if(label==='hair preview'){
     row.filmOnly=difference(await frame({...s,cellPearl:0,iridescence:0},preview),uncoated);
     row.iridescenceOnly=difference(await frame({...s,cellPearl:0,thinFilm:0},preview),uncoated);
     row.pattern=difference(await frame({...s,cellPearl:0,filmPattern:0},preview),noPearl);
     row.nacreThickness=difference(await frame({...s,cellFilm:630},preview),raw);
    }
    rows.push(row);
   }
   return rows;
  }finally{r.dispose();}
 },project);
 console.log(JSON.stringify(results,null,2));
 if(!process.argv.includes('--measure'))for(const row of results){
  assert(row.combined.meanChromaChange>12,row.label+' combined coatings must remain visible at macro scale');
  assert(row.nacre.chromaticPixels>150,row.label+' nacre must colour the strands');
  assert(row.interference.chromaticPixels>150,row.label+' film must colour even neutral metal');
  assert(row.uncoated.pixels===0,row.label+' inactive coatings must be neutral');
  for(const key of ['filmOnly','iridescenceOnly','pattern','nacreThickness'])
   if(row[key])assert(row[key].chromaticPixels>150,row.label+' independent '+key);
 }
}finally{await browser.close();}
