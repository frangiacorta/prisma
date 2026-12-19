// Exercise the real render pass sequencing without requiring a graphics device.
import assert from 'node:assert/strict';
import {FilamentPass} from '../filament-renderer.js?v=8ebd98b0900c';

function frame(overrides={}, options={}) {
 const output={copies:0,depth:0,hairs:[],msaa:0};
 const gl=new Proxy({
  DRAW_FRAMEBUFFER:1,READ_FRAMEBUFFER:2,FRAMEBUFFER:3,COLOR_ATTACHMENT0:4,
  copyTexSubImage2D(){output.copies++;},
  readBuffer(){output.msaa++;},
 },{get:(g,key)=>g[key]??(()=>{})});
 const pass=Object.assign(Object.create(FilamentPass.prototype),{
  gl,ellipsoid:true,roots:{fbo:1},coreDepth:{fbo:2},shadow:{fbo:3,w:1024,h:1024},
  oitMs:{fbo:4},oit:{fbo:5,textures:[1,2]},resolveProgram:{},coreProgram:{},
  prepareTargets(){},common(p){if(p===this.coreProgram)output.depth++;},
  tex(){},u(){},tubeBlend(){return .4;},
  *hairPart(s,camera,w,h,t,tube,opacity){
   output.hairs.push([camera.shadow?'light':'camera',tube,opacity,w,h,this.drawCount]);
  }
 });
 pass.draw({filLength:.727,filWidth:.0037,filCount:18000,stretchX:1,stretchY:1,
  stretchZ:1,volume:1,scale:1,positionX:0,positionY:0,transparency:.75,
  lights:[{enabled:true,x:1,y:3,z:2}],...overrides},.5,1920,1080,null,
  {preview:true,quality:'fast',liveDynamics:true,geometryBudget:1,...options});
 return output;
}

const original=frame({},{liveDynamics:false});
const live=frame();
assert.equal(original.copies,2);
assert.equal(live.copies,1);
assert.equal(live.depth,2,'camera occlusion and light depth must both still be traced');
assert.equal(live.msaa,2,'both OIT colour attachments must resolve');
assert.deepEqual(live.hairs,original.hairs);
assert.deepEqual(live.hairs,[
 ['camera',false,.6,1920,1080,18000],['camera',true,.4,1920,1080,18000]
]);
for(const transparency of [.49,.5,.5+Number.EPSILON]){
 const opaqueEnough=frame({transparency});
 assert.equal(opaqueEnough.hairs.filter(x=>x[0]==='light').length,2);
}
assert.equal(frame({transparency:0,focusBlur:.1}).copies,2);
assert.equal(frame({},{preview:false}).copies,2);
assert.equal(frame({},{quality:'exact'}).copies,2);
// The grouped expression must still use all 24 wavelengths and the same
// response order. Detect shader-library edits that break a substitution.
const compiler=Object.create(FilamentPass.prototype);
compiler.createProgram=(_,fragment)=>fragment;
const {hairProgram,materialProgram}=compiler.linkPose(false,false,1);
assert.match(materialProgram,/vec4 organicNoise\(vec3 p\)/);
assert.match(materialProgram,/vec4 organicGrowth\(vec3 p\)/);
assert.match(hairProgram,/uCachedRoot\?cachedRelief/);
for (const channel of 'ABCD') assert.ok(hairProgram.includes('texelFetch(uRoot'+channel+','));
assert.deepEqual([...hairProgram.matchAll(/xyz\+=uFilmResponse\[(\d+)\]/g)].map(m=>+m[1]),
 Array.from({length:24},(_,i)=>i));
assert.deepEqual([...hairProgram.matchAll(/vec4 w=vec4\(([\d.,]+)\);vec4 phase=opticalLength/g)]
 .flatMap(m=>m[1].split(',').map(Number)),Array.from({length:24},(_,i)=>390+15*i));
console.log('Filament live pass, opaque boundaries and OIT sequencing verified');
