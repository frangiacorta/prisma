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
 const url=new URL('material-test',root).href;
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
 page.on('console',m=>{if(m.text().startsWith('{')||m.type()==='error')console.log(m.text().slice(-240));});

 const folder=process.env.PRISMA_CAPTURES;
 if(folder)mkdirSync(folder,{recursive:true});
 await page.exposeFunction('saveVeil',(id,data)=>writeFileSync(folder+'/'+id+'.png',Buffer.from(data.split(',')[1],'base64')));
 const tests=(process.env.PRISMA_CASES||'crescita-botanica petali-arrotondati petali-appuntiti petali-irregolari veli-aureole aureola-a-strati lamelle-a-ventaglio fibre-setose fibre-traslucide impulsi-sottili pellicola-viva volume-denso ricircolo-luminoso studio-film-01 studio-film-02 primary-fear-traversata').split(' ');
 const result=await page.evaluate(async ({capture,tests,build})=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const {presetDocument,readPreset}=await import('./preset-files.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const w=400,h=320,link=gl.linkProgram.bind(gl);
  let links=0;gl.linkProgram=(...a)=>{links++;return link(...a);};
  async function frame(id,patch={},phase=.8,preview=true,base={}){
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
  function mae(a,b){
   let sum=0;
   for(let i=0;i<a.length;i+=4)sum+=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
   return sum/(a.length/4);
  }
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
  const out={};
  try{
   for(const slug of tests){
    const res=await fetch('./previews/'+slug+'.prisma.json'+(build?'?v='+build:''));
    const {state:s}=readPreset(await res.text());
    const render=(part,patch={},phase=.8,preview=true)=>frame(part?slug+'-'+part:'',{...s,...patch},phase,preview);
    const q={};
    const {controlCondition,conditionActivation}=await import('./control-help.js');
    const on={...s,sceneGrains:1};
    q.conditions=['pCount','pSize','pSizeVar','pColorScatter','pLumaVar'].map(k=>controlCondition(on,k)).filter(Boolean);
    const zero={...on,pCount:0};
    q.activation=conditionActivation(zero,'sceneGrains')?.pCount;
    const plant=s.botGrowth||s.botFlowerGrowth;
    const trail=s.engine==='particles'&&s.pTrailCount>0&&!s.pLiving&&!s.pVolumeContinuity&&!plant;
    const light=plant&&s.botGrowth?{botGrowth:1,botBranchGrowth:1,botLeafGrowth:1,botFlowerGrowth:1,motions:{}}:{};

    const image=await render('open');
    const sheet=await render('sheet',{sceneGrains:0});
    const dust=await render('dust',{sceneGrains:1});
    Object.assign(q,{initial:lit(image),sheet:lit(sheet),dust:lit(dust),change:mae(dust,sheet)});
    for(const [key,value] of Object.entries({pCount:46000,pSize:4.5,pSizeVar:.05,pColorScatter:.95,pLumaVar:1,fieldShift:.35})){
     const compare=await render(key==='pCount'?'more':'',{sceneGrains:1,[key]:value});
     q[key]=+mae(dust,compare).toFixed(4);
    }
    const mid=await render('mix',{sceneGrains:.5});
    q.steps=[mae(sheet,mid),mae(mid,dust)];
    if(!s.pVolumeContinuity){
     q.zero=mae(sheet,await render('',{sceneGrains:1,pCount:0}));
    }
    const {requestPick,finishPick}=await import('./scene-pick.js');
    const patch={...on,...light,fieldShift:.14,fieldRadius:1.04,fieldTwist:18,glow:0,finishEnabled:false,
     background:'#000000',background2:'#000000',bgMode:'solid',...(trail?{pTrailFork:.65,pSize:2.8}:{})};
    const shot=await render('twist',patch,1.52);
    let sample=0;
    for(let i=0;i<shot.length;i+=4)if(bright(shot,i)>bright(shot,sample))sample=i;
    const x=(sample/4%w+.5)/w,y=1-(Math.floor(sample/(4*w))+.5)/h;
    let hits=[];
    requestPick(gl,x,y,found=>hits=found);
    await render('',patch,1.52);
    finishPick(gl);
    q.pick=hits.map(hit=>[hit.id,hit.distance,...hit.world]);
    q.id=plant?[4,5,6]:trail?[12]:s.pVolumeContinuity?[10]:[1];
    if(['petali-appuntiti','impulsi-sottili','volume-denso','veli-aureole'].includes(slug)){
     const full=await render('export',patch,1.52,false);
     const flat=await render('',{...patch,sceneGrains:0},1.52,false);
     q.export=mae(full,flat);
    }
    q.recover=mae(image,await render(''));
    out[slug]=q;
    console.log(JSON.stringify({slug,...q}));
   }
   return out;
  }finally{r.dispose()}
 },{capture:!!folder,tests,build});
 console.log(JSON.stringify(result));
 for(const [name,q] of Object.entries(result)){
  const fail=k=>name+' '+k+' '+JSON.stringify(q);
  for(const key of ['pCount','pSize','pSizeVar','pColorScatter','pLumaVar','fieldShift','change']){
   assert(q[key]>.001,fail(key));
  }
  assert(q.recover<.01&&q.steps.every(x=>x>.001),fail('return'));
  assert(q.conditions.length===0&&q.activation>0,fail('help'));
  if(q.zero!=null)assert(q.zero<.01,fail('zero'));
  assert(q.pick.some(([id,d])=>q.id.includes(id)&&d<=Math.sqrt(8)),fail('pick'));
  if(q.export!=null)assert(q.export>.01,fail('export'));
 }
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
