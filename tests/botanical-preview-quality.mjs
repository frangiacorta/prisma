import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const supplied=process.argv.slice(2).find(arg=>!arg.startsWith('--'));
const file=supplied||fileURLToPath(new URL('../previews/crescita-botanica.prisma.json',import.meta.url));
const out=new URL('../local/botanical-preview-quality/',import.meta.url);
const source=JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''));
if(!supplied){
 source.state.botShoots=10;
 source.state.focusBlur=0;
}
const studio=new URL('../',import.meta.url),origin='http://localhost:8378/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route(origin+'**',route=>route.fulfill({
  path:fileURLToPath(new URL(new URL(route.request().url()).pathname.slice(1)||'index.html',studio))
 }).catch(()=>route.fulfill({status:404})));
 await page.route(origin+'__botany',route=>route.fulfill({
  contentType:'text/html',body:'<!doctype html><canvas></canvas>'
 }));
 await page.goto(origin+'__botany');
 const result=await page.evaluate(async doc=>{
  const {Renderer}=await import('/renderer.js');
  const {readPreset}=await import('/preset-files.js');
  const {sampleFrame}=await import('/solid-renderer.js');
  const {animationPhase}=await import('/animation-clock.js');
  const {state,phase}=readPreset(JSON.stringify(doc));
  const at=sampleFrame(state,animationPhase(state,phase)),width=640,height=360;
  const canvas=document.querySelector('canvas'),renderer=new Renderer(canvas);
  const montage=document.createElement('canvas');
  montage.width=width*2;montage.height=height*2+30;
  const ctx=montage.getContext('2d');
  const frames={},stats={};
  try{
   const cases=[
    ['moving',{preview:true,quality:'fast'}],
    ['detailed',{preview:true,quality:'fast',botanicalPreview:false}],
    ['paused',{preview:true,quality:'balanced'}],
    ['export',{quality:'final'}]
   ];
   for(const [name,opts] of cases){
    const start=performance.now();
    const complete=await renderer.drawAccumulated(state,phase,width,height,{
     ...opts,samples:1,cancelled:()=>performance.now()-start>120000
    });
    if(!complete||renderer.gl.getError()!==renderer.gl.NO_ERROR)throw new Error('Fotogramma incompleto: '+name);
    const particles=renderer.kind==='particles'?renderer.impl:renderer.implementations.particles;
    stats[name]={
     stride:particles.surfaceWeb.botanical.stride,
     milliseconds:Math.round(performance.now()-start),
     focusPass:!!renderer.focusPass
    };
    const image=document.createElement('canvas');image.width=width;image.height=height;
    const capture=image.getContext('2d',{willReadFrequently:true});capture.drawImage(canvas,0,0);
    frames[name]={image,pixels:capture.getImageData(0,0,width,height).data};
   }
  }finally{renderer.dispose();}
  const diff=(a,b)=>a.reduce((sum,value,i)=>sum+Math.abs(value-b[i]),0)/a.length;
  const before=frames.moving.pixels,after=frames.paused.pixels;
  const size=120,half=size/2;
  let crop={x:width/2,y:height/2,change:0};
  for(let y=half;y<height-half;y+=20)for(let x=half;x<width-half;x+=20){
   let change=0;
   for(let dy=-half;dy<half;dy+=4)for(let dx=-half;dx<half;dx+=4){
    const offset=((y+dy)*width+x+dx)*4;
    change+=Math.abs(before[offset]-after[offset])+Math.abs(before[offset+1]-after[offset+1])+Math.abs(before[offset+2]-after[offset+2]);
   }
   if(change>crop.change)crop={x,y,change};
  }
  ctx.fillStyle='#14171a';ctx.fillRect(0,0,montage.width,montage.height);
  for(const [column,key,label] of [[0,'moving','Anteprima adattiva in movimento'],[1,'paused','Anteprima a riposo']]){
   const x=column*width;
   ctx.drawImage(frames[key].image,x,0);
   ctx.drawImage(frames[key].image,crop.x-half,crop.y-half,size,size,x+(width-height)/2,height+30,height,height);
   ctx.font='18px system-ui';ctx.fillStyle='#f0f3f5';ctx.fillText(label,x+20,height+21);
  }
  return {
   stats,focusBlur:at.focusBlur,shoots:at.botShoots,
   movingDifference:diff(before,after),
   detailedDifference:diff(frames.detailed.pixels,after),
   exportDifference:diff(frames.export.pixels,after),
   image:montage.toDataURL('image/png').split(',')[1]
  };
 },source);
 assert.equal(result.focusBlur,0);
 assert.equal(result.shoots,10);
 assert.ok(result.stats.moving.stride>1);
 for(const name of ['detailed','paused','export']){
  assert.equal(result.stats[name].stride,1);
  assert.equal(result.stats[name].focusPass,false);
 }
 assert.ok(result.movingDifference>0);
 assert.ok(result.exportDifference<result.movingDifference);
 const {image,...summary}=result;
 await mkdir(out,{recursive:true});
 await writeFile(new URL(supplied?'botanica-dettaglio-preset.png':'botanica-dettaglio.png',out),Buffer.from(image,'base64'));
 console.log(JSON.stringify(summary,null,2));
 if(process.argv.includes('--ui')){
  await page.addInitScript(()=>localStorage.setItem('prisma-preview-quality','fluid'));
  await page.goto(origin+'?engine=particles');
  await page.evaluate(async()=>{
   const {Renderer}=await import('/renderer.js');
   window.botanicalTest={};
   function record(renderer,state,options,key){
    if(state.botShoots!==10)return;
    const particles=renderer.kind==='particles'?renderer.impl:renderer.implementations?.particles;
    const stride=particles?.surfaceWeb?.botanical?.stride;
    if(stride)window.botanicalTest[key]={stride,adaptive:particles.botanicalPreview,options:options.quality};
   }
   const draw=Renderer.prototype.draw,idle=Renderer.prototype.drawAccumulated;
   Renderer.prototype.draw=function (state,phase,width,height,options){
    const done=draw.call(this,state,phase,width,height,options);
    if(done)record(this,state,options,'last');
    return done;
   };
   Renderer.prototype.drawAccumulated=async function (state,phase,width,height,options){
    const done=await idle.call(this,state,phase,width,height,options);
    if(done&&options.preview)record(this,state,options,'idle');
    return done;
   };
  });
  await page.locator('#project-file').setInputFiles({
   name:'botanica.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(source))
  });
  await page.locator('#art-refined').waitFor({state:'visible',timeout:45000});
  assert.deepEqual(await page.evaluate(()=>window.botanicalTest.idle),{stride:1,adaptive:false,options:'balanced'});
  await page.locator('#play').click();
  await page.waitForFunction(()=>window.botanicalTest.last?.stride>1,{},{timeout:20000});
  assert.match(await page.locator('#preview-size').textContent(),/dettaglio adattivo/);
  await page.locator('#play').click();
  await page.locator('#performance-open').click();
  await page.locator('#preview-quality').selectOption('detail');
  await page.getByRole('button',{name:'Chiudi prestazioni'}).click();
  await page.locator('#play').click();
  await page.waitForFunction(()=>window.botanicalTest.last?.stride===1&&!window.botanicalTest.last.adaptive,{},{timeout:20000});
  console.log('Importazione, ripristino in pausa, anteprima Fluida e anteprima Dettagliata verificati nell’interfaccia.');
 }
}finally{await browser.close();}
