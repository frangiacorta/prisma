import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url),origin='http://localhost:8417/';
const args=process.argv.slice(2);
const fixture=args.find(arg=>!arg.startsWith('--'));
const file=fixture||fileURLToPath(new URL('previews/crescita-botanica.prisma.json',studio));
const project=JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''));
const folder=new URL('../local/prisma-botanical-geometry/',import.meta.url);
const browser=await chromium.launch({channel:'chrome',headless:true,
 args:args.includes('--software')?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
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
  const {BotanicalWebAnchors}=await import('/botanical-web-anchors.js');
  const {state:imported,phase,ratio}=readPreset(project);
  const state=original?imported:{...imported,botShoots:3,focusBlur:0};
  if(state.botAttach!==0||state.pOpacity!==0||state.grainSource!=='cloud')throw Error('Serve una pianta libera con la nuvola nascosta');
  const width=Math.min(480,Math.round(405*ratio)),height=Math.round(width/ratio);
  const renderer=new Renderer(document.querySelector('canvas'));
  const board=document.createElement('canvas'),gap=32,columns=3;
  const panels=[
   ['Sfera','Pianta libera · Sfera'],['Cubo','Pianta libera · Cubo'],['Torsione','Pianta libera · Torsione modificata'],
   ['Radici sfera','Pianta ancorata · Nuvola sferica'],['Radici cubo','Pianta ancorata · Nuvola cubica'],['Ritaglio','Pianta libera · Ritaglio']
  ];
  board.width=columns*width;board.height=2*(height+gap);
  const ctx=board.getContext('2d');ctx.fillStyle='#141619';ctx.fillRect(0,0,board.width,board.height);
  async function frame(s,label){
   if(!await renderer.drawAccumulated(s,phase,width,height,{quality:'final',samples:1}))throw Error('Frame incompleto · '+label);
   if(renderer.gl.getError())throw Error('WebGL · '+label);
   const cell=panels.findIndex(([key])=>key===label);
   if(cell>=0){
    const x=(cell%columns)*width,y=Math.floor(cell/columns)*(height+gap);
    ctx.drawImage(renderer.canvas,x,y,width,height);ctx.fillStyle='#eceef0';ctx.font='14px system-ui';ctx.fillText(panels[cell][1],x+12,y+height+21);
   }
   return renderer.pixels().slice();
  }
  function diff(a,b){
   let pixels=0;
   for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>3)pixels++;
   return pixels;
  }
  function byteDifferences(a,b){
   let channels=0;
   for(let i=0;i<a.length;i++)if(a[i]!==b[i])channels++;
   return channels;
  }
  function positions(buffer,count){
   const gl=renderer.gl,records=new Float32Array(count*8);
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.getBufferSubData(gl.ARRAY_BUFFER,0,records);gl.bindBuffer(gl.ARRAY_BUFFER,null);
   return Array.from({length:count},(_,i)=>{
    const offset=i*8;
    if(!(records[offset+3]>0))throw Error('Punto di ancoraggio assente');
    return records.slice(offset,offset+3);
   });
  }
  // Sample the start of the actual trunk through the same GPU pose as the
  // visible stems. Collapsing its endpoint onto its origin selects exactly
  // the root instead of the usual midpoint on the first internode.
  function rootedPositions(s){
   const web=renderer.impl.surfaceWeb;
   const support=positions(web.positions,Math.min(web.capacity,s.pCount,s.botShoots));
   const stem=web.botanical.graph.stems.slice(0,16);
   if(stem[0]||stem[1]||stem[2]||stem[3]||stem[15]!==1)throw Error('Record iniziale del fusto assente');
   stem.set(stem.subarray(0,3),4);
   const probe=new BotanicalWebAnchors(web.owner,web.common);
   try{
    probe.configure({stems:stem,organs:[]},s.seed,s.botShoots,s.botShoots);
    probe.sample(s,phase/(2*Math.PI),web.texture,{rest:true});
    const roots=positions(probe.output,s.botShoots);
    const error=Math.max(...roots.map((root,i)=>distance(root,support[i%support.length])));
    if(renderer.gl.getError())throw Error('Lettura WebGL delle radici');
    return {roots,error};
   }finally{probe.dispose();}
  }
  function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);}
  const cases=[
   ['Deformazione','deform',state.deform>.25?0:.65],['Squadratura','roundness',1],['Contorno sfumato','edge',.45],
   ['Torsione','twist',state.twist>.5?0:1.55],['Onde','waves',state.waves>.1?0:.37],
   ['Curvatura X','bendX',.36],['Curvatura Y','bendY',.4],['Strozzatura','pinch',.75],
   ['Foro','hole',.52],['Ritaglio','cut',.65],['Lamelle','structSlices',.95],
   ['Separazione radiale','structRadial',.9],['Strati','structLayers',.9],['Guscio','structShell',1],
   ['Fibre','structFibres',1],['Ventaglio','structFan',.9],['Espansione','structGrowth',.5],['Anello','loopAmount',.8]
  ];
  try{
   const baseline=await frame({...state,baseForm:0},'Sfera'),differences={},supportSelection={};
   for(const [index,name] of ['Disco','Cubo','Tetraedro','Ottaedro','Icosaedro','Dodecaedro'].entries()){
    supportSelection[name]=byteDifferences(baseline,await frame({...state,baseForm:index+1},name));
   }
   const hiddenGrains=byteDifferences(baseline,await frame({...state,baseForm:0,pCount:0,pSize:2,pOrganic:.03,pOpening:.86,pLobeDepth:.01,pWarp:1.2},'Granelli nascosti'));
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
   const rooted={...liveCloud,botAttach:1,botShoots:4,botGrowth:.7,botBranchGrowth:.5,botLeafGrowth:.3,botFlowerGrowth:.2,
    scale:.75,twist:.85,bendX:.26,stemBend:.35,filWind:.5,forcePoints,dynAmount:.4,dynWind:.8,dynFields:.6};
   const view={...rooted,scale:1.12,botShoots:7,botGrowth:1,botBranchGrowth:1,botLeafGrowth:1,botFlowerGrowth:1,
    botBloom:1,botBranching:.9,botFlowerSize:1.25,stemRadius:.14,structWeaveReach:1.35,
    pCount:4200,pFill:0,pSize:4,pOpacity:.24,positionY:-.22,rotateX:10,rotateY:18,forcePoints:[],dynAmount:0,
    palette:['#67786e','#bba5d6','#ccabb8','#e5d6b1']};
   await frame({...view,baseForm:0},'Radici sfera');
   await frame({...view,baseForm:2},'Radici cubo');
   await frame({...rooted,baseForm:0},'Coordinate sfera');
   const sphere=rootedPositions({...rooted,baseForm:0});
   await frame({...rooted,baseForm:2},'Coordinate cubo');
   const cube=rootedPositions({...rooted,baseForm:2});
   const singleGrain={...rooted,pCount:1,pOpacity:0};
   const withSingle=await frame(singleGrain,'Radici su un granello invisibile');
   const single=rootedPositions(singleGrain);
   const empty=await frame({...singleGrain,pCount:0},'Ancoraggio senza granelli');
   const background=await frame({...singleGrain,pCount:0,botGrowth:0,botBranchGrowth:0,botLeafGrowth:0,botFlowerGrowth:0},'Sfondo senza granelli');
   const roots={sphereError:sphere.error,cubeError:cube.error,displacement:sphere.roots.map((p,i)=>distance(p,cube.roots[i])),
    singleError:single.error,singlePlant:diff(withSingle,background),noHost:byteDifferences(empty,background)};
   return {differences,supportSelection,hiddenGrains,cloudDiff,roots,image:board.toDataURL('image/png').split(',')[1]};
  }finally{renderer.dispose();}
 },{project,original:!!fixture});
 for(const [name,channels] of Object.entries(result.supportSelection))assert.equal(channels,0,'La pianta libera cambia scegliendo '+name);
 assert.equal(result.hiddenGrains,0,'I granelli nascosti alterano la pianta libera');
 for(const [key,value] of Object.entries({...result.differences,...result.cloudDiff}))assert(value>3,key+' deve modificare il render');
 assert(result.roots.sphereError<.0001&&result.roots.cubeError<.0001,'I fusti devono partire sulle coordinate del supporto anche quando si deforma');
 assert(result.roots.displacement.every(value=>value>.0001),'Ogni radice deve spostarsi con il nuovo supporto');
 assert(result.roots.singleError<.0001&&result.roots.singlePlant>3,'Con un solo granello nascosto tutti gli steli devono nascere da quello stesso granello');
 assert.equal(result.roots.noHost,0,'Senza granelli la botanica completamente ancorata deve sparire');
 await mkdir(folder,{recursive:true});
 await writeFile(new URL(fixture?'pianta-e-supporto.png':'operatori.png',folder),Buffer.from(result.image,'base64'));
 console.log({botanica:result.differences,primitive:result.supportSelection,granelliNascosti:result.hiddenGrains,nuvola:result.cloudDiff,radici:result.roots});
}finally{await browser.close();}
