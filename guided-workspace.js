import {GUIDED_STUDIO_STEPS,createGuidedProject,readGuidedControl,applyGuidedControl} from './guided-studio.js?v=3946676ab150';
import {GUIDED_LIVE_STEPS} from './guided-live.js?v=3946676ab150';

const steps=[...GUIDED_STUDIO_STEPS.map(step=>({...step,section:'Studio'})),{
 id:'desktop',section:'TouchDesigner',title:'Collega una rete sul PC',
 instruction:'Apri il componente Prisma in TouchDesigner. Collega il banco ai canali della scena e prova a muovere un valore nelle due direzioni. Sul PC puoi anche ricevere il fotogramma in OUT_PRISMA.',controls:[]
},...GUIDED_LIVE_STEPS,{
 id:'project',section:'Progetto',title:'Porta con te la sessione',
 instruction:'Il file di progetto conserva la scena, la rete effetti, le automazioni e i banchi della performance. Puoi riaprirlo da Preset → Importa preset JSON.',controls:[]
}];
const storageKey='prisma.guide.session.1',backupKey='prisma.guide.backup.1';
function saved(key){try{return JSON.parse(sessionStorage.getItem(key));}catch{return null;}}
function store(key,obj){try{if(obj==null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(obj));}catch{/* The session remains available in memory. */}}
function element(tag,text,cls){
 const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;
}
function button(text,run,cls){const b=element('button',text,cls);b.type='button';b.onclick=run;return b;}
const link=(text,url)=>Object.assign(element('a',text),{href:url,target:'_blank',rel:'noopener'});
const studio=step=>step.section==='Studio';
const live=step=>step.section==='Playground'||step.section==='Flow';
function displayNumber(v,step){
 return Number.isFinite(+v)?String(Number((+v).toFixed(Math.min(5,(String(step).split('.')[1]||'').length)))):'';
}
export function mountGuidedWorkspace(api){
 const session=saved(storageKey)||{};
 let started=!!session.started,index=Math.max(0,steps.findIndex(s=>s.id===session.step)),backup=saved(backupKey),opener;
 let openingMixer=false,timer,focusKey=null;
 const panel=element('aside',null,'prisma-guide');panel.id='prisma-guide';panel.hidden=true;panel.setAttribute('aria-label','Guida pratica Prisma');
 const head=element('header'),title=element('strong','Guida pratica'),mini=button('Riduci',()=>collapse(!main.hidden)),close=button('Chiudi',hide);
 head.append(title,mini,close);
 const main=element('div',null,'guide-main'),nav=element('label','Capitolo'),jump=element('select');
 for(const section of ['Studio','TouchDesigner','Playground','Flow','Progetto']){
  // Old deep links still distinguish mixing and direction lessons.
  const group=element('optgroup');group.label=section==='Playground'?'Flow · banchi A/B':section==='Flow'?'Flow · direzione':section;
  for(const s of steps.filter(s=>s.section===section))group.append(Object.assign(element('option',s.title),{value:s.id}));
  jump.append(group);
 }
 jump.setAttribute('aria-label','Capitolo della guida');nav.append(jump);
 jump.onchange=()=>navigate(steps.findIndex(s=>s.id===jump.value));
 const body=element('div',null,'guide-body'),foot=element('footer'),prev=button('Indietro',()=>navigate(index-1)),count=element('span'),next=button('Avanti',()=>index===steps.length-1?hide():navigate(index+1),'guide-primary');
 foot.append(prev,count,next);
 const utility=element('div',null,'guide-utility'),dossier=link('Dossier e prove ↗','integrations/touchdesigner/progetto-modulare.html#prove149');
 const restore=button('Torna al progetto precedente',async()=>{
  if(openingMixer||!backup)return;
  const previous=backup;
  api.exitLive();api.adopt(previous);if(previous.playing)api.play(true);
  backup=null;store(backupKey,null);started=false;index=0;memorize();draw();hide();
  if(previous.wasLive)await api.enterLive();
 });
 const restart=button('Scegli scena iniziale',()=>{if(!openingMixer){started=false;memorize();draw();}});
 utility.append(dossier,restart,restore);main.append(nav,body,foot,utility);panel.append(head,main);document.body.append(panel);
 const status=element('p','','guide-status');status.setAttribute('role','status');
 let updates=[],message='';
 function memorize(){store(storageKey,{started,step:steps[index].id});}
 function navigate(i){
  if(openingMixer||i<0||i>=steps.length)return;
  index=i;message='';focusKey=null;memorize();draw();
 }
 function dock(){document.body.classList.toggle('prisma-guide-docked',!panel.hidden&&!main.hidden&&!panel.style.left);}
 function collapse(on){main.hidden=on;mini.textContent=on?'Espandi':'Riduci';mini.setAttribute('aria-expanded',String(!on));dock();}
 function host(){(document.fullscreenElement||document.body).append(panel);}
 document.addEventListener('fullscreenchange',()=>{host();constrain();});
 function open(mode){
  opener=document.activeElement;host();panel.hidden=false;collapse(false);
  if(mode==='playground'||mode==='flow'){
   const section=mode==='flow'?'Flow':'Playground';
   if(steps[index].section!==section)index=steps.findIndex(s=>s.section===section);
  }else if(mode==='colore-b')index=steps.findIndex(s=>s.id===mode);
  message='';draw();constrain();(started?jump:body.querySelector('button'))?.focus({preventScroll:true});
  clearInterval(timer);timer=setInterval(()=>{if(!panel.hidden&&!main.hidden&&!document.hidden)refresh();},350);
 }
 function hide(){panel.hidden=true;dock();clearInterval(timer);opener?.focus?.({preventScroll:true});}
 function begin(blank){
  if(blank){
   const wasLive=!!api.live();api.exitLive();
   if(!backup){backup={...api.snapshot(),wasLive};store(backupKey,backup);}
   api.adopt(createGuidedProject());index=0;
  }
  started=true;memorize();draw();
 }
 function constrain(){
  if(panel.hidden||!panel.style.left)return;
  const b=panel.getBoundingClientRect();
  panel.style.left=Math.max(0,Math.min(b.left,innerWidth-b.width))+'px';
  panel.style.top=Math.max(0,Math.min(b.top,innerHeight-head.offsetHeight))+'px';
 }
 window.addEventListener('resize',constrain);
 head.onpointerdown=e=>{
  if(e.target.closest('button')||e.button!==0)return;
  const b=panel.getBoundingClientRect(),dx=e.clientX-b.left,dy=e.clientY-b.top;
  head.setPointerCapture(e.pointerId);
  head.onpointermove=m=>{panel.style.left=m.clientX-dx+'px';panel.style.top=m.clientY-dy+'px';dock();constrain();};
  head.onlostpointercapture=()=>{head.onpointermove=null;};
 };
 head.ondblclick=e=>{if(!e.target.closest('button')){panel.style.left='';panel.style.top='';dock();}};
 panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){hide();e.preventDefault();}});
 for(const name of ['pointerdown','wheel'])panel.addEventListener(name,e=>e.stopPropagation());
 function refresh(){
  const step=steps[index],pg=api.live(),s=api.state(),st=pg?.getStatus();
  for(const update of updates)update(s,st);
  if(step.id==='cue'&&st?.mode==='flow'&&!message){
   const id=st.mix===0?'B':st.mix===1?'A':null;
   status.textContent=!id?'Porta il mix su A o B per liberare un banco.':st.pending[id]?'Preparo il banco '+id+'…':st.decks[id]?'Banco '+id+' · '+st.decks[id].name:'Banco '+id+' disponibile';
  }else if(message)status.textContent=message;
  else if(step.id==='colore-b'&&st?.mode==='flow')status.textContent='Desaturazione applicata a B · '+Math.round(100*(st.bColor?.amount??0))+'%';
  else if(live(step)&&st)status.textContent=st.mode==='flow'?(st.flowSettings.paused?'Flow · pausa':st.flow.sceneHeld?'Flow · cambi manuali':'Flow · cambi automatici'):('In uscita · B '+Math.round((st.outputMix??st.mix)*100)+'%');
  else status.textContent='';
 }
 async function change(step,c,v,commit){
  if(openingMixer)return;
  message='';
  try{
   if(studio(step)){
    if(api.live())return;
    if(focusKey!==c.id){api.remember(c.label);focusKey=c.id;}
    if(applyGuidedControl(api.state(),step.id,c.id,v))api.update(commit);
    if(commit){focusKey=null;api.sync();}
   }else{
    let pg=api.live();
    if(!pg){
     openingMixer=true;refresh();
     try{pg=await api.enterLive();if(!pg)throw Error('Il mixer non si è aperto. Riprova.');}
     finally{openingMixer=false;}
    }
    if(!c.enabled||c.enabled(pg.getStatus())){
     const result=c.run(pg,v);
     if(result?.then){refresh();if(await result===false&&steps[index]===step&&api.live()===pg)message='La proposta non è pronta. Riprova dal banco Scene.';}
     else if(typeof result==='string')message=result;
     else if(result===false&&c.id==='load')message='Il banco è già in onda. Porta il mix a un estremo e riprova.';
    }
   }
  }catch(err){message=err.message||'Operazione interrotta. Riprova.';}
  finally{refresh();}
 }
 function addControl(step,c){
  const wrap=element('div',null,'guide-control'),label=element('label',c.label);
  const id='guided-'+step.id+'-'+c.id;label.htmlFor=id;
  let input,num;
  if(c.type==='action'){input=button(c.label,()=>void change(step,c,true,true),'guide-action');wrap.append(input);}
  else{
   input=element(c.type==='select'?'select':'input');wrap.append(label,input);
   if(c.type==='select'){for(const opt of c.choices)input.append(Object.assign(element('option',opt.label),{value:opt.value}));}
   else input.type=c.type==='toggle'?'checkbox':c.type;
   if(c.type==='range'){
    num=element('input');num.type='number';num.setAttribute('aria-label',c.label+(c.unit?' ('+c.unit+')':'')+' · valore');
    for(const node of [input,num]){node.min=c.min;node.max=c.max;node.step=c.step;}
    const inline=element('span',null,'guide-number');inline.append(num);if(c.unit)inline.append(element('span',c.unit));wrap.insertBefore(inline,input);
    input.oninput=()=>void change(step,c,+input.value,false);
    num.onchange=()=>{if(Number.isFinite(num.valueAsNumber))void change(step,c,Math.min(c.max,Math.max(c.min,num.valueAsNumber)),true);};
   }
   input.onchange=()=>void change(step,c,c.type==='toggle'?input.checked:c.type==='range'?+input.value:input.value,true);
  }
  input.id=id;
  updates.push((s,st)=>{
   const disabled=openingMixer||(studio(step)?!!api.live()||!!c.disabled?.(s):c.enabled&&!c.enabled(st));
   input.disabled=Boolean(disabled);if(num)num.disabled=input.disabled;
   if(c.type==='action')return;
   const value=studio(step)?readGuidedControl(s,step.id,c.id):c.read(st);
   if(c.type==='toggle')input.checked=!!value;
   else if(value!=null){
    const repr=c.type==='range'?displayNumber(value,c.step):String(value);
    if(input.value!==repr)input.value=repr;if(num&&document.activeElement!==num)num.value=repr;
   }
  });
  body.append(wrap);
 }
 let channel='roughness';
 function desktopLesson(){
  const field=element('label','Canale'),select=element('select');
  for(const [id,title] of [['roughness','Rugosità'],['fieldShift','Spostamento del campo'],['rotateY','Rotazione orizzontale']])
   select.append(Object.assign(element('option',title),{value:id}));
  select.value=channel;select.onchange=()=>{channel=select.value;refresh();};field.append(select);
  const value=element('input'),readout=element('output'),source=element('small');
  value.type='range';value.setAttribute('aria-label','Valore del canale TouchDesigner');
  value.oninput=()=>{api.desktop.adjust(channel,+value.value);refresh();};
  updates.push(()=>{
   const info=api.desktop.probe(channel);value.disabled=!info;
   if(!info){readout.textContent='Banco in preparazione';return;}
   value.min=info.min;value.max=info.max;value.step=info.step||.01;value.value=info.value;
   readout.textContent=channel+' = '+displayNumber(info.value,info.step||.01);
   source.textContent=info.bank+' · '+(info.connected?'Collegato al PC':'Prova locale');
  });
  body.append(field,value,readout,source,button('Apri il collegamento al PC',api.desktop.open,'guide-action'),
   link('Componente e abbinamento ↗','integrations/touchdesigner/index.html'),
   link('Scarica il mixer di prova per TouchDesigner','integrations/touchdesigner/Regia-AB.tox'));
 }
 function draw(){
  updates=[];body.replaceChildren();jump.value=steps[index].id;nav.hidden=!started;foot.hidden=!started;restore.hidden=!backup;restart.hidden=!started;
  if(!started){
   const section=steps[index].section;
   if(live(steps[index])){
    const flow=section==='Flow';
    body.append(element('h2',flow?'Guida a Flow':'Flow · banchi A/B'),
     element('p',flow?'Trascina il punto per cambiare forma ed energia. Blocca separatamente i cambi di scena, l’evoluzione o lo sfondo.':'Prepara una proposta fuori onda. Scegli tu il banco, il tipo di transizione e il momento del cambio.'),
     button(api.live()?'Usa la performance aperta':'Usa la scena aperta',()=>begin(false),'guide-primary'),
     button('Inizia da una sfera',()=>begin(true)));
   }else body.append(element('h2','Dalla sfera al mix live'),element('p','Costruisci la materia, mettila in movimento e prepara una seconda scena da miscelare. Ogni comando agisce sull’anteprima.'),
    button('Inizia da una sfera',()=>begin(true),'guide-primary'),button(api.live()?'Usa la performance aperta':'Usa la scena aperta',()=>begin(false)));
   return;
  }
  const step=steps[index];body.append(element('small',step.section),element('h2',step.title),element('p',step.instruction));
  if(studio(step)){
   if(api.live())body.append(button('Rientra nello Studio',()=>{api.exitLive();draw();},'guide-primary'));
   for(const c of step.controls)addControl(step,c);
   if(step.id==='curve'||step.id==='signal'){
    const play=button('Riproduci il loop',()=>{api.play(!api.playing());refresh();});
    updates.push(()=>{play.disabled=!!api.live();play.textContent=api.playing()?'Ferma il loop':'Riproduci il loop';});body.append(play);
   }
   if(step.panel)body.append(button('Apri i parametri nello Studio',()=>{api.exitLive();api.panel(step.panel);draw();},'guide-subtle'));
  }else if(step.id==='desktop')desktopLesson();
  else if(step.id==='project')body.append(button('Esporta il progetto JSON',api.exportProject,'guide-primary'));
  else for(const c of step.controls)addControl(step,c);
  body.append(status);prev.disabled=index===0;next.textContent=index===steps.length-1?'Concludi':'Avanti';count.textContent=(index+1)+' / '+steps.length;
  refresh();
 }
 return {open,hide};
}
