// Compare the silhouette across surface and medium rendering, then
// spin a uniform ellipsoid under stationary lamps and a studio sky.
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const root=new URL(process.env.PRISMA_URL||server.url);
 const url=new URL('profile-light-test',root).href;
 // Pages may still serve an old, unversioned module during a rollout.
 // Pin both entry modules to the same build as the app and its imports.
 const build=root.searchParams.get('build');
 const imports={};
 if(build){
  assert.match(build,/^[a-f0-9]{12}$/);
  for(const name of ['./renderer.js','./creative-model.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
const sweep=await page.evaluate(async()=>{
const {Renderer}=await import('./renderer.js')
const {newCreation}=await import('./creative-model.js')
const s={...newCreation(),scale:.86,stretchX:1.55,stretchY:1.2,volume:.6,stretchZ:.575,
 shellRing:1,shellFlute:1,shellRoll:.597,shellBend:-.817,shellLobe:.96,shellRatio:.91,
 shellWave:.984,shellCurl:.667,rotateX:-2.897,rotateY:-4.67,rotateZ:.415,
 pVolumeContinuity:.646,background:'#000000',palette:['#e8e8e8']}
const phase=0,r=new Renderer(document.createElement('canvas'))
const w=368,gl=r.gl,steps=24;
let frames=[]
for(let i=0;i<steps;i++){
 const common={...s,roughness:.65,metal:.1,gloss:.18,rotateY:s.rotateY+i*15,pVolumeDensity:0,glow:0,grain:0}
 const samples=[]
 for(const patch of [{pVolumeContinuity:0},{},{waves:.00002}]){
  const scene={...common,...patch},options={quality:'fast',preview:true,liveDynamics:true,cooperative:false}
  if(!await r.prepareAsync(scene,phase,options)||!r.draw(scene,phase,w,w,options))throw Error('Missing frame '+i)
  const px=new Uint8Array(w*w*4);gl.readPixels(0,0,w,w,gl.RGBA,gl.UNSIGNED_BYTE,px)
  if(gl.getError()!==0)throw Error('readback '+i)
  const occupied=new Uint8Array(w*w)
  for(let j=0;j<w*w;j++)occupied[j]=Math.max(px[4*j],px[4*j+1],px[4*j+2])>(patch.pVolumeContinuity===0?18:6)?1:0
  samples.push(occupied)
 }
 const [exact,fog,wave]=samples
 let body=0,all=0,low=0,inner=0,innerLow=0;
 for(let j=w;j<exact.length-w;j++){
  const inside=exact[j]&&exact[j-w]&&exact[j+w]&&exact[j-1]&&exact[j+1]
  body+=exact[j];all+=+(exact[j]!==fog[j]);low+=+(exact[j]!==wave[j])
  inner+=+(inside&&!fog[j]);innerLow+=+(inside&&!wave[j])
 }
 frames.push({body,all,low,inner,innerLow})
}
r.dispose()
return frames
})
const sum=sweep.reduce((o,a)=>{for(const k in a)o[k]=(o[k]||0)+a[k];return o},{})
assert(sum.body>500000)
assert(sum.inner<sum.body*.0001&&sum.all<sum.body*.001,JSON.stringify(sum))
assert(sum.innerLow<sum.body*.0005&&sum.low<sum.body*.006,JSON.stringify(sum))
const result=await page.evaluate(async()=>{
const {Renderer}=await import('./renderer.js'),{newCreation}=await import('./creative-model.js')
const r=new Renderer(document.createElement('canvas')),gl=r.gl,w=360
const base={...newCreation(),pVolumeContinuity:1,pVolumeTurbulence:0,pVolumeBounce:1,pVolumeDensity:4,pVolumeSkin:1,roughness:.18,palette:['#c2c2c2'],stretchX:1.15,stretchY:.82,volume:.75,scale:.97,metal:.94,rotateX:0,rotateY:0,rotateZ:0,background:'#000000',environmentPower:1}
const images=[]
for(const patch of [{},{rotateZ:180},{environmentAngle:135},{rotateZ:180,environmentAngle:135}]){
 const s={...base,...patch},options={quality:'fast',preview:true,liveDynamics:true,cooperative:false}
 if(!await r.prepareAsync(s,0,options)||!r.draw(s,0,w,w,options))throw Error('Missing reflection')
 const pixels=new Uint8Array(w*w*4);gl.readPixels(0,0,w,w,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 if(gl.getError()!==0)throw Error('GL error')
 images.push(pixels)
}
const diff=(a,b)=>{let count=0,total=0,n=0;for(let i=0;i<images[a].length;i+=4){
 const v=images[a],u=images[b]
 if(v[i]+u[i]<7)continue
 n++
 const change=Math.max(...[0,1,2].map(j=>Math.abs(v[i+j]-u[i+j])))
 total+=change
 if(change>10)count++
}return {n,count,mean:total/n}}
r.dispose()
return {spin:diff(0,1),move:diff(0,2),spinAfter:diff(2,3)}
})
assert(result.spin.mean<.22&&result.spinAfter.mean<.22,JSON.stringify(result))
assert(result.move.mean>.3,JSON.stringify(result))
console.log({sum,...result})
}finally{await b.close();server?.server.close()}
