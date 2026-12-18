// The same nodes remain the targets of shortcuts, mappings and restored layouts.
export function mountStudio220(){
 const root=document.body, bar=document.querySelector('.topbar .header-actions');
 if(!bar||document.getElementById('pr-tools'))return;
 const tool=document.createElement('button');
 tool.type='button';tool.id='pr-tools';tool.textContent='Strumenti';
 tool.title='Nuovo progetto, varianti, confronto, cronologia, interazione, prestazioni e guide';
 bar.prepend(tool);
 function reveal(on){
  root.classList.toggle('pr-tools-open',on);
  tool.setAttribute('aria-pressed',String(on));
 }
 tool.onclick=()=>reveal(!root.classList.contains('pr-tools-open'));
 reveal(false);
 const search=document.getElementById('control-search');
 search.placeholder='Cerca comandi, preset e palette';
 const controls=document.getElementById('controls');
 // Keep the shelf available while filtering. Display the shortcuts where the
 // user is working, rather than duplicating every link under every heading.
 const compact=document.createElement('button');
 compact.type='button';compact.id='pr-library';compact.textContent='Raccolte';
 compact.title='Attivi, fissati, recenti e opzioni di visualizzazione';
 compact.setAttribute('aria-controls','controls');
 const trigger=document.getElementById('desk-section-index');
 if(trigger)trigger.after(compact);
 function shelf(on){
  root.classList.toggle('pr-collections',on);
  compact.setAttribute('aria-expanded',String(on));
  if(on)controls.scrollTop=0;
 }
 compact.onclick=()=>shelf(!root.classList.contains('pr-collections'));
 shelf(false);
 const tab=document.getElementById('tabs');
 tab.addEventListener('click',()=>shelf(false));
 // A section index is useful even on small desktops. Keep the primary
 // controls in view and offer an overview in place, without changing tabs.
 function sectionList(){
  const base=controls.querySelector(':scope > #shape-base');
  if(!base||base.querySelector('.pr-sections'))return;
  const list=document.createElement('button');
  list.type='button';list.className='pr-sections';
  list.innerHTML='<strong>Altre sezioni</strong><span>Deformazioni, fibre, crescita e simulazioni</span>';
  list.setAttribute('aria-expanded','false');
  list.onclick=()=>{
   const all=controls.classList.toggle('pr-show-all');
   list.setAttribute('aria-expanded',String(all));
   list.firstChild.textContent=all?'Nascondi le sezioni chiuse':'Altre sezioni';
   if(all)list.scrollIntoView({block:'start',behavior:'instant'});
  };
  base.append(list);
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