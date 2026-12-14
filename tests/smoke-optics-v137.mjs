import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const locations=['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url)));
const studio=process.env.PRISMA_STUDIO_ROOT||locations.find(p=>existsSync(path.join(p,'renderer.js')));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await browser.newPage(),origin='http://localhost:8417/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const [{Renderer},{newCreation,normalizeCreation},{newLight}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./studio-model.js'].map(u=>import(u)));
  const canvas=document.querySelector('canvas'),renderer=new Renderer(canvas),width=240,height=180;
  const options={preview:true,quality:'fit',cooperative:false};
  const source={...newCreation(),grainSource:'body',sceneGrains:0,pVolumeSource:1,pVolumeContinuity:1,
   pVolumePorosity:.63,pVolumeGrain:.69,pVolumeSmoke:.62,pVolumeFilaments:.72,pVolumeDensity:2,
   pVolumeShadow:1,pSignal:0,pCount:0,finishEnabled:false,emission:0,environmentPower:0,
   pTrailOpacity:0,background:'#000000',background2:'#000000',palette:['#dddad8'],
   absorption:.12,scattering:.57,seed:1973,scale:1.55};
  const lamp={...newLight(1),visible:false,type:'orb',color:'#ff3712',x:-.64,y:.23,z:.55,power:4,range:1.85};
  async function render(values){
   const state=normalizeCreation({...source,lights:[lamp],...values});
   if(!await renderer.prepareAsync(state,1.12,options)||!renderer.draw(state,1.12,width,height,options)
    ||!await renderer.waitForGpu(options)||renderer.gl.getError())throw Error('Incomplete render');
   const pixels=new Uint8Array(width*height*4);
   renderer.gl.readPixels(0,0,width,height,renderer.gl.RGBA,renderer.gl.UNSIGNED_BYTE,pixels);
   let energy=0,all=0,x=0;
   for(let i=0;i<pixels.length;i+=4){
    energy+=pixels[i];all+=pixels[i]+pixels[i+1]+pixels[i+2];
    x+=pixels[i]*(Math.floor(i/4)%width)/width;
   }
   return {red:energy/(width*height),all:all/(3*width*height),x:x/Math.max(1,energy)};
  }
  try{
   const results={};
   for(const [name,values] of Object.entries({
    dark:{lights:[{...lamp,power:0}]},lit:{},right:{lights:[{...lamp,x:.64}]},
    noShadow:{pVolumeShadow:0},absorbing:{absorption:1},
    dense:{background:'#ffffff',background2:'#ffffff',lights:[]},
    thin:{background:'#ffffff',background2:'#ffffff',lights:[],pVolumeDensity:.03},
    selfLit:{emission:.6,lights:[]},signal:{pSignal:.85,lights:[]},
    signalThin:{pVolumeDensity:.001,pSignal:.85,lights:[]}
   }))results[name]=await render(values);
   return results;
  }finally{renderer.dispose();}
 });
 console.log(results);
 assert(results.dark.all<.1,'Passive smoke glows without any light');
 assert(results.lit.red>2&&results.lit.x+.025<results.right.x,'The local lamp does not follow its position');
 assert(results.noShadow.red>results.lit.red*1.04,'Intervening smoke does not shadow a local lamp');
 assert(results.absorbing.red<results.lit.red*.98,'Absorption does not reduce transmitted light');
 assert(results.thin.all>results.dense.all+5,'Thin smoke still hides the light background');
 assert(results.selfLit.all>results.dark.all+.25,'The material cannot emit light');
 assert(results.signal.all>results.dark.all+.15,'The volumetric signal no longer lights the strands');
 assert(results.signalThin.all<results.signal.all*.45,'A near-empty volume still glows');
}finally{await browser.close();}
