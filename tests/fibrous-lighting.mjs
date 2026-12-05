import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

// Run with node tests/fibrous-lighting.mjs. Set PRISMA_TEST_FRAMES to a
// directory outside the checkout to keep the corresponding PNG frames.
const studio=fileURLToPath(new URL('../',import.meta.url));
const out=process.env.PRISMA_TEST_FRAMES && path.resolve(process.env.PRISMA_TEST_FRAMES);
const origin='http://localhost:8418/';
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 for(const name of ['reticolo-giunzioni','reticolo-cubo','reticolo-granelli']){
  const project=JSON.parse(await readFile(path.join(studio,'previews',name+'.prisma.json'),'utf8'));
  const page=await browser.newPage({serviceWorkers:'block'});
  try{
   await page.route(origin+'**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
   });
   await page.goto(origin);
   const {checks,frames}=await page.evaluate(async({raw,tissue,save})=>{
    const [{Renderer},{normalizeCreation}]=await Promise.all([import('/renderer.js'),import('/creative-model.js')]);
    const canvas=document.querySelector('canvas'),renderer=new Renderer(canvas);
    const state=normalizeCreation(raw);
    const lamps=state.lights.slice(0,2).map((lamp,index)=>({
     ...lamp,x:index?1.7:-1.7,y:index?.1:1.9,z:index?-.6:1.7,power:index?2.3:2.6,
     color:index?'#82bafa':'#f8e5c4',orbit:{...lamp.orbit,enabled:false},pulse:{...lamp.pulse,enabled:false}
    }));
    const base={...state,animateLight:false,lightWrap:.7,pFiberSheen:.85,pFiberSpread:.38,lights:lamps};
    if(!tissue)Object.assign(base,{structWeaveCradle:.85,structWeaveMembrane:1,structWeaveNodes:.5,
     structWeaveAlignment:.85,gloss:.93,roughness:.2,pLighting:1});
    const phase=tissue?2*Math.PI*11/(state.duration||30):0;
    const frames={};
    async function draw(label,changes={}){
     const s={...base,...changes};
     const options={quality:'fit',preview:true,cooperative:false};
     if(!await renderer.prepareAsync(s,phase,options)||!renderer.draw(s,phase,128,156,options)||!await renderer.waitForGpu(options))
      throw Error('Incomplete frame: '+label);
     if(renderer.gl.getError())throw Error('WebGL error: '+label);
     if(save)frames[label]=canvas.toDataURL('image/png').split(',')[1];
     return renderer.pixels().slice();
    }
    function compare(a,b){
     let max=0,changedPixels=0;
     for(let i=0;i<a.length;i+=4){
      const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
      max=Math.max(max,d);if(d>3)changedPixels++;
     }
     return {max,changedPixels};
    }
    try{
     const original=await draw('original');
     const swap=await draw('swap',{lights:[lamps[1],lamps[0]]});
     const moved=await draw('move',{lights:[lamps[0],{...lamps[1],x:-2.2,z:2.2}]});
     const dark=lamps.map(l=>({...l,enabled:false}));
     const off=await draw('off',{lights:dark});
     const offMoved=await draw('off-move',{lights:[{...dark[1],x:2,z:2},dark[0]]});
     const checks={swap:compare(original,swap),move:compare(original,moved),turnOff:compare(original,off),offMove:compare(off,offMoved)};
     if(!tissue){
      const noSheen=await draw('no-sheen',{pFiberSheen:0,pFiberSpread:0});
      const newWidth=await draw('no-sheen-wide',{pFiberSheen:0,pFiberSpread:1});
      checks.sheen=compare(original,noSheen);checks.neutral=compare(noSheen,newWidth);
     }
     return {checks,frames};
    }finally{renderer.dispose();}
   },{raw:project.state,tissue:name==='reticolo-giunzioni',save:!!out});
   console.log(name,JSON.stringify(checks));
   if(out)for(const [label,png] of Object.entries(frames))await writeFile(path.join(out,name+'-'+label+'.png'),Buffer.from(png,'base64'));
   // A reordered sum may differ by one display level on other GPUs.
   assert(checks.swap.max<=1,name+' changes under a permutation of the lights');
   assert(checks.move.changedPixels>20 && checks.turnOff.changedPixels>20,name+' does not respond to its lights');
   assert.equal(checks.offMove.max,0,name+' responds to a disabled light');
   if(checks.neutral){
    assert.equal(checks.neutral.max,0,name+' changes with width while fibre sheen is disabled');
    assert(checks.sheen.changedPixels>20,name+' sheen has no visible effect on the web');
   }
  }finally{await page.close();}
 }
}finally{await browser.close();}
