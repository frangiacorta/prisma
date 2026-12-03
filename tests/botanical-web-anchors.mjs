import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=new URL('../',import.meta.url),origin='http://localhost:8418/';
const capture=process.argv.includes('--screenshots');
const preview=process.argv.includes('--preview');
const fixture=process.argv.slice(2).find(arg=>!arg.startsWith('--'));
const input=fixture?await readFile(fixture,'utf8'):null;
const args=process.argv.includes('--software')?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[];
const browser=await chromium.launch({channel:'chrome',headless:true,args});

try{
 const page=await browser.newPage({serviceWorkers:'block'});
 page.on('console',message=>{if(message.type()==='warning'||message.type()==='error')console.error(message.text());});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(file==='__botanical_web')return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,root))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin+'__botanical_web');
 const results=await page.evaluate(async ({capture,input,preview})=>{
  const {Renderer}=await import('/renderer.js');
  const {newCreation,normalizeCreation}=await import('/creative-model.js');
  const {readPreset}=await import('/preset-files.js');
  const r=new Renderer(document.querySelector('canvas'));
  const pictures={};
  async function frame(state,time,label){
   if(!await r.drawAccumulated(state,time,320,180,{preview,quality:preview?'fast':'full',samples:1}))throw Error(`Frame incompleto · ${label??'verifica'}`);
   const error=r.gl.getError();if(error)throw Error(`WebGL ${error}`);
   if(capture&&label)pictures[label]=r.canvas.toDataURL().split(',')[1];
   return r.pixels().slice();
  }
  function diff(a,b){
   let pixels=0,max=0;
   for(let i=0;i<a.length;i+=4){
    const change=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    if(change>3)pixels++;
    max=Math.max(max,change);
   }
   return {pixels,max};
  }
  const sample=normalizeCreation({...newCreation(),engine:'particles',grainSource:'cloud',sceneGrains:1,scale:1.55,transparency:.22,
   botGrowth:.52,botBranchGrowth:.52,botLeafGrowth:.52,botFlowerGrowth:.52,botShoots:7,botAttach:0,botBloom:.9,
   pCount:264000,pSize:176.61,pOpacity:0,pLinks:0,pTrailCount:0,pFill:.45,pOrganic:.6,pWarp:.25,pOpening:.15,pThickness:.45,pLighting:1});
  const {state:base,phase}=input?readPreset(input):{state:sample,phase:.7};
  try{
   const bare=await frame(base,phase,'botanica');
   const enriched={...base,structWeaveCradle:.85,structWeaveNodes:.74,structWeaveMembrane:.63,structDensity:28};
   const rows={};
   for(const [name,key] of [['ragnatela','structWeaveCradle'],['noduli','structWeaveNodes'],['membrana','structWeaveMembrane']]){
    const layered=await frame({...base,[key]:.8,structDensity:28},phase,name);
    rows[name]=diff(bare,layered);
   }
   const together=await frame(enriched,phase,'strutture-combinate');
   const usesBotanical=r.impl.surfaceWeb.key.startsWith('["botanical"');
   const zeroCloud=await frame({...enriched,pCount:0,pOpening:.86,pLobeDepth:.81,pWarp:1.2},phase);
   const moved=await frame({...enriched,rotateY:base.rotateY+30,filWind:.65},phase+.25,'strutture-in-movimento');
   const leaves=await frame({...enriched,botFlowerGrowth:0,motions:{...enriched.motions,botFlowerGrowth:{enabled:false}}},phase);
   const inherited=await frame({...enriched,pCount:1900,pSize:2,pOpacity:.59},phase);
   const retainsCloud=!r.impl.surfaceWeb.key.startsWith('["botanical"');
   const hair={...base,filLength:.23,filWidth:.014,filCount:1800,filTaper:.67,filCurl:.34,filBranchAmount:.26};
   const hairy=await frame(hair,phase,'filamenti');
   const hairChanged=await frame({...hair,filLength:.37,filBend:.77,filWrap:.8},phase,'filamenti-modulati');
   const hairAlone=await frame({...hair,filCore:0},phase,'filamenti-senza-supporto');
   const combined=await frame({...enriched,...Object.fromEntries(Object.entries(hair).filter(([key])=>key.startsWith('fil')))},phase,'strutture-e-filamenti');
   const sectionState={...enriched,positionX:0,positionY:0,rotateX:0,rotateY:0,rotateZ:0,pSelfShadow:0,pShadow:0,pCaustic:0,
    filLength:hair.filLength,filWidth:hair.filWidth,filCount:hair.filCount,focusBlur:0};
   const uncut=await frame({...sectionState,hole:0},phase);
   const cut=await frame({...sectionState,hole:.58,holeX:0,holeY:0,holeAspect:1},phase,'foro-con-strutture');
   const blank=await frame({...sectionState,botGrowth:0,botBranchGrowth:0,botLeafGrowth:0,botFlowerGrowth:0,motions:{},
    structWeaveCradle:0,structWeaveNodes:0,structWeaveMembrane:0},phase);
   const cloud={...sample,botGrowth:0,botBranchGrowth:0,botFlowerGrowth:0,botLeafGrowth:0,pCount:1800,pSize:11,pOpacity:.78,
    filWidth:.012,filCount:2400,filBranchAmount:.26};
   const simpleCloud=await frame(cloud,phase,'nuvola');
   const cloudHair=await frame({...cloud,filLength:.23},phase,'nuvola-con-filamenti');
   const alteredCloudHair=await frame({...cloud,filLength:.37,filBend:.77,filWrap:.8},phase);
   const cloudHairOnly=await frame({...cloud,filLength:.23,filCore:0},phase,'filamenti-nuvola-senza-supporto');
   const hiddenCloud=await frame({...cloud,pOpacity:0},phase);
   const hiddenCloudHair=await frame({...cloud,pOpacity:0,filLength:.23},phase);
   const cloudHole=await frame({...cloud,filLength:.23,hole:.58,holeX:0,holeY:0,holeAspect:1},phase,'foro-nuvola-con-filamenti');
   const mix=[];
   for(const sceneGrains of [0,.5,1]){
    const body=await frame({...cloud,sceneGrains},phase);
    const hair=await frame({...cloud,sceneGrains,filLength:.23},phase);
    const hidden=await frame({...cloud,sceneGrains,filLength:.23,pOpacity:0},phase);
    mix.push({sceneGrains,hair:diff(body,hair),hidden:diff(hiddenCloud,hidden)});
   }
   const fadedCloud={...cloud,pOpacity:0,sceneGrains:.5,filLength:.23,motions:{...cloud.motions,pOpacity:{
    enabled:true,mode:'points',clock:'loop',cycles:1,points:[{at:0,offset:0},{at:.5,offset:.72}]}}};
   const fadedStart=await frame(fadedCloud,0),fadedPeak=await frame(fadedCloud,Math.PI),fadedEnd=await frame(fadedCloud,Math.PI*2);
   const solid={...newCreation(),filWidth:.014,filCount:700,filWrap:.7,transparency:.22};
   const plainSolid=await frame(solid,phase);
   const hairySolid=await frame({...solid,filLength:.33},phase,'filamenti-superficie-solida');
   function centre(pixels){
    const area=[];
    for(let y=81;y<99;y++)for(let x=151;x<169;x++){
     const i=(y*320+x)*4;
     area.push(...pixels.subarray(i,i+4));
    }
    return area;
   }
   return {rows,usesBotanical,sameGhost:diff(together,zeroCloud),moves:diff(together,moved),growth:diff(together,leaves),retainsCloud,authoredCloud:diff(together,inherited),
    filaments:[diff(bare,hairy),diff(hairy,hairChanged),diff(hairy,hairAlone),diff(together,combined)],aperture:[diff(centre(uncut),centre(blank)),diff(centre(cut),centre(blank))],
    cloudFilaments:[diff(simpleCloud,cloudHair),diff(cloudHair,alteredCloudHair),diff(cloudHair,cloudHairOnly),diff(hiddenCloud,cloudHairOnly)],
    cloudAperture:[diff(centre(cloudHair),centre(hiddenCloud)),diff(centre(cloudHole),centre(hiddenCloud))],
    hiddenCloudFilaments:diff(hiddenCloud,hiddenCloudHair),mix,
    fade:[diff(hiddenCloud,fadedStart),diff(fadedStart,fadedPeak),diff(fadedStart,fadedEnd)],solid:diff(plainSolid,hairySolid),pictures};
  }finally{r.dispose();}
 },{capture,input,preview});
 if(capture){
  const directory='local/prisma-botanical-web';
  await mkdir(directory,{recursive:true});
  for(const [name,image]of Object.entries(results.pictures))await writeFile(`${directory}/${name}.png`,Buffer.from(image,'base64'));
 }
 delete results.pictures;
 console.log(JSON.stringify(results,null,2));
 assert(results.usesBotanical&&results.retainsCloud,'La struttura sceglie la sorgente dichiarata');
 assert(results.sameGhost.max<=1,'Cambiare o rimuovere la nuvola nascosta non sposta le strutture');
 assert(Object.values(results.rows).every(row=>row.pixels>20),'Le tre strutture devono modificare il risultato');
 assert(results.moves.pixels>100&&results.growth.pixels>20,'La botanica continua a muoversi e crescere insieme alle strutture');
 assert(results.filaments.every(change=>change.pixels>100),'I filamenti, il loro profilo e la superficie esistente sono controllabili');
 assert(results.aperture[0].pixels>10&&results.aperture[1].max<=2,'Il foro resta libero con reticolo, membrana, noduli e filamenti');
 assert(results.cloudFilaments.every(change=>change.pixels>20),'La nuvola visibile consente di modulare e isolare i filamenti');
 assert(results.cloudAperture[0].pixels>10&&results.cloudAperture[1].max<=2,'Il foro taglia anche i filamenti della nuvola');
 assert.equal(results.hiddenCloudFilaments.max,0,'Nessun filamento nasce da una nuvola invisibile');
 assert(results.mix.every(row=>row.hair.pixels>20&&row.hidden.max===0),'La stessa sorgente mantiene i filamenti durante tutta la miscela');
 assert(results.fade[0].max===0&&results.fade[1].pixels>20&&results.fade[2].max===0,'Opacità animata e filamenti chiudono il loop');
 assert(results.solid.pixels>20,'Il kernel continua a disegnare i filamenti sulle superfici solide');
}finally{await browser.close();}
