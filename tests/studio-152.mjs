import assert from 'node:assert/strict';
import {PulseMeter} from '../music-meter.js?v=970cbfa3be5f';
import {musicScene,musicClock} from '../pc-music.js?v=970cbfa3be5f';
import {newCreation} from '../creative-model.js?v=970cbfa3be5f';
import {normalizePlayground,defaultPlayground} from '../playground-model.js?v=970cbfa3be5f';
for(const bpm of [75,95,120,128,165]){
 for(const rate of [44100,48000]){
  const m=new PulseMeter(rate),samples=new Float32Array(rate/100);
  let p,n=0,lag=0;
  for(let i=0;i<800;i++){
   for(let j=0;j<samples.length;j++){
    const t=i*.01+j/rate,age=t%(60/bpm);
    samples[j]=.09*Math.sin(age*2*Math.PI*100)*Math.exp(-age*39);
   }
   p=m.block([samples,samples.map(v=>-v)]);
   if(p.hit){n++;lag=Math.max(lag,Math.abs((i+1)*.01-(n-1)*60/bpm));}
  }
  console.log({rate,bpm,detected:p.bpm,n,lag});
  assert(Math.abs(p.bpm-bpm)<=2);assert(n>=Math.floor(8*bpm/60));assert(lag<.024);
  samples.fill(0);for(let i=0;i<220;i++)p=m.block([samples]);
  assert.equal(p.bpm,0);assert(!p.hit);assert.equal(p.levels[0],0);
 }
}
const s=newCreation(),before=JSON.stringify(s);
const signal={motion:.75,high:.4,mid:.3,low:.8,onset:.97,active:true};
const view=musicScene(s,signal);
assert.notEqual(s.rotateY,view.rotateY);assert.equal(JSON.stringify(s),before);
assert.equal(musicScene(s,null),s);
const c=defaultPlayground({state:s,ratio:1,phase:0,name:'prova'});
c.modulations=['onset','mid','all','high','low'].map(source=>({source,target:'mix',depth:.5}));
assert.equal(normalizePlayground(c).modulations.length,5);
const transport={bpm:100,beats:1.04};
assert.equal(musicClock(transport,null,1,.02),transport);
assert.equal(musicClock(transport,{bpm:121},1,.02,true),transport);
assert(musicClock(transport,{bpm:121,phase:.83},1,.02).beats>1);
console.log('PASS music onset, BPM, silence, anti-phase stereo, automation, deck mappings and external clock priority');

// Live validation must never read a framebuffer mid-draw or publish an invalid frame.
import {ParticleRenderer} from '../particle-renderer.js?v=970cbfa3be5f';
{
 let checks=0,ready=false,binding='saved',valid=true;
 const gl={SIGNALED:1,FRAMEBUFFER_COMPLETE:1,isContextLost:()=>false,getSyncParameter:()=>Number(ready),
  deleteSync(){},getParameter:()=>binding,isFramebuffer:()=>true,bindFramebuffer:(_,f)=>{binding=f;},
  checkFramebufferStatus:()=>{checks++;return Number(valid);},createTexture:()=>({}),bindTexture(){},
  texImage2D(){},texParameteri(){},createFramebuffer:()=>({}),framebufferTexture2D(){}};
 const p=Object.assign(Object.create(ParticleRenderer.prototype),{gl,completionSync:{},completedFrames:0,deferTargetChecks:true});
 p.target(64,64);binding='saved';assert.equal(p.pollCompletion(),false);assert.equal(checks,0);
 ready=true;assert(p.pollCompletion());assert.equal(checks,1);assert.equal(binding,'saved');
 p.target(64,64);binding='saved';p.completionSync={};valid=false;
 assert.throws(()=>p.pollCompletion(),/Buffer grafico/);assert.equal(binding,'saved');assert.equal(p.completedFrames,1);
 p.deferTargetChecks=false;assert.throws(()=>p.target(32,32),/Buffer grafico/);
 console.log('PASS live framebuffer validation at completion and immediate export checks');
}
