import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

const studio=process.env.PRISMA_STUDIO_ROOT||['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url))).find(dir=>existsSync(path.join(dir,'image-graph-gpu.js')));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),origin='http://localhost:8413/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(studio,file)}):route.fulfill({contentType:'text/html',body:'<canvas width="108" height="108"></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async()=>{
  const {ImageGraphGPU}=await import('./image-graph-gpu.js');
  const gl=document.querySelector('canvas').getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true});
  const pass=new ImageGraphGPU(gl),w=108,h=108;
  const src=gl.createTexture(),srcFbo=gl.createFramebuffer(),sampler=gl.createSampler();
  gl.bindTexture(gl.TEXTURE_2D,src);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,srcFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,src,0);
  const info=gl.getExtension('WEBGL_debug_renderer_info'),hardware=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  const node=(id,op,inputs,params)=>({id,op,inputs,params,enabled:true});
  const noise=(id,cycles,seed=493)=>node(id,'noise',[],{scale:5.25,cycles,seed});
  function source(fn){
   const bytes=new Uint8Array(w*h*4);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)bytes.set(fn(x,y),(y*w+x)*4);
   gl.bindTexture(gl.TEXTURE_2D,src);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  }
  function frame(nodes,phase=0){
   gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,srcFbo);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
   gl.activeTexture(gl.TEXTURE3);gl.viewport(1,2,17,19);gl.enable(gl.SCISSOR_TEST);gl.scissor(1,1,2,2);
   gl.colorMask(false,true,false,false);gl.bindSampler(0,sampler);
   if(!pass.draw({nodes,output:nodes.at(-1)?.id||'scene'},w,h,{phase}))throw Error('Missing output');
   if(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)!==srcFbo||gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)!==null||
    gl.getParameter(gl.ACTIVE_TEXTURE)!==gl.TEXTURE3||!gl.isEnabled(gl.SCISSOR_TEST)||gl.getParameter(gl.CURRENT_PROGRAM)!==null||
    Array.from(gl.getParameter(gl.COLOR_WRITEMASK)).join(',')!=='false,true,false,false'||
    Array.from(gl.getParameter(gl.VIEWPORT)).join(',')!=='1,2,17,19')throw Error('WebGL state changed');
   gl.activeTexture(gl.TEXTURE0);if(gl.getParameter(gl.SAMPLER_BINDING)!==sampler)throw Error('Sampler changed');
   const bytes=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('Errore GPU '+error);return bytes;
  }
  const pixel=(bytes,x,y)=>Array.from(bytes.subarray((y*w+x)*4,(y*w+x)*4+4));
  const diff=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0);
  const c=[51,102,153,128];
  const modes={normal:(a,b)=>b,add:(a,b)=>Math.min(1,a+b),screen:(a,b)=>a+b-a*b,multiply:(a,b)=>a*b,difference:(a,b)=>Math.abs(a-b)};
  const blendErrors={};
  source(()=>c);
  for(const [mode,blend] of Object.entries(modes)){
   const image=frame([node('level','level',['scene'],{exposure:-1,gamma:1}),
    node('blend','composite',['scene','level'],{mode,mix:.7})]);
   const actual=pixel(image,27,42),ab=c[3]/255,as=ab*.7,alpha=as+ab*(1-as);
   const expected=c.slice(0,3).map(v=>{
    const a=v/255,b=a/2;
    return Math.round(255*(a*ab*(1-as)+as*((1-ab)*b+ab*blend(a,b)))/alpha);
   }).concat(Math.round(alpha*255));
   blendErrors[mode]=Math.max(...expected.map((v,i)=>Math.abs(v-actual[i])));
  }
  const gamma=pixel(frame([node('gamma','level',['scene'],{exposure:0,gamma:2})]),2,2);
  source(x=>x<54?[255,0,0,0]:[0,255,0,255]);
  const soft=frame([node('blur','blur',['scene'],{radius:45})]);
  const blurEdge=pixel(soft,53,60),interior=pixel(soft,65,60),clear=pixel(soft,30,60);
  source(x=>x<54?[0,0,0,255]:[255,255,255,255]);
  const outlines=frame([node('edge','edge',['scene'],{strength:1})]);
  const edge=[pixel(outlines,53,60)[0],pixel(outlines,30,60)[0]];
  const shift=(amountX,amountY,neutral=.5,map='scene')=>node('flow','displace',['scene',map],{amountX,amountY,neutral});
  source((x,y)=>[255,128,Math.abs(x-54)<=1&&Math.abs(y-54)<=1?255:0,255]);
  const right=frame([shift(100,0)]),left=frame([shift(-100,0)]),center=frame([shift(100,0,1)]);
  const mapped=frame([node('dark','level',['scene'],{exposure:-4,gamma:1}),shift(100,0,.5,'dark')]);
  source((x,y)=>[128,255,Math.abs(x-54)<=1&&Math.abs(y-54)<=1?255:0,255]);
  const down=frame([shift(0,100)]);
  const displacement=[pixel(right,64,54)[2],pixel(left,44,54)[2],pixel(down,54,44)[2],pixel(center,54,54)[2],pixel(mapped,45,54)[2],pixel(right,54,54)[2]];
  const animated=[noise('n',2)],a=frame(animated),b=frame(animated,.66),loop=frame(animated,Math.PI*2);
  const single=[noise('n',0)],still=frame(single,.3),first={...pass.stats};
  const held=frame(single,1.1),second={...pass.stats};
  const edited=frame([noise('n',0,494)],1.1),edit={...pass.stats};
  const fork=[noise('n',0),node('soft','blur',['n'],{radius:46}),node('dark','level',['n'],{exposure:-1,gamma:1}),
   node('merge','composite',['dark','soft'],{mode:'difference',mix:.95})];
  const f1=frame(fork),f2=frame(fork,1.1),forkStats={...pass.stats};
  const fresh=new ImageGraphGPU(gl);
  fresh.draw({nodes:fork,output:'merge'},w,h,{phase:.7});
  const reference=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,reference);
  fresh.dispose();
  pass.release();
  const rebuilt=frame(fork,.77),afterRelease={...pass.stats};
  source(()=>[78,154,230,200]);
  const ramp=node('gradient','ramp',[],{shape:'linear',centerX:.5,centerY:.5,width:1,angle:0});
  const matte=node('mask','matte',['scene','gradient'],{channel:'luma',low:.25,high:.75,mix:1});
  const masked=frame([ramp,matte]),maskLeft=pixel(masked,0,h/2),maskRight=pixel(masked,w-1,h/2);
  const reversed=frame([ramp,{...matte,params:{...matte.params,low:.75,high:.25}}]);
  const invertedLeft=pixel(reversed,0,h/2);
  const transform=node('shift','transform',['scene'],{x:100,y:0,angle:0,zoom:1,border:'transparent'});
  const shifted=frame([transform]),emptyEdge=pixel(shifted,0,h/2),inside=pixel(shifted,20,h/2);
  pass.dispose();gl.deleteTexture(src);gl.deleteFramebuffer(srcFbo);gl.deleteSampler(sampler);
  return {hardware,blendErrors,gamma,blurEdge,interior,clear,edge,displacement,maskLeft,maskRight,invertedLeft,emptyEdge,inside,
   loop:diff(a,loop),motion:diff(a,b),static:diff(still,held),seed:diff(still,edited),fork:diff(f1,f2),
   fresh:diff(f1,reference),release:diff(f1,rebuilt),first,second,edit,forkStats,afterRelease};
 });
 console.log(JSON.stringify(results,null,2));
 for(const [mode,error] of Object.entries(results.blendErrors))assert(error<=1,mode);
 assert(Math.abs(results.gamma[0]-114)<=1&&results.gamma[3]===128);
 assert(results.blurEdge[0]===0&&results.blurEdge[1]>=254&&results.blurEdge[3]>15&&results.blurEdge[3]<128);
 assert.deepEqual(results.interior,[0,255,0,255]);assert.deepEqual(results.clear,[0,0,0,0]);
 assert(results.edge[0]>250&&results.edge[1]===0);
 assert(results.displacement.slice(0,5).every(n=>n>245)&&results.displacement[5]===0);
 for(const name of ['loop','static','fork','fresh','release'])assert.equal(results[name],0,name);
 assert(results.motion>1000&&results.seed>1000);
 assert.equal(results.first.noiseCooks,1);assert.equal(results.second.noiseCooks,0);assert.equal(results.second.noiseHits,1);
 assert.equal(results.second.sceneCopies,0);assert.equal(results.second.drawCalls,1);assert.equal(results.edit.noiseCooks,1);
 assert.equal(results.forkStats.cacheHits,1);assert.equal(results.forkStats.noiseCooks,0);assert.equal(results.forkStats.drawCalls,1);
 assert.equal(results.forkStats.savedCalls,5);assert(results.forkStats.targets<=4);
 assert.equal(results.afterRelease.noiseCooks,1);
 assert.deepEqual(results.maskLeft,[0,0,0,0]);assert.deepEqual(results.emptyEdge,[0,0,0,0]);
 for(const a of [results.maskRight,results.invertedLeft,results.inside])
  assert.ok(a.every((v,i)=>Math.abs(v-[78,154,230,200][i])<=1));
}finally{await browser.close();}
