import {Renderer} from './renderer.js?v=5f241e16739a';
import {PlaygroundMixer} from './playground-mixer.js?v=5f241e16739a';
import {openTake,saveTake} from './performance-take.js?v=5f241e16739a';
import {enableDeckPrecision} from './playground-deck-buffer.js?v=5f241e16739a';

export function reviewPerformance(engine,file,archive){
 const session=file instanceof Blob?archive:null;
 let take=session?null:openTake(file),localIndex=0,stamp=0;
 const ratio=session?.ratio??take.ratio,count=session?.count??take.frames.length,duration=session?.duration??take.duration;
 const at=index=>session?session.at(index):{take,i:index,time:take.frames[index].at};
 const panel=document.createElement('dialog');
 panel.className='prisma-review';
 panel.innerHTML=`<header><strong>Ripresa A/B</strong><output></output><button type="button" aria-label="Chiudi">×</button></header>
 <canvas></canvas><input type="range" min="0" value="0" step="1" aria-label="Fotogramma">
 <footer><button data-toggle>Riproduci</button><button data-save="A">Estrai A</button><button data-save="B">Estrai B</button><button data-project>Progetto A/B</button><button data-archive>Salva ripresa</button></footer>
 <p>Rigenerazione dai parametri. L’audio originale resta sul dispositivo.</p>`;
 const canvas=panel.querySelector('canvas'),seek=panel.querySelector('input'),status=panel.querySelector('output'),play=panel.querySelector('[data-toggle]');
 const h=Math.round(Math.min(720,1160/ratio)),w=Math.round(ratio*h);
 const mix=new PlaygroundMixer(canvas),sides=[];
 let current=0,wanted=0,playing=false,task=false,version=0,closed=false,timer,shown=-1,epoch=0;
 seek.max=count-1;
 for(const b of panel.querySelectorAll('[data-save],[data-project]'))b.disabled=true;
 function toggle(on){clearTimeout(timer);playing=on;if(on)epoch=performance.now()-stamp*1000;play.textContent=on?'Pausa':'Riproduci';}
 async function next(){
  if(!playing||closed)return;
  if(current>=count-1){toggle(false);return;}
  const token=version;
  let future;
  try{future=await at(current+1);}catch(e){status.textContent=e.message;toggle(false);return;}
  if(!playing||closed||token!==version)return;
  const now=performance.now();
  // Allow for slow initial GL links without trying to play the backlog.
  if(now-epoch-stamp*1000>230)epoch=now-stamp*1000;
  timer=setTimeout(()=>show(current+1),Math.max(0,epoch+future.time*1000-now));
 }
 function show(index){wanted=index;version++;if(!task)void render();}
 async function render(){
  task=true;
  const token=version,index=wanted;
  for(const b of panel.querySelectorAll('[data-save],[data-project]'))b.disabled=true;
  try{
   const row=await at(index);
   if(closed||version!==token)return;
   const f=row.take.frames[row.i],dt=index===shown+1?Math.max(.001,row.time-stamp):.016;
   if(index!==shown+1){mix.effects?.feedbackFinishing?.release();for(const r of sides)r?.resetLiveDynamics();}
   status.textContent='Preparo il fotogramma…';
   const jobs=['A','B'].map(async(id,i)=>{
    const side=f[id];
    if(!side)return;
    const r=sides[i]??=new Renderer(document.createElement('canvas'));
    if(!r.precise){enableDeckPrecision(r.gl);r.precise=true;}
    const {state,ratio:aspect,phase}=row.take.state(side);
    const opts={quality:'fast',preview:true,liveDynamics:true,frameInterval:Math.min(dt,.067),cooperative:false,alphaPreview:!!f.mix.alphaOutput,cancelled:()=>closed||version!==token};
    if(!await r.prepareAsync(state,phase,opts)||opts.cancelled())return;
    if(f.variants?.[i]<1&&mix.variantMix[i]===1&&shown>=0)mix.upload(i+2,r.canvas);
    if(!r.draw(state,phase,Math.round(h*aspect),h,opts))throw Error('Banco '+id+' non pronto');
    await r.waitForGpu(opts);
    if(opts.cancelled())return;

    mix.variantMix[i]=f.variants?.[i]??1;
    mix.aspects[i]=aspect/ratio;mix.upload(i,r.canvas);
   });
   const jobsDone=await Promise.allSettled(jobs);
   for(const job of jobsDone)if(job.status==='rejected')throw job.reason;
   if(closed||version!==token)return;
   mix.draw(f.mix,w,h,f.fx,f.at+row.take.start,dt);
   take=row.take;stamp=row.time;localIndex=row.i;
   current=shown=index;seek.value=index;
   status.textContent=stamp.toFixed(2)+' / '+duration.toFixed(2)+' s · B '+Math.round(100*f.mix.mix)+'%';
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
 panel.querySelector('[data-project]').onclick=()=>{const doc=take.project(localIndex);if(doc)saveTake(doc,doc.name);};
 panel.querySelector('[data-archive]').onclick=()=>saveTake(file,'Prisma AB');
 for(const b of panel.querySelectorAll('[data-save]'))b.onclick=()=>{
  const doc=take.scene(localIndex,b.dataset.save);if(doc)saveTake(doc,doc.name);
 };
 seek.oninput=()=>{toggle(false);show(+seek.value)};
 play.onclick=()=>{toggle(!playing);if(playing&&!task){if(current>=count-1)show(0);else next();}};
 panel.onclose=()=>{
  closed=true;toggle(false);if(!task){for(const r of sides)r?.dispose();mix.dispose();}
  panel.remove();engine.review=null;engine.last=performance.now();
 };
 document.body.append(panel);panel.showModal();engine.review=panel;show(0);
}

