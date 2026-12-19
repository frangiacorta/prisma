import {PRESET_FAMILIES,familyName} from './preset-families.js?v=aade9976d11e';
import {CREATION_GROUPS,REFERENCE_FAMILIES,REFERENCE_PRESETS} from './reference-presets.js?v=aade9976d11e';
// Browsing only: selection keeps the existing preset handlers and undo history.
const clean=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const memory={library:{query:'',category:'',family:''},saved:{query:'',family:'',sort:'recent'}};
let savedController;
function field(label,control){const row=document.createElement('label');row.className='field';row.append(label,control);control.setAttribute('aria-label',label);return row;}
function select(label,options,value){const el=document.createElement('select');for(const [key,name] of options){const o=document.createElement('option');o.value=key;o.textContent=name;el.append(o);}el.value=value;return [field(label,el),el];}
function search(value){const input=document.createElement('input');input.type='search';input.placeholder='Cerca per nome';input.value=value;return [field('Cerca preset o esempio',input),input];}
function bar(root,id){root.querySelector('#'+id)?.remove();const el=document.createElement('div');el.id=id;el.className='preset-browser';return el;}
export function referenceCards(){
 return REFERENCE_PRESETS.map(({file,image,family,name,description,aliases=[]})=>{
  const card=document.createElement('button');card.type='button';card.className='preset';
  card.dataset.recipeFile=file;card.dataset.family=family;card.dataset.searchAliases=aliases.join(' ');card.setAttribute('aria-label','Carica '+name);
  const img=document.createElement('img');img.className='preset-image';img.alt='';img.loading='lazy';img.decoding='async';img.src=image;
  const title=document.createElement('span');title.className='preset-name';title.textContent=name;
  const sub=document.createElement('span');sub.className='preset-sub';sub.textContent=description;
  card.append(img,title,sub);return card;
 });
}
function groupByFamily(grid,cards,families){
 const groups=families.map(([key,name])=>[key,name,cards.filter(card=>card.dataset.family===key)
  .sort((a,b)=>a.querySelector('.preset-name').textContent.localeCompare(b.querySelector('.preset-name').textContent,'it'))]);
 renderGroups(grid,groups);
}
function groupCreations(grid){
 const cards=referenceCards(),byFile=new Map(cards.map(card=>[card.dataset.recipeFile,card]));
 renderGroups(grid,CREATION_GROUPS.map(([key,name,entries])=>[key,name,entries.map(entry=>byFile.get(entry.file))]));
 return cards;
}
function renderGroups(grid,groups){
 grid.replaceChildren();
 for(const [key,name,items] of groups){
  if(!items.length)continue;
  const group=document.createElement('section');group.className='preset-family';group.dataset.familyGroup=key;
  const title=document.createElement('h3');title.textContent=name;
  const list=document.createElement('div');list.className='preset-family-items';
  list.append(...items);group.append(title,list);grid.append(group);
 }
}
function presetWords(card){
 const family=card.dataset.recipeFile?REFERENCE_FAMILIES.find(([key])=>key===card.dataset.family)?.[1]:card.dataset.family&&familyName(card.dataset.family);
 return [card.textContent,card.dataset.searchAliases,family,
  card.dataset.recipeFile?.split('/').pop().replace('.prisma.json','').replaceAll('-',' '),
  card.dataset.recipeFile?'moodboard reference ricostruzione':''].filter(Boolean).join(' ');
}
function hideEmptyFamilies(root){
 for(const group of root.querySelectorAll('[data-family-group]'))group.hidden=![...group.querySelectorAll('.preset')].some(card=>!card.hidden);
}
function clearFilters(reset){
 const button=document.createElement('button');
 button.type='button';button.className='catalog-clear';button.textContent='Azzera filtri';
 button.onclick=reset;
 return button;
}
function mountCatalogKeys(dialog){
 if(!dialog||dialog.dataset.catalogKeys)return;
 dialog.dataset.catalogKeys='true';
 const activePanel=()=>dialog.querySelector('[role=tabpanel]:not([hidden])');
 const focusSearch=()=>{
  const search=activePanel()?.querySelector('input[type=search]');
  if(!search?.getClientRects().length)return false;
  search.focus({preventScroll:true});
  return true;
 };
 // Keep keyboard tab selection intact while making keyboard search immediate on open.
 new MutationObserver(()=>{
  if(dialog.open&&matchMedia('(min-width:901px)').matches)focusSearch();
 }).observe(dialog,{attributes:true,attributeFilter:['open']});
 dialog.addEventListener('keydown',event=>{
  if(event.isComposing||event.altKey||event.shiftKey)return;
  const search=event.target.matches('input[type=search]');
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='f'){
   if(focusSearch()){event.preventDefault();document.activeElement.select();}
   return;
  }
  if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Enter'].includes(event.key))return;
  const selector='[data-recipe-file],[data-favorite-id],[data-mood]';
  if(!search&&!event.target.matches(selector))return;
  const buttons=[...activePanel().querySelectorAll(selector)].filter(b=>b.getClientRects().length);
  if(!buttons.length)return;
  if(search){
   if(event.key==='Enter'||event.key==='ArrowDown'){
    event.preventDefault();
    if(event.key==='Enter'&&buttons.length===1)buttons[0].click();
    else buttons[0].focus();
   }
   return;
  }
  if(event.key==='Enter')return;
  event.preventDefault();
  const index=buttons.indexOf(event.target),forward=['ArrowRight','ArrowDown'].includes(event.key);
  let next=buttons[index+(forward?1:-1)];
  if(['ArrowDown','ArrowUp'].includes(event.key)){
   const row=event.target.getBoundingClientRect();
   const rows=buttons.map(button=>({button,rect:button.getBoundingClientRect()}))
    .filter(({rect})=>forward?rect.top>=row.bottom-1:rect.bottom<=row.top+1);
   const distance=({rect})=>Math.abs(rect.top-row.top)+Math.abs(rect.left-row.left)*.35;
   rows.sort((a,b)=>distance(a)-distance(b));
   next=rows[0]?.button;
  }
  if(next)next.focus();else if(!forward)focusSearch();
 });
}
export function mountGalleryReferences(panel){
 const grid=panel.querySelector('#gallery-reference-grid'),cards=groupCreations(grid);
 const search=panel.querySelector('#gallery-reference-search'),family=panel.querySelector('#gallery-reference-family'),status=panel.querySelector('#gallery-reference-count');
 for(const [value,name] of REFERENCE_FAMILIES)family.add(new Option(name,value));
 const reset=()=>{search.value='';family.value='';filter();};
 const clear=clearFilters(()=>{reset();search.focus();});
 const filters=panel.querySelector('.catalog-filters');
 filters.append(clear,status);
 search.placeholder='Nome, autore o tecnica';
 const terms=cards.map(card=>clean(presetWords(card)));
 function filter(){
  const words=clean(search.value).trim().split(/\s+/).filter(Boolean);let shown=0;
  cards.forEach((card,i)=>{
   card.hidden=!!family.value&&card.dataset.family!==family.value||!words.every(word=>terms[i].includes(word));
   if(!card.hidden)shown++;
  });
  hideEmptyFamilies(grid);
  clear.disabled=!search.value&&!family.value;
  status.textContent=shown?(shown===1?'1 scena':shown+' scene'):'Nessuna scena';
  panel.closest('.dialog-body').scrollTop=0;
 }
 search.addEventListener('input',filter);family.addEventListener('change',filter);filter();
 return reset;
}
export function mountPresetLibrary(root,categories){
 const presets=root.querySelector('#presets');if(presets)groupByFamily(presets,[...presets.querySelectorAll('.preset')],PRESET_FAMILIES);
 groupCreations(root.querySelector('#library-reference-grid'));
 root.querySelector('.reference-total').textContent=String(REFERENCE_PRESETS.length);
 const prefs=memory.library,toolbar=bar(root,'preset-browser'),[queryRow,query]=search(prefs.query),[categoryRow,category]=select('Mostra',[['','Tutti'],['reference','Creazioni Prisma'],['complete','Scene complete'],...categories.filter(([id])=>id!=='library').map(([id,label])=>[id,'Solo '+label.toLowerCase()])],prefs.category);
 const count=document.createElement('p');count.className='preset-results';count.setAttribute('role','status');const clear=document.createElement('button');clear.type='button';clear.className='quiet';clear.textContent='Azzera ricerca';const [familyRow,family]=select('Famiglia delle scene',[['','Tutte le famiglie'],...REFERENCE_FAMILIES],prefs.family);toolbar.append(queryRow,categoryRow,familyRow,clear,count);root.prepend(toolbar);
 const groups=[...root.querySelectorAll('[data-library-category]')];
 const cards=[...root.querySelectorAll('[data-library-category] button:not(.parameter-info),[data-library-category] select')];
 const homes=new Map(cards.map(card=>[card,card.closest('[data-library-category]')]));
 for(const card of cards){card.dataset.libraryItem='true';if(card.tagName==='BUTTON')card.classList.add('library-item');card.title=(['complete','reference'].includes(homes.get(card).dataset.libraryCategory)?'Apri scena':'Applica solo '+homes.get(card).querySelector('summary').textContent.toLowerCase())+' · '+card.textContent.trim();}
 const disclosures=[...root.querySelectorAll('[data-library-category] details')];const originalOpen=new Map([...groups,...disclosures].map(d=>[d,d.open]));
 query.placeholder='Cerca per nome, autore o tecnica';
 queryRow.firstChild.textContent='Cerca in Libreria';
 category.options[0].textContent='Tutti i tipi';
 const saved=root.querySelector('#library-saved');
 if(saved){
  const links=document.createElement('div'),grid=document.createElement('button'),colors=document.createElement('button');
  links.className='library-links';
  grid.type=colors.type='button';
  grid.textContent='Galleria';grid.title='Apri le creazioni Prisma in griglia';
  colors.textContent='Palette';colors.dataset.paletteBrowse='';
  grid.onclick=()=>{
   document.querySelector('#gallery-open').click();
   document.querySelector('#gallery-tab-reference').click();
   const search=document.querySelector('#gallery-reference-search');
   search.value=query.value;document.querySelector('#gallery-reference-family').value=family.value;
   search.dispatchEvent(new Event('input'));
  };
  saved.before(links);links.append(grid,saved,colors);
  for(const button of links.children)button.setAttribute('aria-haspopup','dialog');
 }
 query.addEventListener('keydown',event=>{
  if(event.isComposing||!['ArrowDown','Enter'].includes(event.key))return;
  const matches=cards.filter(card=>!card.hidden&&card.getClientRects().length);
  if(!matches.length)return;
  event.preventDefault();
  if(event.key==='Enter'&&matches.length===1&&matches[0].tagName==='BUTTON')matches[0].click();
  else matches[0].focus();
 });
 function filter(){
  prefs.query=query.value;prefs.category=category.value;prefs.family=family.value;const words=clean(query.value).trim().split(/\s+/).filter(Boolean);let shown=0;
  for(const card of cards){
   const group=homes.get(card);
   const haystack=clean([
    presetWords(card),group.querySelector('summary').textContent,card.closest('[data-library-subgroup]')?.dataset.librarySubgroup
   ].filter(Boolean).join(' '));
   const categoryMatches=!category.value||group.dataset.libraryCategory===category.value||category.value==='complete'&&group.dataset.libraryCategory==='reference';
   const match=categoryMatches&&(!family.value||card.dataset.family===family.value)&&words.every(word=>haystack.includes(word));
   card.hidden=!match;if(match)shown++;
  }
  hideEmptyFamilies(root);
  for(const d of [...disclosures].reverse()){d.hidden=![...d.querySelectorAll('[data-library-item]')].some(c=>!c.hidden);d.open=(words.length||category.value||family.value)?!d.hidden:originalOpen.get(d);}
  for(const group of groups){group.hidden=!cards.some(c=>homes.get(c)===group&&!c.hidden);group.open=(words.length||category.value||family.value)?!group.hidden:originalOpen.get(group);}
  count.textContent=shown?(shown===1?'1 risultato':`${shown} risultati`):'Nessun risultato. Prova un altro nome o categoria.';clear.hidden=!query.value&&!category.value&&!family.value;
 }
 query.addEventListener('input',filter);category.addEventListener('change',()=>{if(category.value&&!['complete','reference'].includes(category.value))family.value='';filter();});family.addEventListener('change',()=>{if(family.value&&category.value!=='reference')category.value='complete';filter();});clear.onclick=()=>{query.value='';category.value='';family.value='';filter();query.focus();};filter();
}
export function mountSavedPresets(grid){
 savedController?.abort();savedController=new AbortController();
 mountCatalogKeys(grid.closest('dialog'));
 const empty=grid.parentElement.querySelector('#gallery-empty');
 if(empty&&!empty.querySelector('button')){
  const save=document.createElement('button');
  save.type='button';save.textContent='Salva scena corrente';
  save.onclick=()=>{grid.closest('dialog').close();document.querySelector('#favorite').click();};
  empty.replaceChildren('Qui troverai le tue scene salvate.',save);
 }
 const root=grid.parentElement,prefs=memory.saved,toolbar=bar(root,'saved-preset-browser'),[queryRow,query]=search(prefs.query),[sortRow,sort]=select('Ordina',[['recent','Più recenti'],['name','Nome A–Z']],prefs.sort),count=document.createElement('p');count.className='preset-results';count.setAttribute('role','status');const [familyRow,family]=select('Famiglia',[['','Tutte le famiglie'],...PRESET_FAMILIES],prefs.family);toolbar.append(queryRow,familyRow,sortRow,count);grid.before(toolbar);
 queryRow.firstChild.textContent='Cerca preset';
 query.setAttribute('aria-label','Cerca preset salvati');
 const clear=clearFilters(()=>{query.value='';family.value='';filter();query.focus();});
 toolbar.insertBefore(clear,count);
 toolbar.hidden=!grid.childElementCount;
 function filter(){
  prefs.query=query.value;prefs.family=family.value;prefs.sort=sort.value;
  const cards=[...grid.children];
  cards.sort((a,b)=>sort.value==='name'?a.querySelector('input').value.localeCompare(b.querySelector('input').value,'it'):Number(b.dataset.date)-Number(a.dataset.date));
  const terms=clean(query.value).trim().split(/\s+/);
  let shown=0;
  cards.forEach((card,index)=>{
   const text=clean(card.querySelector('input').value+' '+card.querySelector('.preset-engine').textContent);
   card.hidden=!!family.value&&family.value!==card.dataset.family||!terms.every(term=>text.includes(term));
   if(!card.hidden)shown++;
   if(grid.children[index]!==card)grid.insertBefore(card,grid.children[index]);
  });
  clear.disabled=!query.value&&!family.value;
  count.textContent=shown?shown+' preset':'Nessun preset';
 }
 query.addEventListener('input',filter);sort.addEventListener('change',filter);family.addEventListener('change',filter);grid.addEventListener('change',filter,{signal:savedController.signal});filter();
}
