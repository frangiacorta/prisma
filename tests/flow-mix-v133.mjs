import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const studio=['../','../studio/','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const {planFlowMix,FLOW_MIX_STYLES}=await import(new URL('flow-mix-style.js',studio));
for(const mood of ['calm','organic','electric'])for(const seed of [0,417,369141,0xffffffff]){
 const history=[];
 for(let step=0;step<40;step++){
  const f={seed,step,mood,intensity:.67,variety:.8},p=planFlowMix(f,{history});
  assert.deepEqual(p,planFlowMix(f,{history}));
  assert.notEqual(p.id,history.at(-1),mood+' immediate repeat at '+step);
  history.push(p.id);
  if((step+1)%8===0)assert.equal(new Set(history.slice(-8)).size,8);
 }
}
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:980,height:740}});
 const base='http://localhost:8418/',errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(base+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404})):
   route.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#17191c;color:#ddd;font:14px Arial"><canvas></canvas><div id="results"></div></body>'});
 });
 await page.goto(base);
 const results=await page.evaluate(async({ids,capture})=>{
  const {PlaygroundMixer}=await import('/playground-mixer.js');
  const {planFlowMix}=await import('/flow-mix-style.js');
  const canvas=document.querySelector('canvas'),m=new PlaygroundMixer(canvas),g=m.gl,w=160,h=96;
  const planar=(id)=>{
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const ctx=c.getContext('2d'),bg=ctx.createLinearGradient(0,0,w,h);
   bg.addColorStop(0,id?'#060518':'#302634');bg.addColorStop(1,id?'#324d63':'#071e28');
   ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
   for(let j=0;j<21;j++){
    const theta=j*.30;
    ctx.beginPath();
    ctx.ellipse(w*(id?.61:.36)+Math.sin(theta)*15,h*(id?.36:.57)+Math.cos(theta)*18,
     12+Math.sin(j*.6)*5,19+Math.cos(j*.8)*11,(id?-1:1)*j*.068,0,Math.PI*2);
    ctx.strokeStyle=id?'hsl('+Math.floor(169+j*2.7)+' 78% '+Math.floor(24+j*2.7)+'%)':
     'hsl('+Math.floor(337+j*2.5)+' 91% '+Math.floor(22+j*2.8)+'%)';
    ctx.lineWidth=1.6;ctx.stroke();
   }
   ctx.fillStyle='#fffee8';for(let i=0;i<58;i++){const x=((i+36*id)*37)%w,y=((i+15*id)*71)%h;ctx.fillRect(x,y,1,1);}
   return c;
  };
  const A=planar(0),B=planar(1),common={master:1,transition:'fade',direction:0,flow:{enabled:true}};
  const frame=(mix,style,config=common)=>{
   m.draw({...config,mix,flowMixStyle:style},w,h);
   const image=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,image);
   return image;
  };
  const distance=(a,b)=>{let sum=0;for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)sum+=Math.abs(a[i+k]-b[i+k]);return sum/(w*h*3);};
  const maxDifference=(a,b)=>{let n=0;for(let i=0;i<a.length;i++)n=Math.max(n,Math.abs(a[i]-b[i]));return n;};
  const preview=(label)=>{
   const out=document.querySelector('#results');out.style.display='grid';out.style.gridTemplateColumns='repeat(4,1fr)';out.style.gap='8px';
   const card=document.createElement('div'),c=document.createElement('canvas');c.width=w;c.height=h;
   c.style.width='100%';c.getContext('2d').drawImage(canvas,0,0);
   const caption=document.createElement('p');caption.textContent=label;card.append(c,caption);out.append(card);
  };
  m.upload(0,A);m.upload(1,B);
  const endpointA=frame(0),endpointB=frame(1),fade=frame(.5);
  const history=[],seen=new Set(),out=[],midpoints=[];
  const media=['cavity','smoke','fibres','canopy','grains'];
  for(let step=0;step<18&&seen.size<ids.length+media.length;step++){
   const style=planFlowMix({mood:'organic',seed:24793,step,intensity:.84,variety:.88},{history,from:{positionX:-.3,positionY:.2},to:{positionX:.35,positionY:-.3}});
   if(seen.size>=ids.length){style.id='passage';style.medium=media[seen.size-ids.length];}
   const name=style.medium||style.id;
   history.push(style.id);if(seen.has(name))continue;
   seen.add(name);
   const aa=frame(0,style),bb=frame(1,style),nearA=frame(.0005,style),nearB=frame(.9995,style);
   const frames=[.1,.25,.5,.75,.9].map(v=>frame(v,style));
   const mid=frames[2];if(capture){frame(.5,style);preview(style.label);}
   const adjacent=distance(frame(.501,style),frame(.499,style));
   const nearest=midpoints.length?Math.min(...midpoints.map(other=>distance(mid,other))):null;
   midpoints.push(mid);
   m.upload(0,B);m.upload(1,A);
   const reverse=maxDifference(frames[1],frame(.75,{...style,reverse:true}));
   m.upload(0,A);m.upload(1,B);
   const manual=maxDifference(fade,frame(.5,style,{...common,flow:{enabled:false}}));
   out.push({style:name,ends:[maxDifference(aa,endpointA),maxDifference(bb,endpointB)],
    near:[distance(aa,nearA),distance(bb,nearB)],adjacent,reverse,manual,fadeDistance:distance(mid,fade),nearest,glError:g.getError()});
  }
  canvas.style.display='none';m.dispose();return out;
 },{ids:FLOW_MIX_STYLES.map(s=>s.id),capture:process.argv.includes('--capture')});
 assert.equal(results.length,FLOW_MIX_STYLES.length+5);
 for(const r of results){
  assert.deepEqual(r.ends,[0,0],r.style+' endpoint');
  assert(r.near.every(n=>n<1),r.style+' near endpoint '+r.near);
  assert(r.adjacent<2,r.style+' temporal jump '+r.adjacent);
  assert(r.fadeDistance>1,r.style+' looks like a dissolve');
  if(r.nearest!==null)assert(r.nearest>.8,r.style+' duplicates another transition');
  assert.equal(r.reverse,0,r.style+' wrong playback direction');
  assert.equal(r.manual,0,r.style+' leaking into manual');
  assert.equal(r.glError,0,r.style);
 }
 if(process.argv.includes('--capture')){
  await mkdir('local/prisma-flow-133',{recursive:true});
  await page.locator('#results').screenshot({path:'local/prisma-flow-133/transizioni-prova.png'});
 }
 if(process.argv.includes('--scenes')){
  const exposure=await page.evaluate(async()=>{
   const [{PlaygroundMixer},{Renderer},{normalizeCreation},{planFlowMix,FLOW_MIX_STYLES}]=await Promise.all([
    import('/playground-mixer.js'),import('/renderer.js'),import('/creative-model.js'),import('/flow-mix-style.js')
   ]);
   const grid=document.querySelector('#results');grid.replaceChildren();
   Object.assign(grid.style,{display:'grid',gridTemplateColumns:'155px 1fr 1fr 1fr',gap:'4px',padding:'8px',alignItems:'center'});
   for(const name of ['Cobalto / Nube','5%','50%','95%']){const t=document.createElement('span');t.textContent=name;grid.append(t);}
   const w=384,h=216,canvas=document.createElement('canvas'),mixer=new PlaygroundMixer(canvas);
   const looks=[];
   for(const [id,file] of ['cobalto-oro','nube-luce'].entries()){
    const response=await fetch('/previews/'+file+'.prisma.json'),preset=await response.json();
    const state=normalizeCreation({...preset.state,bgMode:'solid',background:'#000000',background2:'#000000'});
    const renderer=new Renderer(document.createElement('canvas'));
    try{
     const ready=await renderer.drawAccumulated(state,preset.phase||0,w,h,{quality:'full',preview:false,samples:1});
     if(!ready||renderer.gl.getError())throw Error('Incomplete render '+file);
     mixer.upload(id,renderer.gl.canvas);looks.push(state);
    }finally{renderer.dispose();}
   }
   const render=(mix,style)=>{
    mixer.draw({mix,master:1,transition:'fade',direction:0,flow:{enabled:true},flowMixStyle:style},w,h);
    const pixels=new Uint8Array(w*h*4);mixer.gl.readPixels(0,0,w,h,mixer.gl.RGBA,mixer.gl.UNSIGNED_BYTE,pixels);
    let black=0,white=0,lit=0;
    for(let i=0;i<pixels.length;i+=4){const r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(Math.max(r,g,b)<3)black++;if(Math.min(r,g,b)>250)white++;if(Math.max(r,g,b)>36)lit++;}
    return {black:black/(w*h),white:white/(w*h),lit:lit/(w*h)};
   };
   const from=render(0),to=render(1),styles=[];
   const style=planFlowMix({mood:'organic',seed:24793,step:2,intensity:.84,variety:.88},{from:looks[0],to:looks[1]});
   for(const {id,label} of FLOW_MIX_STYLES){
    const heading=document.createElement('span');heading.textContent=label;grid.append(heading);
    const frames=[];
    for(const t of [.05,.50,.95]){
     frames.push(render(t,{...style,id}));
     const img=document.createElement('canvas');img.width=w;img.height=h;img.style.width='100%';
     img.getContext('2d').drawImage(canvas,0,0);grid.append(img);
    }
    styles.push({id,frames});
   }
   mixer.dispose();return {from,to,styles};
  });
  assert(exposure.from.lit>.01&&exposure.to.lit>.01,'actual scenes are visible');
  for(const s of exposure.styles)for(const f of s.frames){
   assert(f.lit>Math.min(exposure.from.lit,exposure.to.lit)*.2,s.id+' black frame');
   assert(f.white<Math.max(exposure.from.white,exposure.to.white)+.006,s.id+' white clipping');
  }
  await mkdir('local/prisma-flow-133',{recursive:true});
  await page.locator('#results').screenshot({path:'local/prisma-flow-133/transizioni-due-scene.png',timeout:45000});
  console.log('Real-scene exposure:',JSON.stringify(exposure));
 }
 assert.deepEqual(errors,[]);
 console.table(results.map(r=>({passaggio:r.style,differenzaDissolvenza:r.fadeDistance.toFixed(2),saltoContiguo:r.adjacent.toFixed(2)})));
 console.log('PASS 8 transitions, 5 macro passages, 480 choices, both directions, exact endpoints, continuity and unchanged manual output.');
}finally{await browser.close();}
