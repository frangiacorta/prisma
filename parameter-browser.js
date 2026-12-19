import {CATEGORIES,locationFor} from './parameter-directory.js?v=718f362643c8';
import {controlAliases,FIBER_TARGETS} from './control-vocabulary.js?v=718f362643c8';
import {META} from './model.js?v=718f362643c8';
import {ENVIRONMENTS,LIGHT_TYPES} from './studio-model.js?v=718f362643c8';
import {grainDiameters} from './particle-model.js?v=718f362643c8';
import {italianNumber} from './parameter-units.js?v=718f362643c8';

const terms=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const catalogData=new WeakMap();
export function indexParameter(entry){
 let data=catalogData.get(entry);
 if(data)return data;
 const {path,name,group}=entry;
 const location=locationFor(path),key=path.startsWith('motions.')?path.split('.')[1]:path;
 const category=CATEGORIES[group]||'Scena',section=location?.section||(path.startsWith('ultra.')?'Simulazione organica':category);
 const title=location?.title||section;
 const shortName=terms(name),id=terms(path);
 const haystack=terms([name,path,section,title,category,META[key]?.[0],controlAliases(key)].join(' '));
 data={category,section,title,order:location?.order??45000,shortName,id,haystack};
 catalogData.set(entry,data);
 return data;
}
export function parameterMatches(query){
 const q=terms(query),words=q.split(/\s+/);
 return entry=>{
  const {haystack,shortName,id}=indexParameter(entry);
  if(!q)return 1;
  if(id===q||shortName===q)return 5;
  if(!words.every(w=>haystack.includes(w)))return 0;
  if(shortName.startsWith(q))return 4;
  if(shortName.includes(q)||id.includes(q))return id.startsWith('motions.')?2:3;
  if(id.startsWith('motions.'))return .5;
  return 1;
 };
}
export function orderedControls(entries,query=''){
 const match=parameterMatches(query);
 return entries.map(item=>({item,score:match(item),order:indexParameter(item).order}))
  .filter(e=>e.score).sort((a,b)=>b.score-a.score||a.order-b.order).map(e=>e.item);
}
// Keep small families together. Oversized groups, for example automation
// curves, may still span pages. Every item remains reachable exactly once.
export function pageStarts(items,limit=36){
 const starts=[0];
 for(let i=0;i<items.length;){
  const first=indexParameter(items[i]);
  let end=i+1;
  while(end<items.length){
   const next=indexParameter(items[end]);
   if(next.section!==first.section||next.title!==first.title||next.category!==first.category)break;
   end++;
  }
  if(i>starts.at(-1)&&end-starts.at(-1)>limit)starts.push(i);
  while(end-starts.at(-1)>limit)starts.push(starts.at(-1)+limit);
  i=end;
 }
 return starts;
}
const enumNames={
 environment:Object.fromEntries(ENVIRONMENTS),type:Object.fromEntries(LIGHT_TYPES),fiberTarget:FIBER_TARGETS,
 bgMode:{studio:'Studio',solid:'Tinta unita',gradient:'Gradiente',transparent:'Trasparente'},
 blendMode:{normal:'Normale',add:'Somma',screen:'Scolora'},
 mode:{wave:'Oscillazione',cycle:'Ciclo'},axis:{x:'X',y:'Y',z:'Z'},curve:{sine:'Sinusoide',triangle:'Triangolare',soft:'Morbida'}
};
export function optionLabel(path,value){
 return enumNames[path.split('.').at(-1)]?.[value]??value;
}

// Search changes the available choices, never the macro value or destination.
// Keep the original value even when an imported mapping is temporarily unavailable.
export function macroPicker(entries,selected,onchange){
 const box=document.createElement('span'),search=document.createElement('input'),menu=document.createElement('select');
 box.className='pr-macro-picker';search.type='search';search.placeholder='Cerca una destinazione';
 search.setAttribute('aria-label','Filtra parametri della macro');
 menu.setAttribute('aria-label','Parametro');
 const current=entries.find(p=>p.path===selected);
 function populate(query){
  const groups=new Map(),items=orderedControls(entries,query);
  const fragment=document.createDocumentFragment();
  if(!items.includes(current))fragment.append(new Option(current?.name||selected||'Scegli parametro',selected));
  for(const entry of items){
   const {category,section}=indexParameter(entry),title=category+' · '+section;
   let group=groups.get(title);
   if(!group){
    group=document.createElement('optgroup');group.label=title;
    groups.set(title,group);fragment.append(group);
   }
   group.append(new Option(entry.name,entry.path));
  }
  if(!items.length){const none=new Option('Nessun risultato','');none.disabled=true;fragment.append(none);}
  menu.replaceChildren(fragment);menu.value=selected;
 }
 search.oninput=()=>populate(search.value);
 search.onkeydown=e=>{
  if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();menu.focus();}
 };
 menu.onchange=()=>onchange(menu.value);
 populate('');box.append(search,menu);
 return {box,menu};
}

export const wallKeys=['fullness','hollow','wallThickness'];
const f=x=>italianNumber(x,3);
export function combinedValue(name,s){
 if(name==='Proporzioni')return 'Profondità × Z  =  '+f(s.volume*s.stretchZ);
 if(name==='Diametro per gruppo e nodi'){
  const {large,node}=grainDiameters(s);
  return 'Gruppo '+(s.pLargeCount?f(large)+' px':'spento')+'   ·   Nodi '+(node?f(node)+' px':'come il gruppo');
 }
 return '';
}
export function attachReadout(node,name,state){
 if(!combinedValue(name,state))return;
 const line=document.createElement('output');
 line.className='pr-combined';line.dataset.combined=name;line.setAttribute('aria-live','off');
 line.textContent=combinedValue(name,state);node.append(line);
}
export function refreshReadouts(outputs,state){
 for(const el of outputs){
  const text=combinedValue(el.dataset.combined,state);
  if(text!==el.textContent)el.textContent=text;
 }
}
