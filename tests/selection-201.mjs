// Browser round trip. A quiet device-free test on the shipping UI.
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const p=await b.newPage({viewport:{width:1632,height:996},permissions:[]});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.setDefaultTimeout(45000);
 await p.addInitScript(()=>{
  for(const name of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[name]=async()=>{throw Error('capture blocked')};
 });
 await p.goto(process.env.PRISMA_URL||server.url);
 await p.waitForFunction(()=>window.prismaReady);
 const box=await p.locator('#art').boundingBox();
 const x=box.x+box.width*.5,y=box.y+box.height*.5;
 const out=process.env.PRISMA_CAPTURES;
 const capture=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.png'})};
 const panel=p.locator('.scene-selection');
 const group=k=>panel.locator('[data-selection-group="'+k+'"]');
 const picked=async id=>p.locator('[data-picked="'+id+'"]').waitFor({state:'visible',timeout:12000});
 const tap=async()=>{
  const r=await p.locator('#art').boundingBox();
  await p.mouse.click(r.x+r.width*.5,r.y+r.height*.5);
 };
 await p.waitForTimeout(2300);
 await tap();await picked(1);
 await group('Materia').click();
 assert.equal(await panel.locator('[data-param=roughness]').count(),1);
 const reflect=panel.locator('[data-param=roughness]');
 await reflect.fill('0.81');
 await group('Profilo').click();
 await group('Materia').click();
 assert.equal(Number(await reflect.inputValue()),.81);
 await panel.locator('[data-selection-links]').click();
 await p.locator('#parameter-routes').waitFor({state:'visible',timeout:6000});
 await tap();await picked(1);
 await group('Materia').click();
 await reflect.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," param ")][1]').locator('[data-animate-path]').first().click();
 await p.locator('#desk-editor-title').waitFor({state:'visible',timeout:6000});
 await p.keyboard.press('Escape');
 await p.waitForTimeout(140);
 await p.keyboard.press('Escape');
 if(await panel.count())await panel.locator('[data-selection-close]').click();
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+50,y,{steps:5});await p.mouse.up();
 await p.waitForTimeout(350);
 assert.equal(await panel.count(),0);
 await p.locator('#light-tool').click();
 const lamp=p.locator('[data-light-id]').first();
 await lamp.click();
 await picked(13);
 await capture('lamp');
 await panel.locator('[data-path$=".power"]').first().fill('2');
 await group('Posizione').click();
 assert.equal(await panel.locator('input[data-path]').count(),3);
 await p.click('#rotate-tool');
 const file=async name=>{
  const response=await p.request.get(new URL('previews/'+name+'.prisma.json',p.url()).href);
  assert(response.ok(),'missing '+name);
  const preset=await response.json();preset.name=name;
  await p.locator('#project-file').setInputFiles({name:name+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(preset))});
  await p.waitForFunction(n=>document.querySelector('#art-name').textContent===n,name);
  await p.waitForTimeout(400);
  await p.waitForFunction(()=>document.querySelector('#render-error').hidden,null,{timeout:60000});
  await p.waitForTimeout(400);
 };
 async function selectBright(name,ids){
  await file(name);
  let wait=0;
  for(let n=0;n<12;n++){
   const point=await p.evaluate(n=>{
    const a=document.querySelector('#art'),b=a.getBoundingClientRect();
    const c=document.createElement('canvas'),g=c.getContext('2d');c.width=260;c.height=160;
    g.drawImage(a,0,0,260,160);
    const pixels=g.getImageData(0,0,260,160).data;
    const points=[];
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>135)points.push(i/4);
    if(!points.length)return;
    const index=points[Math.floor(points.length*[.5,.4,.6,.35,.55,.72,.26,.18,.84,.42,.49,.5][n])];
    return {x:b.left+(index%260+.5)/260*b.width,y:b.top+(Math.floor(index/260)+.5)/160*b.height};
   },n);
   if(!point&&++wait<32){n--;await p.waitForTimeout(900);continue;}
   if(point)await p.mouse.click(point.x,point.y);
   await p.waitForTimeout(550);
   const id=+(await panel.first().getAttribute('data-picked',{timeout:450}).catch(()=>0));
   console.log(name,n,id);
   const choices=await panel.locator('[data-selection-depth] option').evaluateAll(all=>all.map(x=>+x.value));
   const other=choices.find(i=>ids.includes(i));
   if(other&&!ids.includes(id)){await panel.locator('[data-selection-depth]').selectOption(String(other));await capture(name);return other;}
   if(ids.includes(id)){await capture(name);return id;}
  }
  await capture('fail-'+name);
  throw Error('No matching selection '+name);
 }
 await selectBright('petali-irregolari',[5]);
 await group('Petali').click();await panel.locator('[data-param=botPetalWidth]').waitFor();
 await group('Colore').click();await panel.locator('[data-color=botPetalTintColor]').waitFor();
 await selectBright('filamenti-macro',[3]);
 await selectBright('reticolo-luce-macro',[8]);
 assert(await panel.locator('[data-param=structWeaveNodes]').count());
 assert.equal(await panel.locator('[data-parameter-cluster]').count(),0);
 await group('Granelli').click();await panel.locator('[data-param=pSize]').waitFor();
 await group('Sezioni').click();await panel.locator('[data-param=cut]').waitFor();
 await p.waitForFunction(()=>document.querySelector('.inspector-head>span').textContent==='Selezione');
 assert(!(await p.locator('#desk-section-index').isVisible()));
 await selectBright('campo-fluido-granelli',[2]);
 await panel.locator('[data-selection-local]').click();
 await p.locator('#prisma-spot .spot-hit select').waitFor();
 await p.locator('#prisma-spot footer button').first().click();
 await p.locator('[data-spot=fieldGrainSize]').waitFor();
 assert.deepEqual(errors,[]);
 console.log('Selection, drag, lamps, flowers, filaments, weave, grain region OK');
}finally{await b.close();server?.server.close()}