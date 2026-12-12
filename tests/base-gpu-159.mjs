import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const page=await browser.newPage({viewport:{width:1250,height:940}});
 page.on('console',m=>{if(['log','warn','warning','error'].includes(m.type()))console.log(m.text().slice(0,600));});
 const root=path.resolve(process.env.PRISMA_STUDIO_ROOT||'web/studio');
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),file=path.resolve(root,'.'+decodeURIComponent(u.pathname));
  if(u.hostname!=='127.0.0.1')return route.abort();
  if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<body style="background:#14171c;color:#fff;font:14px Arial"></body>'});
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
  return route.fulfill({path:file});
 });
 await page.goto('http://127.0.0.1:8891/');
 const checks=await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const {BASE_FORMS}=await import('./base-forms.js');
  const c=document.createElement('canvas'),r=new Renderer(c),report=[];
  document.body.style.display='grid';document.body.style.gridTemplateColumns='repeat(7,168px)';
  console.log(JSON.stringify(r.hardwareInfo()));
  const draw=async(baseForm,extra,preview,phase=0)=>{
   const state=normalizeCreation({...newCreation(),volume:1,baseForm,rotateX:22,rotateY:27,scale:1,...extra});
   const t=performance.now(),o={samples:1,preview,quality:preview?'fast':'final',cancelled:()=>performance.now()-t>100000};
   if(!await r.drawAccumulated(state,phase,160,160,o))throw Error('Interrupted '+baseForm);
   const pixels=r.pixels(),n=pixels.filter((v,k)=>k%4!==3&&v>32).length;
   if(n<100||r.gl.getError())throw Error('Blank or invalid GL frame '+baseForm+' / '+n);
   const el=document.createElement('div');el.innerHTML=BASE_FORMS[baseForm]+'<br><img width="160" src="'+c.toDataURL()+'">';
   document.body.append(el);
   console.log(JSON.stringify({baseForm,ms:Math.round(performance.now()-t),channels:n,preview}));
   return pixels;
  };
  try{
   const forms=BASE_FORMS.slice(7).map((_,i)=>7+i);
   const final=[],fast=[];


   for(const kind of forms)fast.push(await draw(kind,{},true));
   for(const kind of forms)final.push(await draw(kind,{},false));
   for(const [i,kind] of forms.entries()){
    const mae=final[i].reduce((n,v,k)=>n+Math.abs(v-fast[i][k]),0)/final[i].length;
    const grains=await draw(kind,{sceneGrains:1,pCount:18000,pSize:2,pOpacity:1},true,.3);
    const distinct=i===0||final[i].some((v,j)=>v!==final[i-1][j]);
    report.push({kind,mae,distinct,grains:grains.some((v,j)=>v!==fast[i][j])});
   }
   for(const kind of forms)await draw(kind,{sceneGrains:.45,pCount:14000,pSize:2,pOpacity:.9,twist:.54,bendX:.22,cut:.4,cutX:.3},true,.85);
  }finally{r.dispose();}
  return report;
 });
 console.table(checks);
 if(process.argv[2])await page.screenshot({path:process.argv[2],fullPage:true});
 assert(checks.every(t=>t.distinct&&t.grains&&t.mae<2));
}finally{await browser.close();}
