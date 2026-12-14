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
 const tests=(process.env.PRISMA_CASES||'petali-irregolari campo-fluido-granelli veli-aureole filamenti-macro volume-denso reticolo-luce-macro').split(' ');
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


    const core={lightBounce:0,finishEnabled:false,background:'#000000',background2:'#000000',bgMode:'solid'};
    const a=await render('base',core);
    const b=await render('return',{...core,lightBounce:1});
    const c=await render('mix',{...core,lightBounce:.48});
    const restored=await render('',core);
    const still=await render('high',{...core,lightBounce:1},.8,false);
    const high={...s,...core,lightBounce:1};
    const options={preview:false,quality:'high',cooperative:false,samples:8};
    if(!await r.drawAccumulated(high,.8,w,h,options)||!await r.waitForGpu(options)||r.canvas.width!==w||r.canvas.height!==h)throw Error('Scale '+slug);
    const accum=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,accum);
    if(lit(accum)<20||gl.getError()||gl.isContextLost())throw Error('Accumulation '+slug);
    if(capture)await window.saveVeil(slug+'-accumulated',r.canvas.toDataURL());
    const q={accum:lit(accum),lit:lit(a),bounce:mae(a,b),partial:mae(a,c),recover:mae(a,restored),export:lit(still)};
    let leak=0;
    for(let i=0;i<a.length;i+=4)if(bright(a,i)===0&&bright(b,i)>0)leak++;
    q.leak=leak;
    if(slug===tests[0]){
     const scene=normalizeCreation({...s,...core,lightBounce:.71});
     if(!scene.motions.lightBounce)throw Error('Missing motion');
     scene.motions.lightBounce.enabled=true;
     scene.motions.lightBounce.amplitude=.4;
     const {sampleFrame}=await import('./renderer.js');
     const levels=[0,1.57,3.14,4.71].map(p=>sampleFrame(scene,p).lightBounce);
     if(Math.max(...levels)-Math.min(...levels)<.1)throw Error(JSON.stringify(levels));
     const snap=readPreset(JSON.stringify(presetDocument({name:'Studio',state:scene,ratio:1.25,phase:0})));
     assertSaved(snap.state.lightBounce);
     function assertSaved(v){if(v!==.71)throw Error('save '+v)}
    }
    console.log(JSON.stringify({slug,...q}));out[slug]=q;
   }
   return out;
  }finally{r.dispose()}
 },{capture:!!folder,tests,build});
 for(const [name,q] of Object.entries(result)){
  const msg=name+JSON.stringify(q);
  assert(q.lit>20&&q.export>20&&q.bounce>q.partial&&q.partial>.0001&&q.recover<.01&&q.leak===0,msg);
 }
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
