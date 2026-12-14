import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu-shader-disk-cache','--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 const root=new URL(process.env.PRISMA_URL||server.url);
 const url=new URL('veil-test',root).href;
 // Pages may still serve an old, unversioned module during a rollout.
 // Pin both entry modules to the same build as the app and its imports.
 const release=new URL('../release.json',import.meta.url);
 const build=root.searchParams.get('build')||(!process.env.PRISMA_URL&&existsSync(release)?JSON.parse(readFileSync(release,'utf8')).hash:null);
 const imports={};
 if(build){
  assert.match(build,/^[a-f0-9]{12}$/);
  for(const name of ['./renderer.js','./creative-model.js','./preset-files.js','./scene-pick.js','./particle-forces.js','./control-help.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.text().slice(-240));});

 const folder=process.env.PRISMA_CAPTURES;
 if(folder)mkdirSync(folder,{recursive:true});
 await page.exposeFunction('saveVeil',(id,data)=>writeFileSync(folder+'/'+id+'.png',Buffer.from(data.split(',')[1],'base64')));
 const result=await page.evaluate(async capture=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const {presetDocument,readPreset}=await import('./preset-files.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const state=normalizeCreation({...newCreation(),grainSource:'body',seed:397,veilAmount:1,pVeilStyle:.7,pVeilCoreDark:.48,
    pVeilTwist:.73,pVeilAsymmetry:.7,pVeilLayers:5,pVeilSpread:.87,pVeilOpacity:.45,pVeilEdge:.64,pVeilMemory:0,
    pCount:85000,pOpacity:.78,pSize:2.1,pLargeCount:0,volume:.7,scale:1.55,rotateX:28,rotateY:18,rotateZ:0,
    palette:['#3b5cac','#57a7c7','#faecd9','#e6874f'],iridescence:.44,roughness:.36,background:'#000000',background2:'#000000',
    duration:6,keepMotionSpeed:false,sceneGrains:0});
  const w=560,h=448,link=gl.linkProgram.bind(gl);
  let links=0;gl.linkProgram=(...a)=>{links++;return link(...a);};
  async function frame(id,patch={},phase=.8,preview=true,base=state){
   const s={...base,...patch},opt={preview,quality:preview?'fast':'high',cooperative:false};
   if(!await r.prepareAsync(s,phase,opt)||!(preview?r.draw(s,phase,w,h,opt):await r.drawTiled(s,phase,w,h,opt))||!await r.waitForGpu(opt))throw Error('Missing '+id);
   const img=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,img);
   if(gl.isContextLost()||gl.getError())throw Error('GPU error on '+id);
   if(capture&&id)await window.saveVeil(id,r.canvas.toDataURL());
   return img;
  }
  const bright=(a,i)=>Math.max(a[i],a[i+1],a[i+2]);
  const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n};
  const lit=a=>{let n=0;for(let i=0;i<a.length;i+=4)if(bright(a,i)>12)n++;return n};
  function outside(a,b){
   let misses=0;
   for(let i=0;i<a.length;i+=4)if(bright(a,i)>12){
    let hit=false;
    for(let y=-3;y<=3&&!hit;y++)for(let x=-3;x<=3;x++)if(bright(b,i+4*(w*y+x))>3){hit=true;break;}
    if(!hit)misses++;
   }
   return misses/Math.max(1,lit(a));
  }
  try{
   const grains={sceneGrains:1},a=await frame('surface'),start=links,b=await frame('mix',{sceneGrains:.5}),c=await frame('grains',grains);
   const q={surface:lit(a),mix:lit(b),grains:lit(c),half:diff(a,b),last:diff(b,c),outside:outside(c,a),
    count:diff(c,await frame('few',{...grains,pCount:9300})),size:diff(c,await frame('big',{...grains,pSize:5})),
    alpha:lit(await frame('off',{...grains,pOpacity:0})),links:links-start};
   q.noGrains=diff(a,await frame('',{...grains,pCount:0}));
   q.again=diff(c,await frame('',grains));
   const moving=await frame('moving',grains,2);
   q.moved=diff(c,moving);q.drift=outside(moving,await frame('movedSurface',{},2));
   const track={...state,sceneGrains:.5,motions:{...state.motions,sceneGrains:{...state.motions.sceneGrains,enabled:true,mode:'wave',phase:270,amplitude:.5,cycles:1,direction:1,curve:'sine'}}};
   const saved=readPreset(JSON.stringify(presetDocument({state:track,name:'Veli',ratio:w/h,phase:0}))).state;
   q.loop=diff(await frame('',{},0,true,saved),await frame('',{},Math.PI*2,true,saved));
   q.middle=diff(await frame('',{},Math.PI,true,saved),await frame('',grains,Math.PI));
   const high=await frame('export',grains,.8,false);
   q.export=lit(high);q.exportOutside=outside(high,await frame('',{},.8,false));
   const variants={
    holes:{hole:.29,cut:.18,cutX:.46,cutY:.08,structRadial:.8,structPetalCount:9,structPetalWidth:.48},
    warped:{baseForm:2,bendX:.22,twist:1.9,waves:.12,deform:.19,shellBend:.35,shellRoll:.7},
    brush:{fieldX:.46,fieldY:-.12,fieldZ:.03,fieldRadius:.91,fieldSoftness:.56,fieldAngle:59,fieldTilt:-12,fieldShift:.61,fieldTwist:39},
    pull:{forcePoints:[{enabled:true,id:1,x:.82,y:-.39,z:.02,radius:1,strength:1.9,swirl:.19}]},
    shadow:{pShadow:.8,pShadowHeight:-1.3,pSelfShadow:.64},
    cloud:{engine:'particles',grainSource:'cloud',pVeilStyle:1.24,pVeilMemory:.15,grainDispersal:.78},
    hybrid:{veilAmount:.64,pVeilStyle:1.13}
   };
   q.forms={};
   for(const [name,patch] of Object.entries(variants)){
    const sheet=await frame(name+'-surface',patch);
    const dust=await frame(name,{...patch,...grains});
    q.forms[name]={sheet:diff(a,sheet),dust:diff(c,dust),lit:lit(dust),outside:outside(dust,sheet)};
   }
   const {requestPick,finishPick}=await import('./scene-pick.js');
   const {forceToScreen,screenToForce}=await import('./particle-forces.js');
   const {controlCondition,conditionActivation}=await import('./control-help.js');
   const empty={...state,pCount:0};
   q.suggested=conditionActivation(empty,'sceneGrains',controlCondition(empty,'sceneGrains'))?.pCount;
   q.pick={};
   for(const [name,patch] of Object.entries({sheet:{},hybrid:{veilAmount:.64},dust:grains,inside:{pVolumeDolly:.15},cloud:variants.cloud})){
    const shot=await frame('',patch);
    let sample=0;
    for(let i=0;i<shot.length;i+=4){
     const x=i/4%w,y=Math.floor(i/(4*w));
     if(x>w*.58&&y>h*.25&&y<h*.75&&bright(shot,i)>bright(shot,sample))sample=i;
    }
    const x=(sample/4%w+.5)/w,y=1-(Math.floor(sample/(4*w))+.5)/h;
    let hits=[];
    requestPick(gl,x,y,found=>hits=found);
    await frame('',patch);
    finishPick(gl);
    const id=name==='dust'?2:11;
    const hit=hits.find(item=>item.id===id);if(!hit)throw Error('Pick '+name+' '+JSON.stringify(hits));
    const [u,v,z]=hit.world;
    const point=forceToScreen({x:u,y:v,z,radius:1},w/h,{...state,...patch});
    const inverse=screenToForce(point.x,point.y,w/h,z,{...state,...patch});
    q.pick[name]={projection:Math.hypot((x-point.x)*w,(y-point.y)*h),inverse:Math.hypot(inverse.x-u,inverse.y-v)};
   }
   q.large=lit(await frame('macro',{...grains,pCount:100,pSize:155,pSizeVar:0,pSprite:1}));
   q.driftMotion=diff(c,await frame('drift',{...grains,grainDispersal:1}));
   q.color=diff(c,await frame('color',{...grains,pColorScatter:.95,pColorMode:1}));
   q.sprite=diff(c,await frame('rings',{...grains,pSprite:2}));
   q.freeze=diff(await frame('',{...grains,grainMotion:false,grainDispersal:1,grainMotionPhase:.2}),
     await frame('',{...grains,grainMotion:true,grainDispersal:1,grainMotionOffset:.2-.8/(2*Math.PI)}));
   return q;
  }finally{r.dispose()}
 },!!folder);
 console.log(JSON.stringify(result));
 assert(result.surface>4000&&result.grains>1500&&result.half>2500&&result.last>2500);
 assert(result.count>1500&&result.size>1500&&result.alpha===0);
 assert(result.outside<.06&&result.drift<.06&&result.moved>1500&&result.exportOutside<.06&&result.export>1500);
 for(const [name,item] of Object.entries(result.forms)){
  assert(item.sheet>100&&item.dust>100&&item.lit>500,name);
  if(name!=='shadow')assert(item.outside<.08,name);
 }
 assert(result.large>4000&&result.driftMotion>1000&&result.color>1000&&result.sprite>1000);
 assert(result.suggested>0);
 for(const [key,p] of Object.entries(result.pick))assert(p.projection<(key==='dust'?3:1)&&p.inverse<1e-6,key);
 assert.equal(result.freeze,0);
 for(const key of ['noGrains','again','links','loop','middle'])assert.equal(result[key],0,key);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
