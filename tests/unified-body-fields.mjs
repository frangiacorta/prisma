import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../studio/','../'].map(path=>new URL(path,import.meta.url))
 .find(path=>existsSync(new URL('renderer.js',path)));
assert(studio,'Sorgenti Prisma non trovati');
const origin='http://localhost:8419/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(file==='__fields')return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin+'__fields');
 const results=await page.evaluate(async()=>{
  const {Renderer}=await import('/renderer.js');
  const {newCreation}=await import('/creative-model.js');
  const {presetDocument,readPreset}=await import('/preset-files.js');
  const {BodyTrackingState,bodyPreviewState,normalizeBodyTracking}=await import('/body-tracking-model.js');
  const {forceToScreen,scenePointFields}=await import('/particle-forces.js');
  const base={...newCreation(),grainSource:'body',grainDispersal:0,pCount:7500,pSize:2,pFill:0,pOpacity:1,grain:0};
  function reopen(state){return readPreset(JSON.stringify(presetDocument({name:'Test tracking',state}))).state;}
  const migration={};
  for(const engine of ['solid','particles']){
   for(const [kind,bodyTracking] of Object.entries({old:{target:'fields'},current:{version:2,target:'fields'},move:{target:'move'}})){
    const restored=reopen({...base,engine,bodyTracking});migration[engine+'/'+kind]=[restored.bodyTracking.target,reopen(restored).bodyTracking.target];
   }
  }
  const aspect=4/3;
  const ids=['hand-a','hand-b','arm-a','arm-b'];
  const settings=normalizeBodyTracking({version:2,target:'fields',smoothing:0,sources:Object.fromEntries(ids.map((id,i)=>[
   id,{strength:i===3?3:.35,radius:i===3?.92:.3,swirl:0,mode:i===3?'repel':'attract',z:i===3?.28:0}]))});
  const packet={cameraActive:true,points:ids.map((id,i)=>({id,x:[.16,.85,.2,.685][i],y:[.15,.85,.82,.49][i],ageMs:0}))};
  function sample(scene){
   const runtime=new BodyTrackingState();let fields;
   for(let i=0;i<32;i++){const now=1000+i*16;runtime.receive(packet,now);fields=runtime.sample(settings,aspect,now,scene);}
   return fields;
  }
  function projection(scene){
   const points=sample(scene);
   const maxError=Math.max(...points.map(p=>{const q=forceToScreen(p,aspect,scene);return Math.hypot(p.screen.x-q.x,p.screen.y-q.y);}));
   return {maxError,x:points[3].x};
  }
  const surfaceCamera={...base,engine:'solid',sceneGrains:0,lensDistortion:.19};
  const projections={
   surface:projection(surfaceCamera),
   grains:projection({...surfaceCamera,engine:'particles',sceneGrains:1}),
   mixed:projection({...surfaceCamera,sceneGrains:.5}),
   orbital:projection({...surfaceCamera,grainSource:'cloud'})
  };
  // Keep eight enabled manual fields in front of the four live fields, so
  // dropping the twelfth uniform is visible in the before/after comparison.
  const manual=Array.from({length:8},(_,i)=>({id:i+1,enabled:true,x:5+i*.1,y:3,z:-2,strength:.001,swirl:0,radius:.1}));
  const state={...base,forcePoints:manual,bodyTracking:settings};
  const renderer=new Renderer(document.querySelector('canvas'));
  async function render(scene){
   if(!await renderer.drawAccumulated(scene,.4,192,144,{samples:1,quality:'full',cooperative:false}))throw Error('Frame incompleto');
   const error=renderer.gl.getError();if(error)throw Error('Errore WebGL '+error);
   return renderer.pixels().slice();
  }
  function delta(a,b){let sum=0;for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)sum+=Math.abs(a[i+k]-b[i+k]);return sum/(a.length*.75);}
  const frames={};
  for(const [name,mix] of Object.entries({surface:0,mixed:.5,grains:1})){
   const scene={...state,sceneGrains:mix},fields=sample(scene);
   const three=bodyPreviewState(scene,fields.slice(0,3)),four=bodyPreviewState(scene,fields);
   const base=await render(scene),a=await render(three),b=await render(four),released=await render(scene);
   const onlyLive={...scene,forcePoints:[]};
   const noManual=await render(onlyLive),single=await render(bodyPreviewState(onlyLive,[fields[3]]));
   frames[name]={threeCount:scenePointFields(three).length,fourCount:scenePointFields(four).length,
    last:scenePointFields(four).at(-1).id,fourth:delta(a,b),single:delta(noManual,single),released:delta(base,released)};
  }
  renderer.dispose();return {frames,projections,migration};
 });
 console.log(JSON.stringify(results));
 assert.deepEqual(errors,[]);
 for(const [id,pair] of Object.entries(results.migration)){
  const expected=id==='solid/old'||id.endsWith('/move')?'move':'fields';assert.deepEqual(pair,[expected,expected],id);
 }
 for(const entry of Object.values(results.projections))assert(entry.maxError<.00001);
 assert.equal(results.projections.surface.x,results.projections.grains.x);
 assert.equal(results.projections.surface.x,results.projections.mixed.x);
 assert(Math.abs(results.projections.surface.x-results.projections.orbital.x)>.1);
 for(const [name,value] of Object.entries(results.frames)){
  assert.equal(value.threeCount,11);assert.equal(value.fourCount,12);assert.equal(value.last,'arm-b');
  assert(value.fourth>.1,name+' / quarto campo');assert(value.single>.1,name+' / solo tracking');
  assert.equal(value.released,0,name+' / rilascio');
 }
}finally{await browser.close();}
