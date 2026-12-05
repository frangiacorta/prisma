import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=process.env.PRISMA_STUDIO_ROOT||fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({serviceWorkers:'block'}),origin='http://localhost:8418/';
 await page.route(origin+'**',r=>{
  const file=decodeURIComponent(new URL(r.request().url()).pathname.slice(1));
  return file?r.fulfill({path:path.join(root,file)}):r.fulfill({contentType:'text/html',body:'<main></main>'});
 });
 await page.goto(origin);
 async function run(promote){return page.evaluate(async promote=>{
  const [{Renderer},{createGuidedProject,applyGuidedControl},{enableDeckPrecision,deckCanvasIsFloat},{PlaygroundMixer}]=await Promise.all(
   ['./renderer.js','./guided-studio.js','./playground-deck-buffer.js','./playground-mixer.js'].map(u=>import(u)));
  const r=new Renderer(document.createElement('canvas')),gl=r.gl;
  const available=!!gl.drawingBufferStorage&&!!gl.getExtension('EXT_color_buffer_float');
  if(promote)enableDeckPrecision(gl);
  const float=deckCanvasIsFloat(r.canvas),state=createGuidedProject().state,scenes=[];
  async function draw(name,s,refine=false){
   const o={preview:!refine,quality:refine?'final':'fit',trackTiming:false,cooperative:false,samples:refine?4:1};
   if(!await r.prepareAsync(s,0,o))throw Error('Preparazione '+name);
   const ok=refine?await r.drawAccumulated(s,0,144,96,o):r.draw(s,0,144,96,o);
   if(!ok||!await r.waitForGpu(o))throw Error('Render '+name);
   const bytes=r.pixels();
   let lit=0;for(let i=0;i<bytes.length;i+=4)if(bytes[i]+bytes[i+1]+bytes[i+2]>70)lit++;
   const err=gl.getError();if(err)throw Error(name+' WebGL '+err);
   scenes.push([name,lit]);
  }
  try{
   await draw('Superficie',state);
   await draw('Granelli e fili',{...state,sceneGrains:.45,filCount:420,filLength:.2});
   applyGuidedControl(state,'composite','add',true);
   await draw('Composizione e diffusione',state);
   await draw('Palette e ottica',{...state,finishPalette:true,finishGlass:true});
   await draw('Glifi',{...state,finishGlyph:true,finishGlyphMix:.55});
   await draw('Feedback',{...state,finishFeedback:true,finishFeedbackMix:.45,finishFeedbackMemory:.4});
   await draw('Rifinitura',{...state,filLength:.04,filCount:400},true);
   const transported=[];
   if(float){
    const mixer=new PlaygroundMixer(document.createElement('canvas'));
    try{
     r.canvas.width=4;r.canvas.height=3;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
     gl.colorMask(true,true,true,true);gl.disable(gl.SCISSOR_TEST);
     for(const sample of [[.180419921875,1.015625,.427734375,.265625],[1.25,-.25,.04248046875,0]]){
      gl.clearBufferfv(gl.COLOR,0,new Float32Array(sample));
      mixer.upload(0,r.canvas);mixer.draw({mix:0,master:1,transition:'fade',direction:0},4,3);
      const g=mixer.gl,pixel=new Float32Array(4);g.bindFramebuffer(g.FRAMEBUFFER,mixer.programOutput.framebuffer);
      g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,pixel);
      if(g.getError()||sample.some((v,i)=>v!==pixel[i]))throw Error('Trasferimento live '+sample+' → '+pixel);
      transported.push([...pixel]);
     }
    }finally{mixer.dispose();}
   }
   return {float,available,scenes,transported};
  }finally{r.dispose();}
 },promote);}
 const baseline=await run(false),precise=await run(true);
 console.log(JSON.stringify({baseline,precise}));assert.equal(precise.float,precise.available);
 for(let i=0;i<baseline.scenes.length;i++){
  const [name,lit]=baseline.scenes[i],other=precise.scenes[i][1];
  assert.ok(lit>45&&other>45,name+' immagine vuota');
  assert.ok(Math.abs(other-lit)<.14*lit,name+' copertura inattesa');
 }
}finally{await browser.close();}
