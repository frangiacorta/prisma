import {Renderer} from './renderer.js?v=3dcaee3e2cdf';
import {PlaygroundMixer} from './playground-mixer.js?v=3dcaee3e2cdf';
import {openTake,saveTake} from './performance-take.js?v=3dcaee3e2cdf';
import {enableDeckPrecision} from './playground-deck-buffer.js?v=3dcaee3e2cdf';

export function reviewPerformance(engine,file){
 const take=openTake(file);
 const panel=document.createElement('dialog');
 panel.className='prisma-review';
 panel.innerHTML=`<header><strong>Ripresa A/B</strong><output></output><button type="button" aria-label="Chiudi">×</button></header>
 <canvas></canvas><input type="range" min="0" value="0" step="1" aria-label="Fotogramma">
 <footer><button data-toggle>Riproduci</button><button data-save="A">Estrai A</button><button data-save="B">Estrai B</button><button data-project>Progetto A/B</button><button data-archive>Salva ripresa</button></footer>
 <p>Rigenerazione dai parametri. L’audio originale resta sul dispositivo.</p>`;
 const canvas=panel.querySelector('canvas'),seek=panel.querySelector('input'),status=panel.querySelector('output'),play=panel.querySelector('[data-toggle]');
 const h=Math.round(Math.min(720,1160/take.ratio)),w=Math.round(take.ratio*h);
 const mix=new PlaygroundMixer(canvas),sides=[];
 let current=0,wanted=0,playing=false,task=false,version=0,closed=false,timer,shown=-1,epoch=0;
 seek.max=take.frames.length-1;
 function toggle(on){clearTimeout(timer);playing=on;if(on)epoch=performance.now()-take.frames[current].at*1000;play.textContent=on?'Pausa':'Riproduci';}
 function next(){
  if(!playing||closed)return;
  if(current>=take.frames.length-1){toggle(false);return;}
  const now=performance.now();
  // Allow for slow initial GL links without trying to play the backlog.
  if(now-epoch-take.frames[current].at*1000>230)epoch=now-take.frames[current].at*1000;
  timer=setTimeout(()=>show(current+1),Math.max(0,epoch+take.frames[current+1].at*1000-now));
 }
 function show(index){wanted=index;version++;if(!task)void render();}
 async function render(){
  task=true;
  const token=version,index=wanted,f=take.frames[index],prev=take.frames[Math.max(0,index-1)];
  const dt=Math.max(.001,f.at-prev.at);
  try{
   if(index!==shown+1){mix.effects?.feedbackFinishing?.release();for(const r of sides)r?.resetLiveDynamics();}
   status.textContent='Preparo il fotogramma…';
   const jobs=['A','B'].map(async(id,i)=>{
    const row=f[id];
    if(!row)return;
    const r=sides[i]??=new Renderer(document.createElement('canvas'));
    if(!r.precise){enableDeckPrecision(r.gl);r.precise=true;}
    const {state,ratio,phase}=take.state(row);
    const opts={quality:'fast',preview:true,liveDynamics:true,frameInterval:Math.min(dt,.067),cooperative:false,alphaPreview:!!f.mix.alphaOutput,cancelled:()=>closed||version!==token};
    if(!await r.prepareAsync(state,phase,opts)||opts.cancelled())return;
    if(f.variants?.[i]<1&&mix.variantMix[i]===1&&shown>=0)mix.upload(i+2,r.canvas);
    if(!r.draw(state,phase,Math.round(h*ratio),h,opts))throw Error('Banco '+id+' non pronto');
    await r.waitForGpu(opts);
    if(opts.cancelled())return;

    mix.variantMix[i]=f.variants?.[i]??1;
    mix.aspects[i]=ratio/take.ratio;mix.upload(i,r.canvas);
   });
   const jobsDone=await Promise.allSettled(jobs);
   for(const job of jobsDone)if(job.status==='rejected')throw job.reason;
   if(closed||version!==token)return;
   mix.draw(f.mix,w,h,f.fx,f.at+take.start,dt);
   current=shown=index;seek.value=index;
   status.textContent=f.at.toFixed(2)+' / '+take.duration.toFixed(2)+' s · B '+Math.round(100*f.mix.mix)+'%';
   for(const b of panel.querySelectorAll('[data-save]'))b.disabled=!f[b.dataset.save];
   panel.querySelector('[data-project]').disabled=!f.A||!f.B;
   next();
  }catch(e){if(!closed){status.textContent=e.message;toggle(false);}}
  finally{
   task=false;
   if(closed){for(const r of sides)r?.dispose();mix.dispose();}
   else if(version!==token)void render();
  }
 }
 panel.querySelector('header button').onclick=()=>panel.close();
 panel.querySelector('[data-project]').onclick=()=>{const doc=take.project(current);if(doc)saveTake(doc,doc.name);};
 panel.querySelector('[data-archive]').onclick=()=>saveTake(file,'Prisma AB');
 for(const b of panel.querySelectorAll('[data-save]'))b.onclick=()=>{
  const doc=take.scene(current,b.dataset.save);if(doc)saveTake(doc,doc.name);
 };
 seek.oninput=()=>{toggle(false);show(+seek.value)};
 play.onclick=()=>{toggle(!playing);if(playing&&!task){if(current>=take.frames.length-1)show(0);else next();}};
 panel.onclose=()=>{
  closed=true;toggle(false);if(!task){for(const r of sides)r?.dispose();mix.dispose();}
  panel.remove();engine.review=null;engine.last=performance.now();
 };
 document.body.append(panel);panel.showModal();engine.review=panel;show(0);
}

