import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url),origin='http://localhost:8417/';
const file=process.argv[2]||fileURLToPath(new URL('previews/crescita-botanica.prisma.json',studio));
const project=JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''));
const folder=new URL('../local/prisma-botanical-geometry/',import.meta.url);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.route(origin+'__geometry',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}));
 await page.goto(origin+'__geometry');
 const result=await page.evaluate(async({project,original})=>{
  const {Renderer}=await import('/renderer.js');
  const {readPreset}=await import('/preset-files.js');
  const {newCreation}=await import('/creative-model.js');
  const {state:imported,phase}=readPreset(JSON.stringify(project));
  const state=original?imported:{...imported,phase:0,botShoots:3,focusBlur:0};
  const width=400,height=225;
  const renderer=new Renderer(document.querySelector('canvas'));
  const board=document.createElement('canvas'),gap=24,columns=3;
  const selected=new Set(['Preset','Cubo','Foro','Torsione','Lamelle','Guscio']);
  board.width=columns*width;board.height=2*(height+gap);
  const ctx=board.getContext('2d');ctx.fillStyle='#131619';ctx.fillRect(0,0,board.width,board.height);
  let cell=0;
  async function frame(s,label){
   if(!await renderer.drawAccumulated(s,phase,width,height,{quality:'final',samples:1}))throw Error('Frame incompleto · '+label);
   if(renderer.gl.getError())throw Error('WebGL · '+label);
   if(selected.has(label)){
    const x=(cell%columns)*width,y=Math.floor(cell/columns)*(height+gap);
    ctx.drawImage(renderer.canvas,x,y,width,height);ctx.fillStyle='#eceef0';ctx.font='14px system-ui';ctx.fillText(label,x+12,y+height+17);cell++;
   }
   return renderer.pixels().slice();
  }
  function diff(a,b){
   let pixels=0;
   for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>3)pixels++;
   return pixels;
  }
  const cases=[
   ['Disco','baseForm',1],['Cubo','baseForm',2],['Tetraedro','baseForm',3],['Ottaedro','baseForm',4],
   ['Icosaedro','baseForm',5],['Dodecaedro','baseForm',6],['Deformazione','deform',state.deform>.25?0:.65],
   ['Torsione','twist',state.twist>.5?0:1.55],['Onde','waves',state.waves>.1?0:.37],
   ['Curvatura X','bendX',.36],['Curvatura Y','bendY',.4],['Strozzatura','pinch',.75],
   ['Foro','hole',.52],['Ritaglio','cut',.65],['Lamelle','structSlices',.95],
   ['Separazione radiale','structRadial',.9],['Strati','structLayers',.9],['Guscio','structShell',1],
   ['Fibre','structFibres',1],['Ventaglio','structFan',.9],['Espansione','structGrowth',.5],['Anello','loopAmount',.8]
  ];
  try{
   const baseline=await frame(state,'Preset'),differences={};
   for(const [label,key,value] of cases){
    const variant={...state,[key]:value};
    if(state.motions?.[key]?.enabled)variant.motions={...state.motions,[key]:{...state.motions[key],enabled:false}};
    differences[label]=diff(baseline,await frame(variant,label));
   }
   const forcePoints=[{id:1,kind:'point',enabled:true,x:0,y:.5,z:.15,radius:1.75,strength:1.75,swirl:.25}];
   differences['Campo di attrazione']=diff(baseline,await frame({...state,forcePoints},'Campo di attrazione'));
   differences['Dinamica']=diff(baseline,await frame({...state,forcePoints,dynAmount:.7,dynWind:1.2,dynFields:.6},'Dinamica'));
   const liveCloud={...newCreation(),grainSource:'cloud',engine:'particles',sceneGrains:1,pCount:1800,pSize:3,pOpacity:.75,
    pOpening:0,pThickness:.65,pFill:.6,pTravel:0,pRandom:0,pLighting:.75,grainMotion:false};
   const visibleCloud=await frame(liveCloud,'Nuvola');
   const cloudDiff={base:diff(visibleCloud,await frame({...liveCloud,baseForm:2},'Nuvola cubo')),
    cuts:diff(visibleCloud,await frame({...liveCloud,hole:.52},'Nuvola foro')),
    slices:diff(visibleCloud,await frame({...liveCloud,structSlices:.9},'Nuvola lamelle'))};
   return {differences,cloudDiff,image:board.toDataURL('image/png').split(',')[1]};
  }finally{renderer.dispose();}
 },{project,original:!!process.argv[2]});
 for(const [key,value] of Object.entries({...result.differences,...result.cloudDiff}))assert(value>3,key+' deve modificare il render');
 await mkdir(folder,{recursive:true});
 await writeFile(new URL(process.argv[2]?'preset-utente.png':'operatori.png',folder),Buffer.from(result.image,'base64'));
 console.log({botanica:result.differences,nuvola:result.cloudDiff});
}finally{await browser.close();}
