import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {newCreation, normalizeCreation} from '../creative-model.js';
import {presetDocument, readPreset} from '../preset-files.js';
import {sampleFrame} from '../solid-renderer.js';
import {META} from '../model.js';

const organs=['Stem','Branch','Leaf','Flower'];
const poseKeys=organs.flatMap(organ=>['Direction','Azimuth','Variation'].map(property=>'bot'+organ+property));
const proportions=['botStemLength','botStemWidth','botBranchLength','botBranchWidth','botLeafSize','botLeafWidth','botFlowerSize','botFlowerDepth'];
const bends=['stemBend','botBranchBend','botLeafBend','botFlowerBend'];
const keys=[...poseKeys,...proportions,...bends,'botBranchDepth'];
for(const engine of ['solid','particles']){
 const start=newCreation(),edits=Object.fromEntries(keys.map(key=>{
  assert(META[key],key+' missing');
  return [key,META[key][1]<0?META[key][1]:META[key][2]];
 }));
 const state=normalizeCreation({...start,...edits,engine});
 const restored=readPreset(presetDocument({name:'Botanica',state,ratio:1,phase:0})).state;
 for(const key of keys){
  assert.equal(restored[key],edits[key],key+' range or preset');
  assert(key in restored.motions,key+' missing animation');
 }
 for(const mode of ['points','wave']){
  const scene={...state,botBranchDepth:1,motions:{botBranchDepth:{...state.motions.botBranchDepth,
   enabled:true,mode,amplitude:1.75,points:mode==='points'?[{at:0,offset:0},{at:.5,offset:1.5}]:[]}}};
  for(const phase of [.7,1.3,2.1])assert(Number.isInteger(sampleFrame(scene,phase).botBranchDepth),mode);
 }
 for(const organ of organs){
  const key='bot'+organ+'Azimuth';
  const state={...start,[key]:0,motions:{[key]:{...start.motions[key],enabled:true,mode:'cycle',cycles:1,clock:'loop'}}};
  assert.equal(sampleFrame(state,Math.PI)[key],180,key+' half turn');
  state.motions[key]={...state.motions[key],mode:'points',points:[{at:0,offset:170},{at:.5,offset:-170}]};
  assert(Math.abs(sampleFrame(state,Math.PI/2)[key])>175,key+' shortest path across the seam');
 }
}

const root=new URL('../',import.meta.url),origin='http://localhost:8419/';
const capture=process.argv.includes('--screenshots');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(!name)return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
  return route.fulfill({path:fileURLToPath(new URL(name,root))});
 });
 await page.goto(origin);
 const result=await page.evaluate(async({capture,keys})=>{
  const {Renderer}=await import('/renderer.js');
  const {readPreset}=await import('/preset-files.js');
  const {newCreation}=await import('/creative-model.js');
  const {BotanicalWebAnchors}=await import('/botanical-web-anchors.js');
  const plant=readPreset(await (await fetch('/previews/crescita-botanica.prisma.json')).json()).state;
  const s={...plant,motions:{},botGrowth:1,botBranchGrowth:1,botLeafGrowth:1,botFlowerGrowth:1,
   botBranching:1,botLeaves:.85,botBloom:.9,botFlowerSize:1.2,
   botShoots:1,botAttach:0,focusBlur:0,pCount:0,rotateZ:0,filWind:0,scale:1.08,positionY:0};
  const r=new Renderer(document.querySelector('canvas'));
  async function frame(state,width=300,height=270,phase=0){
   if(!await r.drawAccumulated(state,phase,width,height,{quality:'final',samples:1}))throw Error('Frame incompleto');
   if(r.gl.getError())throw Error('Errore WebGL');
   return r.pixels().slice();
  }
  function diff(a,b){
   let count=0;
   for(let i=0;i<a.length;i+=4){
    if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>3)count++;
   }
   return count;
  }
  const differences={},supports={};
  try{
   const base=await frame(s);
   // Read the root and tip back from the same GPU pose that draws the stem.
   const web=r.impl.surfaceWeb,axes=web.botanical.graph.stems;
   const trunk=[];
   for(let i=0;i<axes.length;i+=16)if(axes[i+15]===1)trunk.push(axes.slice(i,i+16));
   trunk.sort((a,b)=>a[3]-b[3]);
   const root=trunk[0],tip=trunk.at(-1);
   root.set(root.subarray(0,3),4);tip.set(tip.subarray(4,7),0);
   const probe=new BotanicalWebAnchors(web.owner,web.common);
   let up,down,distanceAtRoot;
   try{
    const records=Float32Array.from([...root,...tip]),forks=Float32Array.from([...root.slice(0,3),0,...tip.slice(0,3),0]);
    // Both material points must participate in representative sampling.
    records[8]=records[24]=.02;
    probe.configure({stems:records,stemForks:forks,organs:[]},s.seed,1,2);
    const point=direction=>probe.sample({...s,rotateX:0,rotateY:0,rotateZ:0,stemBend:0,botStemDirection:direction},
     0,web.owner.seedTexture,{rest:true});
    const one=point(1),two=point(-1);
    up=one[9]-one[1];down=two[9]-two[1];
    distanceAtRoot=Math.hypot(one[0]-two[0],one[1]-two[1],one[2]-two[2]);
   }finally{probe.dispose();}
   for(const key of keys){
    const organ=key.match(/^bot(Stem|Branch|Leaf|Flower)/)?.[1];
    const azimuth=key.endsWith('Azimuth');
    const scene=azimuth?{...s,['bot'+organ+'Direction']:-.55}:s;
    const value=azimuth?94:key.endsWith('Direction')?-.68:key.endsWith('Variation')?1:key==='stemBend'?-2.65:key.endsWith('Bend')?-.92:key==='botBranchDepth'?3:4.2;
    const before=azimuth?await frame(scene):base;
    differences[key]=diff(before,await frame({...scene,[key]:value}));
   }
   const a={...s,botStemVariation:.85,botBranchVariation:1,botLeafVariation:.78,botFlowerVariation:.62};
   const one=await frame(a);
   const newSeed=await frame({...a,seed:a.seed+7});
   const repeated=await frame(a);
   const seeded=[diff(one,newSeed),diff(one,repeated)];
   const plain=newCreation();
   let switchedCloud;
   for(const [name,state] of Object.entries({
    'Cubo':{...plain,baseForm:2,engine:'solid',sceneGrains:0,grainSource:'body'},
    'Granelli':{...plain,engine:'particles',sceneGrains:1,grainSource:'cloud',pSize:4,pCount:2500,pOpacity:.78}
   })){
    const withPlant={...state,botGrowth:1,botBranchGrowth:1,botLeafGrowth:1,botFlowerGrowth:1,botAttach:1,
     botShoots:5,botBloom:.8,botLeaves:.65,botSpread:.7,scale:.92,structWeaveReach:.8};
    const changed={...withPlant,botBranchDirection:-.85,botBranchDepth:2,botBranchWidth:3.3,botLeafSize:2.6};
    const reference=await frame(withPlant),edited=await frame(changed);
    supports[name]=diff(reference,edited);
    if(name==='Granelli'){
     const cold=new Renderer(document.createElement('canvas'));
     try{
      if(!await cold.drawAccumulated(changed,0,300,270,{quality:'final',samples:1}))throw Error('Nuvola incompleta');
      switchedCloud=diff(edited,cold.pixels());
     }finally{cold.dispose();}
    }
   }
   const track=readPreset({state:{...a,motions:{botBranchDirection:{enabled:true,mode:'points',clock:'loop',cycles:1,
    points:[{at:0,offset:0},{at:.5,offset:-.85}]}}}}).state;
   const f0=await frame(track),mid=await frame(track,300,270,Math.PI),end=await frame(track,300,270,2*Math.PI);
   const loop=[diff(f0,mid),diff(f0,end)];
   let image;
   if(capture){
    const w=384,h=368,label=34,board=document.createElement('canvas');
    board.width=w*3;board.height=(h+label)*3;
    const ctx=board.getContext('2d');
    const samples=[
     ['Pianta di partenza',{...s,scale:1.28}],
     ['Rami lunghi e ricadenti',{...s,botBranchDirection:-.67,botBranchBend:-.28,botBranchLength:1.55,botLeafBend:-.7}],
     ['Tre ordini di rami in più',{...s,botBranchDepth:3,botBranchVariation:.63,botBranchWidth:3.2,botFlowerSize:.55,
      botLeaves:.22,botBloom:.12,scale:1.3}],
     ['Foglie larghe e arcuate',{...s,botBloom:0,botBranching:.4,botLeaves:.57,botLeafSize:4,botLeafWidth:2.1,botLeafBend:.45,
      botLeafAzimuth:42,botLeafDirection:-.2,botLeafVariation:.54,botBranchDepth:2,scale:1.38,palette:['#395b36','#719d5d']}],
     ['Corolle grandi e profonde',{...s,botLeaves:.25,botBloom:.13,botFlowerSize:4.8,botFlowerDepth:1.65,botFlowerBend:.4,botFlowerVariation:.42,
      scale:2.2,positionY:-1.12}],
     ['Stelo rivolto verso il basso',{...s,scale:1.12,positionY:2.8,botStemDirection:-.88,botStemAzimuth:42,botStemWidth:3.2,
      botFlowerSize:.9,botBranchLength:.76,botStemLength:.74}],
     ['Crescita da un cubo',{...plain,engine:'solid',baseForm:2,rotateX:22,rotateY:35,scale:.88,palette:s.palette,botAttach:1,botShoots:7,
      botGrowth:1,botBranchGrowth:1,botFlowerGrowth:1,botBloom:.8,botBranchDepth:2,botBranchVariation:.7,botStemLength:.78,botBranchLength:1.2}],
     ['Crescita dai granelli',{...s,grainSource:'cloud',sceneGrains:1,pOpacity:.78,pCount:4000,pOrganic:.65,pSize:1.55,
      pFill:.15,pWarp:.64,pOpening:.6,
      botAttach:1,botShoots:5,botStemLength:.8,botBranchDirection:.45,botBranchVariation:.75,scale:.92}],
     ['Chioma minuta e compatta',{...s,botStemWidth:3,botBranchLength:.4,botStemLength:.68,botLeafSize:.5,botFlowerSize:.23,
      botBranchWidth:2,botBranchDepth:2,scale:1.35,positionY:.3}]
    ];
    for(let i=0;i<samples.length;i++){
     const [caption,state]=samples[i],x=(i%3)*w,y=Math.floor(i/3)*(h+label);
     await frame(state,w,h);
     ctx.drawImage(r.canvas,x,y,w,h);
     ctx.fillStyle='#191b20';ctx.fillRect(x,y+h,w,label);
     ctx.fillStyle='#f0eee9';ctx.font='15px system-ui';ctx.fillText(caption,x+13,y+h+23);
    }
    image=board.toDataURL('image/png').split(',')[1];
   }
   return {differences,supports,seeded,loop,switchedCloud,stem:{up,down,distanceAtRoot},image};
  }finally{r.dispose();}
 },{capture,keys});
 if(capture){
  const directory=new URL('../local/prisma-botanica-126/',import.meta.url);
  await mkdir(directory,{recursive:true});
  await writeFile(new URL('botanica.png',directory),Buffer.from(result.image,'base64'));
 }
 delete result.image;
 console.log(JSON.stringify(result,null,2));
 for(const [key,count] of Object.entries({...result.differences,...result.supports}))assert(count>3,key+' has no visible effect');
 assert(result.seeded[0]>100 && result.seeded[1]===0,'seed stability');
 assert(result.loop[0]>100 && result.loop[1]===0,'animated pose must close');
 assert.equal(result.switchedCloud,0,'cloud inherited the preceding solid support');
 assert(result.stem.up>.1 && result.stem.down<-.1 && result.stem.distanceAtRoot<.0001,'stem must reverse around its fixed root');
}finally{await browser.close();}
