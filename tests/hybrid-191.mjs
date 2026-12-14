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
 const tests=['fibre-vive','membrana-viva','tessuto-connesso'];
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
    if(s.pCount===0||s.sceneGrains!==0||s.pLivingBlend!==1)throw Error('Missing layer in '+slug);
    const render=(part,mix,patch={},phase=.8,preview=true)=>frame(part?slug+'-'+part:'',{...s,sceneGrains:mix,...patch},phase,preview);
    const flat={background:'#000000',background2:'#000000',bgMode:'solid',glow:0,pShadow:0,pCaustic:0,finishEnabled:false};
    const q={};
    const {requestPick,finishPick}=await import('./scene-pick.js');
    const {forceToScreen,screenToForce}=await import('./particle-forces.js');
    for(const share of [0,.25,.5,.75,1]){
     const patch={...flat,pLivingBlend:share};
     const free=await render('',0,{...patch,pLiving:0});
     const freeDust=await render('',1,{...patch,pLiving:0});
     const sheet=await render('s'+share,0,patch);
     const mid=await render('m'+share,.5,patch);
     const dust=await render('d'+share,1,patch);
     const row=q[share]={sheet:lit(sheet),mid:lit(mid),dust:lit(dust),surfaceMAE:mae(sheet,free),grainsMAE:mae(dust,freeDust),outside:outside(dust,sheet)};
     if(share===0){
      const ring={...patch,pSprite:2,pSize:8,pCount:1800};
      row.ring=mae(await render('',0,ring),await render('',0,{...ring,pLiving:0}));
     }
     if(share===.5){
      const bind={...patch,pSurfaceBind:1};
      const bound=await render('bound',0,bind);
      row.attached=mae(sheet,bound);
      row.boundOutside=outside(await render('',1,bind),bound);
      await render('',0,bind,2.1);
      row.recovered=mae(bound,await render('',0,bind));
     }
     if(share===1){
      const warm=links;
      const moved=await render('',1,{...patch,fieldShift:.25,fieldTwist:40});
      row.brushPrograms=links-warm;
      row.brush=diff(dust,moved);
      for(const [name,opts] of Object.entries({plain:{},twist:{fieldTwist:40,fieldShift:.25,fieldRadius:1.04},macro:{scale:1.5}})){
       const shot=await render('',1,{...patch,...opts});
       let score=-1,sample=0;
       for(let i=0;i<shot.length;i+=4){
        const x=i/4%w,y=Math.floor(i/(4*w));
        if(x>w*.57&&y>h*.25&&y<h*.75&&bright(shot,i)>score){sample=i;score=bright(shot,i);}
       }
       const x=(sample/4%w+.5)/w,y=1-(Math.floor(sample/(4*w))+.5)/h;
       let hits=[];
       requestPick(gl,x,y,found=>hits=found);
       await render('',1,{...patch,...opts});
       finishPick(gl);
       const hit=hits.find(item=>item.id===2);
       if(!hit){row[name]={failed:true,ids:hits.map(p=>p.id)};continue;}
       const [u,v,z]=hit.world;
       const pos={...s,...patch,...opts,sceneGrains:1};
       const point=forceToScreen({x:u,y:v,z,radius:1},w/h,pos);
       const inverse=screenToForce(point.x,point.y,w/h,z,pos);
       row[name]={projection:Math.hypot((x-point.x)*w,(y-point.y)*h),inverse:Math.hypot(inverse.x-u,inverse.y-v)};
      }
     }
    }
    out[slug]=q;
    console.log(JSON.stringify({slug,...q}));
   }
   return out;
  }finally{r.dispose()}
 },{capture:!!folder,tests,build});
 console.log(JSON.stringify(result));
 for(const [name,q] of Object.entries(result)){
  const free=q[0],both=q[.5],web=q[1];
  for(const key of ['surfaceMAE','grainsMAE','ring'])assert.equal(free[key],0,name+' free '+key);
  for(const row of Object.values(q))assert(row.outside<.03&&row.sheet>100&&row.dust>100,name+' mixed');
  assert(both.attached>.1&&both.boundOutside<.03&&both.recovered<.01,name+' attached');
  assert(web.brush>50&&web.brushPrograms===0,name+' brush');
  for(const key of ['plain','twist','macro']){
   assert(web[key].projection<2&&web[key].inverse<.000001,name+' '+key);
  }
 }
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r))}
