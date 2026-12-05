import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {normalizeCreation} from '../creative-model.js';
import {WARP_TRACK_KEYS,proceduralWarpMoves} from '../warp-map.js';
import {sampleFrame} from '../solid-renderer.js';
import {META} from '../model.js';
import {TRACK_META} from '../studio-model.js';
import {scoreFlowEffect} from '../flow-effects.js';

const state=normalizeCreation({finishWarp:true,finishWarpChannelX:1,finishWarpChannelY:3,finishWarpImage:1,finishWarpGainX:-.3});
assert.equal(state.finishWarpChannelX,1);
assert.equal(state.finishWarpChannelY,3);
assert.equal(normalizeCreation({}).finishWarpGainX,1);
assert.equal(proceduralWarpMoves(state),false);
assert.ok(proceduralWarpMoves({...state,finishWarpImage:.3}));
for(const key of WARP_TRACK_KEYS)assert.ok(TRACK_META[key]&&META[key],key);
const t={enabled:true,amplitude:.5,cycles:1,phase:0,direction:1,curve:'sine',mode:'wave',clock:'loop'};
const moving={...state,duration:6,keepMotionSpeed:false,motions:{finishWarpGainX:t}};
assert.ok(sampleFrame(moving,Math.PI/2).finishWarpGainX>state.finishWarpGainX+.4);
for(const colors of ['mono','palette']){
 const flowState={palette:['#191022','#7db296']};
 scoreFlowEffect(flowState,{id:'veil'},{intensity:.7,mood:'neutral',variety:.85,colors},index=>index===101?0:.34);
 assert.ok(flowState.finishWarp);
 assert.notEqual(flowState.finishWarpChannelX,flowState.finishWarpChannelY);
}

const root=fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 const origin='http://localhost:8417/';
 await page.route(origin+'**',route=>{
  const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
  return file?route.fulfill({path:path.join(root,file)}):route.fulfill({contentType:'text/html',body:'<!doctype html>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {OpticalPass,OPTICAL_DEFAULTS}=await import('./finishing.js');
  const n=64,canvas=Object.assign(document.createElement('canvas'),{width:n,height:n});
  const g=canvas.getContext('webgl2',{premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true});
  const pass=new OpticalPass(g),tex=g.createTexture(),fbo=g.createFramebuffer();
  const bytes=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=(y*n+x)*4;
   bytes.set([Math.round(255*x/(n-1)),Math.round(255*y/(n-1)),(2*x+2*y)%256,255],i);
  }
  function draw(overrides){
   g.bindTexture(g.TEXTURE_2D,tex);
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,n,n,0,g.RGBA,g.UNSIGNED_BYTE,bytes);
   g.bindFramebuffer(g.READ_FRAMEBUFFER,fbo);g.framebufferTexture2D(g.READ_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
   g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null);
   g.blitFramebuffer(0,0,n,n,0,0,n,n,g.COLOR_BUFFER_BIT,g.NEAREST);
   pass.draw({...OPTICAL_DEFAULTS,finishWarpImage:1,finishWarpLayers:1,finishWarpAmount:135,...overrides},n,n,0);
   const out=new Uint8Array(bytes.length);g.readPixels(0,0,n,n,g.RGBA,g.UNSIGNED_BYTE,out);
   return out;
  }
  // Independent calculation from the source bytes and a bilinear sampler.
  const expected=(x,y,k)=>{
   x=Math.max(0,Math.min(n-1,x));y=Math.max(0,Math.min(n-1,y));
   const left=Math.floor(x),right=Math.min(n-1,left+1),bottom=Math.floor(y),top=Math.min(n-1,bottom+1);
   const at=(a,b)=>bytes[(b*n+a)*4+k],v=x-left,w=y-bottom;
   return (1-w)*((1-v)*at(left,bottom)+v*at(right,bottom))+w*((1-v)*at(left,top)+v*at(right,top));
  };
  const report={};
  function verify(name,options,offset){
   const out=draw(options);let max=0,changed=0;
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,[r,g,b,a]=bytes.subarray(i,i+4);
    const [dx,dy]=offset(r/255,g/255,b/255,a/255,x,y);
    for(let k=0;k<4;k++){
     max=Math.max(max,Math.abs(out[i+k]-Math.round(expected(x+dx,y+dy,k))));
     if(out[i+k]!==bytes[i+k])changed++;
    }
   }
   report[name]={max,changed};
  }
  verify('legacy',{},(r,g,b)=>[16*(r-b),16*(g-(r+b)*.5)]);
  verify('independent axes',{finishWarpChannelX:1,finishWarpChannelY:2},(r,g)=>[16*(r-.5),16*(g-.5)]);
  verify('inverted X',{finishWarpChannelX:3,finishWarpChannelY:6,finishWarpGainX:-1.5,finishWarpNeutral:.25},(r,g,b)=>[-24*(b-.25),0]);
  verify('luminance / alpha',{finishWarpChannelX:5,finishWarpChannelY:4},(r,g,b,a)=>[16*(.2126*r+.7152*g+.0722*b-.5),16*(a-.5)]);
  verify('region',{finishWarpChannelX:1,finishWarpChannelY:6,finishRegionsEnabled:true,finishRegions:[{x:0,y:0,w:50,h:100}]},(r,g,b,a,x)=>[x<32?16*(r-.5):0,0]);
  verify('both gains zero',{finishWarpGainX:0,finishWarpGainY:0},()=>[0,0]);
  verify('neutral alpha',{finishWarpChannelX:4,finishWarpChannelY:4,finishWarpNeutral:1},()=>[0,0]);
  if(g.getError()!==g.NO_ERROR)throw Error('WebGL error after displacement');
  pass.dispose();g.deleteTexture(tex);g.deleteFramebuffer(fbo);
  return report;
 });
 for(const [name,v] of Object.entries(results)){
  assert.ok(v.max<=1,name+' diverges from independent sampler by '+v.max);
  if(name==='both gains zero'||name==='neutral alpha')assert.equal(v.changed,0,name);
  else assert.ok(v.changed>1500,name);
 }
 console.log(JSON.stringify(results));
 const scenes=await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js'),{newCreation}=await import('./creative-model.js');
  const r=new Renderer(document.createElement('canvas')),rows=[];
  try{
   const base={...newCreation(),grainSource:'body',duration:6,keepMotionSpeed:false,
    palette:['#032e39','#db7830'],pCount:5000,pSize:2.4,finishWarp:true,finishWarpImage:1,
    finishWarpChannelX:1,finishWarpChannelY:3,finishWarpAmount:125,finishWarpGainX:0};
   for(const sceneGrains of [0,.5,1])for(const preview of [true,false]){
    const options={preview,quality:preview?'fit':'final',cooperative:false,trackTiming:false,samples:1};
    async function frame(changes){
     const s={...base,sceneGrains,...changes},phase=Math.PI/2;
     if(!await r.prepareAsync(s,phase,options))throw Error('Preparazione incompleta');
     const ok=preview?r.draw(s,phase,144,96,options):await r.drawAccumulated(s,phase,144,96,options);
     if(!ok||!await r.waitForGpu(options))throw Error('Render incompleto');
     return r.pixels().slice();
    }
    const reference=await frame({finishWarpGainX:1}),baseline=await frame({finishWarpGainX:0});
    const animated=await frame({motions:{finishWarpGainX:{enabled:true,amplitude:1,phase:0,cycles:1,mode:'wave',curve:'sine',clock:'loop'}}});
    let difference=0,changed=0;
    for(let i=0;i<reference.length;i+=4){
     let delta=0;
     for(let c=0;c<3;c++){
      difference=Math.max(difference,Math.abs(animated[i+c]-reference[i+c]));
      delta=Math.max(delta,Math.abs(animated[i+c]-baseline[i+c]));
     }
     if(delta>2)changed++;
    }
    rows.push({sceneGrains,preview,difference,changed});
   }
  }finally{r.dispose();}
  return rows;
 });
 for(const row of scenes){
  assert.ok(row.changed>100,'La traccia X deve muovere la scena '+JSON.stringify(row));
  assert.ok(row.difference<=1,'L’automazione deve eguagliare il controllo manuale '+JSON.stringify(row));
 }
 console.table(scenes);
}finally{await browser.close();}
