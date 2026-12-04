import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const target=process.argv.find(arg=>arg.startsWith('--url='))?.slice(6);
const studio=['../','../studio/','../'].map(path=>new URL(path,import.meta.url)).find(path=>existsSync(new URL('renderer.js',path)));
const base=target||'http://localhost:8415/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const checks=[],errors=[];

async function expose(range){
 await range.evaluate(el=>{
  for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
  el.scrollIntoView({block:'center'});
 });
 assert(await range.isVisible());
}

async function checkFill(page,range,label){
 const screenshot=(await range.screenshot()).toString('base64');
 const actual=await range.evaluate(input=>(input.valueAsNumber-Number(input.min))/(Number(input.max)-Number(input.min)));
 const crossfader=await range.evaluate(input=>!!input.closest('.pg-crossfader'));
 const bipolar=await range.evaluate(input=>input.hasAttribute('data-bipolar'));
 const {fill,colors}=await page.evaluate(async({payload,crossfader,bipolar})=>{
  const img=new Image();img.src=`data:image/png;base64,${payload}`;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
  const rgba=ctx.getImageData(0,0,img.width,img.height).data;
  // Measure the track in its centre row, where the native fill meets the thumb.
  const y=Math.floor(img.height/2),colors=new Set(),thumb=[];let end=-1;
  for(let x=0;x<img.width;x++){
   const [r,g,b]=rgba.subarray((y*img.width+x)*4,(y*img.width+x)*4+3);
   colors.add(`${r},${g},${b}`);
   if(g>110&&g-r>10&&g-b>6)end=x;
   if(crossfader&&Math.min(r,g,b)>185&&Math.max(r,g,b)-Math.min(r,g,b)<25)thumb.push(x);
  }
  // The mix control has a permanent A/B gradient. Its light-coloured cap
  // indicates its value, so measure the centre of its two visible edges.
  if(crossfader){
   if(thumb.length<2)throw Error('Contorno del cursore Mix assente');
   const first=thumb[0],last=thumb.at(-1),travel=img.width-(last-first+1);
   return {fill:first/travel,colors:[...colors]};
  }
  if(bipolar){
   // Above the track the green pixels belong only to the 12px thumb. The
   // active track between the thumb and zero may extend in either direction.
   const cap=[],row=Math.max(0,y-4);
   for(let x=0;x<img.width;x++){
    const [r,g,b]=rgba.subarray((row*img.width+x)*4,(row*img.width+x)*4+3);
    if(g>110&&g-r>10&&g-b>6)cap.push(x);
   }
   if(cap.length<2)throw Error('Cursore con segno assente');
   const centre=img.width/2,pointer=(cap[0]+cap.at(-1)+1)/2;
   for(let x=8;x<img.width-8;x+=3){
    if(Math.abs(x-centre)<3||Math.abs(x-pointer)<8)continue;
    const [r,g,b]=rgba.subarray((y*img.width+x)*4,(y*img.width+x)*4+3);
    const active=g>110&&g-r>10&&g-b>6;
    if(active!==(x>Math.min(centre,pointer)&&x<Math.max(centre,pointer)))throw Error('Riempimento errato fra lo zero e il cursore a '+x+' pixel');
   }
   return {fill:(pointer-6)/(img.width-12),colors:[...colors]};
  }
  return {fill:(end+1)/img.width,colors:[...colors]};
 },{payload:screenshot,crossfader,bipolar});
 assert(Math.abs(fill-actual)<=.1,`${label}: posizione letta dai pixel ${fill.toFixed(2)}, valore ${actual.toFixed(2)}, pixel ${colors.slice(0,15).join(' / ')}`);
 checks.push({label,actual:+actual.toFixed(2),fill:+fill.toFixed(2)});
 return actual;
}

async function dragAcross(page,range,label){
 await expose(range);
 const box=await range.boundingBox(),y=box.y+box.height/2;
 await page.mouse.click(box.x+box.width*.25,y);
 const first=await checkFill(page,range,`${label} · sinistra`);
 assert(first>.14&&first<.35,`${label}: click fuori posizione`);
 const from=box.x+box.width*.25,to=box.x+box.width*.8;
 await page.mouse.move(from,y);await page.mouse.down();await page.mouse.move(to,y,{steps:6});
 await page.mouse.up();
 const last=await checkFill(page,range,`${label} · destra`);
 assert(last>.7&&last<.88,`${label}: trascinamento fuori posizione`);
}

async function setNumber(page,range,number,label,fraction){
 const value=await number.evaluate((input,t)=>{
  const min=Number(input.min),max=Number(input.max),step=Number(input.step);
  return String(Number((step>0?min+Math.round((max-min)*t/step)*step:min+(max-min)*t).toFixed(6)));
 },fraction);
 await number.fill(value);
 await number.press('Enter');
 const actual=await checkFill(page,range,label);
 assert(actual>.34&&actual<.7,`${label}: digitazione fuori posizione`);
}

async function checkFocusScale(page,range,number,label){
 await expose(range);
 assert.equal(await range.getAttribute('aria-valuemin'),'-3');
 assert.equal(await range.getAttribute('aria-valuemax'),'4.7');
 for(const [text,position] of [['-1.5',.25],['0',.5],['2.35',.75]]){
  await number.fill(text);await number.press('Enter');
  assert.equal(await range.getAttribute('aria-valuenow'),text);
  assert(Math.abs(await checkFill(page,range,label+' · '+text+' u')-position)<.001);
 }
 await number.fill('0');await number.press('Enter');
 await range.focus();await range.press('ArrowLeft');assert.equal(await number.inputValue(),'-0.01');
 await range.press('ArrowRight');assert.equal(await number.inputValue(),'0');
 await range.press('ArrowRight');assert.equal(await number.inputValue(),'0.01');
 await range.press('Home');assert.equal(await number.inputValue(),'-3');
 await range.press('End');assert.equal(await number.inputValue(),'4.7');
 await number.fill('0');await number.press('Enter');
 await number.press('ArrowDown');await number.press('Enter');assert.equal(await range.getAttribute('aria-valuenow'),'-0.01');
}

try{
 for(const [name,mix,width] of [['Superficie',0,1440],['Granelli',1,1180]]){
  const page=await browser.newPage({viewport:{width,height:906},deviceScaleFactor:1});
  page.setDefaultTimeout(10000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(name,error.message);});
  if(!target)await page.route(base+'**',route=>{
   const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
   return route.fulfill({path:fileURLToPath(new URL(file,studio))}).catch(()=>route.fulfill({status:404}));
  });
  await page.addInitScript(mix=>{
   const state={volume:1,deform:0,scale:.9,grainSource:'body',sceneGrains:mix,grainDispersal:0,pCount:4000};
   const deck=name=>({name,state:{...state},phase:0,ratio:16/9,playing:false});
   localStorage.setItem('prisma-current-v2',JSON.stringify({name:'Prova cursori',state:{
    ...state,playground:{decks:{A:deck('Sfera A'),B:deck('Sfera B')},resolution:360}
   },ratio:16/9}));
  },mix);
  await page.goto(base);
  await page.waitForFunction(()=>window.prismaReady===true,null,{timeout:85000});
  const tab=name=>page.locator(`#tabs [data-tab="${name}"]`).click();
  const param=name=>page.locator(`#controls [data-param="${name}"]`).first();
  await tab('background');
  const position=param('positionX');
  await dragAcross(page,position,`${name} · posizione orizzontale`);
  await setNumber(page,position,page.locator('#controls [data-number="positionX"]').first(),`${name} · valore digitato`,.5);
  await page.locator('#undo').click();
  await expose(position);
  const undone=await checkFill(page,position,`${name} · annulla`);
  assert(undone>.7&&undone<.88);
  if(mix===0)await checkFocusScale(page,param('focusDepth'),page.locator('#controls [data-number="focusDepth"]').first(),'Studio · piano di fuoco');
  await dragAcross(page,page.locator('#timeline'),`${name} · timeline`);
  if(mix===1){
   await tab('shape');
   const diameter=param('pSize');
   assert.equal(await diameter.getAttribute('data-log'),'true');
   await dragAcross(page,diameter,'Particelle · diametro logaritmico');
   await page.locator('#controls [data-number="pSize"]').first().fill('12');
   const typed=await checkFill(page,diameter,'Particelle · diametro digitato');
   assert(typed>0&&typed<1);
  }
  await tab('motion');
  await expose(page.locator('#add-animation'));
  await page.locator('#add-animation').selectOption('motions.positionX');
  await page.locator('#animation-editor').getByRole('combobox',{name:'Tipo di automazione'}).selectOption('wave');
  const amplitude=page.locator('#animation-editor [data-path="motions.positionX.amplitude"]');
  await dragAcross(page,amplitude,`${name} · ampiezza animazione`);
  await page.getByRole('button',{name:'Chiudi editor'}).click();
  const random=page.locator('#random-settings');await expose(random);await random.click();
  await dragAcross(page,page.locator('#variation'),`${name} · variazione casuale`);
  await page.locator('#random-dialog').getByRole('button',{name:'Chiudi'}).click();
  await tab('fields');
  for(const [panel,selector] of [['body','[data-body-param="smoothing"]'],['audio','input[type="range"][data-audio-setting="mix"]']]){
   await page.locator('.desk-subtabs [data-tab="'+panel+'"]').click();
   await dragAcross(page,page.locator(`#controls ${selector}`),`${name} · ${panel}`);
  }
  if(mix===0){
   await page.locator('#playground-open').click();
   const mixFader=page.locator('.pg-shell input[type="range"][data-control="mix"]');
   await mixFader.waitFor({state:'visible',timeout:85000});
   await page.waitForFunction(()=>{const s=window.prismaPlayground.getStatus();return s?.decks.A&&s.decks.B;},null,{timeout:85000});
   await dragAcross(page,mixFader,'Playground · mix');
   await page.locator('[data-channel="A"]:visible').first().click({button:'right'});
   await page.getByRole('menuitem',{name:'Parametri della scena A'}).click();
   await page.getByRole('searchbox',{name:'Cerca parametri scena A'}).fill('focusDepth');
   const focus=page.locator('.pg-param').filter({has:page.getByRole('slider',{name:'Piano di fuoco',exact:true})});
   await checkFocusScale(page,focus.locator('input[type="range"]'),focus.locator('input[type="number"]'),'Playground · piano di fuoco');
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({checks},null,2));
}finally{
 await browser.close();

}
