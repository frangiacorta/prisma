import {musicSettings as cfg,changeMusic} from './pc-music.js?v=ceb9788a771e';
import {audioRestValue,sources,curves,patches,cleanLink,linkTargets,linkShape,MAX_LINKS} from './music-matrix.js?v=ceb9788a771e';
import {routeTarget} from './parameter-routing.js?v=ceb9788a771e';

import {controlCondition,conditionActivation} from './control-help.js?v=ceb9788a771e';
const groups={shape:'Forma',material:'Materiale',color:'Colori',motion:'Movimento',light:'Luci',background:'Scena',filters:'Filtri',tone:'Tono',interaction:'Interazione'};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
function select(label,values,selected,onchange){
 const n=el('select');n.setAttribute('aria-label',label);
 for(const [key,value] of Object.entries(values))n.add(new Option(value,key));
 n.value=selected;n.onchange=()=>onchange(n.value);return n;
}
function button(name,action){
 const b=el('button','',name);b.type='button';b.onclick=action;return b;
}
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export function mountLinks(panel,getStates,editor,open,enable){
 const root=el('section','pc-links'),list=el('div','pc-link-list'),edit=el('div','pc-detail');
 const menu=el('div','pc-bank'),head=el('div','pc-add');
 const apply=select('Aggiungi assegnazioni',{'':'Aggiungi gruppo',...Object.fromEntries(Object.keys(patches).map(n=>[n,n]))},'',k=>{
  if(!k)return;
  const rows=cfg.links.slice();
  for(const entry of patches[k]){
   const i=rows.findIndex(x=>x.target===entry.target&&x.source===entry.source&&x.deck==='both');
   if(i<0){if(rows.length<MAX_LINKS)rows.push(entry);}else rows[i]=entry;
  }
  selected=rows.length-1;apply.value='';commit(rows);
 });
 const find=el('input');find.type='search';find.placeholder='Cerca una destinazione';find.setAttribute('aria-label',find.placeholder);
 const results=el('div','pc-results');results.hidden=true;
 let targets=[],selected=0,rowsRef,meters=[],live,changing=false;
 const clear=button('Annulla modifica',()=>{if(backup){const data=backup;backup=null;commit(data,false);}});
 let backup,drag,plotDot; clear.disabled=true;
 function commit(rows,save=true){
  if(save&&!drag)backup=cfg.links;
  clear.disabled=!backup;changeMusic('links',rows);
 }
 function change(i,key,v,continuous=false){
  const rows=cfg.links.slice();rows[i]={...rows[i],[key]:v};
  changing=continuous;
  try{commit(rows);}finally{changing=false;}
  if(continuous)rowsRef=cfg.links;
 }
 function add(target){
  if(!routeTarget(target))return;
  const i=cfg.links.findIndex(r=>r.target===target);
  if(cfg.links.length>=MAX_LINKS){selected=Math.max(0,i);render();return;}
  selected=cfg.links.length;
  const entry=targets.find(t=>t.path===target)||routeTarget(target);
  const low=getStates().map(s=>s&&audioRestValue(s,entry)).find(Number.isFinite);
  const sign=low===entry.max?-1:1;
  commit([...cfg.links,cleanLink({target,source:'kick',amount:sign*10})]);
  find.value='';results.hidden=true;
 }
 function search(){
  results.replaceChildren();
  const terms=fold(find.value).split(/\s+/);
  const matches=targets.filter(t=>{const s=fold(t.name+' '+groups[t.group]+' '+t.path);return terms.every(q=>s.includes(q));});
  for(const t of matches.slice(0,60)){
   const option=button(t.name,()=>add(t.path));option.prepend(el('small','',groups[t.group]));results.append(option);
  }
  if(matches.length>60)results.append(el('small','',matches.length+' risultati. Affina la ricerca.'));
  if(!matches.length)results.append(el('small','','Nessun parametro trovato'));
  results.hidden=false;
 }
 find.onfocus=()=>{targets=linkTargets(getStates());search();};find.oninput=search;
 find.onkeydown=e=>{
  if(e.key==='Escape'&&!results.hidden){e.preventDefault();results.hidden=true;}
  if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();const b=results.querySelector('button');if(e.key==='Enter')b?.click();else b?.focus();}
 };
 root.addEventListener('focusout',e=>{if(!head.contains(e.relatedTarget))results.hidden=true;});
 root.addEventListener('keydown',e=>e.stopPropagation());
 menu.append(apply,clear);head.append(find,results);root.append(menu,head,list,edit);
 function render(){
  if(changing)return;
  rowsRef=cfg.links;selected=Math.max(0,Math.min(selected,rowsRef.length-1));
  meters=[];live=null;plotDot=null;list.replaceChildren();edit.replaceChildren();
  const full=rowsRef.length>=MAX_LINKS;
  apply.disabled=find.disabled=full;find.placeholder=full?'Limite di 32 collegamenti':'Cerca fra '+targets.length+' destinazioni';
  if(!rowsRef.length){edit.append(el('small','','Scegli un gruppo oppure cerca il parametro da far reagire alla musica. Nell’editor puoi anche usare il tasto destro su un cursore.'));return;}
  rowsRef.forEach((r,i)=>{
   const row=el('div','pc-link-line'),t=targets.find(t=>t.path===r.target)||routeTarget(r.target);
   const on=el('input');on.type='checkbox';on.checked=r.enabled;on.setAttribute('aria-label','Attiva '+t.name);on.onchange=()=>change(i,'enabled',on.checked);
   const show=button(t.name,()=>{selected=i;render();});show.title=(groups[t.group]||'')+' · '+t.name;
   const remove=button('×',()=>commit(cfg.links.filter((_,k)=>k!==i)));remove.setAttribute('aria-label','Elimina collegamento '+t.name);
   const amount=el('output','',r.amount+'%');
   row.dataset.active=String(i===selected);row.dataset.muted=String(!r.enabled);
   row.append(on,select('Segnale per '+t.name,sources,r.source,v=>{selected=i;change(i,'source',v);}),show,amount,remove);
   list.append(row);meters.push({row,amount});
  });
  const i=selected,r=cfg.links[i],descriptor=targets.find(t=>t.path===r.target);
  const title=el('div','pc-bank');
  title.append(el('strong','',descriptor?.name||'Destinazione assente nella scena'),select('Banco',{both:'A e B',A:'Solo A',B:'Solo B'},r.deck,v=>change(i,'deck',v)));
  const graph=el('canvas');graph.width=380;graph.height=150;graph.setAttribute('aria-label','Segnale in ingresso e variazione applicata');
  const paint=()=>{
   const r=cfg.links[i];if(!r)return;
   const c=graph.getContext('2d');c.clearRect(0,0,380,150);
   c.strokeStyle='#354047';c.lineWidth=1;c.beginPath();
   for(let j=1;j<8;j++){c.moveTo(47.5*j,0);c.lineTo(47.5*j,150);}
   for(let j=1;j<4;j++){c.moveTo(0,37.5*j);c.lineTo(380,37.5*j);}c.stroke();
   c.fillStyle='#80959e';c.font='20px sans-serif';c.fillText('+100%',6,24);c.fillText('−100%',6,141);
   c.strokeStyle='#96dfc5';c.lineWidth=3;c.beginPath();
   for(let x=0;x<=380;x++)c.lineTo(x,75-71*r.amount*.01*linkShape(r,x/380));c.stroke();
  };
  function field(key,label,max,unit,min=0){
   const line=el('label'),input=el('input'),out=el('output');input.type='range';input.min=min;input.max=max;input.value=r[key];
   const refresh=()=>{
    out.textContent=input.value+unit;
    const pos=(input.value-min)*100/(max-min),zero=-min*100/(max-min);
    input.style.setProperty('--from',Math.min(pos,zero)+'%');input.style.setProperty('--to',Math.max(pos,zero)+'%');
   };
   input.onpointerdown=e=>{backup=cfg.links;drag=input;input.setPointerCapture(e.pointerId);};
   input.onlostpointercapture=()=>{drag=null;};
   refresh();input.oninput=()=>{change(i,key,+input.value,true);refresh();paint();meters[i].amount.textContent=cfg.links[i].amount+'%';};
   line.append(el('span','',label),input,out);return line;
  }
  const area=el('div','pc-envelope'),fields=el('div'),plot=el('div');
  plot.append(graph,select('Curva di risposta',curves,r.curve,v=>change(i,'curve',v)));
  fields.append(field('amount','Quantità',100,'%',-100),field('threshold','Soglia',99,'%'),field('attack','Attacco',1200,' ms'),field('release','Rilascio',3000,' ms'));
  area.append(plot,fields);edit.append(title,area);
  const note=el('small','pc-note');
  const states=getStates(),messages=new Set();
  for(const [index,s] of states.entries()){
   if(!s||!editor&&r.deck!=='both'&&r.deck!==['A','B'][index])continue;
   const effect=/^finish.*Mix$/.test(r.target);
   const condition=effect?(s.finishEnabled===false?'Riattiva i filtri.':''):controlCondition(s,r.target);
   if(!condition)continue;
   messages.add((editor?'':(index?'B · ':'A · '))+condition);
   if(editor&&enable){
    const patch=effect?{finishEnabled:true}:conditionActivation(s,r.target,condition);
    if(patch)edit.append(button('Attiva requisito',()=>{enable(patch);targets=linkTargets(getStates());render();}));
   }
  }
  note.textContent=messages.size?[...messages].join(' '):'Quantità in % della scala. I valori negativi sottraggono.'+(editor?'':' A e B indicano le due scene.');
  edit.append(note);
  plotDot=(signal,envelope)=>{
   paint();const c=graph.getContext('2d');c.fillStyle='#ffe9ae';c.beginPath();
   c.arc(6+368*signal,75-69*envelope*cfg.links[i].amount*.01,6,0,Math.PI*2);c.fill();
  };
  paint();live=meters[i].row;live.scrollIntoView({block:'nearest'});
 }
 panel.addEventListener('toggle',e=>{if(e.newState==='open'){targets=linkTargets(getStates());render();}});
 if(editor)window.addEventListener('prisma-music-target',e=>{
  open();targets=linkTargets(getStates());
  const i=cfg.links.findIndex(r=>r.target===e.detail);
  if(i>=0){selected=i;render();}else add(e.detail);
  root.scrollIntoView({block:'nearest'});
 });
 return {root,refresh(){if(panel.matches(':popover-open')&&rowsRef!==cfg.links)render();},
 meter(p){if(!changing&&plotDot&&cfg.links[selected])plotDot(p?.[cfg.links[selected].source]||0,p?.links?.[selected]?.value||0);meters.forEach(({row},i)=>row.style.setProperty('--meter',((p?.links?.[i]?.value||0)*100)+'%'));}};
}
