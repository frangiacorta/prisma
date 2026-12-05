import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const source=['../','../'].map(p=>fileURLToPath(new URL(p,import.meta.url))).find(dir=>existsSync(path.join(dir,'renderer.js')));
const {newCreation,normalizeCreation}=await import(pathToFileURL(path.join(source,'creative-model.js')));
const {mediumSource}=await import(pathToFileURL(path.join(source,'particle-medium.js')));
const fresh={...newCreation(),grainSource:'cloud',sceneGrains:1,pVolumeContinuity:1};
assert.equal(mediumSource(normalizeCreation(fresh)),'grains');
const legacy={...fresh};delete legacy.volumeSourceVersion;
assert.equal(mediumSource(normalizeCreation(legacy)),'legacy');
assert.equal(mediumSource(normalizeCreation({...legacy,pVolumeSource:1})),'body');
assert.equal(mediumSource(normalizeCreation({...legacy,pVolumeSource:2})),'grains');
const out=path.resolve('local/primary-fear-136');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1360,height:840}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const origin='http://localhost:8418/';
 await page.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:path.join(source,file)}).catch(()=>route.fulfill({status:404}));
 });
 await page.goto(origin);await page.waitForFunction(()=>window.prismaReady,null,{timeout:120000});
 await page.locator('[data-tab="material"]:visible').first().click();
 const section=page.locator('details').filter({has:page.locator(':scope > summary',{hasText:'Fumo e volume'})}).last();
 if(!await section.evaluate(el=>el.open))await section.locator(':scope > summary').click();
 const sourceField=section.getByRole('combobox',{name:'Sorgente del volume'});
 await sourceField.selectOption('1');assert.equal(await sourceField.inputValue(),'1');
 const number=section.locator('[data-number="pVolumeContinuity"]');
 await number.fill('72');await number.press('Tab');assert.equal(Number(await number.inputValue()),72);
 for(const key of ['pVolumeDensity','pVolumePorosity','pVolumeGrain','pVolumeTurbulence','pVolumeFilaments','pVolumeScale','pVolumeSmoke']){
  assert.equal(await section.locator('[data-param="'+key+'"]').count(),1,key);
  assert(await section.locator('[data-number="'+key+'"]').isVisible(),key);
 }
 await sourceField.selectOption('2');assert.equal(await sourceField.inputValue(),'2');
 await sourceField.selectOption('0');assert.equal(await sourceField.inputValue(),'0');
 assert.deepEqual(errors,[]);await page.close();

 const proof=await browser.newPage();await proof.route(origin+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(source,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await proof.goto(origin);
 const report=await proof.evaluate(async()=>{
  const [{newCreation,normalizeCreation},{Renderer}]=await Promise.all([import('./creative-model.js'),import('./renderer.js')]);
  const sheet=document.createElement('canvas'),w=360,h=245,label=31;
  sheet.width=3*w;sheet.height=2*(h+label);
  const ctx=sheet.getContext('2d');ctx.fillStyle='#101317';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.font='15px sans-serif';const checks=[];
  for(const [row,name] of ['Cubo','Anello'].entries()){
   const base=newCreation();
   Object.assign(base,row?{loopAmount:1,loopKnot:.1,loopTurns:3,loopRadius:.85,loopTube:.24,rotateX:32,rotateZ:16}:
    {baseForm:2,rotateX:18,rotateY:31,roundness:.11});
   Object.assign(base,{seed:318,scale:.93,palette:['#bcc5d0'],background:'#081016',background2:'#081016',
    pTravel:0,pVortex:0,roughness:.72,sceneGrains:0,grainSource:'body'});
   const r=new Renderer(document.createElement('canvas'));const thumbs=[];
   try{
    for(const [col,amount] of [0,.49,1].entries()){
     const s=normalizeCreation({...base,pVolumeSource:1,pVolumeContinuity:amount,pVolumeDensity:1.55,
      pVolumePorosity:.47,pVolumeGrain:.44,pVolumeScale:1.23,pVolumeSmoke:.21,pVolumeFilaments:.36,
      pVolumeTurbulence:.63,pSignal:0,scattering:.44});
     const opts={preview:false,cooperative:false};
     if(!await r.prepareAsync(s,.63,opts)||!r.draw(s,.63,w,h,opts)||!await r.waitForGpu(opts))throw Error(name+' incomplete');
     ctx.drawImage(r.canvas,col*w,row*(h+label)+label,w,h);
     ctx.fillStyle='#f0f2f4';ctx.fillText(name+' · '+['superficie','49% volume','100% volume'][col],col*w+9,row*(h+label)+21);
     thumbs.push(ctx.getImageData(col*w,row*(h+label)+label,w,h).data);
     if(r.gl.getError()!==r.gl.NO_ERROR)throw Error('WebGL '+name);
    }
   }finally{r.dispose();}
   for(let j=1;j<3;j++){
    const a=thumbs[j-1],b=thumbs[j];let changed=0,visible=0;
    for(let i=0;i<b.length;i+=4){if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>18)changed++;
     if(b[i]+b[i+1]+b[i+2]>110)visible++;}
    checks.push({name,amount:j===1?.49:1,changed:changed/(w*h),visible:visible/(w*h)});
   }
  }
  return {checks,image:sheet.toDataURL('image/webp',.94).split(',')[1]};
 });
 const file=path.join(process.argv.includes('--publish')?path.join(source,'previews'):out,'primary-fear-sorgenti.webp');
 await writeFile(file,Buffer.from(report.image,'base64'));
 for(const result of report.checks){assert(result.changed>.008,JSON.stringify(result));assert(result.visible>.006,JSON.stringify(result));}
 console.log('Editor e sorgenti, superficie e volume',report.checks);
 if(process.argv.includes('--steps')){
  const image=await proof.evaluate(async()=>{
   const [{newCreation,normalizeCreation},{Renderer},recipe]=await Promise.all([
    import('./creative-model.js'),import('./renderer.js'),fetch('previews/primary-fear.prisma.json').then(r=>r.json())]);
   const base=newCreation(),full=normalizeCreation(recipe.state),phase=2*Math.PI*3.23/full.duration;
   const shaped={...full,sceneGrains:0,pVolumeContinuity:0,lights:base.lights,palette:base.palette,structCoreDark:0};
   const cloud={...full,lights:full.lights.filter(l=>!l.pulse?.enabled)};
   const steps=[['Sfera iniziale',base],['Sagoma deformata',shaped],['Materia in controluce',cloud],['Lampi interni',full]];
   const w=265,h=350,sheet=document.createElement('canvas');
   sheet.width=w*steps.length;sheet.height=h+36;
   const ctx=sheet.getContext('2d');ctx.fillStyle='#101317';ctx.fillRect(0,0,sheet.width,sheet.height);
   ctx.font='16px sans-serif';ctx.fillStyle='#f0f2f4';
   const renderer=new Renderer(document.createElement('canvas'));
   try{
    for(const [i,[name,state]] of steps.entries()){
     const options={preview:false,cooperative:false};
     if(!await renderer.prepareAsync(state,phase,options)||!renderer.draw(state,phase,w,h,options)||!await renderer.waitForGpu(options))throw Error(name);
     ctx.drawImage(renderer.canvas,i*w,36,w,h);ctx.fillText(name,i*w+10,23);
    }
   }finally{renderer.dispose();}
   return sheet.toDataURL('image/webp',.94).split(',')[1];
  });
  await writeFile(path.join(path.dirname(file),'primary-fear-passaggi.webp'),Buffer.from(image,'base64'));
 }
}finally{await browser.close();}
