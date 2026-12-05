import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=process.env.PRISMA_STUDIO_ROOT||['../','../']
 .map(location=>fileURLToPath(new URL(location,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const save=process.argv.includes('--images');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),host='http://localhost:8419/';
 await page.route(host+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(host);
 const results=await page.evaluate(async save=>{
  const [{Renderer},{newCreation,normalizeCreation},{newLight}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./studio-model.js'].map(u=>import(u)));
  const canvas=document.querySelector('canvas'),renderer=new Renderer(canvas),width=288,height=216;
  const options={preview:false,cooperative:false};
  const base={...newCreation(),grainSource:'body',sceneGrains:0,pVolumeSource:1,pVolumeContinuity:1,
   pVolumePorosity:.65,pVolumeGrain:.77,pVolumeSmoke:.68,pVolumeFilaments:.58,pVolumeDensity:.96,
   pVolumeTurbulence:.86,pVolumeShadow:.85,environmentPower:0,finishEnabled:false,emission:0,
   pSignal:0,pCount:0,pTrailOpacity:0,background:'#000000',background2:'#000000',palette:['#dedad5'],
   absorption:.46,scattering:.62,scatterDirection:.36,seed:1973,scale:1.55};
  const lamp={...newLight(1),visible:false,type:'orb',color:'#ff561a',x:.08,y:-.04,z:-.46,size:.17,power:1.3,range:1.52};
  async function frame(changes,phase=1.12){
   const state=normalizeCreation({...base,pVolumeDolly:.94,lights:[lamp],...changes});
   if(!await renderer.prepareAsync(state,phase,options)||!renderer.draw(state,phase,width,height,options)
      ||!await renderer.waitForGpu(options)||renderer.gl.getError())throw Error('Incomplete interior frame');
   const pixels=new Uint8Array(width*height*4);
   renderer.gl.readPixels(0,0,width,height,renderer.gl.RGBA,renderer.gl.UNSIGNED_BYTE,pixels);
   let red=0,localContrast=0,moments=0,neighbors=0;
   for(let p=0;p<pixels.length;p+=4){
    const r=pixels[p];red+=r;moments+=r*r;
    if((p/4)%width+8<width){localContrast+=Math.abs(r-pixels[p+32]);neighbors++;}
   }
   const mean=red/(width*height);
   const samples=[];
   for(let y=2;y<height;y+=4)for(let x=2;x<width;x+=4)samples.push(pixels[(y*width+x)*4]);
   return {mean,spread:Math.sqrt(Math.max(0,moments/(width*height)-mean*mean)),localContrast:localContrast/neighbors,samples,
    image:save?canvas.toDataURL('image/png').split(',')[1]:null};
  }
  try{
   const cases={outside:{pVolumeDolly:0},inside:{},unlit:{lights:[]},nearEmpty:{pVolumeDensity:0},
    broadLamp:{lights:[{...lamp,size:1.1}]},noShadow:{pVolumeShadow:0},moreAbsorption:{absorption:.95}};
   const frames={};
   for(const [name,state] of Object.entries(cases))frames[name]=await frame(state);
   const fixed={pTravel:0,pVortex:0,pBreath:0,grainMotion:false};
   const reference=(await frame(fixed,0)).samples;
   const change=async phase=>{
    const b=(await frame(fixed,phase)).samples;
    return b.reduce((sum,value,i)=>sum+Math.abs(value-reference[i]),0)/b.length;
   };
   for(const f of Object.values(frames))delete f.samples;
   return {frames,motion:{next:await change(2*Math.PI/240),oneSecond:await change(2*Math.PI/10),seam:await change(2*Math.PI)}};
  }finally{renderer.dispose();}
 },save);
 if(save){
  const out=path.resolve('local/primary-fear-138/interior-light');
  await mkdir(out,{recursive:true});
  for(const [name,{image}] of Object.entries(results.frames))await writeFile(path.join(out,name+'.png'),Buffer.from(image,'base64'));
 }
 for(const result of Object.values(results.frames))delete result.image;
 console.log(results);
 const {outside,inside,unlit,nearEmpty,broadLamp,noShadow,moreAbsorption}=results.frames;
 assert(inside.mean>outside.mean*1.1,'Moving into the bank did not reveal its local source');
 assert(inside.localContrast>1&&inside.spread>6,'The illuminated interior lost its folds');
 assert(unlit.mean<.1&&nearEmpty.mean<.1,'A bare local lamp created a glow without scattering matter');
 assert(broadLamp.mean<inside.mean*.9,'Emitter size did not soften the interior pool of light');
 assert(noShadow.mean>inside.mean*1.02,'The folds did not shadow intervening light');
 assert(moreAbsorption.mean<inside.mean*.98,'The denser absorbing medium did not attenuate the lamp');
 assert(results.motion.next>.01&&results.motion.next<results.motion.oneSecond,'Close folds do not move continuously');
 assert(results.motion.seam<.02,'The smoke interior jumps at the loop seam');
}finally{await browser.close();}
