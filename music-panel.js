import {hasBotanicalGrowth} from './botanical-model.js?v=0ed022db8ea9';
import {rhythms} from './music-audition.js?v=0ed022db8ea9';
import {rehearse,musicInputs,musicRoutes,subscribeMusic,musicStatus,startMusic,changeMusicSource,musicSettings,changeMusic} from './pc-music.js?v=0ed022db8ea9';
import {mountLinks} from './music-links-view.js?v=0ed022db8ea9';
export function mountMusic(editor=false,getStates=()=>[],enable,flowAuto=()=>false){
 const wrap=document.createElement('div');wrap.className='pc-music';
 wrap.innerHTML='<button type="button" class="pc-listen" aria-pressed="false"><span class="pc-meter" aria-hidden="true"><i></i><i></i><i></i></span><span>Audio PC</span></button><button type="button" class="pc-options" aria-label="Regola risposta alla musica" title="Regola risposta alla musica">⌄</button>';
 const main=wrap.firstChild,menu=wrap.lastChild,bars=[...main.querySelectorAll('i')];
 const panel=document.createElement('div');panel.className='pc-music-panel';panel.popover='auto';
 panel.innerHTML='<header><strong>Audio PC</strong><button type="button" aria-label="Chiudi">×</button></header><p role="status"></p><div class="pc-level"><span>Bassi</span><span>Medi</span><span>Alti</span><b>— BPM</b></div><div class="pc-params"></div><small>Spotify desktop → Schermo intero → Condividi audio di sistema. Per ascoltare solo una scheda, selezionala con il suo audio. Prisma chiude subito il video. L’analisi resta sul PC, senza registrazione.</small><button type="button" class="pc-go"></button>';
 wrap.append(panel);
 const go=panel.querySelector('.pc-go'),params=panel.querySelector('.pc-params');
 panel.querySelector('header').insertBefore(go,panel.querySelector('header button'));
 const test=document.createElement('div');test.className='pc-try';test.textContent='Prova muta';
 test.title='Simula il ritmo senza usare l’audio del computer. Premi di nuovo per fermare.';
 rhythms.forEach(([name,bpm],i)=>{
  const button=document.createElement('button');button.type='button';button.textContent=name;button.title=name+' · '+bpm+' BPM';
  button.onclick=()=>rehearse(i);test.append(button);
 });
 panel.insertBefore(test,params);
 const swap=document.createElement('button');swap.type='button';swap.className='pc-source';
 swap.textContent='Cambia sorgente';swap.onclick=()=>void changeMusicSource();
 swap.title='Il suono attuale rimane collegato fino alla conferma della nuova sorgente.';
 panel.querySelector('header').insertBefore(swap,go);
 for(const [key,name,max,unit,min] of [['strength','Intensità generale',150,'%'],['impact','Impulso elastico',180,'%'],['evolution','Evoluzione forma',150,'%'],['zoom','Pulsazione',100,'%'],['light','Luce',100,'%'],['motion','Movimento 3D',100,'%'],['release','Rilascio',450,' ms',40],['delay','Ritardo video',250,' ms'],['tempo','Segui i BPM in regia'],['followSections','Flow segue le riprese'],...(editor?[['sceneScore','Risposta di Flow']]:[]),['quick','Risposta rapida'],...(editor?[['custom','Usa le assegnazioni di Audio']]:[])]){
  const label=document.createElement('label');
  label.innerHTML='<span>'+name+'</span><input data-pc="'+key+'" type="'+(max?'range':'checkbox')+'"><output></output>';
  const input=label.querySelector('input');if(max){input.min=min||0;input.max=max;input.dataset.unit=unit;}
  if(key==='impact'){
   input.ondblclick=()=>changeMusic(key,100);
   input.title='Deformazione rapida sui colpi. Regola Rilascio per variare il tempo di ritorno.';
  }
  if(key==='evolution'){
   input.ondblclick=()=>changeMusic(key,100);
   input.title='Doppio clic per tornare al 100%';
   input.setAttribute('aria-describedby',editor?'pc-shape-editor':'pc-shape-flow');
  }
  input.oninput=()=>changeMusic(key,max?+input.value:input.checked);
  input.addEventListener('keydown',e=>e.stopPropagation());
  params.append(label);
 }
 const routing=document.createElement('details');routing.className='pc-routing';routing.open=false;
 routing.innerHTML='<summary>Modifica risposta rapida</summary><div class="pc-routing-head"><span>Destinazione</span><span>Segnale</span><span>Quantità</span></div>';
 const routeRows=[];
 for(const [id,[name]] of Object.entries(musicRoutes)){
  const row=document.createElement('div');row.className='pc-routing-row';
  row.innerHTML='<span>'+name+'</span><select aria-label="Segnale per '+name+'">'+Object.entries(musicInputs).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select><input aria-label="'+name+'" type="range" min="-100" step="1" max="100" data-pc="'+id+'" data-unit="%"><output></output>';
  const select=row.querySelector('select'),input=row.querySelector('input');
  select.onchange=()=>changeMusic(id+'Source',select.value);
  input.oninput=()=>changeMusic(id,+input.value);
  input.ondblclick=()=>changeMusic(id,0);
  row.onkeydown=e=>e.stopPropagation();
  routeRows.push({id,row,select,input});routing.append(row);
 }
 const reset=document.createElement('button');reset.type='button';reset.textContent='Ripristina assegnazioni';reset.onclick=()=>{
  for(const [id,[,src,v]] of Object.entries(musicRoutes)){musicSettings[id+'Source']=src;musicSettings[id]=v;}
  changeMusic('body',musicSettings.body);
 };
 routing.append(reset);
 const links=mountLinks(panel,getStates,editor,open,enable);
 const base=document.createElement('details');base.className='pc-base';
 base.innerHTML='<summary>Ingresso e tempo</summary>';
 base.append(panel.querySelector(':scope > small'));
 const general=params.querySelector('[data-pc="strength"]').parentElement;
 const impact=params.querySelector('[data-pc="impact"]').parentElement;
 const evolution=params.querySelector('[data-pc="evolution"]').parentElement;
 const quick=params.querySelector('[data-pc="quick"]').parentElement;
 for(const n of [...params.children])if(n!==general&&n!==impact&&n!==quick&&n!==evolution)base.append(n);
 const autoNote=document.createElement('small');autoNote.className='pc-flow-note';
 autoNote.id=editor?'pc-shape-editor':'pc-shape-flow';
 autoNote.textContent='Impulso elastico segue i colpi. Evoluzione forma segue le frasi musicali. Rilascio regola il ritorno. I collegamenti manuali hanno la precedenza.';
 const score=editor?base.querySelector('[data-pc=sceneScore]').parentElement:null;
 if(score)evolution.before(score);
 const partsResponse=document.createElement('details');
 partsResponse.className='pc-base';
 partsResponse.innerHTML='<summary>Crescita sul ritmo</summary><small>I bassi allungano gli steli, gli accenti aprono i rami, gli acuti muovono le foglie. I fiori seguono l’attacco e il rilascio. A zero resta la crescita della timeline.</small>';
 for(const [key,name] of [['stemImpact','Steli'],['branchImpact','Rami'],['leafImpact','Foglie'],['flowerImpact','Fiori']]){
  const row=document.createElement('label');
  row.innerHTML='<span>'+name+'</span><input type="range" min="0" max="180" data-pc="'+key+'" data-unit="%"><output></output>';
  const input=row.querySelector('input');
  input.oninput=()=>changeMusic(key,+input.value);
  input.ondblclick=()=>changeMusic(key,100);
  partsResponse.append(row);
 }
 const advanced=document.createElement('details');advanced.className='pc-advanced';
 advanced.innerHTML='<summary>Risposta, assegnazioni e prove</summary>';
 advanced.append(autoNote,partsResponse,base,quick,routing,links.root,test);
 params.append(advanced);
 function showPlantControls(){
  const hidden=impact.hidden||!getStates().some(s=>s&&hasBotanicalGrowth(s));
  if(partsResponse.hidden!==hidden)partsResponse.hidden=hidden;
 }
 function syncMode(){
  const auto=!!flowAuto()||editor&&musicSettings.sceneScore&&!musicSettings.custom;
  if(score)score.hidden=musicSettings.custom;
  impact.hidden=editor&&musicSettings.custom||!auto&&!musicSettings.quick;
  showPlantControls();
  evolution.hidden=autoNote.hidden=!auto;quick.hidden=auto;
  for(const key of ['zoom','light','motion','followSections']){
   base.querySelector('[data-pc="'+key+'"]').parentElement.hidden=auto;
  }
  routing.hidden=auto||editor&&musicSettings.custom||!musicSettings.quick;
 }
 panel.addEventListener('keydown',e=>e.stopPropagation());
 panel.addEventListener('toggle',e=>{if(e.newState==='open'){syncMode();position();}});
 function position(){
  const r=wrap.getBoundingClientRect();
  panel.style.left=Math.max(6,Math.min(innerWidth-panel.offsetWidth-8,r.right-panel.offsetWidth))+'px';
  panel.style.top=Math.max(6,Math.min(innerHeight-panel.offsetHeight-6,r.bottom+6))+'px';
 }
 function open(){
  syncMode();
  if(!panel.matches(':popover-open'))panel.showPopover();
  const r=wrap.getBoundingClientRect();
  panel.style.left=Math.max(6,Math.min(innerWidth-panel.offsetWidth-8,r.right-panel.offsetWidth))+'px';
  panel.style.top=Math.min(innerHeight-panel.offsetHeight-6,r.bottom+6)+'px';
 }
 menu.onclick=()=>panel.matches(':popover-open')?panel.hidePopover():open();
 panel.querySelector('header button[aria-label]').onclick=()=>panel.hidePopover();
 wrap.oncontextmenu=e=>{if(panel.contains(e.target))return;e.preventDefault();open();};
 main.onclick=go.onclick=()=>{
  if(!musicStatus().active)open();
  else if(panel.matches(':popover-open'))panel.hidePopover();
  void startMusic();
 };
 let last=0,connected=false;
 const levels=panel.querySelector('.pc-level');
 const stems=document.createElement('div');
 stems.className='pc-parts';
 stems.setAttribute('role','group');stems.setAttribute('aria-label','Componenti musicali stimate');
 const parts=[['bassLine','Basso','Note gravi sostenute'],['drums','Ritmo','Attacchi della batteria'],['harmonic','Armonie','Accompagnamento e note tenute'],['voiced','Voce','Stima della linea vocale, anche alcuni strumenti possono attivarla']];
 for(const [key,name,hint] of parts){
  const item=document.createElement('span');
  item.dataset.part=key;item.textContent=name;item.title=hint;stems.append(item);
 }
 advanced.append(stems);
 function showParts(p){
  for(let i=0;i<parts.length;i++){
   const k=parts[i][0],item=stems.children[i];
   const percent=Math.round(100*(p?.signal&&Number.isFinite(p[k])?p[k]:0));
   if(item.dataset.value===String(percent))continue;
   item.dataset.value=percent;
   item.style.setProperty('--energy',percent+'%');
  }
 }
 const hint=panel.querySelector('p');
 function describe(status){
  const {active,pending,message,source,label,state}=status;
  const info=message||(active?source+' · '+label:state==='idle'?'Assegna il suono ai parametri della scena.':label);
  if(hint.textContent!==info)hint.textContent=info;
  const title=state==='test'?'Ferma la prova muta':pending?'Annulla collegamento':active?source+' · '+label+'. Premi per scollegare.':'Sincronizza con la musica del computer, senza microfono';
  if(main.title!==title)main.title=title;
  if(main.dataset.state!==state)main.dataset.state=state;
 }
 subscribeMusic({
  refresh(){
   links.refresh();
   const status=musicStatus(),{active,pending,signal}=status;
   if(active&&status.state!=='test'&&!connected&&panel.matches(':popover-open'))panel.hidePopover();connected=active;
   main.setAttribute('aria-pressed',String(active));main.lastChild.textContent=status.state==='test'?'Prova muta':pending?'Attendo…':'Audio PC';
   test.hidden=!!(status.connected||pending);
   [...test.children].forEach((button,i)=>button.setAttribute('aria-pressed',String(i===status.index)));
   swap.hidden=!active||pending||status.state==='test';
   go.textContent=status.state==='test'?'Ferma prova':pending?'Annulla':active?'Scollega':'Collega audio PC';go.disabled=false;
   if(!signal){last=0;showParts(null);for(const level of levels.querySelectorAll('span'))level.style.setProperty('--energy','0%');for(const bar of bars)bar.style.height='2px';levels.lastChild.textContent='— BPM';}
   describe(status);
   syncMode();
   if(!signal)links.meter(null);
   for(const {select,id,row} of routeRows){
    select.value=musicSettings[id+'Source'];row.classList.toggle('muted',!musicSettings[id]);
    if(!signal)row.style.removeProperty('--hit');
   }
   for(const input of params.querySelectorAll('input')){
    const k=input.dataset.pc;if(!k)continue;
    if(input.type==='range'){input.value=musicSettings[k];
     const percent=50+Number(input.value)/2;
     if(input.min==='-100'){
      input.style.setProperty('--from',Math.min(percent,50)+'%');input.style.setProperty('--to',Math.max(percent,50)+'%');
     }
     input.nextSibling.textContent=(input.min==='-100'&&+input.value>0?'+':'')+input.value+input.dataset.unit;input.disabled=editor&&k==='motion'&&musicSettings.custom;}
    else input.checked=musicSettings[k];
    if(k==='evolution')input.setAttribute('aria-valuetext',input.value+'%');
   }
  },
  meter(p,t){
   if(t-last<32||!wrap.offsetWidth)return;
   last=t;
   if(panel.matches(':popover-open')){links.meter(p);showParts(p);showPlantControls();}
   if(panel.matches(':popover-open'))for(const {row,id} of routeRows)row.style.setProperty('--hit',Math.min(1,Math.abs(p.routes?.[id]||0))*100+'%');
   [p.low,p.mid,p.high].forEach((v,i)=>{bars[i].style.height=(3+13*v)+'px';levels.children[i].style.setProperty('--energy',v*100+'%');});
   const tempo=p.bpm?p.bpm+' BPM':'— BPM';
   if(levels.lastChild.textContent!==tempo)levels.lastChild.textContent=tempo;
   describe(musicStatus());
  }
 });
 return wrap;
}
