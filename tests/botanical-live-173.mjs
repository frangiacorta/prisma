import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {readPreset} from '../preset-files.js';
import {readFileSync} from 'node:fs';
const state=readPreset(readFileSync(new URL('../previews/crescita-botanica.prisma.json',import.meta.url),'utf8')).state;
const server=await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[]});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.goto(server.url+'robots.txt');
 const tests=await page.evaluate(async state=>{
  const {Renderer}=await import('./renderer.js');
  const r=new Renderer(document.createElement('canvas'));
  const opts={quality:'fast',liveBotany:true,preview:true,cooperative:false};
  const results=[];
  Object.assign(state,{botShoots:2,botAttach:0,fieldShift:.23,fieldPattern:1,fieldRadius:1.19,fieldTilt:28});
  for(const [w,h,phase] of [[400,320,2.6],[576,324,3.8],[400,320,5.4]]){
   await r.prepareAsync(state,phase,opts);
   const p=r.impl.surfaceWeb?.botanical||r.implementations?.particles?.surfaceWeb?.botanical;
   if(!p?.split)throw Error('Missing live pass');
   function render(split){
    p.releaseLayer();p.split=split;
    const start=performance.now();
    if(!r.draw(state,phase,w,h,opts)||!p.gather||!!p.gather.tauFbo!==split)throw Error('Missing optical integral');
    const g=r.gl,out=new Uint8Array(w*h*4);
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,out);
    if(g.getError())throw Error('GPU');
    return [out,Math.round(performance.now()-start)];
   }
   const [a,live]=render(true),[b,dual]=render(false);p.releaseLayer();p.split=true;
   let max=0,changed=0,sum=0;
   for(let i=0;i<a.length;i++){
    max=Math.max(max,Math.abs(a[i]-b[i]));if(a[i]!==b[i])changed++;
    if(i%4!==3)sum+=a[i];
   }
   results.push({w,h,phase,max,changed,live,dual,sum});
  }
  r.dispose();
  return results;
 },state);
 console.log(tests);assert.deepEqual(errors,[]);
 for(const t of tests){assert(t.sum>20000);assert.equal(t.max,0)}
}finally{await b.close();server.server.close()}
