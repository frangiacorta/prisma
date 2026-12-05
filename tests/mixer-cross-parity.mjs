import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';

// The reference is captured from the shipped native component using
// mixer-cross-native.py. Neither runner evaluates an expected mix formula.
const studio=fileURLToPath(new URL('../',import.meta.url));
const compressed=await readFile(new URL('fixtures/td-cross.rgba.gz',import.meta.url));
const bundle=gunzipSync(compressed);
const offset=4+bundle.readUInt32LE(0);
const fixture=JSON.parse(bundle.subarray(4,offset).toString('utf8'));
const frameBytes=fixture.width*fixture.height*16;
const fixtureHash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(bundle.length,offset+frameBytes*fixture.frames);
assert.equal(fixtureHash(await readFile(path.join(studio,'integrations/touchdesigner/Regia-AB.tox'))),fixture.componentSHA256);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8418/';
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'**',async route=>{
  const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
  if(file)return route.fulfill({path:path.join(studio,file)});
  return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const report=await page.evaluate(async({fixture,base64})=>{
  const {PlaygroundMixer}=await import('./playground-mixer.js');
  const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const {width:w,height:h}=fixture,lanes=w*h*4,values=new Float32Array(bytes.buffer);
  const frame=id=>values.subarray(lanes*id,lanes*(id+1));
  const mixer=new PlaygroundMixer(document.querySelector('canvas')),gl=mixer.gl;
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const hardware=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  function read(out){
   if(out?.format!=='rgba32f'||out.width!==w||out.height!==h)throw Error('RGBA32F target unavailable at source resolution');
   const before=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,out.framebuffer);
   const result=new Float32Array(lanes);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,result);
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,before);
   const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('WebGL read failed '+error);
   return result;
  }
  function monitor(){
   const before=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
   const result=new Uint8Array(lanes);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,result);
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,before);
   return result;
  }
  function pixelDifferences(a,b){
   let changed=0;
   for(let i=0;i<lanes;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])changed++;
   return changed;
  }
  const groups={};
  function compare(type,a,b){
   const g=groups[type]??={positions:0,rgbaValues:0,different:0,maxAbsoluteError:0,squaredError:0};
   g.positions++;g.rgbaValues+=lanes;
   for(let i=0;i<lanes;i++){
    const diff=Math.abs(a[i]-b[i]);if(!Number.isFinite(diff))throw Error('Non-finite pixel');
    if(diff)g.different++;
    g.maxAbsoluteError=Math.max(g.maxAbsoluteError,diff);
    g.squaredError+=diff*diff;
   }
  }
  let firstOffAir,offAir,touchedDisplay=0;
  const fader=[];
  try{
   mixer.uploadFloat(0,w,h,frame(fixture.inputs[0]));
   for(const c of fixture.cases){
    mixer.uploadFloat(1,w,h,frame(fixture.inputs[c.b]));
    mixer.draw({mix:c.mix,bDesaturation:c.dose,bSignal:c.signal,transition:'fade',direction:0,master:1},w,h);
    const program=read(mixer.programOutput),display=monitor();
    mixer.drawCue(w,h);
    const cue=read(mixer.cueOutput);
    touchedDisplay+=pixelDifferences(display,monitor());
    if(c.label==='cross')fader.push(c.mix);
    const category=c.label==='cross'?'cross':c.label==='modulation'?'modulated':'offAir';
    compare(category+'Program',program,frame(c.program));
    compare(category+'Cue',cue,frame(c.cue));
    if(c.label==='offAirBefore')firstOffAir={program,cue,display,nativeCue:frame(c.cue)};
    if(c.label==='offAirAfter')offAir={
     programChangedPixels:pixelDifferences(firstOffAir.program,program),
     displayChangedPixels:pixelDifferences(firstOffAir.display,display),
     cueChangedPixels:pixelDifferences(firstOffAir.cue,cue),
     nativeCueChangedPixels:pixelDifferences(firstOffAir.nativeCue,frame(c.cue))};
   }
  }finally{mixer.dispose();}
  for(const g of Object.values(groups)){
   g.rmse=Math.sqrt(g.squaredError/g.rgbaValues);
   delete g.squaredError;
  }
  let hiddenColor=0,aboveOne=0,belowZero=0;
  for(const input of fixture.inputs){
   const f=frame(input);
   for(let i=0;i<lanes;i+=4){
    if(f[i+3]===0&&(f[i]||f[i+1]||f[i+2]))hiddenColor++;
    for(let k=0;k<3;k++){if(f[i+k]>1)aboveOne++;if(f[i+k]<0)belowZero++;}
   }
  }
  return {renderer:hardware,format:fixture.format,dimensions:[w,h],fader,groups,offAir,
   inputCoverage:{pixelsWithColorAtZeroAlpha:hiddenColor,channelsAboveOne:aboveOne,channelsBelowZero:belowZero},
   previewDrawChangedDisplayPixels:touchedDisplay};
 },{fixture,base64:bundle.subarray(offset).toString('base64')});
 console.log(JSON.stringify(report,null,2));assert.deepEqual(errors,[]);
 assert.equal(report.fader.length,9);assert.equal(report.groups.modulatedCue.positions,5);
 for(const [name,group] of Object.entries(report.groups))assert.ok(group.maxAbsoluteError<=2e-6,name+' differs from native TOP');
 assert.equal(report.previewDrawChangedDisplayPixels,0);assert.equal(report.offAir.programChangedPixels,0);
 assert.equal(report.offAir.displayChangedPixels,0);assert.ok(report.offAir.nativeCueChangedPixels>0);
 assert.equal(report.offAir.cueChangedPixels,report.offAir.nativeCueChangedPixels);
 for(const amount of Object.values(report.inputCoverage))assert.ok(amount>0);
 if(process.argv.includes('--report'))await writeFile(path.join(studio,'integrations/touchdesigner/confronto-mixer-prisma.json'),
  JSON.stringify({touchDesigner:fixture.touchDesigner,chrome:browser.version(),componentSHA256:fixture.componentSHA256,
   referenceCaptureSHA256:fixtureHash(compressed),...report},null,2)+'\n');
}finally{await browser.close();}
