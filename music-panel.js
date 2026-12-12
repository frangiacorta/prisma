import {musicInputs,musicRoutes,subscribeMusic,musicStatus,startMusic,musicSettings,changeMusic} from './pc-music.js?v=2954fa7a2130';
export function mountMusic(editor=false){
 const wrap=document.createElement('div');wrap.className='pc-music';
 wrap.innerHTML='<button type="button" class="pc-listen" aria-pressed="false"><span class="pc-meter" aria-hidden="true"><i></i><i></i><i></i></span><span>Audio PC</span></button><button type="button" class="pc-options" aria-label="Regola risposta alla musica" title="Regola risposta alla musica">⌄</button>';
 const main=wrap.firstChild,menu=wrap.lastChild,bars=[...main.querySelectorAll('i')];
 const panel=document.createElement('div');panel.className='pc-music-panel';panel.popover='auto';
 panel.innerHTML='<header><strong>Audio PC</strong><button type="button" aria-label="Chiudi">×</button></header><p role="status"></p><div class="pc-level"><span>Bassi</span><span>Medi</span><span>Alti</span><b>— BPM</b></div><div class="pc-params"></div><small>Spotify desktop → Schermo intero → Condividi audio di sistema. Per ascoltare solo una scheda, selezionala con il suo audio. Prisma chiude subito il video. L’analisi resta sul PC, senza registrazione.</small><button type="button" class="pc-go"></button>';
 wrap.append(panel);
 const go=panel.querySelector('.pc-go'),params=panel.querySelector('.pc-params');
 for(const [key,name,max,unit,min] of [['strength','Intensità',150,'%'],['zoom','Pulsazione',100,'%'],['light','Luce',100,'%'],['motion','Movimento 3D',100,'%'],['release','Rilascio',450,' ms',40],['delay','Ritardo video',250,' ms'],['tempo','Segui i BPM in regia'],...(editor?[['custom','Usa le assegnazioni di Audio']]:[])]){
  const label=document.createElement('label');
  label.innerHTML='<span>'+name+'</span><input data-pc="'+key+'" type="'+(max?'range':'checkbox')+'"><output></output>';
  const input=label.querySelector('input');if(max){input.min=min||0;input.max=max;input.dataset.unit=unit;}
  input.oninput=()=>changeMusic(key,max?+input.value:input.checked);
  input.addEventListener('keydown',e=>e.stopPropagation());
  params.append(label);
 }
 const routing=document.createElement('details');routing.className='pc-routing';routing.open=true;
 routing.innerHTML='<summary>Risposta alla musica</summary><div class="pc-routing-head"><span>Destinazione</span><span>Segnale</span><span>Quantità</span></div>';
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
 routing.append(reset);params.append(routing);
 function open(){
  if(!panel.matches(':popover-open'))panel.showPopover();
  const r=wrap.getBoundingClientRect();
  panel.style.left=Math.max(6,Math.min(innerWidth-panel.offsetWidth-8,r.right-panel.offsetWidth))+'px';
  panel.style.top=Math.min(innerHeight-panel.offsetHeight-6,r.bottom+6)+'px';
 }
 menu.onclick=()=>panel.matches(':popover-open')?panel.hidePopover():open();
 panel.querySelector('header button').onclick=()=>panel.hidePopover();
 wrap.oncontextmenu=e=>{if(panel.contains(e.target))return;e.preventDefault();open();};
 main.onclick=go.onclick=()=>{
  if(!musicStatus().active)open();
  else if(panel.matches(':popover-open'))panel.hidePopover();
  void startMusic();
 };
 let last=0,connected=false;
 const levels=panel.querySelector('.pc-level');
 const hint=panel.querySelector('p');
 subscribeMusic({
  refresh(){
   const {active,pending,message,source}=musicStatus();
   if(active&&!connected&&panel.matches(':popover-open'))panel.hidePopover();connected=active;
   main.setAttribute('aria-pressed',String(active));main.lastChild.textContent=pending?'Attendo…':'Audio PC';
   main.title=active?'Ferma la risposta alla musica':'Sincronizza con la musica del computer, senza microfono';
   go.textContent=pending?'Seleziona la sorgente nel browser':active?'Ferma audio PC':'Collega audio PC';go.disabled=pending;
   if(!active){for(const level of levels.querySelectorAll('span'))level.style.removeProperty('--energy');for(const bar of bars)bar.style.height='';levels.lastChild.textContent='— BPM';}
   hint.textContent=message||(active?source+' · in ascolto':'Scegli un segnale per ogni riga. Doppio clic sul cursore per azzerarlo.');
   routing.hidden=editor&&musicSettings.custom;
   for(const {select,id,row} of routeRows){
    select.value=musicSettings[id+'Source'];row.classList.toggle('muted',!musicSettings[id]);
    if(!active)row.style.removeProperty('--hit');
   }
   for(const input of params.querySelectorAll('input')){
    const k=input.dataset.pc;
    if(input.type==='range'){input.value=musicSettings[k];
     const percent=50+Number(input.value)/2;
     if(input.min==='-100'){
      input.style.setProperty('--from',Math.min(percent,50)+'%');input.style.setProperty('--to',Math.max(percent,50)+'%');
     }
     input.nextSibling.textContent=(input.min==='-100'&&+input.value>0?'+':'')+input.value+input.dataset.unit;input.disabled=editor&&k==='motion'&&musicSettings.custom;}
    else input.checked=musicSettings[k];
   }
  },
  meter(p,t){
   if(t-last<32||!wrap.offsetWidth)return;
   last=t;
   if(panel.matches(':popover-open'))for(const {row,id} of routeRows)row.style.setProperty('--hit',Math.min(1,Math.abs(p.routes?.[id]||0))*100+'%');
   [p.low,p.mid,p.high].forEach((v,i)=>{bars[i].style.height=(3+13*v)+'px';levels.children[i].style.setProperty('--energy',v*100+'%');});
   const tempo=p.bpm?p.bpm+' BPM':'— BPM';
   if(levels.lastChild.textContent!==tempo)levels.lastChild.textContent=tempo;
   const info=musicStatus().source+(p.active?' · in ascolto':' · nessun suono rilevato');
   if(hint.textContent!==info)hint.textContent=info;
  }
 });
 return wrap;
}
