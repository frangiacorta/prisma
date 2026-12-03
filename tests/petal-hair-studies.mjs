import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=new URL('../',import.meta.url),origin='http://localhost:8416/';
const capture=process.argv.includes('--screenshots');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(!file)return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,studio))});
 });
 await page.goto(origin);
 const report=await page.evaluate(async(capture)=>{
  const {Renderer}=await import('/renderer.js');
  const {newCreation}=await import('/creative-model.js');
  const {readPreset,presetDocument}=await import('/preset-files.js');
  const recipe=readPreset(await (await fetch('/previews/crescita-botanica.prisma.json')).json()).state;
  const flower={...recipe,motions:{},pCount:0,pOpacity:0,botAttach:0,botShoots:1,
   botGrowth:0,botBranchGrowth:0,botLeafGrowth:0,botFlowerGrowth:1,botBranchDepth:1,botBloom:.06,botBloomDelay:0,
   botFlowerSize:5.7,botFlowerDepth:.7,botFlowerBend:-.38,focusBlur:0,pSelfShadow:.15,
   filWind:0,scale:2.1,positionY:-1.35,rotateX:14,rotateY:18,rotateZ:0,palette:['#59434d','#d57488','#ffbb94','#ee9eaf']};
  const hair={...newCreation(),motions:{},engine:'solid',sceneGrains:0,grainSource:'body',scale:.78,volume:.85,
   palette:['#293140','#47606b','#b8e3cf'],roughness:.65,gloss:.34,transparency:0,lightPower:2,
   filCount:1000,filLength:.64,filWidth:.009,filTaper:.91,filCore:1,filClump:.34,filClumps:72,filSpread:.37,
   filVariation:.4,filComb:.25,filBend:.35,filWrap:.15,filFrizz:.035,filColor:.85,filRootShade:.2};
  const r=new Renderer(document.querySelector('canvas'));
  async function frame(state,t=0,w=300,h=270){
   if(!await r.drawAccumulated(state,t,w,h,{quality:'final',samples:1}))throw Error('Frame incompleto');
   if(r.gl.getError())throw Error('Errore WebGL');
   return r.pixels().slice();
  }
  function diff(a,b){
   let pixels=0;
   for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>3)pixels++;
   return pixels;
  }
  const compare={},roundtrips={},images={};
  try{
   const petals={...flower,botPetalCount:5,botPetalWidth:1.55,botPetalTip:-.8,botPetalTintColor:'#e778aa',botPetalTintAmount:.72};
   const bare={...petals,botGrowth:1,botBranchGrowth:1,botFlowerGrowth:0};
   const changes={botPetalCount:10,botPetalWidth:.4,botPetalTip:1,botPetalSizeVariation:1,botPetalFoldVariation:1,
    botPetalColorVariation:1,botPetalOpacity:.10,botPetalTintAmount:0,botPetalTintColor:'#38d7ef'};
   const still=await frame(petals);
   for(const [key,value] of Object.entries(changes))compare[key]=diff(still,await frame({...petals,[key]:value}));
   const bareFrame=await frame(bare);
   compare.bare=diff(bareFrame,await frame({...bare,...changes}));
   const grain={...newCreation(),engine:'particles',grainSource:'cloud',sceneGrains:1,pCount:1800,pSize:2,pOpacity:.78};
   for(const [label,source] of Object.entries({superficie:hair,granelli:grain})){
    const scene={...source,botGrowth:.75,botBranchGrowth:.75,botFlowerGrowth:1,botAttach:1,botShoots:2,
     botBloom:.7,botFlowerSize:2.3,botPetalCount:3,botPetalWidth:.75,botPetalColorVariation:.68,
     botPetalTintColor:'#ff8a45',botPetalTintAmount:1,botPetalOpacity:.89,
     filCount:1300,filLength:.22,filCurl:.8,filTintAmount:.78,filTintColor:'#6bc1de',filCurlTurns:2.7,filOpacity:.63};
    const doc=presetDocument({state:scene,name:label,ratio:1,phase:0});
    const reopened=readPreset(doc).state;
    const mixed=await frame(reopened);
    roundtrips[label]=Object.fromEntries(['botPetalCount','botPetalOpacity','botPetalTintColor','filCurlTurns','filOpacity','filTintColor']
     .map(k=>[k,reopened[k]===scene[k]]));
    compare[label+'Petali']=diff(mixed,await frame({...reopened,botPetalOpacity:0}));
    compare[label+'Fili']=diff(mixed,await frame({...reopened,filOpacity:0}));
   }
   const keyframes=offset=>({enabled:true,mode:'points',clock:'loop',points:[{at:0,offset:0},{at:.5,offset}]});
   const track=readPreset({state:{...petals,botPetalCount:4,botPetalSizeVariation:.8,botPetalTintAmount:.4,
    motions:{botPetalCount:keyframes(5),botPetalFoldVariation:keyframes(.85),botPetalOpacity:keyframes(-.57)}}}).state;
   const start=await frame(track),mid=await frame(track,Math.PI),end=await frame(track,2*Math.PI);
   compare.animated=diff(start,mid);compare.seam=diff(start,end);
   if(capture){
    const w=400,h=340,label=35,sheet=document.createElement('canvas');
    sheet.width=3*w;sheet.height=2*(h+label);
    const ctx=sheet.getContext('2d');
    const samples=[
     ['Cinque petali arrotondati',{...petals,botPetalSizeVariation:-1,botPetalFoldVariation:-1}],
     ['Nove petali appuntiti',{...petals,botPetalCount:9,botPetalWidth:.55,botPetalTip:.95}],
     ['Pieghe e colori variabili',{...petals,botPetalCount:8,botPetalFoldVariation:.88,botPetalSizeVariation:.72,
      botPetalColorVariation:.85,botPetalTintAmount:.35,botPetalOpacity:.73,palette:['#9d54a8','#ed889d','#ffa755','#ffdc9b']}],
     ['Fili distesi',{...hair,filCurl:0,filTintAmount:.7,filTintColor:'#b9e8d7'}],
     ['Fili arricciati',{...hair,filLength:.72,filCurl:.9,filCurlTurns:3.75,filTintAmount:.7,filTintColor:'#b9e8d7'}],
     ['Tinta e opacità dei fili',{...hair,filLength:.72,filCurl:.9,filCurlTurns:3.75,filTintAmount:1,filTintColor:'#f183b4',filOpacity:.38}]
    ];
    for(let i=0;i<samples.length;i++){
     const [caption,state]=samples[i],x=(i%3)*w,y=Math.floor(i/3)*(h+label);
     // Use the same native-resolution camera crop in each comparison.
     // An individual corolla and the upper rim of the hairy surface are
     // large enough to see the petal tips and strands at phone size.
     const magnification=i<3?4:2;
     await frame(state,0,w*magnification,h*magnification);
     const cx=r.canvas.width*(i<3?.65:.5),cy=r.canvas.height*(i<3?.61:.38);
     ctx.drawImage(r.canvas,Math.round(cx-w/2),Math.round(cy-h/2),w,h,x,y,w,h);
     ctx.fillStyle='#191b20';ctx.fillRect(x,y+h,w,label);
     ctx.fillStyle='#f9f8f2';ctx.font='16px system-ui';ctx.fillText(caption,x+14,y+h+24);
    }
    images.sheet=sheet.toDataURL('image/webp',.94).split(',')[1];
   }
   return {compare,roundtrips,images};
  }finally{r.dispose();}
 },capture);
 if(capture){
  const directory=new URL('../local/prisma-fiori-fili-127/',import.meta.url);
  await mkdir(directory,{recursive:true});
  await writeFile(new URL('petali-e-fili.webp',directory),Buffer.from(report.images.sheet,'base64'));
 }
 delete report.images;
 console.log(JSON.stringify(report,null,2));
 for(const [key,value] of Object.entries(report.compare)){
  if(['seam','bare'].includes(key))assert.equal(value,0,key);
  else assert(value>3,key+' has no visible effect');
 }
 for(const [engine,keys] of Object.entries(report.roundtrips))for(const [key,ok] of Object.entries(keys))assert(ok,engine+': '+key);
}finally{await browser.close();}
