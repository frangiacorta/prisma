import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=new URL('../',import.meta.url),origin='http://localhost:8418/';
const capture=process.argv.includes('--screenshots');
const fixturePaths=process.argv.slice(2).filter(arg=>!arg.startsWith('--'));
const inputs=await Promise.all(fixturePaths.map(path=>readFile(path,'utf8')));
const browser=await chromium.launch({channel:'chrome',headless:true});

try{
 const page=await browser.newPage();
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(file==='__cloud')return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,root))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin+'__cloud');
 const result=await page.evaluate(async ({capture,inputs})=>{
  const {Renderer}=await import('/renderer.js');
  const {newCreation,normalizeCreation}=await import('/creative-model.js');
  const {readPreset}=await import('/preset-files.js');
  const {controlCondition}=await import('/control-help.js');
  const {BOTANICAL_GROWTH_KEYS}=await import('/botanical-model.js');
  const r=new Renderer(document.querySelector('canvas'));
  const pictures={};
  async function draw(state,phase=0,label){
   if(!await r.drawAccumulated(state,phase,384,216,{quality:'full',samples:1}))throw Error('Frame incompleto');
   if(r.gl.getError())throw Error('Errore WebGL');
   if(capture&&label)pictures[label]=r.canvas.toDataURL().split(',')[1];
   return r.pixels().slice();
  }
  function diff(a,b){
   let total=0,max=0;
   for(let i=0;i<a.length;i+=4)for(let c=0;c<3;c++){
    const change=Math.abs(a[i+c]-b[i+c]);
    total+=change;max=Math.max(max,change);
   }
   return {mean:total*4/(3*a.length),max};
  }
  const pure=normalizeCreation({...newCreation(),engine:'particles',grainSource:'cloud',sceneGrains:1,scale:1.55,transparency:.22,
   botGrowth:.52,botShoots:7,botAttach:0,botBloom:.9,pCount:264000,pSize:176.61,pOpacity:0,pLinks:0,pTrailCount:0,
   pSelfShadow:.49,pFill:.45,pOrganic:.6,pWarp:.25,pOpening:.15,pThickness:.45,pLighting:1});
  const fixtures=inputs.length?inputs.map(text=>readPreset(text)):[{state:pure,phase:.7}];
  const hidden=[];
  try{
   for(const [index,{state,phase}]of fixtures.entries()){
    for(const [frame,time]of [phase,phase+.55].entries()){
     const bare=await draw({...state,sceneGrains:1},time,`preset-${index+1}-fase-${frame+1}-granelli`);
     const middle=await draw({...state,sceneGrains:.5},time,`preset-${index+1}-fase-${frame+1}-misto`);
     const surface=await draw({...state,sceneGrains:0},time,`preset-${index+1}-fase-${frame+1}-superficie`);
     const backgroundState={...state,motions:{...state.motions}};
     for(const key of BOTANICAL_GROWTH_KEYS){backgroundState[key]=0;backgroundState.motions[key]={enabled:false};}
     const background=await draw(backgroundState,time);
     hidden.push({preset:index+1,frame:frame+1,middle:diff(bare,middle),surface:diff(bare,surface),botanical:diff(bare,background),projected:!!r.impl.cloudSurface});
    }
   }
   const base={...pure,botGrowth:0,pSelfShadow:0,pCount:1600,pSize:2,pOpacity:.6};
   const none={...base,pOpacity:0};
   const empty=await draw(none),grains=await draw(base,.7,'nuvola-granelli');
   const more=await draw({...base,pCount:3600},.7,'nuvola-piu-granelli');
   const bigger=await draw({...base,pSize:6},.7,'nuvola-granelli-piu-grandi');
   const blended=await draw({...base,sceneGrains:.5},.7,'nuvola-misto');
   const surface=await draw({...base,sceneGrains:0},.7,'nuvola-superficie');
   const fading=await draw({...base,sceneGrains:0,pOpacity:.15},.7,'nuvola-superficie-opacita-ridotta');
   const hiddenLinks=await draw({...none,sceneGrains:.5,pLinks:.85,pLinkNodes:90,pLinkWidth:2},.7);
   const hiddenSkin=await draw({...none,sceneGrains:.5,pLiving:3,pSkin:.64,pSkinFollow:.6},.7);
   const motion=structuredClone(none);
   motion.sceneGrains=0;
   motion.motions.pOpacity={enabled:true,mode:'points',clock:'loop',points:[{at:0,offset:0},{at:.5,offset:.55}],cycles:1};
   const animateStart=await draw(motion,0),animateMiddle=await draw(motion,Math.PI),animateEnd=await draw(motion,Math.PI*2);
   const help=['pCount','pSize'].map(key=>controlCondition(none,key));
   return {hidden,mixes:[diff(empty,grains),diff(empty,blended),diff(empty,surface),diff(empty,fading)],count:diff(grains,more),size:diff(grains,bigger),layers:[diff(empty,hiddenLinks),diff(empty,hiddenSkin)],motion:[diff(animateStart,animateMiddle),diff(animateStart,animateEnd)],help,pictures};
  }finally{r.dispose();}
 },{capture,inputs});
 if(capture){
  const directory='local/prisma-cloud-visibility';
  await mkdir(directory,{recursive:true});
  for(const [name,image]of Object.entries(result.pictures))await writeFile(`${directory}/${name}.png`,Buffer.from(image,'base64'));
 }
 delete result.pictures;
 console.log(JSON.stringify(result,null,2));
 for(const sample of result.hidden){
  assert(sample.botanical.mean>.05,'La botanica deve essere visibile');
  assert(sample.middle.max<=1&&sample.surface.max<=1,'La nuvola nascosta non appare durante la miscela');
  assert.equal(sample.projected,false,'Una nuvola nascosta non inizializza la superficie volumetrica');
 }
 const [grains,blended,surface,fading]=result.mixes;
 assert(grains.mean>.1&&blended.mean>.1&&surface.mean>.1,'La nuvola visibile usa tutte le rappresentazioni');
 assert(fading.mean>.01&&fading.mean<surface.mean,'L’inviluppo segue gradualmente l’opacità');
 assert(result.count.mean>.1&&result.size.mean>.1,'Dimensione e numero modificano i granelli visibili');
 assert(result.layers.every(layer=>layer.max>10),'Fili e pelle restano visibili anche a opacità granelli zero');
 assert(result.motion[0].mean>.1&&result.motion[1].max<=1,'La visibilità animata chiude il loop');
 assert(result.help.every(text=>text.includes('Opacità dei granelli')));
}finally{await browser.close();}
