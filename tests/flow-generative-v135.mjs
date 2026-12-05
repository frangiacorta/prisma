import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

// With no flags this checks the model. --render --publish writes the ordered
// contact sheet and movie. --live runs six actual takes through the UI.
// Reuse a complete render via --render --only=13 and then --assemble --publish.
const args=process.argv.slice(2);
const browserWork=args.some(s=>['--render','--live','--assemble'].includes(s));
const source=process.env.PRISMA_STUDIO_ROOT?path.resolve(process.env.PRISMA_STUDIO_ROOT):
 ['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const moduleAt=name=>import(pathToFileURL(path.join(source,name)));
const [{flowScene},{normalizeFlow},{normalizePlayground},{normalizeCreation}]=await Promise.all(
 ['playground-flow.js','flow-model.js','playground-model.js','creative-model.js'].map(moduleAt));
const out=path.resolve('local/flow-135'),publicDir=path.join(source,'previews');
await mkdir(out,{recursive:true});
const palette=['#142437','#377f83','#ddab63','#f8e6c6'];
const base={seed:417,step:12,mood:'organic',colors:'custom',palette,intensity:.67,variety:.88,speed:1};
const scoreKeys=['medium','topology','structure','detail','material','lighting','movement','camera','distance'];
const serialize=(object,keys)=>JSON.stringify(keys.map(k=>object[k]));
const featureGates=['cellMorph','petalAmount','loopAmount','growthAmount','fractalAmount','filLength','structShell','structFibres',
 'structSlices','structRadial','structWeft','structLayers','pVeilFromForm','botGrowth','pVolumeContinuity','pLinks','pSkin','pLiving',
 'pTrailLength','pTentacle','pOrbitPrecession','pSpaceWarp','pCellAmount','pBundleAmount','pVolumeFilaments','hole','cut','dynAmount',
 'botBloom','botLeaves','botBranching','structWeave','structFan','structFold','lobeAmount','filBranchAmount'];

// Inspect the exported scene itself as well as the recipe. A larger table of
// names, different camera angles or different numeric amplitudes is insufficient.
function geometryKey(state){
 const enabled=featureGates.filter(k=>Math.abs(state[k]||0)>.00001);
 const modes=[state.engine,state.grainSource,state.sceneGrains===0?'surface':state.sceneGrains===1?'grain':'mixed',
  state.baseForm,state.fractalAmount>0?state.fractalKind:null,Number.isInteger(state.pLiving)?state.pLiving:null,
  state.sceneGrains>0?state.pFamily:null];
 return JSON.stringify([...modes,...enabled]);
}
const make=opts=>flowScene(normalizeFlow({...base,...opts}));
function recipe(scene){
 const r=scene.score?.recipe;assert(r,'The live definition has no generation recipe');
 for(const key of scoreKeys)assert(r[key]!=null,'Missing generative axis '+key);
 return r;
}
function testModel(){
 const combinations=new Set(),structure=new Set(),realGeometry=new Set(),axis=Object.fromEntries(scoreKeys.map(k=>[k,new Set()]));
 for(let i=0;i<1024;i++){
  const seed=Math.imul(i+1,2654435761)>>>0,step=(i*17)%137;
  const flow=normalizeFlow({...base,seed,step,mood:['calm','organic','electric'][i%3]});
  const scene=flowScene(flow),r=recipe(scene);
  for(const key of scoreKeys)axis[key].add(r[key]);
  combinations.add(serialize(r,scoreKeys));structure.add(serialize(r,scoreKeys.slice(0,4)));
  realGeometry.add(geometryKey(scene.state));
  assert.deepEqual(scene.state.palette,palette);
  if(i%53===0){
   assert.deepEqual(flowScene(flow),scene);
   const snapshot=JSON.parse(JSON.stringify({flow,decks:{A:scene,B:scene}}));
   const saved=normalizePlayground(snapshot);
   assert.deepEqual(flowScene(saved.flow),scene,'Cannot resume a saved step');
   assert.deepEqual(normalizeCreation(saved.decks.A.state),normalizeCreation(scene.state),'Lost editable scene');
   const recolored=make({...flow,palette:['#780760','#336aff','#ff71b8']});
   assert.deepEqual(recipe(recolored),r,'Palette changed the recipe');
   assert.equal(geometryKey(recolored.state),geometryKey(scene.state));
  }
 }
 assert(combinations.size>200,'Too few complete recipes');
 assert(structure.size>50,'Too few geometric combinations before optics, lighting or animation');
 assert(realGeometry.size>30,'Rendered geometry switches still resemble a short preset list');
 for(const [k,v] of Object.entries(axis))assert(v.size>1,k+' stays the same');
 const sequence=mood=>Array.from({length:60},(_,step)=>serialize(recipe(make({mood,step})),scoreKeys.slice(0,4)));
 const organic=sequence('organic'),calm=sequence('calm'),electric=sequence('electric');
 const matchesAt15=organic.slice(15).filter((s,i)=>s===organic[i]).length;
 assert(matchesAt15<15,'The same shapes repeat at the old 15-step interval');
 assert.notDeepEqual(organic,calm);assert.notDeepEqual(calm,electric);
 const automaticPalettes=new Set();
 for(let step=0;step<60;step++){
  const generated=make({step,colors:'auto'});
  automaticPalettes.add(generated.state.palette.join('/'));
  assert.equal(serialize(recipe(generated),scoreKeys.slice(0,4)),organic[step]);
 }
 assert(automaticPalettes.size>=55,'Automatic colour has fallen back to a small preset bank');
 assert.equal(make({colors:'mono'}).state.saturation,0);
 const report={decisions:1024,completeRecipes:combinations.size,structuralRecipes:structure.size,editableGeometryKeys:realGeometry.size,
  axes:Object.fromEntries(Object.entries(axis).map(([k,v])=>[k,v.size])),matchesAt15,totalPairs:45,automaticPalettes:automaticPalettes.size};
 console.log(report);return report;
}
if(!browserWork||args.includes('--model')){
 await writeFile(path.join(out,'model.json'),JSON.stringify(testModel(),null,2));
}
if(!browserWork)process.exit(0);

const browser=await chromium.launch({channel:'chrome',headless:true}),origin='http://localhost:8418/';
async function openPage(app=false){
 const page=await browser.newPage({viewport:app?{width:1280,height:800}:{width:768,height:432}});
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.route(origin+'**',async route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(!file&&!app)return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
  return route.fulfill({path:path.join(source,file||'index.html')}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin);return {page,errors};
}
const steps=Array.from({length:9},(_,i)=>base.step+i),count=48,fps=20,width=768,height=432;
const filenumber=n=>String(n).padStart(3,'0');
const parseName=name=>name.replace(/^Flow\s*·\s*/,'');
const target=args.includes('--publish')?publicDir:out;

async function capture(){
 const {page,errors}=await openPage();
 const records=[];
 const selector=args.find(s=>s.startsWith('--only='))?.slice(7).split(',').map(Number);
 for(const step of steps){
  if(selector&&!selector.includes(step))continue;
  const scene=make({step}),r=recipe(scene),index=step-base.step,movie=index<6,dir=path.join(out,'shot-'+step);
  await mkdir(dir,{recursive:true});
  const total=movie?count:2;
  const record=await page.evaluate(async({settings,step,w,h,fps})=>{
   const [{flowScene,FlowDirector},{normalizeFlow},{normalizeCreation},{Renderer}]=await Promise.all(
    ['./playground-flow.js','./flow-model.js','./creative-model.js','./renderer.js'].map(u=>import(u)));
   if(window.renderHandle)window.renderHandle.dispose();
   const flow=normalizeFlow({...settings,step}),definition=flowScene(flow);
   const deck={...definition,state:normalizeCreation(definition.state),revision:0,dirty:true};
   const director=new FlowDirector({config:{flow,mix:0},decks:{A:deck}});director.scores.set(deck,definition.score);
   const canvas=document.createElement('canvas'),renderer=new Renderer(canvas);renderer.flowPlayback=true;window.renderHandle=renderer;
   const mini=document.createElement('canvas');mini.width=24;mini.height=14;
   const statsContext=mini.getContext('2d',{willReadFrequently:true});
   window.drawFrame=async(dt,withStats)=>{
    director.modulate(dt);
    deck.phase+=dt*(deck.state.speed??1)/deck.state.duration*2*Math.PI;
    const options={preview:true,quality:'fast',liveDynamics:true,geometryBudget:1,cooperative:false,frameInterval:dt};
    if(!await renderer.prepareAsync(deck.state,deck.phase,options)||!renderer.draw(deck.state,deck.phase,w,h,options)||!await renderer.waitForGpu(options))
     throw Error('Incomplete projection '+definition.name);
    if(renderer.gl.getError()!==renderer.gl.NO_ERROR)throw Error('WebGL error in '+definition.name);
    let thumb;
    if(withStats){
     statsContext.drawImage(canvas,0,0,mini.width,mini.height);
     const px=statsContext.getImageData(0,0,mini.width,mini.height).data;
     thumb=Array.from({length:mini.width*mini.height},(_,i)=>Math.round(.2126*px[i*4]+.7152*px[i*4+1]+.0722*px[i*4+2]));
    }
    return {image:canvas.toDataURL('image/jpeg',.965).split(',')[1],thumb};
   };
   return {name:definition.name,step,palette:deck.state.palette};
  },{settings:base,step,w:width,h:height,fps});
  assert.equal(record.name,scene.name);assert.deepEqual(record.palette,palette);
  const thumbs=[];
  for(let i=0;i<total;i++){
   const result=await page.evaluate(({dt,stats})=>window.drawFrame(dt,stats),{dt:i===0?0:movie?1/fps:1.9,stats:i===0||i===total-1});
   if(result.thumb)thumbs.push(result.thumb);
   const bytes=Buffer.from(result.image,'base64');
   if(movie)await writeFile(path.join(dir,filenumber(i)+'.jpg'),bytes);
   if(i===(movie?Math.floor(fps*.7):0))await writeFile(path.join(out,'scene-'+step+'.jpg'),bytes);
  }
  const distance=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
  const values=thumbs[0].toSorted((a,b)=>a-b),spread=values.at(-1)-values[0],change=distance(...thumbs);
  assert(spread>18,'An unreadable frame at step '+step);
  assert(change>.15,'The image stayed still at step '+step);
  const report={...record,recipe:r,spread,change,imageSignature:thumbs[0]};records.push(report);
  await writeFile(path.join(out,'scene-'+step+'.json'),JSON.stringify(report));
  console.log('Projected',step,record.name,'visible range',spread,'motion',change.toFixed(1),movie?count+' frames':'2 frames');
 }
 assert.deepEqual(errors,[]);await page.close();
 if(selector)return;
 await assemble(records);
}
async function assemble(records){
 assert.deepEqual(records.map(row=>row.step),steps);
 for(let i=1;i<records.length;i++){
  const a=records[i-1].imageSignature,b=records[i].imageSignature;
  assert(a.reduce((sum,v,j)=>sum+Math.abs(v-b[j]),0)/a.length>2,'Consecutive projections are visually indistinguishable');
 }
 const sheet=await browser.newPage(),cards=[];
 for(const row of records)cards.push({name:parseName(row.name),step:row.step,image:'data:image/jpeg;base64,'+(await readFile(path.join(out,'scene-'+row.step+'.jpg'))).toString('base64')});
 const gallery=await sheet.evaluate(async cards=>{
  const w=400,h=225,gap=4,bar=36,canvas=document.createElement('canvas');
  canvas.width=w*3+gap*2;canvas.height=(h+bar)*3+gap*2;
  const g=canvas.getContext('2d');g.fillStyle='#141619';g.fillRect(0,0,canvas.width,canvas.height);
  for(const [i,c] of cards.entries()){
   const im=new Image();im.src=c.image;await im.decode();
   const x=(i%3)*(w+gap),y=Math.floor(i/3)*(h+bar+gap);
   g.drawImage(im,x,y+bar,w,h);g.font='14px Segoe UI,sans-serif';g.fillStyle='#f1f0eb';
   g.fillText(c.name,x+9,y+22,w-48);g.fillStyle='#a5afba';g.textAlign='right';g.fillText(String(c.step+1).padStart(2,'0'),x+w-9,y+22);g.textAlign='left';
  }
  return canvas.toDataURL('image/webp',.94).split(',')[1];
 },cards);
 await writeFile(path.join(target,'flow-generativo-v135.webp'),Buffer.from(gallery,'base64'));
 const ffmpeg=process.env.FFMPEG_PATH||(existsSync('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')?
  path.resolve('local/video-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'):'ffmpeg');
 const clips=[];
 for(const shot of cards.slice(0,6)){
  const dir=path.join(out,'shot-'+shot.step),label=path.join(dir,'label.png');
  const png=await sheet.evaluate(({name,step,width})=>{
   const c=document.createElement('canvas');c.width=width;c.height=38;const g=c.getContext('2d');
   g.fillStyle='#141619';g.fillRect(0,0,width,38);g.fillStyle='#f1f0eb';g.font='16px Segoe UI,sans-serif';g.fillText(name,12,25);
   g.textAlign='right';g.fillStyle='#bac1c7';g.fillText('Flow   '+String(step+1).padStart(2,'0'),width-12,25);return c.toDataURL().split(',')[1];
  },{...shot,width});await writeFile(label,Buffer.from(png,'base64'));
  const clip='shot-'+shot.step+'.mp4';
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i',path.join(dir,'%03d.jpg'),'-loop','1','-framerate',String(fps),'-i',label,'-filter_complex','[0:v][1:v]vstack=shortest=1,setsar=1,format=yuv420p[v]','-map','[v]','-frames:v',String(count),'-c:v','libx264','-preset','fast','-crf','17','-an',path.join(out,clip)]);
  clips.push("file '"+clip+"'");
 }
 await sheet.close();const list=path.join(out,'edit.txt');await writeFile(list,clips.join('\n')+'\n');
 const film=path.join(target,'flow-generativo-v135.mp4');
 execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',film]);
 const hashes=execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-i',film,'-f','framemd5','-'],{encoding:'utf8'}).split(/\r?\n/)
  .filter(line=>line.startsWith('0,')).map(line=>line.split(',').at(-1).trim());
 assert.equal(hashes.length,6*count);assert(new Set(hashes).size>hashes.length*.95);
 console.log('Verified',hashes.length,'frames and',records.length,'consecutive scenes in',target);
}
async function live(){
 const {page,errors}=await openPage(true);await page.waitForFunction(()=>window.prismaReady,null,{timeout:120000});
 await page.evaluate(()=>prismaPlayground.open());
 await page.waitForFunction(()=>prismaPlayground.engine?.decks.A&&prismaPlayground.engine?.decks.B,null,{timeout:120000});
 await page.evaluate(flow=>{const e=prismaPlayground.engine;Object.assign(e.config.flow,flow);e.config.resolution=540;},{...base,speed:2.5});
 await page.locator('[data-pg-mode=flow]').click();
 const shots=[];
 for(let i=0;i<6;i++){
  await page.waitForFunction(()=>['ready','transition','error'].includes(prismaPlayground.engine.flow.phase),null,{timeout:150000});
  const phase=await page.evaluate(()=>prismaPlayground.engine.flow.phase);assert.notEqual(phase,'error');
  if(phase==='ready')await page.locator('[data-action="flow.next"]:visible').first().click();
  await page.waitForFunction(n=>prismaPlayground.engine.flow.cycles>=n,i+1,{timeout:150000});
  const result=await page.evaluate(()=>{const e=prismaPlayground.engine,d=e.decks[e.config.mix<.5?'A':'B'];return {name:d.name,palette:d.state.palette,frames:d.frames};});
  assert.deepEqual(result.palette,palette);assert(result.frames>0);
  assert.equal(result.name,make({step:base.step+i}).name);shots.push(result);
  console.log('Live',i+1,result.name,result.frames);
 }
 await page.locator('[data-pg-mode=manual]').click();await page.waitForFunction(()=>!prismaPlayground.engine.restoring);
 assert(!await page.evaluate(()=>prismaPlayground.engine.config.flow.enabled));assert.deepEqual(errors,[]);
 await writeFile(path.join(out,'live.json'),JSON.stringify(shots,null,2));await page.close();
}
try{
 if(args.includes('--render'))await capture();
 if(args.includes('--assemble'))await assemble(await Promise.all(steps.map(async s=>JSON.parse(await readFile(path.join(out,'scene-'+s+'.json'),'utf8')))));
 if(args.includes('--live'))await live();
}finally{await browser.close();}
