import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {newCreation,normalizeCreation,varyCreation,motionPreset} from '../creative-model.js';
import {GROUPS} from '../model.js';
import {FINISH_DEFAULTS} from '../finishing.js';
import {presetDocument,readPreset} from '../preset-files.js';
const folder='reports/random-optics';await mkdir(folder,{recursive:true});
const report={passed:false,checks:[],errors:[]};
for(const engine of ['solid','particles']){
 const s=normalizeCreation({...newCreation(),engine});
 for(const scope of [...Object.keys(GROUPS),'sceneMotion','all'])for(let seed=1;seed<=12;seed++){
  const a=varyCreation(s,seed,.5,scope);assert.equal(a.engine,engine);assert.equal(a.pLiving,s.pLiving);
  assert.deepEqual(a,varyCreation(s,seed,.5,scope));
  for(const [g,keys]of Object.entries(GROUPS))if(scope!=='all'&&scope!==g&&!(scope==='sceneMotion'&&['motion','light'].includes(g)))for(const k of keys)assert.deepEqual(a[k],s[k],scope+' leaked '+k);
 }
 const locks=Object.fromEntries(Object.keys(GROUPS).map(k=>[k,true]));assert.deepEqual(varyCreation(s,2,.5,'all',locks),s);
 assert.deepEqual(varyCreation(s,2,0),s);assert.notDeepEqual(varyCreation(s,21,.5,'shape'),varyCreation(s,22,.5,'shape'));
 const custom={...s,finishGlyphSet:4,finishGlyphChars:' .AB@',finishGlass:true,finishWarp:true};const restored=readPreset(JSON.stringify(presetDocument({state:custom,name:'Test',ratio:16/9,phase:0}))).state;
 for(const k of Object.keys(FINISH_DEFAULTS))assert.deepEqual(restored[k],custom[k],k);
 for(const key of ['turn','float','pulse']){const m=motionPreset(structuredClone(s),key);assert.ok(Object.values(m.motions).some(t=>t.enabled),key);assert.equal(m.engine,engine);}
}
report.checks.push('12 seeds × all scopes × both engines: deterministic, bounded scope, locks, zero amount, distinct shapes; preset roundtrip; basic motion');
if(process.argv.includes('--cpu')){console.log(report.checks);process.exit();}
const built=process.argv.includes('--built'),service=await startCreativeServer(0,built?{studioRoot:path.resolve('local/prisma-online')}:{});let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>report.errors.push(e.message));await page.goto(service.url+'moodboard/');
 report.gpu=await page.evaluate(async base=>{
  const {FINISH_DEFAULTS,GlyphPass,DetailPass,OpticalPass}=await import(base+'finishing.js');
  const c=document.createElement('canvas');c.width=c.height=432;document.body.replaceChildren(c);const g=c.getContext('webgl2',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true}),n=c.width;
  const glyph=new GlyphPass(g),detail=new DetailPass(g),optical=new OpticalPass(g),images=[],changes={};
  const ok=(v,m)=>{if(!v)throw Error(m)},diff=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length;
  const read=()=>{const p=new Uint8Array(n*n*4);g.readPixels(0,0,n,n,g.RGBA,g.UNSIGNED_BYTE,p);return p;};
  function source(alpha=false){g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,n,n);g.disable(g.SCISSOR_TEST);g.colorMask(true,true,true,true);g.clearColor(0,0,0,alpha?0:1);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.SCISSOR_TEST);for(let y=0;y<12;y++)for(let x=0;x<12;x++){g.scissor(24+x*32,24+y*32,30,30);g.clearColor(x/12,y/12,1-x/24,alpha?.7:1);g.clear(g.COLOR_BUFFER_BIT);}g.disable(g.SCISSOR_TEST);}
  function draw(type,over={},phase=1.7,alpha=false){source(alpha);const s={...FINISH_DEFAULTS,finishGlitchDuty:.95,finishGlitchCoverage:.9,finishGlyphCell:70,finishGlyphRandom:.8,finishGlyphGlow:0,finishGlassMotion:.6,...over};if(type==='glyph')glyph.draw(s,n,n,phase);else if(type==='glitch')detail.draw(s,n,n,phase,1);else optical.draw(s,n,n,phase,type==='glass'?1:0);ok(!g.getError(),'GL error '+type);return read();}
  source();const original=read();
  const variants={glyph:{finishGlyphFont:1,finishGlyphSet:2,finishGlyphFontRandom:1,finishGlyphRandom:.1,finishGlyphSizeRandom:.8,finishGlyphRotation:100,finishGlyphJitter:.8,finishGlyphSeed:900},glitch:{finishGlitchShape:1,finishGlitchBand:120,finishGlitchSizeRandom:1,finishGlitchRhythm:1,finishGlitchScatter:1,finishGlitchRenew:1,finishGlitchAngle:40},warp:{finishWarpAmount:90,finishWarpScale:4,finishWarpLayers:6,finishWarpDecay:.2,finishWarpImage:.9,finishWarpMotion:1,finishWarpCycles:3,finishWarpSeed:90},glass:{finishGlassAmount:60,finishGlassSize:130,finishGlassAngle:30,finishGlassRipple:.9,finishGlassBlur:8,finishGlassDispersion:10,finishGlassShine:.9,finishGlassMotion:1,finishGlassCycles:3,finishGlassShape:1}};
  for(const [type,vars]of Object.entries(variants)){
   const initial=draw(type);ok(diff(original,initial)>.1,type+' inert');changes[type]={};images.push({name:type,data:c.toDataURL()});
   for(const [k,v]of Object.entries(vars)){changes[type][k]=diff(initial,draw(type,{[k]:v}));ok(changes[type][k]>.001,k+' inert');}
   const key='finish'+type[0].toUpperCase()+type.slice(1)+'Mix';ok(diff(original,draw(type,{[key]:0}))===0,type+' mix0');
   const anim=type==='glyph'?{finishGlyphVariation:.9,finishGlyphRhythm:.8}:{};
   ok(diff(draw(type,anim,0),draw(type,anim,Math.PI*2))===0,type+' loop');ok(diff(draw(type,anim,.2),draw(type,anim,.8))>.001,type+' animation');
   const mask={finishRegionsEnabled:true,finishRegions:[{x:25,y:25,w:50,h:50}]},masked=draw(type,mask);let outside=0;for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(x<108||x>=324||y<108||y>=324)for(let k=0;k<4;k++)outside+=Math.abs(original[(y*n+x)*4+k]-masked[(y*n+x)*4+k]);ok(outside===0,type+' mask leak');
   const alpha=draw(type,{...mask,bgMode:'transparent'},0,true);ok(alpha[3]===0,type+' transparent corner');
  }
  ok(diff(draw('glitch',{finishGlitchAnimate:false,finishGlitchRenew:1},0),draw('glitch',{finishGlitchAnimate:false,finishGlitchRenew:1},1))===0,'static glitch changes');
  const block=draw('glitch',{finishGlitchShape:1});ok(diff(block,draw('glitch',{finishGlitchShape:1,finishGlitchWidth:30}))>.01,'block width inert');
  const char=draw('glyph',{finishGlyphSet:4,finishGlyphChars:' .AB@'});ok(diff(char,draw('glyph',{finishGlyphSet:4,finishGlyphChars:' .OX#'}))>.01,'custom glyphs inert');
  glyph.dispose();detail.dispose();optical.dispose();g.getExtension('WEBGL_lose_context')?.loseContext();return {changes,images};
 },service.url);
 for(const im of report.gpu.images)await writeFile(folder+'/'+im.name+'.png',Buffer.from(im.data.split(',')[1],'base64'));delete report.gpu.images;
 report.checks.push('GPU: each new control affects pixels; masks, alpha, mix zero, deterministic loops, custom atlas and static glitch');
 if(!process.argv.includes('--gpu-only')){
  await page.goto(service.url+'?engine=solid');await page.waitForFunction(()=>window.prismaReady,{},{timeout:120000});
  const openSections=async()=>{
   const menu=page.locator('#controls .control-display-menu');
   if(!await menu.evaluate(el=>el.open))await menu.locator('summary').click();
   await page.locator('#sections-open').click();
   if(await menu.evaluate(el=>el.open))await menu.locator('summary').click();
  };
  await page.locator('#nav-motion').click();await openSections();
  for(const [preset,tracks] of [['turn',['rotateY']],['float',['positionX','positionY']],['pulse',['scale']]]){
   await page.locator('[data-motion-preset='+preset+']').click();
   for(const key of tracks)await page.locator('#animation-list [data-animate-path="motions.'+key+'"]').waitFor({state:'attached'});
  }
  assert.equal(await page.locator('[data-motion-preset=turn]').count(),1);await page.screenshot({path:folder+'/motion-panel.png'});
  await page.locator('#nav-scene').click();await openSections();assert.equal(await page.locator('[data-param=exposure]').count(),1);assert.equal(await page.locator('[data-check=finishGlitch]').count(),0);
  await page.locator('#nav-photo').click();await openSections();assert.equal(await page.locator('[data-param=exposure]').count(),0);
  for(const style of [1,2,0]){await page.locator('[data-glyph-style="'+style+'"]').click();assert.equal(await page.locator('[data-finish-select=finishGlyphFont]').count(),style===0?1:0);}
  await page.locator('[data-finish-handle=mosaic]').press('End');assert.equal(await page.locator('[data-finish-row]').last().getAttribute('data-finish-row'),'mosaic');await page.locator('[data-finish-handle=mosaic]').press('Home');
  for(const [id,key] of [['warp','finishWarp'],['glass','finishGlass']]){await page.locator('[data-finish-open='+id+']').click();await page.locator('[data-check='+key+']').check();}await openSections();
  await page.locator('[data-finish-select=finishGlyphSet]').selectOption('4');await page.locator('#glyph-characters').fill(' .ABC#');await page.locator('#glyph-characters').blur();await page.locator('[data-finish-select=finishGlyphFont]').selectOption('1');
  await page.locator('.workspace-action-menu:has(#workspace-variants) > summary').click();await page.locator('#random-settings').click();
  assert.equal(await page.locator('#random-scope option[value=sceneMotion]').count(),1);await page.locator('#random-scope').selectOption('sceneMotion');await page.locator('#random-apply').click();
  assert.equal(await page.locator('[data-finish-select=finishGlyphFont]').inputValue(),'1');assert.equal(await page.locator('#glyph-characters').inputValue(),' .ABC#');
  await page.locator('#export-open').click();await page.locator('[data-export=wallpaper]').click();const pending=page.waitForEvent('download');await page.locator('#download').click();const dl=await pending,file=path.resolve(folder,'wallpaper.html');await dl.saveAs(file);await page.locator('#export-close').click();
  const wall=await browser.newPage({viewport:{width:480,height:270}});wall.on('pageerror',e=>report.errors.push(e.message));await wall.goto(pathToFileURL(file).href);await wall.waitForFunction(()=>document.querySelector('canvas')?.width>1&&document.querySelector('canvas+div')?.hidden,{},{timeout:120000});await wall.screenshot({path:folder+'/wallpaper.png'});await wall.close();
  await page.waitForFunction(()=>document.querySelector('#render-error').hidden,{},{timeout:120000});
  report.checks.push('Desktop UI: base motions, scene tone, filter ordering, editable glyphs, scoped randomization, offline wallpaper and preview');
  if(!process.argv.includes('--desktop')){
   await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:folder+'/mobile.png'});
   report.checks.push('390px viewport has no horizontal overflow');
  }

 }
 assert.equal(report.errors.length,0);report.passed=true;
}finally{await browser?.close();await new Promise(r=>service.server.close(r));await writeFile(folder+'/'+(built?'built':'local')+'.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
