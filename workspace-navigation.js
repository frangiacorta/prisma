import {icon} from './studio-icons.js?v=efbe35b14b66';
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
 const desktop=matchMedia('(min-width:901px)');
 const header=document.querySelector('.topbar'),headerActions=header.querySelector('.header-actions');
 const panelName=head.querySelector('span');
 const back=makeButton('‹','desk-go-back'),trigger=makeButton('Sezioni','desk-section-index');
 back.setAttribute('aria-label','Torna alla vista precedente');back.title='Torna alla vista precedente';
 back.innerHTML=icon('chevronLeft');trigger.insertAdjacentHTML('afterbegin',icon('sections'));
 trigger.id='desk-section-index';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
 trigger.setAttribute('aria-controls','desk-section-picker');
 panelName.before(back);panelName.after(trigger);
 const picker=document.createElement('div');picker.id='desk-section-picker';
 picker.setAttribute('popover','auto');picker.setAttribute('role','dialog');picker.setAttribute('aria-labelledby','desk-section-caption');
 picker.innerHTML='<header><h2 id="desk-section-caption">Sezioni</h2><button type="button" class="desk-picker-close" aria-label="Chiudi indice delle sezioni">'+icon('close')+'</button></header>'+
  '<label class="desk-index-search">'+icon('search')+'<input id="desk-section-filter" type="search" aria-label="Cerca una sezione" placeholder="Cerca una sezione" autocomplete="off"></label>'+
  '<div class="desk-index-columns"><nav class="desk-index-groups" aria-label="Gruppi di sezioni"></nav><div class="desk-index-list" id="desk-section-results" aria-label="Sezioni disponibili"></div></div>'+
  '<p class="desk-index-empty" role="status" hidden>Nessuna sezione trovata.</p>';
 document.body.append(picker);
 const filter=picker.querySelector('input'),list=picker.querySelector('.desk-index-list'),empty=picker.querySelector('.desk-index-empty');
 let currentTab='',entries=[],returning=false;
 const groupList=picker.querySelector('.desk-index-groups'),chosenGroups=new Map();
 const history=[];
 const positions=new Map();
 const interactionChoices=workspace.querySelector('.scene-interaction-options');
 function interactionShortcuts(){
  if(!desktop.matches||!interactionChoices)return;
  for(const [id,tab,label] of [['body-tracking-tool','body','Mani e braccia'],['audio-tool','audio','Audio']]){
   let launch=document.getElementById(id);
   if(!launch){launch=makeButton(label,'tool');launch.id=id;launch.insertAdjacentHTML('afterbegin',icon(tab==='body'?'hands':'audio'));launch.onclick=()=>showTab(tab);}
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
 function goToSection(entry){
  closePicker();remember();
  if(controls.classList.contains('only-changed'))controls.querySelector('#controls-changed')?.click();
  for(let parent=entry.section;parent;parent=parent.parentElement?.closest('details'))parent.open=true;
  entry.summary.focus({preventScroll:true});
  requestAnimationFrame(()=>{
   if(entry.section.isConnected)controls.scrollTop+=entry.section.getBoundingClientRect().top-controls.getBoundingClientRect().top-6;
  });
 }
 function renderIndex(){
  const words=normalized(filter.value.trim()).split(/\s+/).filter(Boolean);
  const families=new Map();
  for(const entry of entries){
   if(!words.every(word=>normalized([...entry.path,entry.summary.dataset.searchAliases||''].join(' ')).includes(word)))continue;
   const name=entry.path[0];if(!families.has(name))families.set(name,[]);
   families.get(name).push(entry);
  }
  const browsing=!words.length&&families.size>1;
  let active=chosenGroups.get(currentTab);
  if(!families.has(active))active=[...families.keys()][0];
  const headings=document.createDocumentFragment(),rows=document.createDocumentFragment();
  for(const [name,items] of families){
   if(browsing){
    const select=makeButton(name,'desk-index-group');select.dataset.indexGroup=name;
    select.setAttribute('aria-pressed',String(name===active));select.setAttribute('aria-controls','desk-section-results');
    select.onclick=()=>{
     if(items.length===1){goToSection(items[0]);return;}
     chosenGroups.set(currentTab,name);renderIndex();
     [...groupList.children].find(button=>button.dataset.indexGroup===name)?.focus({preventScroll:true});
    };
    headings.append(select);if(name!==active)continue;
   }
   const group=document.createElement('section');group.setAttribute('aria-label',name);
   if(!browsing&&items.every(entry=>entry.path.length>1)){
    const title=document.createElement('h3');title.textContent=name;group.append(title);
   }
   for(const entry of items){
    const link=makeButton(entry.name,entry.path.length===1?'desk-index-family':'desk-index-item');
    if(entry.path.length>2){const context=document.createElement('small');context.textContent=entry.path.slice(1,-1).join(' / ');link.append(context);}
    link.onclick=()=>goToSection(entry);group.append(link);
   }
   rows.append(group);
  }
  groupList.replaceChildren(headings);groupList.hidden=!browsing;
  list.replaceChildren(rows);list.scrollTop=0;list.hidden=!families.size;
  empty.hidden=!!families.size;picker.classList.toggle('index-browsing',browsing);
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
  const family=groupList.contains(e.target);
  const options=[...(family?groupList:list).querySelectorAll('button')],i=options.indexOf(document.activeElement);
  if(e.key==='Enter'&&e.target===filter&&options.length){e.preventDefault();options[0].click();return;}
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&!(e.target===filter&&['Home','End'].includes(e.key))){
   e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?options.length-1:i+(e.key==='ArrowDown'?1:-1);
   options[Math.min(options.length-1,Math.max(0,n))]?.focus();
  }else if(e.key==='ArrowRight'&&family){
   e.preventDefault();e.target.click();if(picker.matches(':popover-open'))list.querySelector('button')?.focus();
  }else if(e.key==='ArrowLeft'&&list.contains(e.target)&&!groupList.hidden){
   e.preventDefault();groupList.querySelector('[aria-pressed=true]')?.focus();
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
 const foot=studio.querySelector('.stage-foot'),viewport=studio.querySelector('#viewport'),sceneTools=studio.querySelector('.canvas-tools');
 const title=toolbar.querySelector('.art-title');
 const project=document.createElement('div');project.className='project-desk';
 project.setAttribute('role','group');project.setAttribute('aria-label','Progetto');
 header.insertBefore(project,headerActions);
 for(const [selector,name] of [['#reset','fresh'],['#gallery-open','open'],['#favorite','save'],['.workspace-action-menu:has(#randomize) summary','shuffle'],['.workspace-action-menu:has(#compare-open) summary','compare']]){
  const command=actions.querySelector(selector);if(!command)continue;
  if(!command.title)command.title=command.textContent;
  command.insertAdjacentHTML('afterbegin',icon(name));
 }
 const full=toolbar.querySelector('#fullscreen');
 if(full&&!full.querySelector('svg'))full.insertAdjacentHTML('afterbegin',icon('expand'));
 const sceneHome=document.createComment('Strumenti anteprima');sceneTools.before(sceneHome);
 sceneTools.setAttribute('role','group');sceneTools.setAttribute('aria-label','Strumenti della scena');
 const interactionSummary=sceneTools.querySelector('.scene-interactions > summary');
 interactionSummary.innerHTML=icon('fields')+'<span class="active-scene-tool">Interagisci</span>';
 function dockSceneTools(){
  const docked=desktop.matches&&document.fullscreenElement!==viewport;
  if(docked&&sceneTools.parentElement!==toolbar)toolbar.prepend(sceneTools);
  else if(!docked&&sceneTools.parentElement!==viewport)sceneHome.after(sceneTools);
  sceneTools.classList.toggle('scene-tools-docked',docked);
 }
 document.addEventListener('fullscreenchange',dockSceneTools);
 const actionsHome=document.createComment('Comandi del progetto');actions.before(actionsHome);
 function fitProjectToolbar(){
  if(desktop.matches&&actions.parentElement!==project)project.append(title,actions);
  else if(!desktop.matches&&actions.parentElement===project){toolbar.prepend(title);actionsHome.after(actions);}
  project.hidden=!desktop.matches;
  toolbar.classList.toggle('trim-tools',studio.clientWidth<745);
  toolbar.classList.toggle('mini-tools',studio.clientWidth<560);
  foot.classList.toggle('compact-stage-tools',studio.clientWidth<760);
 }
 // mountDesk lays out the transport before the first observer delivery.
 queueMicrotask(()=>{if(actions.parentElement===studio)actions.before(actionsHome);fitProjectToolbar();});
 const widthObserver=new ResizeObserver(fitProjectToolbar);widthObserver.observe(studio);

 function arrange(){
  dockSceneTools();
  interactionShortcuts();
  tabs.setAttribute('role','toolbar');
  tabs.setAttribute('aria-orientation',desktop.matches?'vertical':'horizontal');
  if(desktop.matches){
   view.querySelector('.desk-view-aspect').append(ratio);view.querySelector('.desk-view-guide').append(guide);
  }else{
   ratioHome.after(ratio);
   if(matchMedia('(min-width:701px)').matches)guideHome.after(guide);
   closePicker();view.open=false;
  }
  view.hidden=!desktop.matches;
 }
 arrange();desktop.addEventListener('change',()=>{arrange();fitProjectToolbar();});
 window.addEventListener('resize',()=>{if(picker.matches(':popover-open'))placePicker();});
 document.addEventListener('pointerdown',e=>{if(view.open&&!view.contains(e.target))view.open=false;});
 view.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();view.open=false;view.querySelector('summary').focus();}});

 const search=document.getElementById('control-search');
 search.insertAdjacentHTML('beforebegin',icon('search'));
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
