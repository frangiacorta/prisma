import {PRESET_FAMILIES,familyName} from './preset-families.js?v=bef24080a737';
import {CREATION_GROUPS,REFERENCE_FAMILIES,REFERENCE_PRESETS} from './reference-presets.js?v=bef24080a737';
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
export function mountGalleryReferences(panel){
 const grid=panel.querySelector('#gallery-reference-grid'),cards=groupCreations(grid);
 const search=panel.querySelector('#gallery-reference-search'),family=panel.querySelector('#gallery-reference-family'),status=panel.querySelector('#gallery-reference-count');
 for(const [value,name] of REFERENCE_FAMILIES)family.add(new Option(name,value));
 const terms=cards.map(card=>clean(presetWords(card)));
 function filter(){
  const words=clean(search.value).trim().split(/\s+/).filter(Boolean);let shown=0;
  cards.forEach((card,i)=>{
   card.hidden=!!family.value&&card.dataset.family!==family.value||!words.every(word=>terms[i].includes(word));
   if(!card.hidden)shown++;
  });
  hideEmptyFamilies(grid);
  status.textContent=shown?(shown===1?'1 scena':shown+' scene'):'Nessuna scena corrispondente.';
 }
 search.addEventListener('input',filter);family.addEventListener('change',filter);filter();
 return ()=>{search.value='';family.value='';filter();};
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
 const root=grid.parentElement,prefs=memory.saved,toolbar=bar(root,'saved-preset-browser'),[queryRow,query]=search(prefs.query),[sortRow,sort]=select('Ordina',[['recent','Più recenti'],['name','Nome A–Z']],prefs.sort),count=document.createElement('p');count.className='preset-results';count.setAttribute('role','status');const [familyRow,family]=select('Famiglia',[['','Tutte le famiglie'],...PRESET_FAMILIES],prefs.family);toolbar.append(queryRow,familyRow,sortRow,count);grid.before(toolbar);
 function filter(){prefs.query=query.value;prefs.family=family.value;prefs.sort=sort.value;const cards=[...grid.children];cards.sort((a,b)=>sort.value==='name'?a.querySelector('input').value.localeCompare(b.querySelector('input').value,'it'):Number(b.dataset.date)-Number(a.dataset.date));let shown=0;for(const card of cards){card.hidden=!!family.value&&family.value!==card.dataset.family||!clean(card.querySelector('input').value).includes(clean(query.value).trim());if(!card.hidden)shown++;grid.append(card);}count.textContent=shown?`${shown} preset salvati`:'Nessun preset corrispondente';}
 query.addEventListener('input',filter);sort.addEventListener('change',filter);family.addEventListener('change',filter);grid.addEventListener('change',filter,{signal:savedController.signal});filter();
}
