// node tests/flow-mixer-237.mjs [--browser]
import assert from 'node:assert/strict';
import {PlaygroundMixer} from '../playground-mixer.js?v=8ebd98b0900c';

// Keep a raw-bus reader functional and test that status polling and changing
// the source in place cannot expose a future frame or force an extra pass.
const calls=[];
let unit=0,texture;
const gl=new Proxy({
 TEXTURE0:0, FRAMEBUFFER_COMPLETE:1,isContextLost:()=>false,createTexture:()=>({}),
 checkFramebufferStatus:()=>1,activeTexture:v=>{unit=v;},
 bindTexture:(_,value)=>{if(!unit)texture=value;},
 drawArrays:()=>calls.push(texture)
},{get:(target,key)=>target[key]??(()=>{})});
function fixture(){
 return Object.assign(Object.create(PlaygroundMixer.prototype),{
  gl,canvas:{width:1920,height:1080},floating:true,linearFloat:true,
  variantMix:[1,1],aspects:[1,1],inputs:Array.from({length:4},()=>({texture:{},format:'rgba16f'})),
  u:{},presentU:{},frames:0,bankSources:[]
 });
}
const live={mix:0,flow:{enabled:true,mode:'single'}};
function cost(mixer,c=live){
 const initial=calls.length;mixer.draw(c,1920,1080);return calls.length-initial;
}
const mixer=fixture();
assert.equal(cost(mixer),1);
const original=mixer.inputs[0].texture;
assert.equal(mixer.programOutput.format,'rgba32f');
assert.equal(mixer.mixTarget,undefined);
assert.equal(cost(mixer),1);
mixer.setInput(0,{width:2,height:2,format:'rgba16f',data:{}});
assert.notEqual(mixer.inputs[0].texture,original);
assert.equal(calls.length,2);
assert.equal(mixer.programOutput.framebuffer,mixer.mixTarget.framebuffer);
assert.equal(calls.at(-1),original);
assert.equal(cost(mixer),2); // Program tap retained, as for live capture.
const solo=fixture();
assert.equal(cost(solo,{...live,mix:1,musicHue:55,alphaOutput:true}),1);
assert.equal(calls.at(-1),solo.inputs[1].texture);
for(const patch of [{mix:.5},{mix:1,bDesaturation:.5},{impact:.26},{musicZoom:.14},{flow:{enabled:false}}])
 assert.equal(cost(solo,{...live,...patch}),2);
solo.variantMix[0]=.2;assert.equal(cost(solo),2);
solo.variantMix[0]=1;solo.aspects[0]=.89;assert.equal(cost(solo),2);
solo.aspects[0]=1;solo.floating=false;assert.equal(cost(solo),2);
console.log('PASS solo presentation, transition/zoom guards and preservation of the live program bus');

if(process.argv.includes('--browser')){
 const {chromium}=await import('playwright');
 const {fileURLToPath}=await import('node:url');
 const root=new URL('../',import.meta.url),origin='http://localhost:8418/';
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force_high_performance_gpu']});
 try{
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(!url.startsWith(origin))return route.abort();
   const name=new URL(url).pathname.slice(1);
   if(!name)return route.fulfill({contentType:'text/html',body:'<main></main>'});
   const file=new URL(name,root);
   return file.href.startsWith(root.href)?route.fulfill({path:fileURLToPath(file)}):route.abort();
  });
  await page.goto(origin);
  const result=await page.evaluate(async()=>{
   const {PlaygroundMixer}=await import('./playground-mixer.js');
   const m=new PlaygroundMixer(document.createElement('canvas')),g=m.gl;
   const test=(cond,why)=>{if(!cond)throw Error(why);};
   test(m.floating&&m.linearFloat,'Requires filterable RGBA32F');
   let frames=0,worst=0,total=0;
   try{
    const w=256,h=144;
    const read=()=>{const image=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,image);return image;};
    for(let i=0;i<8;i++){
     const mix=i%2,sw=i<4?w:123,sh=i<4?h:71;
     const input=Float32Array.from({length:sw*sh*4},(_,j)=>j%4===3?(j%31)/30:Math.sin(.067*j+i)*.76+.55);
     m.uploadFloat(mix,sw,sh,input);
     const c={mix,alphaOutput:i%3===0,master:.97,flash:i%4*.11,invert:i===2,musicHue:i*21,musicLight:i*.03};
     m.draw(c,w,h);const baseline=read();
     m.draw({...c,flow:{enabled:true,mode:'single'}},w,h);const live=read();
     test(!!m.directSource,'Solo path not exercised');
     for(let j=0;j<live.length;j++){const d=Math.abs(live[j]-baseline[j]);worst=Math.max(worst,d);total+=d;}
     frames++;
    }
    const hdr=new Float32Array([1.25,-.25,.04,.5]);
    m.uploadFloat(0,1,1,hdr);m.draw({mix:0,flow:{enabled:true,mode:'single'}},w,h);
    m.uploadFloat(0,1,1,new Float32Array(4));
    g.bindFramebuffer(g.FRAMEBUFFER,m.programOutput.framebuffer);
    const sample=new Float32Array(4);g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,sample);
    test(!g.getError()&&sample.every((v,i)=>v===hdr[i]),'Unexpected HDR output');
    return {frames,worst,mean:total/(w*h*4*frames)};
   }finally{m.dispose();}
  });
  console.log(result);assert(result.worst<=1&&result.mean<.01);
 }finally{await browser.close();}
}
