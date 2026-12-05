import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const load=file=>import(new URL(file,studio));
const [{flowScene},{normalizeFlow},{sampleFrame}]=await Promise.all(['playground-flow.js','flow-model.js','solid-renderer.js'].map(load));
const settings={seed:417,mood:'organic',variety:.91,intensity:.86};
const topologies=new Set(),guideSpeeds=new Set();
const excluded=/^(rotate|position|scale$|roughness$|gradientOffset$|iridescence$|finish|exposure$|sceneGrains$|pVolumeDolly$|focus)/;
for(let step=0;step<150;step++){
 const {state,score}=flowScene(normalizeFlow({...settings,step}));
 const {recipe}=score;
 topologies.add(recipe.topology);
 const keys=Object.keys(state.motions).filter(k=>state.motions[k].enabled&&!excluded.test(k));
 assert(keys.length>=2,recipe.id+' is missing local deformation');
 const frames=Array.from({length:9},(_,i)=>sampleFrame(state,Math.PI*i/4));
 for(const key of keys){
  assert.equal(frames[0][key],frames.at(-1)[key],key+' loop seam');
  assert(Math.max(...frames.map(f=>f[key]))-Math.min(...frames.map(f=>f[key]))>.001,key+' stayed fixed');
 }
 if(recipe.medium==='cloud'){
  assert(new Set(state.forcePaths.map(g=>g.phase.toFixed(5))).size===state.forcePaths.length);
  for(const g of state.forcePaths){guideSpeeds.add(g.cycles);assert(g.release>0&&g.softness>.7);}
 }
}
assert.equal(topologies.size,14);assert.deepEqual([...guideSpeeds].sort(),[1,2]);
console.log('Verified local motion and closed envelopes on 150 Flow creations across 14 topologies');
if(!process.argv.includes('--render'))process.exit(0);

const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('http://localhost:8418/**',async route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(!file)return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,studio))});
 });
 await page.goto('http://localhost:8418/');
 for(const step of [3,5,52,95]){
  const result=await page.evaluate(async({settings,step,exclude})=>{
   const [{flowScene},{normalizeFlow},{sampleFrame},{Renderer}]=await Promise.all(
    ['./playground-flow.js','./flow-model.js','./solid-renderer.js','./renderer.js'].map(p=>import(p)));
   const {state,score}=flowScene(normalizeFlow({...settings,step})),skip=new RegExp(exclude);
   for(const [key,track] of Object.entries(state.motions))if(skip.test(key))track.enabled=false;
   for(const light of state.lights){light.orbit.enabled=false;light.pulse.enabled=false;}
   state.environmentRotate=false;state.finishEnabled=false;
   const w=384,h=216,renderer=new Renderer(document.createElement('canvas'));renderer.flowPlayback=true;
   const gl=renderer.gl,opts={preview:true,quality:'fast',liveDynamics:true,geometryBudget:1};
   try{
    const render=async turns=>{
     const pose=sampleFrame(state,turns*2*Math.PI);
     // Freeze every procedural clock. The two images can differ only because
     // the generated parameter curves changed the rendered pose.
     pose.motions={};
     if(!await renderer.prepareAsync(pose,1,opts)||!renderer.draw(pose,1,w,h,opts)||!await renderer.waitForGpu(opts))
      throw Error('Incomplete frame for '+score.recipe.id);
     const image=new Uint8Array(w*h*4);
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,image);
     if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL read failed');
     return image;
    };
    const a=await render(.07),b=await render(.56);
    let active=0,changed=0,sum=0;
    for(let i=0;i<a.length;i+=4){
     const delta=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
     if(Math.max(a[i],a[i+1],a[i+2],b[i],b[i+1],b[i+2])<=12)continue;
     active++;if(delta>15)changed++;sum+=delta/3;
    }
    return {scene:score.recipe.id,active,changed,mean:sum/Math.max(1,active)};
   }finally{renderer.dispose();}
  },{settings,step,exclude:excluded.source});
  console.log(result);
  assert(result.changed>150&&result.mean>.10,'Motion did not affect the rendered surface: '+result.scene);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
