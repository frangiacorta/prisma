import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createGuidedProject,GUIDED_STUDIO_STEPS,applyGuidedControl as edit,readGuidedControl as read} from '../guided-studio.js';
import {createImageNode,MAX_IMAGE_NODES} from '../image-graph.js';
import {presetDocument,readPreset} from '../preset-files.js';
import {routedScene,sampleFrame} from '../renderer.js';

const project=createGuidedProject(),s=project.state,initial=structuredClone(project);
assert.equal(project.ratio,16/9);
assert.equal(s.background,'#000000');
assert.equal(s.baseForm,0);
assert.equal(s.sceneGrains,0);
for(const step of GUIDED_STUDIO_STEPS)for(const c of step.controls){
 read(s,step.id,c.id);c.disabled?.(s);
}
assert.deepEqual(project,initial);
assert.equal(edit(s,'surface','pSize',15),false);
assert.equal(edit(s,'field','fieldShift',''),false);
assert.equal(edit(s,'curve','point0.75',-.5),false);
assert.equal(edit(s,'shape','baseForm','2'),true);
s.lights[0].enabled=false;
edit(s,'light','lightX',1.8);
assert.equal(s.lights[1].x,1.8);
assert.equal(s.lights[0].x,initial.state.lights[0].x);
s.palette=['#111111','#888888'];
edit(s,'light','color','#3388ff');
assert.deepEqual(s.palette,['#3388ff','#888888']);
s.motions.fieldShift.points=[{at:.42,offset:-.25,shape:'ease',tension:.6}];
s.parameterRoutes=[{source:'scale',target:'pSize',enabled:true,depth:.18}];
assert.ok(edit(s,'curve','addCurve',true));
assert.ok(edit(s,'curve','point0.25',.72));
assert.ok(edit(s,'signal','connect',true));
assert.ok(edit(s,'signal','delay',900));
assert.equal(edit(s,'signal','connect',true),false);
assert.equal(s.motions.fieldShift.points.find(p=>p.at===.42).tension,.6);
assert.equal(s.parameterRoutes[0].source,'scale');
const prior=createImageNode('level','guideBlur1');prior.params.exposure=.6;
s.imageGraph.output=prior.id;s.imageGraph.nodes=[prior];
assert.ok(edit(s,'composite','add',true));
assert.equal(edit(s,'composite','add',true),false);
assert.equal(s.imageGraph.output,'guideBloom2');
assert.equal(s.imageGraph.nodes.at(-1).inputs[0],prior.id);
assert.ok(edit(s,'composite','radius',28));
assert.ok(edit(s,'composite','compare',false));
assert.deepEqual(s.imageGraph.nodes[0],prior);
assert.ok(edit(s,'composite','compare',true));
const saved=readPreset(JSON.stringify(presetDocument(project)));
for(const step of GUIDED_STUDIO_STEPS)for(const c of step.controls){
 assert.deepEqual(read(saved.state,step.id,c.id),read(s,step.id,c.id),c.id);
}
const frameAt=phase=>sampleFrame(routedScene(saved.state,phase),phase);
const after=frameAt(Math.PI*.5),start=frameAt(0);
assert.ok(Math.abs(after.fieldShift-start.fieldShift)>.5);
assert.ok(Math.abs(after.roughness-start.roughness)>.05);
const delayed=frameAt(Math.PI*.28).roughness;
assert.ok(edit(saved.state,'signal','delay',0));
assert.ok(Math.abs(frameAt(Math.PI*.28).roughness-delayed)>.02);
const full=createGuidedProject().state;
full.imageGraph.nodes=Array.from({length:MAX_IMAGE_NODES},(_,i)=>createImageNode('level','keep'+i));
assert.equal(edit(full,'composite','add',true),false);
full.parameterRoutes=[{source:'roughness',target:'fieldShift'}];
assert.equal(edit(full,'signal','connect',true),false);
console.log('Modello: lettura passiva, import, curve, ritardo, bypass, limiti e collegamenti preesistenti verificati.');
if(process.argv.includes('--model'))process.exit(0);

const root=process.env.PRISMA_STUDIO_ROOT||fileURLToPath(new URL('../',import.meta.url));
const origin='http://localhost:8418/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 page.on('console',message=>{if(message.text().startsWith('Verifica '))console.log(message.text());});
 await page.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  return file?r.fulfill({path:path.join(root,file)}):r.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(origin);
 const results=await page.evaluate(async preview=>{
  const [{Renderer},{createGuidedProject,applyGuidedControl:edit}]=await Promise.all(
   ['./renderer.js','./guided-studio.js'].map(u=>import(u)));
  const r=new Renderer(document.querySelector('canvas')),rows=[];
  const o={preview,quality:preview?'fit':'final',samples:1,cooperative:false,trackTiming:false};
  async function draw(state,phase=0){
   if(!await r.prepareAsync(state,phase,o))throw Error('Preparazione interrotta');
   const drawn=preview?r.draw(state,phase,192,108,o):await r.drawAccumulated(state,phase,192,108,o);
   if(!drawn||!await r.waitForGpu(o))throw Error('Fotogramma incompleto');
   return r.pixels().slice();
  }
  function diff(a,b){
   let pixels=0,peak=0;
   for(let i=0;i<a.length;i+=4){
    const distance=Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])));
    if(distance>3)pixels++;
    peak=Math.max(peak,distance);
   }
   return {pixels,peak};
  }
  try{
   for(const base of ['sfera','cubo granulare']){
    const s=createGuidedProject().state;
    if(base==='cubo granulare')Object.assign(s,{baseForm:2,rotateX:22,rotateY:18,sceneGrains:1,pSize:2.4});
    let before=await draw(s);
    async function compare(name,actions,phase=0){
     console.log('Verifica '+base+' · '+name);
     for(const [step,id,value] of actions)edit(s,step,id,value);
     const next=await draw(s,phase);
     rows.push({base,name,...diff(before,next)});
     before=next;
    }
    await compare('forma',[['shape','stretchY',.67],['shape','lobeAmount',.25]]);
    await compare('granelli',[['surface','sceneGrains',base==='sfera'?45:88],['surface','pSize',3]]);
    await compare('fili',[['surface','filLength',.22],['surface','filComb',.62]]);
    await compare('campo',[['field','fieldPattern',1],['field','fieldShift',.45],['field','fieldAngle',24]]);
    await compare('materiale e luce',[['light','color','#398797'],['light','roughness',.18],['light','metal',.55],['light','lightX',2]]);
    await compare('curva',[['curve','addCurve',true]],Math.PI*1.5);
    await compare('segnale',[['signal','connect',true],['signal','delay',900]],Math.PI*.5);
    const withSignal=before;
    edit(s,'signal','enabled',false);
    rows.push({base,name:'collegamento isolato',...diff(withSignal,await draw(s,Math.PI*.5))});
    edit(s,'signal','enabled',true);
    await compare('rete',[['composite','add',true]],Math.PI*.5);
    edit(s,'composite','compare',false);
    rows.push({base,name:'bypass',...diff(withSignal,await draw(s,Math.PI*.5))});
   }
   return rows;
  }finally{r.dispose();}
 },process.argv.includes('--preview'));
 console.table(results);
 for(const row of results){
  if(row.name==='bypass')assert.equal(row.pixels,0,row.base);
  else assert.ok(row.pixels>12,JSON.stringify(row));
 }
}finally{await browser.close();}
