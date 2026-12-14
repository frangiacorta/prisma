// Render a concentrated volume through an entire annular automation.
// Fixed seed and palette, no mask, bitmap or post-processing.
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const url=new URL('ring-test',process.env.PRISMA_URL||server.url).href;
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
 await page.goto(url);
 const stats=await page.evaluate(async()=>{
  const base={sceneGrains:1,grainSource:'cloud',engine:'particles',pCount:49000,pSize:1.55,grainDispersal:0,pThickness:.056,pFill:1,pCloudCore:1,pCloudHalo:0,pLobeDepth:0,pCellAmount:0,pClumps:0,pOpening:0,pTrailOpacity:0,volume:1,pOpacity:.47,background:'#000000',background2:'#000000',scale:1.66,rotateX:0,rotateY:0,rotateZ:0,pVolumeContinuity:0};
  const {Renderer}=await import('./renderer.js'),{newCreation,normalizeCreation}=await import('./creative-model.js');
  const {presetDocument,readPreset}=await import('./preset-files.js');
  const {sampleFrame}=await import('./solid-renderer.js');
  const r=new Renderer(document.createElement('canvas'));
  const s=normalizeCreation({...newCreation(),...base,iridescence:.81,roughness:.27,seed:487,palette:['#74c5c6','#c9deff','#ad86c5'],exposure:.63,scale:2.83,grainMotion:false,shellRing:.44,shellFlute:.82,shellBend:.86,shellRatio:.3,shellLobe:.85,shellCurl:.91,shellRoll:.7,duration:4,keepMotionSpeed:false,motions:{shellRing:{amplitude:.44,cycles:1,phase:270,enabled:true}}});
  const file=presetDocument({name:'Anello di granelli',state:s,ratio:1,phase:Math.PI});
  const st=readPreset(JSON.stringify(file)).state;
  const opts={preview:true,quality:'fast',cooperative:false};
  const width=512, pixels=new Uint8Array(width*width*4);
  let start,open,closed,peak=0,last;
  try{
   for(let i=0;i<=96;i++){
    const phase=i*Math.PI/48;
    if(!await r.prepareAsync(st,phase,opts)||!r.draw(st,phase,width,width,opts)||!await r.waitForGpu(opts))throw Error('Missing frame '+i);
    const gl=r.gl;
    gl.readPixels(0,0,width,width,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError())throw Error('GPU readback '+i);
    const value=sampleFrame(st,phase).shellRing;
    if(i>0)peak=Math.max(peak,Math.abs(value-last));
    last=value;
    if(i===0)start=pixels.slice();
    if(i===0||i===48){
     let core=0,all=0;
     for(let j=0;j<pixels.length;j+=4){
      if(Math.max(pixels[j],pixels[j+1],pixels[j+2])<=12)continue;
      all++;
      const x=j/4%width,y=Math.floor(j/4/width);
      if(x>=160&&x<352&&y>=160&&y<352)core++;
     }
     if(i===0)closed={value,core,all};else open={value,core,all};
    }
   }
   return {closed,open,peak,seam:pixels.some((v,i)=>v!==start[i])};
  }finally{r.dispose();}
 });
 console.log(stats);
 assert(!stats.seam&&stats.peak<.03);
 assert(stats.closed.core>100&&stats.closed.value===0);
 assert(stats.open.value>.87&&stats.open.core===0&&stats.open.all>1200);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
