import {recoverLattice} from './dynamics.js?v=37b179e67bde';
import {filmWriter,renderFilm,mixerTime} from './performance-film.js?v=37b179e67bde';
import {Renderer} from './renderer.js?v=37b179e67bde';
import {PlaygroundMixer} from './playground-mixer.js?v=37b179e67bde';
import {openTake,saveTake} from './performance-take.js?v=37b179e67bde';
import {enableDeckPrecision} from './playground-deck-buffer.js?v=37b179e67bde';

export function reviewPerformance(engine,file,archive,{liveIndex}={}){
 if(engine.review)return;
 const session=file instanceof Blob?archive:null;
 let take=session?null:openTake(file),localIndex=0,stamp=0;
 const ratio=session?.ratio??take.ratio,count=session?.count??take.frames.length,duration=session?.duration??take.duration;
 const at=index=>session?session.at(index):{take,i:index,time:take.frames[index].at};
 const panel=document.createElement('dialog');
 panel.className='prisma-review';
 panel.innerHTML=`<header><strong>Ripresa A/B</strong><output></output><button type="button" aria-label="Chiudi">×</button></header>
 <div class="review-stage"><canvas></canvas></div><input type="range" min="0" value="0" step="1" aria-label="Fotogramma">
 <footer><button data-toggle>Riproduci</button><button data-save="A">Estrai A</button><button data-save="B">Estrai B</button><button data-project>Progetto A/B</button><button data-archive>Salva ripresa</button></footer>
 <div class="film-strip"><label>Video <select data-rate aria-label="Fotogrammi al secondo"><option value="30">30 fps</option><option value="60">60 fps</option></select></label>
 <label title="Ricalcola le posizioni fra campioni compatibili. Mantiene i tagli, la dinamica registrata e le scie."><input type="checkbox" data-smooth> Ricostruisci i passaggi</label>
 <button data-film disabled>Esporta MP4</button><a data-download hidden>Scarica MP4</a></div>
 <p data-note>Il video segue i tempi della ripresa. Per sincronizzarlo con il brano usa la traccia originale, che rimane sul dispositivo.</p>`;
 const canvas=panel.querySelector('canvas'),seek=panel.querySelector('input'),status=panel.querySelector('output'),play=panel.querySelector('[data-toggle]');
 const live=Number.isInteger(liveIndex)&&liveIndex>=0&&liveIndex<count;
 if(live){
  panel.dataset.liveHistory='';
  panel.querySelector('header strong').textContent='Rivedi Flow · fuori onda';
  panel.querySelector('header button').setAttribute('aria-label','Torna alla diretta');
  for(const id of ['A','B'])if(!file.frames.some(f=>f[id])){
   panel.querySelector('[data-save="'+id+'"]').hidden=true;
   panel.querySelector('[data-project]').hidden=true;
   panel.querySelector('[data-save="'+(id==='A'?'B':'A')+'"]').textContent='Estrai scena';
  }
 }
 const h=Math.round(Math.min(720,1160/ratio)),w=Math.round(ratio*h);
 const mix=new PlaygroundMixer(canvas),sides=[];
 let current=0,wanted=0,playing=false,task=false,version=0,closed=false,timer,shown=-1,epoch=0;
 seek.max=count-1;seek.value=live?liveIndex:0;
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
 const previous=[null,null],empty=document.createElement('canvas');
 empty.width=empty.height=1;empty.getContext('2d');
 let valid=false,hold=null,writer=null,download=null;
 const film=panel.querySelector('[data-film]'),link=panel.querySelector('[data-download]'),note=panel.querySelector('[data-note]');
 function release(){
  if(!download)return;
  // Keep the object and temporary file alive while Chrome begins a download.
  const prev=download;
  setTimeout(()=>{URL.revokeObjectURL(prev.url);void prev.release()},60000);
  link.hidden=true;link.removeAttribute('href');download=null;
 }
 function dispose(){for(const r of sides)r?.dispose();mix.dispose();}
 film.onclick=async()=>{
  if(writer){const active=writer;writer=null;active.abort();return;}
  if(task||closed||shown<0)return;
  try{writer=filmWriter();}catch(e){note.textContent=e.message;return;}
  toggle(false);task=true;version++;
  const active=writer,cancelled=()=>closed||active!==writer;
  const fps=Number(panel.querySelector('[data-rate]').value);
  const smooth=panel.querySelector('[data-smooth]').checked;
  const controls=panel.querySelectorAll('footer button,select,input');
  for(const item of controls)item.disabled=true;
  const progress=(n,total)=>{status.textContent='MP4 · '+n+' / '+total;};
  film.textContent='Annulla';
  note.textContent='Calcolo tutti i fotogrammi in ordine. Puoi annullare senza perdere la ripresa.';
  status.textContent='Preparo il video…';
  holdImage();reset();
  try{
   const result=await renderFilm({at,count,duration,ratio,fps,smooth,canvas,paint,echo:session?.echo,progress,cancelled,writer:active});
   if(cancelled()){void result.release();return;}
   release();
   download={url:URL.createObjectURL(result.blob),release:result.release};
   link.href=download.url;link.download='Prisma-AB-'+fps+'fps-'+Date.now()+'.mp4';link.hidden=false;
   note.textContent=result.width+' × '+result.height+' · '+result.totalFrames+' fotogrammi · '+fps+' fps · senza audio'+(smooth?' · '+result.rebuilt+' fotogrammi intermedi calcolati':'');
  }catch(e){if(!closed)note.textContent=cancelled()?'Esportazione annullata.':e.message;}
  finally{
   active.dispose();writer=null;task=false;
   if(closed)dispose();
   else{
    film.textContent='Esporta MP4';
    for(const item of controls)item.disabled=false;
    reset();show(current);
   }
  }
 };
 function holdImage(){
  if(hold||shown<0)return;
  // Do not display intermediate history as a burst of unrelated frames.
  hold=document.createElement('canvas');
  hold.width=canvas.width;hold.height=canvas.height;
  hold.getContext('2d').drawImage(canvas,0,0);
  hold.setAttribute('aria-hidden','true');
  canvas.after(hold);
 }
 function reset(){
  mix.effects?.feedbackFinishing?.release();
  for(let i=0;i<2;i++){
   sides[i]?.resetLiveDynamics();
   previous[i]=null;mix.variantMix[i]=1;
  }
  valid=false;
 }
 async function paint(row,cancelled,echo){
  const f=row.take.frames[row.i],out=f.output;
  const dt=out?.dt??(valid?Math.max(.001,row.time-stamp):.016);
  const jobs=['A','B'].map(async(id,i)=>{
   const side=f[id],last=previous[i],variant=f.variants?.[i]??1;
   if(!side){
    if(last||!valid)mix.upload(i,empty);
    previous[i]=null;mix.variantMix[i]=1;return;
   }
   const r=sides[i]??=new Renderer(document.createElement('canvas'));
   if(!r.precise){enableDeckPrecision(r.gl);r.precise=true;}
   if(variant<1&&mix.variantMix[i]===1&&last)mix.upload(i+2,r.canvas);
   mix.variantMix[i]=last?variant:1;
   // A changing fader does not imply a new image from either deck.
   const im=side.image;
   if(im&&last?.id===side.id&&im.n===last.image?.n&&im.w===last.image.w&&im.h===last.image.h&&
      im.samples===last.image.samples&&im.quality===last.image.quality)return;
   if(!last||last.id!==side.id)r.resetLiveDynamics();
   const {state,ratio:aspect,phase}=row.take.state(side);
   const opts={initialEcho:echo?.[id],quality:'fast',preview:true,liveDynamics:true,frameInterval:im?im.dt:Math.min(dt,.067),cooperative:false,
    alphaPreview:!!f.mix.alphaOutput,geometryBudget:im?.budget,dynamicsFrame:recoverLattice(im?.grid),liveBotany:!!im?.plant,cancelled};
   if(im?.samples)Object.assign(opts,{quality:im.quality,preview:false,liveDynamics:false,stillPreview:true,samples:im.samples,trackTiming:false,alphaPreview:false});
   if(opts.liveBotany)opts.webRest=state;
   if(!await r.prepareAsync(state,phase,opts)||cancelled()){
    if(!cancelled())throw Error('Preparazione del banco '+id+' interrotta.');
    return;
   }
   const ready=im?.samples?await r.drawAccumulated(state,phase,im.w,im.h,opts):
    r.draw(state,phase,im?.w??Math.round(h*aspect),im?.h??h,opts);
   if(!ready&&!cancelled())throw Error('Banco '+id+' non pronto');
   await r.waitForGpu(opts);
   if(cancelled())return;
   mix.aspects[i]=aspect/ratio;mix.upload(i,r.canvas);previous[i]=side;
  });
  const jobsDone=await Promise.allSettled(jobs);
  for(const job of jobsDone)if(job.status==='rejected')throw job.reason;
  if(cancelled())return;
  mix.draw(f.mix,out?.w??w,out?.h??h,f.fx,mixerTime(row),dt,echo?.mix);
  stamp=row.time;valid=true;
 }
 async function render(){
  task=true;film.disabled=true;
  const token=version,index=wanted,cancelled=()=>closed||version!==token;
  for(const b of panel.querySelectorAll('[data-save],[data-project]'))b.disabled=true;
  let writing=false;
  try{
   status.textContent='Preparo il fotogramma…';
   const row=await at(index);
   if(cancelled())return;
   // A clean cut can seek directly. An echo, physical simulation or
   // variant depends on earlier images, sometimes across compressed blocks.
   let start=index,cursor=row;
   const lower=valid&&index>shown?shown+1:0;
   while(start>lower&&cursor.take.temporal(cursor.i)){
    cursor=await at(--start);
    if(cancelled())return;
   }
   if(start<index)holdImage();
   if(start!==shown+1||!valid)reset();
   writing=true;
   let lastUpdate=-Infinity;
   for(let j=start;j<=index;j++){
    const step=j===index?row:await at(j);
    if(cancelled())return;
    if(j<index&&performance.now()-lastUpdate>100){
     status.textContent='Ricostruisco le scie · '+(j-start+1)+' / '+(index-start+1);
     lastUpdate=performance.now();
    }
    const echo=j===0&&session?.echo?await session.echo():null;
    if(cancelled())return;
    await paint(step,cancelled,echo);
    if(cancelled())return;
    // Leave the timeline responsive and let Chrome submit queued work.
    if(j<index&&(j-start)%6===5){
     mix.markOutput();
     await new Promise(resolve=>setTimeout(resolve,0));
     const deadline=performance.now()+15000;
     while(!cancelled()&&mix.saturated()){
      if(performance.now()>deadline)throw Error('La GPU non risponde. Riprova il salto.');
      await new Promise(resolve=>setTimeout(resolve,4));
     }
    }
   }
   if(cancelled())return;
   const f=row.take.frames[row.i];
   take=row.take;localIndex=row.i;
   current=shown=index;seek.value=index;writing=false;
   hold?.remove();hold=null;
   status.textContent=live?'−'+(duration-stamp).toFixed(2).replace('.',',')+' s · '+(f.A&&f.B?'B '+Math.round(100*f.mix.mix)+'%':'Scena '+(f.A?'A':'B')):
    stamp.toFixed(2)+' / '+duration.toFixed(2)+' s · B '+Math.round(100*f.mix.mix)+'%';
   for(const b of panel.querySelectorAll('[data-save]'))b.disabled=!f[b.dataset.save];
   panel.querySelector('[data-project]').disabled=!f.A||!f.B;
   next();
  }catch(e){if(!closed){status.textContent=e.message;toggle(false);}}
  finally{
   if(writing)valid=false;
   task=false;
   film.disabled=shown<0;
   if(closed)dispose();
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
  closed=true;toggle(false);writer?.abort();release();if(!task)dispose();
  panel.remove();engine.review=null;if(!live)engine.last=performance.now();
 };
 document.body.append(panel);panel.showModal();engine.review=panel;show(live?liveIndex:0);
}

