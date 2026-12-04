// Index the sections that are actually editable in this scene and detail level.
const normalized=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it');
const sectionSelector='details[data-disclosure-key]';

function sectionsIn(controls){
 const entries=[];
 const parents=new Map();
 for(const section of controls.querySelectorAll(sectionSelector)){
  if(section.closest('[hidden],.desk-editor,.quick-controls'))continue;
  const summary=section.querySelector(':scope > summary');
  if(!summary)continue;
  // Counts, info buttons and switches belong to the controls, not to the name.
  const name=[...summary.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).map(node=>node.textContent.trim()).filter(Boolean).join(' ')
   ||summary.querySelector('label,strong')?.firstChild?.textContent?.trim();
  if(!name)continue;
  const parent=parents.get(section.parentElement.closest(sectionSelector));
  const entry={section,summary,name,path:parent?[...parent.path,name]:[name]};
  parents.set(section,entry);entries.push(entry);
 }
 return entries;
}

function makeButton(label,className){
 const button=document.createElement('button');
 button.type='button';button.className=className;button.textContent=label;
 return button;
}

export function mountWorkspaceNavigation({workspace,tabs,head,controls,showTab,openPanel}){
 const desktop=matchMedia('(min-width:901px)'),wide=matchMedia('(min-width:1280px)');
 const header=document.querySelector('.topbar'),headerActions=header.querySelector('.header-actions');
 const home=document.createComment('Navigazione delle schede');tabs.before(home);
 const panelName=head.querySelector('span');
 const back=makeButton('‹','desk-go-back'),trigger=makeButton('Sezioni','desk-section-index');
 back.setAttribute('aria-label','Torna alla vista precedente');back.title='Torna alla vista precedente';
 trigger.id='desk-section-index';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
 trigger.setAttribute('aria-controls','desk-section-picker');
 panelName.before(back);panelName.after(trigger);
 const picker=document.createElement('div');picker.id='desk-section-picker';
 picker.setAttribute('popover','auto');picker.setAttribute('role','dialog');picker.setAttribute('aria-labelledby','desk-section-caption');
 picker.innerHTML='<header><h2 id="desk-section-caption">Sezioni</h2><button type="button" class="desk-picker-close" aria-label="Chiudi indice delle sezioni">×</button></header><label class="sr-only" for="desk-section-filter">Cerca una sezione</label><input id="desk-section-filter" type="search" placeholder="Cerca una sezione" autocomplete="off"><div class="desk-index-list"></div><p class="desk-index-empty" hidden>Nessuna sezione trovata.</p>';
 document.body.append(picker);
 const filter=picker.querySelector('input'),list=picker.querySelector('.desk-index-list'),empty=picker.querySelector('.desk-index-empty');
 let currentTab='',entries=[],returning=false;
 const history=[];
 const positions=new Map();
 const interactionChoices=workspace.querySelector('.scene-interaction-options');
 function interactionShortcuts(){
  if(!desktop.matches||!interactionChoices)return;
  for(const [id,tab,label] of [['body-tracking-tool','body','Mani e braccia'],['audio-tool','audio','Audio']]){
   let launch=document.getElementById(id);
   if(!launch){launch=makeButton(label,'tool');launch.id=id;launch.onclick=()=>showTab(tab);}
   interactionChoices.append(launch);
  }
 }
 // When a category contains only more categories, expose its choices together.
 // Keep independently editable effects folded until explicitly opened.
 const purelyOrganizational=section=>[...section.children].every(child=>child.matches('summary,details,p.help,.section-reset,.section-defaults'));
 function showChildren(section){
  if(!purelyOrganizational(section))return;
  const children=[...section.querySelectorAll(':scope > details[data-disclosure-key]')];
  for(const child of children){
   if(children.length===1||purelyOrganizational(child)){
    child.open=true;showChildren(child);
   }
  }
 }
 controls.addEventListener('click',event=>{
  if(!desktop.matches||event.target.closest('button,input,select,label'))return;
  const section=event.target.closest('summary')?.parentElement;
  if(section?.matches(sectionSelector)&&!section.open)queueMicrotask(()=>{if(section.open)showChildren(section);});
 });

 function placePicker(){
  const r=trigger.getBoundingClientRect();
  picker.style.left=Math.max(8,Math.min(innerWidth-picker.offsetWidth-8,r.right-picker.offsetWidth))+'px';
  const y=Math.min(r.bottom+7,innerHeight-164);
  picker.style.top=Math.max(8,y)+'px';
  picker.style.maxHeight=Math.max(148,innerHeight-y-12)+'px';
 }
 function closePicker(focus=false){
  if(!picker.matches(':popover-open'))return;
  picker.hidePopover();
  if(focus)trigger.focus({preventScroll:true});
 }
 function remember(){
  if(!currentTab||returning)return;
  const point={tab:currentTab,top:controls.scrollTop};
  const last=history.at(-1);
  if(last?.tab===point.tab&&Math.abs(last.top-point.top)<5)return;
  history.push(point);if(history.length>40)history.shift();back.disabled=false;
 }
 function renderIndex(){
  const query=normalized(filter.value.trim()).split(/\s+/).filter(Boolean);
  const groups=new Map();
  for(const entry of entries){
   const path=normalized(entry.path.join(' '));
   if(!query.every(word=>path.includes(word)))continue;
   const key=entry.path[0];
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(entry);
  }
  const fragment=document.createDocumentFragment();
  for(const [name,items] of groups){
   const group=document.createElement('section');
   group.setAttribute('aria-label',name);
   if(items[0].path.length>1){
    const heading=document.createElement('h3');heading.textContent=name;group.append(heading);
   }
   for(const entry of items){
    const button=makeButton(entry.name,entry.path.length===1?'desk-index-family':'desk-index-item');
    if(entry.path.length>2){
     const context=document.createElement('small');context.textContent=entry.path.slice(1,-1).join(' / ');button.append(context);
    }
    button.addEventListener('click',()=>{
     closePicker();remember();
     const changed=controls.querySelector('#controls-changed');
     if(controls.classList.contains('only-changed'))changed?.click();
     for(let parent=entry.section;parent;parent=parent.parentElement?.closest('details'))parent.open=true;
     entry.summary.focus({preventScroll:true});
     requestAnimationFrame(()=>{
      if(!entry.section.isConnected)return;
      controls.scrollTop+=entry.section.getBoundingClientRect().top-controls.getBoundingClientRect().top-6;
     });
    });
    group.append(button);
   }
   fragment.append(group);
  }
  list.replaceChildren(fragment);empty.hidden=groups.size!==0;
 }
 trigger.onclick=()=>{
  if(picker.matches(':popover-open')){closePicker(true);return;}
  entries=sectionsIn(controls);
  picker.querySelector('h2').textContent='Sezioni · '+panelName.textContent;
  filter.value='';renderIndex();picker.showPopover({source:trigger});placePicker();filter.focus({preventScroll:true});
 };
 picker.addEventListener('toggle',()=>trigger.setAttribute('aria-expanded',String(picker.matches(':popover-open'))));
 picker.querySelector('.desk-picker-close').onclick=()=>closePicker(true);
 filter.oninput=renderIndex;
 picker.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePicker(true);return;}
  const options=[...list.querySelectorAll('button')],i=options.indexOf(document.activeElement);
  if(e.key==='Enter'&&e.target===filter&&options.length){e.preventDefault();options[0].click();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();options[Math.min(options.length-1,Math.max(0,i+(e.key==='ArrowDown'?1:-1)))]?.focus();
  }
  e.stopPropagation();
 });
 back.onclick=()=>{
  const point=history.pop();if(!point)return;
  returning=true;closePicker();
  try{if(point.tab!==currentTab)showTab(point.tab);}finally{returning=false;}
  queueMicrotask(()=>{controls.scrollTop=point.top;});
  back.disabled=history.length===0;
 };
 back.disabled=true;

 const options=workspace.querySelector('.stage-options'),guide=document.getElementById('wallpaper-guide'),ratio=options.querySelector('.select-wrap');
 const guideHome=document.createComment('Guida'),ratioHome=document.createComment('Proporzioni');
 if(options.contains(guide))guide.before(guideHome);else ratio.before(guideHome);
 ratio.before(ratioHome);
 const view=document.createElement('details');view.className='desk-view-menu';view.hidden=true;
 view.innerHTML='<summary title="Proporzioni e guide">Vista <span class="desk-view-ratio"></span></summary><div><span class="desk-field-title">Proporzioni</span><div class="desk-view-aspect"></div><span class="desk-field-title">Guida telefono</span><div class="desk-view-guide"></div></div>';
 options.prepend(view);
 const aspect=ratio.querySelector('select');
 function syncAspect(){view.querySelector('.desk-view-ratio').textContent=aspect.selectedOptions[0]?.textContent.replaceAll(' : ',':').split(' · ')[0]||'';}
 syncAspect();aspect.addEventListener('change',syncAspect);
 guide.addEventListener('change',()=>queueMicrotask(syncAspect));
 const ratioObserver=new MutationObserver(syncAspect);
 ratioObserver.observe(aspect,{childList:true});
 const studio=workspace.querySelector('.studio'),toolbar=studio.querySelector('.stage-toolbar'),actions=studio.querySelector('.random-bar');
 const actionsHome=document.createComment('Comandi del progetto');actions.before(actionsHome);
 function fitProjectToolbar(){
  const inline=desktop.matches&&studio.clientWidth>=820;
  if(inline&&actions.parentElement!==toolbar)toolbar.insertBefore(actions,options);
  else if(!inline&&actions.parentElement===toolbar)actionsHome.after(actions);
  toolbar.classList.toggle('desk-inline-actions',inline);
 }
 // mountDesk lays out the transport before the first observer delivery.
 queueMicrotask(()=>{if(actions.parentElement===studio)actions.before(actionsHome);fitProjectToolbar();});
 const widthObserver=new ResizeObserver(fitProjectToolbar);widthObserver.observe(studio);

 function arrange(){
  interactionShortcuts();
  const pageHeader=wide.matches;
  if(pageHeader&&tabs.parentElement!==header)header.insertBefore(tabs,headerActions);
  else if(!pageHeader&&tabs.parentElement!==workspace)home.after(tabs);
  workspace.classList.toggle('desk-header-nav',pageHeader);
  header.classList.toggle('desk-header-nav',pageHeader);
  if(desktop.matches){
   view.querySelector('.desk-view-aspect').append(ratio);view.querySelector('.desk-view-guide').append(guide);
  }else{
   ratioHome.after(ratio);
   if(matchMedia('(min-width:701px)').matches)guideHome.after(guide);
   closePicker();view.open=false;
  }
  view.hidden=!desktop.matches;
 }
 arrange();wide.addEventListener('change',arrange);desktop.addEventListener('change',arrange);
 window.addEventListener('resize',()=>{if(picker.matches(':popover-open'))placePicker();});
 document.addEventListener('pointerdown',e=>{if(view.open&&!view.contains(e.target))view.open=false;});
 view.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();view.open=false;view.querySelector('summary').focus();}});

 const search=document.getElementById('control-search');
 const shortcut=document.createElement('kbd');shortcut.className='desk-search-key';shortcut.setAttribute('aria-hidden','true');
 shortcut.textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';
 search.after(shortcut);
 document.addEventListener('keydown',event=>{
  if(!desktop.matches||document.body.classList.contains('pg-open')||document.querySelector('dialog[open]'))return;
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
   event.preventDefault();closePicker();openPanel();search.focus();search.select();
  }
 });
 // Use native close handling, including cancellation hooks on long-running exports.
 let backdrop=null;
 const isBackdrop=event=>{
  const dialog=event.target;
  if(dialog.tagName!=='DIALOG'||!dialog.matches(':modal')||dialog.closest('#playground'))return false;
  const bounds=dialog.getBoundingClientRect();
  return event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom;
 };
 document.addEventListener('pointerdown',event=>{backdrop=desktop.matches&&isBackdrop(event)?event.target:null;});
 document.addEventListener('pointerup',event=>{
  const dialog=backdrop;backdrop=null;
  if(!dialog||dialog!==event.target||!isBackdrop(event)||dialog.querySelector('#export-progress:not([hidden])'))return;
  if(dialog.requestClose)dialog.requestClose();
  else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
 });
 return {update(tab){
  syncAspect();
  const title=document.getElementById('art-name');title.title=title.textContent;
  if(tab!==currentTab){
   closePicker();
   if(currentTab){positions.set(currentTab,controls.scrollTop);if(desktop.matches)remember();}
   currentTab=tab;
   if(desktop.matches)queueMicrotask(()=>{if(currentTab===tab)controls.scrollTop=positions.get(tab)||0;});
  }
  trigger.hidden=tab==='library';back.disabled=history.length===0;
 }};
}
