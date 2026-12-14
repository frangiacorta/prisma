// A brush must compose with global bends without stale or unbound fields.
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const url=new URL('stack-test',process.env.PRISMA_URL||server.url).href;
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
 await page.goto(url);
 const stats=await page.evaluate(async()=>{
  const {Renderer}=await import('./renderer.js'),{newCreation}=await import('./creative-model.js');
  const {changeStrokes}=await import('./spatial-deformation.js');
  const r=new Renderer(document.createElement('canvas'));
  const opts={preview:true,quality:'fast',cooperative:false};
  const base={...newCreation(),sceneGrains:0,volume:.94,scale:.86,iridescence:.81,roughness:.27,seed:487,
   palette:['#74c5c6','#c9deff','#ad86c5'],exposure:.63,filCore:0,filLength:.31,filCount:9200,filWidth:.007};
  const brush={fieldX:.75,fieldY:0,fieldZ:.5,fieldRadius:.74,fieldSoftness:.56,fieldAngle:49,fieldTilt:-12,fieldShift:.68,fieldTwist:19,fieldPattern:0};
  const stack={deform1Kind:2,deform1Axis:0,deform1Gain:.88,deform1Width:.53,deform2Kind:3,deform2Axis:1,deform2Gain:.92};
  const pinned={...brush};changeStrokes(pinned,'pin');
  const {presetDocument,readPreset}=await import('./preset-files.js');
  const copy=readPreset(JSON.stringify(presetDocument({name:'Filamenti',state:{...base,...brush,...stack},ratio:1.25,phase:.3})));
  const gl=r.gl;
  async function render(params){
   const state={...base,...params},pixels=new Uint8Array(400*320*4);
   if(!await r.prepareAsync(state,.3,opts)||!r.draw(state,.3,400,320,opts))throw Error('draw');
   gl.readPixels(0,0,400,320,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   if(gl.getError()||gl.isContextLost())throw Error('GPU readback');
   return pixels;
  }
  function delta(a,b,t=0){
   let count=0;
   for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>t)count++;
   return count;
  }
  const first=await render(brush),both=await render({...brush,...stack}),bend=await render(stack);
  const repeat=await render({...brush,...stack}),saved=await render({...pinned,...stack});
  const result={reopened:delta(await render(copy.state),both),globalChange:delta(first,both,8),localChange:delta(bend,both,8),repeat:delta(repeat,both),pinned:delta(saved,both)};
  const flower={petalAmount:1,filLength:0,filCore:1};
  const original=await render(flower);
  const pass=r.impl.implicitHit;
  if(!pass)throw Error('Expected implicit petals');
  r.primeBrush({...base,...flower},.3);
  if(pass!==r.impl.implicitHit)throw Error('Warm-up replaced the live program');
  const standby=r.impl.implicitStandby?.pass;
  const moved=await render({...flower,...brush});
  const linked=r.impl.implicitHit;
  if(linked!==pass&&standby&&standby!==linked)throw Error('Unused warm-up');
  const restored=await render(flower);
  if(r.impl.implicitHit!==pass||(pass!==linked&&linked.textures.length))throw Error('Undo retained textures or did not reuse geometry');
  const frozen=await render({...flower,...pinned});
  if(r.impl.implicitHit!==linked)throw Error('Unnecessary relink');
  return {...result,petalChange:delta(moved,original,8),undo:delta(restored,original),fixed:delta(moved,frozen)};
 });
 console.log(stats);
 assert(stats.globalChange>1500&&stats.localChange>100&&stats.petalChange>25);
 for(const key of ['reopened','undo','fixed','repeat','pinned'])assert.equal(stats[key],0,key);
}finally{await b.close();server?.server.close()}
