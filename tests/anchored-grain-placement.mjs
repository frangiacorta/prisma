import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const origin='http://localhost:8418/',studio=new URL('../',import.meta.url);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(file==='__placement')return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin+'__placement');
 const capture=process.argv.includes('--screenshots');
 const {results,image}=await page.evaluate(async capture=>{
  const {Renderer}=await import('/renderer.js'),{newCreation,normalizeCreation}=await import('/creative-model.js');
  const renderer=new Renderer(document.querySelector('canvas'));
  const sheet=document.createElement('canvas');sheet.width=256*4;sheet.height=216*2;
  const ctx=sheet.getContext('2d');
  function record(column,row,label){
   if(!capture)return;
   ctx.drawImage(renderer.canvas,256*column,216*row);
   ctx.fillStyle='#192025';ctx.fillRect(256*column,216*row+192,256,24);
   ctx.fillStyle='#e2e8e4';ctx.font='13px sans-serif';ctx.fillText(label,256*column+10,216*row+209);
  }
  async function render(state,phase=0){
   if(!await renderer.drawAccumulated(state,phase,256,192,{samples:1,quality:'full'}))throw Error('Frame incompleto');
   if(renderer.gl.getError())throw Error('Errore WebGL');
   return renderer.pixels().slice();
  }
  function diff(a,b){let sum=0;for(let i=0;i<a.length;i+=4)for(let ch=0;ch<3;ch++)sum+=Math.abs(a[i+ch]-b[i+ch]);return sum/(a.length*.75);}
  const initial={...newCreation(),grainSource:'body',grainDispersal:0,sceneGrains:1,pCount:9000,pSize:3,pOpacity:1,pFill:0,pTrailCount:0,pLinks:0,pLife:0,pSignal:0,pLumaVar:0,grain:0,rotateX:22,rotateY:-32};
  const results={};
  for(const [name,baseForm] of [['sphere',0],['cube',2]]){
   const state={...initial,baseForm},before=await render(state),row=baseForm===0?0:1;record(0,row,row?'Cubo':'Sfera');
   const base=await render({...state,grainPlacementVersion:0});
   const spaced=await render({...state,pGrainSpacing:.18});record(1,row,'Dispersione 0,18');
   const groups=await render({...state,pGroupSpacing:1.75});record(2,row,'Distanza gruppi 1,75');
   const cells={...state,pCellAmount:1,pCellSize:.16,pCellDensity:5,pCellVariation:.9};
   const gathered=await render(cells);record(3,row,'Cellule 100%');
   const repeat=await render(cells,Math.PI),changed=await render({...cells,pCellAspect:.9});
   results[name]={baseline:diff(before,base),spacing:diff(before,spaced),groups:diff(before,groups),cells:diff(before,gathered),shape:diff(gathered,changed),still:diff(gathered,repeat)};
   const moving={...state,grainDispersal:.65,pOrganic:0,pOuter:0,pTentacle:0};
   const movingBase=await render(moving,1.3);
   for(const key of ['pOrganic','pOuter','pTentacle'])results[name][key]=diff(movingBase,await render({...moving,[key]:1},1.3));
  }
  // The retired values affected the old local motion field. Include its
  // authored automation and lighting in the before/after comparison.
  const old={...initial,grainPlacementVersion:0,grainDispersal:.6,pGrainSpacing:.55,pGroupSpacing:1.2,pCellAmount:.56,pCellLight:.6};
  old.motions=structuredClone(initial.motions);
  old.motions.pCellAmount={...old.motions.pCellAmount,enabled:true,amplitude:.27};
  const migrated=normalizeCreation(old),roundtrip=normalizeCreation(JSON.parse(JSON.stringify(migrated)));
  results.legacy=[];
  for(const phase of [.2,2.1]){
   const before=await render(old,phase),after=await render(migrated,phase),saved=await render(roundtrip,phase);
   results.legacy.push([diff(before,after),diff(after,saved)]);
  }
  renderer.dispose();return {results,image:capture?sheet.toDataURL('image/png').split(',')[1]:null};
 },capture);
 if(image){
  await mkdir('local/prisma-ui-130',{recursive:true});
  await writeFile('local/prisma-ui-130/distribuzione-granelli.png',Buffer.from(image,'base64'));
 }
 console.log(JSON.stringify(results));
 for(const name of ['sphere','cube']){
  const r=results[name];assert.equal(r.baseline,0);assert.equal(r.still,0);
  for(const key of ['spacing','groups','cells','shape','pOrganic','pOuter','pTentacle'])assert(r[key]>.15,name+' / '+key);
 }
 for(const [migration,reopen] of results.legacy){assert(migration<.015);assert.equal(reopen,0);}
}finally{await browser.close();}
