import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

// From the workspace or the published source tree. An older build can be
// supplied as --baseline <studio directory> for an exact pixel comparison.
const search=['../','../'].map(dir=>fileURLToPath(new URL(dir,import.meta.url)));
const source=process.env.PRISMA_STUDIO_ROOT||search.find(dir=>existsSync(path.join(dir,'renderer.js')));
assert(source,'Set PRISMA_STUDIO_ROOT to the directory containing renderer.js');
const baselineAt=process.argv.indexOf('--baseline');
const baseline=baselineAt<0?null:process.argv[baselineAt+1];
if(baselineAt>=0)assert(baseline&&existsSync(path.resolve(baseline,'renderer.js')),'Invalid baseline directory');
const width=200,height=148,origin='http://prisma-light-test.local/';
const browser=await chromium.launch({channel:process.env.PRISMA_BROWSER_CHANNEL||'chrome',headless:true});

async function checkStudio(folder,baselineOnly=false){
 const page=await browser.newPage({viewport:{width,height}});
 try{
  await page.route(origin+'**',async route=>{
   const file=new URL(route.request().url()).pathname.slice(1);
   if(!file)return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
   return route.fulfill({path:path.resolve(folder,file)});
  });
  await page.goto(origin);
  return await page.evaluate(async({width,height,baselineOnly})=>{
   const {Renderer}=await import('./renderer.js');
   const {newCreation,normalizeCreation}=await import('./creative-model.js');
   const {newLight}=await import('./studio-model.js');
   const {sampleFrame}=await import('./solid-renderer.js');
   const canvas=document.querySelector('canvas'),renderer=new Renderer(canvas);
   const copy=document.createElement('canvas');
   copy.width=width;copy.height=height;
   const ctx=copy.getContext('2d',{willReadFrequently:true});
   ctx.globalCompositeOperation='copy';
   const opts={preview:true,quality:'fast',liveDynamics:true,geometryBudget:.65,cooperative:false};
   const source={...newCreation(),bgMode:'solid',background:'#000000',environmentPower:0,gloss:.1,
    roughness:.7,emission:0,scale:1.04,palette:['#eeeeee'],positionX:0,positionY:0};
   // Match a project saved before volume source selection was introduced.
   delete source.volumeSourceVersion;
   async function capture(state,phase=0){
    if(!await renderer.prepareAsync(state,phase,opts)||!renderer.draw(state,phase,width,height,opts)
       ||!await renderer.waitForGpu(opts))throw Error('Frame did not complete');
    ctx.drawImage(canvas,0,0,width,height);
    const bytes=ctx.getImageData(0,0,width,height).data,error=renderer.gl.getError();
    if(error)throw Error('WebGL '+error);
    let hash=0,left=0,right=0,max=0;
    for(let i=0;i<bytes.length;i+=4){
     const red=bytes[i]-bytes[i+1];
     if(i/4%width<width/2)left+=red;else right+=red;
     max=Math.max(max,red);
     for(let c=0;c<3;c++)hash=Math.imul(hash^bytes[i+c],16777619)>>>0;
    }
    return {hash,left,right,max};
   }
   const samples={};
   for(const kind of ['solid','grains','fog','fibres','optics']){
    const state={...source},solid=kind==='solid'||kind==='fibres',optical=kind==='optics';
    if(!solid)Object.assign(state,{engine:'particles',grainSource:'cloud',sceneGrains:1,pCount:18000,
     pOpacity:.78,pSize:2,pFill:.49,pTrailCount:0,pTrailOpacity:0,pLinks:0,pVortex:0,pMagnet:0,
     pRandom:0,pJitter:0,pTravel:0,pFamily:0,pLighting:1,pVolumeContinuity:kind==='fog'?1:0});
    if(kind==='fibres')Object.assign(state,{filLength:.31,filCount:700,filWidth:.016,filCore:.6,filComb:.51});
    if(optical)Object.assign(state,{pShadow:1,pSelfShadow:.8,pCaustic:1,transparency:.5,refraction:1.55});
    const lamp={...newLight(1),visible:false,type:'orb',x:-.54,y:optical?.54:0,z:solid?1.18:.50,power:5.7,color:'#ff2c0f'};
    delete lamp.range;
    const frames=samples[kind]={};
    for(const mode of baselineOnly?['missing']:['missing','zero','left','right','dark']){
     const fixture={...lamp};
     if(mode!=='missing')fixture.range=mode==='zero'?0:.94;
     if(mode==='right')fixture.x=.54;
     if(mode==='dark')fixture.power=0;
     frames[mode]=await capture(normalizeCreation({...state,lights:[fixture]}));
    }
    if(kind==='solid'&&!baselineOnly){
     lamp.range=.94;lamp.power=0;
     const phases=[0,.25,.3,.8,.9,1],intensities=[0,5,0,2,0,0];
     lamp.pulse={...lamp.pulse,enabled:true,mode:'points',clock:'loop',
      points:phases.slice(0,-1).map((at,i)=>({at,offset:intensities[i]}))};
     const pulse=normalizeCreation({...state,keepMotionSpeed:false,lights:[lamp]});
     samples.pulse=phases.map(t=>sampleFrame(pulse,t*Math.PI*2).lights[0].power);
     samples.pulseFrames=[];
     for(const t of phases)samples.pulseFrames.push(await capture(pulse,t*Math.PI*2));
    }
   }
   return samples;
  },{width,height,baselineOnly});
 }finally{await page.close();}
}
async function checkLampNames(folder){
 const page=await browser.newPage({viewport:{width:1360,height:860}});
 try{
  await page.route(origin+'**',async route=>{
   const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
   await route.fulfill({path:path.resolve(folder,file)}).catch(()=>route.fulfill({status:404}));
  });
  await page.goto(origin);
  await page.locator('#nav-light').click();
  const field=page.locator('#controls [data-light-name]').first();
  await field.evaluate(input=>{for(let node=input.parentElement;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;});
  const name='Braci <em>alte</em> & "rame"';
  await field.fill(name);
  await field.press('Tab');
  const chip=page.locator('#controls .light-chip.selected');
  assert((await chip.textContent()).includes(name));
  assert.equal(await chip.locator('em').count(),0);
  assert.equal(await chip.getAttribute('aria-label'),'Seleziona '+name);
  // Exercise import/export code with neutral, named and overlong lamps.
  const persisted=await page.evaluate(async(name)=>{
   const {newCreation,normalizeCreation}=await import('./creative-model.js');
   const {readPreset,presetDocument}=await import('./preset-files.js');
   const s=newCreation();
   s.lights[0].name=' '+name+' ';s.lights[1].name='a'.repeat(65);
   const file=presetDocument({name:'Luci',state:normalizeCreation(s),phase:0,ratio:1},new Date());
   const restored=readPreset(JSON.parse(JSON.stringify(file))).state;
   return restored.lights.map(l=>l.name);
  },name);
  assert.deepEqual(persisted,[name,'a'.repeat(48)]);
  console.log('Lamp names verified in the editor and project file.');
 }finally{await page.close();}
}
try{
 await checkLampNames(source);
 const now=await checkStudio(source);
 const previous=baseline?await checkStudio(baseline,true):null;
 for(const kind of ['solid','grains','fog','fibres','optics']){
  const {missing,zero,left,right,dark}=now[kind];
  assert.equal(zero.hash,missing.hash,kind+' default');
  if(previous)assert.equal(zero.hash,previous[kind].missing.hash,kind+' legacy pixels');
  assert(left.left>right.left&&right.right>left.right,kind+' should follow X');
  assert(left.max-dark.max>5,kind+' must turn off');
  console.log(kind,{unlimited:zero.hash,localLeft:left.left,localRight:right.right});
 }
 assert.deepEqual(now.pulse,[0,5,0,2,0,0]);
 assert.equal(now.pulseFrames[0].hash,now.pulseFrames.at(-1).hash,'Loop seam');
 assert(now.pulseFrames[1].left>now.pulseFrames[3].left&&now.pulseFrames[3].left>now.pulseFrames[0].left,
  'Power keyframes must alter the rendered frame');
 console.log('Power keyframes and loop verified.');
}finally{await browser.close();}
