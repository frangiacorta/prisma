// The same nodes remain the targets of shortcuts, mappings and restored layouts.
export function mountStudio220(){
 const root=document.body, bar=document.querySelector('.topbar .header-actions');
 if(!bar||document.getElementById('pr-tools'))return;
 const tool=document.createElement('button');
 tool.type='button';tool.id='pr-tools';tool.textContent='Progetto';
 bar.prepend(tool);
 const menu=document.createElement('div');
 menu.id='pr-project';menu.popover='auto';menu.setAttribute('role','group');menu.setAttribute('aria-label','Progetto e strumenti');
 document.body.append(menu);tool.popoverTargetElement=menu;
 tool.setAttribute('aria-expanded','false');
 const action=(group,name,fn)=>{
  const button=document.createElement('button');button.type='button';button.textContent=name;
  button.onclick=()=>{menu.hidePopover();fn();};group.append(button);return button;
 };
 function project(){
  menu.replaceChildren();
  for(const [heading,items] of [
   ['Progetto',[['#reset','Nuova creazione'],['#gallery-open','Apri o importa preset'],['#compare-pin','Conserva versione'],['#compare-open','Confronta versioni']]],
   ['Varianti',[['#similar','Esplora varianti'],['#randomize','Variazione casuale'],['#random-settings','Imposta casualità']]],
   ['Studio',[['.topbar .ultra-open','Fluoddity e RTX'],['.topbar .moodboard-link','Moodboard'],['#td-open','TouchDesigner'],['#performance-open','Prestazioni'],['#guide-open','Guida pratica'],['.rack-assistant','Assistente']]],
   ['Strumenti',[...document.querySelectorAll('.workflow-menu-body button')].map(b=>[b,b.textContent])]
  ]){
   const section=document.createElement('section'),title=document.createElement('strong');title.textContent=heading;section.append(title);
   for(const [target,label] of items){
    const src=typeof target==='string'?document.querySelector(target):target;
    if(!src||src.hidden)continue;
    const b=action(section,label,()=>src.click());b.disabled=!!src.disabled;b.title=src.title;
   }
   if(section.children.length>1)menu.append(section);
  }
  const expanded=root.classList.contains('pr-tools-open');
  const more=action(menu,expanded?'Nascondi strumenti secondari':'Mostra strumenti secondari',()=>{
   root.classList.toggle('pr-tools-open',!expanded);tool.focus();
  });
  more.className='pr-extras';more.title='Qualità, posizionamento, seme e opzioni di visualizzazione';
 }
 const positionMenu=()=>{const r=tool.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.right-menu.offsetWidth))+'px';menu.style.top=(r.bottom+7)+'px';};
 menu.addEventListener('beforetoggle',e=>{if(e.newState==='open')project();tool.setAttribute('aria-expanded',String(e.newState==='open'));});
 menu.addEventListener('toggle',()=>{if(menu.matches(':popover-open'))positionMenu();});
 window.addEventListener('resize',()=>{if(menu.matches(':popover-open'))positionMenu();});
 const search=document.getElementById('control-search');
 search.placeholder='Cerca effetto, parametro o preset';
 const controls=document.getElementById('controls');
 root.classList.add('pr-collections');
 // Shortcuts point to real sections so focus, back navigation and saved state agree.
 const paths=[
  ['shape-profile','Deformazioni','M3 6 Q10 0 13 6 T21 5 M3 12 Q10 6 13 12 T21 11 M3 18 Q10 12 13 18 T21 17'],
  ['shape-representation','Granelli e scie','M4 13h5m-6 4h3m12-11h.1M7 6h.1 M14 13a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M21 18a1 1 0 1 1-2 0 1 1 0 1 1 2 0M11 4h.1M18 10h.1'],
  ['Filamenti','Filamenti','M3 21C12 18 2 8 12 3M6 21C15 16 6 8 18 4M10 21C19 16 12 11 22 7'],
  ['shape-fibres','Reticolo','M3 9L10 3L21 8L16 20L5 18Z M3 9L13 11L16 20 M5 18L13 11L21 8 M10 3L13 11'],
  ['shape-layers','Veli e strati','M2 9L12 3L22 9L12 15Z M2 13L12 19L22 13 M2 17L12 23L22 17'],
  ['shape-structure','Gusci e frattali','M12 2C-1 0 -2 22 12 22C26 22 24 6 13 6C4 6 4 18 12 18C18 18 17 10 12 10C10 10 9 14 12 14'],
  ['Cellule','Cellule e spine','M12 3L19 7V14L12 18L5 14V7ZM12 3V1 M5 7L2 5M19 7L22 5M12 18V22M5 14L2 16M19 14L22 16M9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0'],
  ['shape-botanical','Botanica','M12 22V10 Q12 3 21 3Q21 12 12 12 M12 17Q3 17 3 8Q12 8 12 17'],
  ['shape-growth','Petali e radici','M12 13C5 6 12 1 12 1S19 6 12 13Z M12 13Q2 14 2 7Q8 6 12 13Q16 6 22 7Q22 14 12 13V22M8 19L12 15L16 19'],
  ['Crescita e','Simulazioni','M3 18Q6 16 8 11T15 6L20 3M8 11L14 12L19 18 M4 5L8 11M16 14l5-3M6 15L11 21'],
  ['Campo','Campo spaziale','M2 6Q12 1 22 6M2 12Q12 8 22 12M2 18Q12 15 22 18 M6 2Q11 12 6 22M17 2Q21 12 17 22']
 ];
 function sectionList(){
  const base=controls.querySelector(':scope > #shape-base');
  if(!base||base.querySelector('.pr-overview'))return;
  const grid=document.createElement('nav');grid.className='pr-overview';grid.setAttribute('aria-label','Sezioni della forma');
  const sections=[...controls.querySelectorAll(':scope>details.control-details')];
  for(const [key,name,d] of paths){
   const section=sections.find(el=>el.id===key||el.querySelector('summary')?.textContent.trim().startsWith(key));
   if(!section)continue;
   const summary=section.querySelector('summary');
   const b=document.createElement('button');b.type='button';b.title=summary.firstChild?.textContent?.trim()||name;
   b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg><span>'+name+'</span>';
   if(section.id)b.setAttribute('aria-controls',section.id);
   const update=()=>b.setAttribute('aria-expanded',String(section.open));
   update();section.addEventListener('toggle',update);
   b.onclick=()=>controls.dispatchEvent(new CustomEvent('prisma-section',{detail:{section,summary}}));grid.append(b);
  }
  const all=document.createElement('button');all.className='pr-all';all.type='button';
  all.textContent='Indice completo ›';all.onclick=()=>document.getElementById('desk-section-index').click();grid.append(all);
  base.append(grid);
 }
 new MutationObserver(()=>{controls.classList.remove('pr-show-all');sectionList();}).observe(controls,{childList:true});
 sectionList();
 const desktop=matchMedia('(min-width:901px)');
 const view=document.querySelector('.desk-view-menu'),panel=view?.querySelector(':scope > div');
 const restore=[];
 if(panel){
  for(const [selector,label] of [['.preview-performance .still-switch','Rifinisci a scena ferma'],['#fullscreen','Schermo intero  ·  F']]){
   const btn=document.querySelector(selector);
   if(!btn)continue;
   const home=document.createComment(selector),original=[...btn.childNodes];
   btn.before(home);
   const name=document.createElement('span');name.className='pr-view-label';name.textContent=selector==='#fullscreen'?label:' a scena ferma';
   if(selector==='#fullscreen')btn.addEventListener('click',()=>view.open=false);
   restore.push(()=>{
    if(desktop.matches){panel.append(btn);if(selector==='#fullscreen')btn.replaceChildren(name);else btn.append(name);}
    else{home.after(btn);btn.replaceChildren(...original);}
   });
  }
  const position=()=>restore.forEach(fn=>fn());
  position();desktop.addEventListener('change',position);
 }
 root.classList.add('pr-studio');
}