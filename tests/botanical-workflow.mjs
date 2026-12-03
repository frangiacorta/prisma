import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {motionPreset,newCreation,normalizeCreation} from '../creative-model.js';
import {presetFamily} from '../preset-families.js';
import {audioTargets} from '../audio-model.js';
import {sampleFrame} from '../solid-renderer.js';
import {readPreset,presetDocument} from '../preset-files.js';
import {BOTANICAL_GROWTH_KEYS,botanicalAges} from '../botanical-model.js';

const tau=Math.PI*2;
const growthValues=value=>Object.fromEntries(BOTANICAL_GROWTH_KEYS.map(key=>[key,value]));
const scenes=[
 ['cubo',{baseForm:2,rotateX:18,rotateY:30,sceneGrains:0,grainSource:'body'}],
 ['misto',{baseForm:4,rotateX:20,sceneGrains:.5,grainSource:'body'}],
 ['nuvola',{engine:'particles',sceneGrains:1,grainSource:'cloud',pOrganic:.65,pLobeDepth:.45}]
].map(([name,params])=>[name,normalizeCreation({...newCreation(),...params,scale:.66,pCount:1800,pSize:2,pFill:0,grainMotion:false})]);
for(const [name,state] of scenes){
 const s=structuredClone(state);
 s.motions.rotateZ.enabled=true;
 const previous=structuredClone(s.motions.rotateZ);
 motionPreset(s,'sprout');
 assert.deepEqual(s.motions.rotateZ,previous);
 const reopened=readPreset(JSON.stringify(presetDocument({name,state:s}))).state;
 assert.equal(presetFamily(reopened),'branches');
 for(const key of BOTANICAL_GROWTH_KEYS){
  assert(audioTargets(s.engine).includes(key));
  assert.equal(sampleFrame(reopened,0)[key],0);
  assert.equal(sampleFrame(reopened,tau)[key],0);
  assert(sampleFrame(reopened,tau*.4)[key]>sampleFrame(reopened,tau*.1)[key]);
  assert.equal(sampleFrame(reopened,tau*.8)[key],1);
 }
}
{
 const legacy={...newCreation(),botGrowth:.63};
 Object.assign(legacy.motions.botGrowth,{mode:'points',clock:'loop',enabled:true,points:[{at:0,offset:-.4},{at:.46,offset:.21},{at:.88,offset:0,shape:'hold'}]});
 for(const key of BOTANICAL_GROWTH_KEYS.slice(1)){delete legacy[key];delete legacy.motions[key];}
 const load=state=>readPreset(JSON.stringify(presetDocument({name:'Botanica',state}))).state;
 const reopened=load(legacy);
 assert.deepEqual(botanicalAges(reopened),[.63,.63,.63,.63]);
 for(const key of BOTANICAL_GROWTH_KEYS.slice(1)){
  assert.deepEqual(reopened.motions[key],reopened.motions.botGrowth);
  assert.notEqual(reopened.motions[key].points,reopened.motions.botGrowth.points);
  assert.equal(sampleFrame(reopened,tau*.46)[key],sampleFrame(reopened,tau*.46).botGrowth);
 }
 const partial=load({...legacy,botLeafGrowth:0});
 assert.deepEqual(botanicalAges(partial),[.63,0,0,0]);
 assert.deepEqual(BOTANICAL_GROWTH_KEYS.map(key=>partial.motions[key].enabled),[true,false,false,false]);
 const revised={...reopened,botBranchGrowth:.45,botLeafGrowth:0,botFlowerGrowth:.21};
 revised.motions.botBranchGrowth.enabled=false;
 revised.motions.botLeafGrowth.points=[{at:0,offset:0},{at:.63,offset:.4}];
 const saved=load(revised);
 assert.deepEqual(botanicalAges(saved),[.63,.45,0,.21]);
 for(const key of BOTANICAL_GROWTH_KEYS)assert.deepEqual(saved.motions[key],revised.motions[key],key);
}
const built=process.env.PRISMA_TEST_ROOT;
const {url,server}=await startCreativeServer(0,built?{studioRoot:path.resolve(built)}:{});
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:980,height:760}});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.on('console',msg=>{if(msg.text().startsWith('botanical:'))console.log(msg.text());});
 page.on('requestfailed',req=>console.error(req.url(),req.failure()?.errorText));
 page.on('response',resp=>{if(resp.status()>=400)console.error(resp.status(),resp.url());});
 await page.route('**/__botanical_test',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}));
 await page.goto(url+'__botanical_test');
 const capture=process.argv.includes('--screenshots');
 const results=await page.evaluate(async ({scenes,capture,growthKeys})=>{
  const {Renderer}=await import('/renderer.js');
  const r=new Renderer(document.querySelector('canvas'));
  const grow=value=>Object.fromEntries(growthKeys.map(key=>[key,value]));
  async function frame(s,t=.3){
   if(!await r.drawAccumulated(s,t,256,256,{quality:'full',samples:1}))throw Error('Frame incompleto');
   if(r.gl.getError())throw Error('WebGL');
   return r.pixels().slice();
  }
  function difference(a,b){
   let pixels=0;
   for(let i=0;i<a.length;i+=4){
    if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>3)pixels++;
   }
   return pixels;
  }
  const report=[];
  try{
   for(const [name,base] of scenes){
    console.log('botanical: '+name);
    const bare=await frame(base);
    const grown={...base,botAttach:1,botShoots:3,botBranching:.86,botSpread:.74,botLeaves:.85,botBloom:.9,botFlowerSize:1.75,...grow(1)};
    const dormant={...grown,...grow(0)};
    const mature=await frame(grown),young=await frame({...grown,...grow(.26)});
    const bodies=[];
    for(const key of growthKeys)bodies.push([key,await frame({...dormant,[key]:1})]);
    const individual=Object.fromEntries(bodies.map(([key,image])=>[key,difference(image,bare)]));
    const overlaps=[];
    for(const [index,[a,image]] of bodies.entries()){
     for(const [b,other] of bodies.slice(index+1))overlaps.push([a,b,difference(image,other)]);
    }
    const free=await frame({...grown,botAttach:0});
    const withoutFlowers=await frame({...grown,botBloom:0});
    const windy={...grown,filWind:.85};
    const start=await frame(windy,0),later=await frame(windy,Math.PI*.63);
    const windOnly={...windy,grainMotion:false};
    const stop=await frame({...windOnly,filWind:0},0);
    report.push({name,individual,overlaps,young:difference(bare,young),growth:difference(young,mature),
     flowers:difference(withoutFlowers,mature),roots:difference(free,mature),
     wind:difference(start,later),seam:difference(start,await frame(windy,Math.PI*2)),
     repeat:difference(stop,await frame({...windOnly,filWind:0},0)),off:difference(bare,await frame(dormant))});
    if(capture&&name!=='misto'){
     const exposure={...grown,scale:.66,structWeaveReach:.82,botFlowerSize:1.8,palette:['#227368','#c68ec2','#efc574']};
     await r.drawAccumulated(exposure,.3,640,640,{quality:'final',samples:3});
     report.at(-1).image=r.canvas.toDataURL('image/webp',.94).split(',')[1];
    }
   }
   return report;
  }finally{r.dispose();}
 },{scenes,capture,growthKeys:BOTANICAL_GROWTH_KEYS});
 for(const result of results){
  if(result.image){
   const folder=path.resolve(process.env.PRISMA_SHOTS||'local/botany-review');
   await mkdir(folder,{recursive:true});
   await writeFile(path.join(folder,'host-'+result.name+'.webp'),Buffer.from(result.image,'base64'));
   delete result.image;
  }
  console.log(result);
  for(const key of ['young','growth','flowers','roots','wind'])assert(result[key]>3,result.name+' '+key);
  for(const [key,pixels] of Object.entries(result.individual))assert(pixels>3,result.name+' '+key+' produces its own geometry from zero');
  for(const [a,b,pixels] of result.overlaps)assert(pixels>3,result.name+' '+a+' differs from '+b);
  assert.equal(result.off,0);
  assert.equal(result.repeat,0);
  assert(result.seam<12,result.name+' loop seam');
 }
 await page.goto(url+'?preset=previews/crescita-botanica.prisma.json');
 await page.waitForFunction(()=>window.prismaReady&& !new URLSearchParams(location.search).has('preset'),null,{timeout:90000});
 assert.equal(await page.locator('[data-recipe-file="previews/crescita-botanica.prisma.json"]').count(),1);
 assert.deepEqual(errors,[]);
}finally{
 await browser?.close();
 server.closeAllConnections();
 await new Promise(resolve=>server.close(resolve));
}
