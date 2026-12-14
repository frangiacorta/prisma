import {readdirSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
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
  for(const name of ['./renderer.js','./creative-model.js','./preset-files.js','./scene-pick.js','./particle-forces.js','./control-help.js','./playground-flow.js','./flow-ready.js','./flow-model.js'])imports[name]=name+'?v='+build;
 }
 const body='<!doctype html><script type="importmap">'+JSON.stringify({imports})+'</script>';
 await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
 await page.goto(url);
 page.on('console',m=>{if(m.text().startsWith('{')||m.type()==='error')console.log(m.text().slice(-240));});

 const folder=process.env.PRISMA_CAPTURES;
 if(folder)mkdirSync(folder,{recursive:true});
 await page.exposeFunction('saveVeil',(id,data)=>writeFileSync(folder+'/'+id+'.png',Buffer.from(data.split(',')[1],'base64')));
 const result=await page.evaluate(async ({capture,build})=>{
  const {Renderer}=await import('./renderer.js');
  const {newCreation,normalizeCreation}=await import('./creative-model.js');
  const {presetDocument,readPreset}=await import('./preset-files.js');
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const w=640,h=360,link=gl.linkProgram.bind(gl);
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

  const {planAutoScene,visualSignature}=await import('./playground-flow.js');
  const {liveVariation}=await import('./flow-ready.js');
  const {normalizeFlow}=await import('./flow-model.js');
  const out=[];
  try{
   for(const baseStep of [2,0]){
    const f=normalizeFlow({enabled:true,mood:'organic',seed:417,step:baseStep,variety:1});
    const source=planAutoScene(f,16/9,[],1,null,new Set(),'body');
    const history=[],seen=new Set();
    for(let i=1;i<=80;i++){
     const take=liveVariation(source,{...f,step:i*3},null,{variety:1,recent:history.slice(0,12)});
     const v=visualSignature(take.score,take.state);
     history.unshift(v);
     if(seen.has(v.contour))continue;
     seen.add(v.contour);
     const state={...take.state,background:'#000000',background2:'#000000',bgMode:'solid',finishEnabled:false};
     const first=await frame('live-'+v.contour,state,take.phase);
     const next=await frame('',state,take.phase+.8);
     let n=0,changes=0;
     for(let j=0;j<first.length;j+=4){
      if(Math.max(first[j],first[j+1],first[j+2])>20)n++;
      if(Math.abs(first[j]-next[j])+Math.abs(first[j+1]-next[j+1])+Math.abs(first[j+2]-next[j+2])>16)changes++;
     }
     out.push({contour:v.contour,n,changes});
     if(seen.size===(baseStep?5:4))break;
    }
   }
   return out;
  }finally{r.dispose()}
 },{capture:!!folder,build});
 console.table(result);
 assert.equal(result.length,9);
 assert(result.every(x=>x.n>1000&&x.changes>500));
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
