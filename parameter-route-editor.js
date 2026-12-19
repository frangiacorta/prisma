import {MAX_ROUTES,ROUTE_CURVES,routeResponse,routeCatalog,routeProblem} from './parameter-routing.js?v=37b179e67bde';
import {parameterRow,fieldRaw,schemaFor,syncField} from './parameter-fields.js?v=37b179e67bde';

const element=(tag,cls,text)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text)node.textContent=text;
 if(tag==='button')node.type='button';
 return node;
};
const words=text=>text.trim().toLocaleLowerCase('it');
const groups={shape:'Forma',material:'Materiale',color:'Colori',motion:'Movimento',light:'Luci',background:'Scena',filters:'Filtri',tone:'Esposizione',interaction:'Interazione'};
export const canRouteParameter=(state,key)=>routeCatalog(state).some(entry=>entry.path===key);

let responseId=0;
function responseField(initial,change){
 const id=++responseId,box=element('div','route-transfer'),config={curve:initial.curve||'linear',inputStart:initial.inputStart??0,inputEnd:initial.inputEnd??1,bend:initial.bend??0,delayMs:initial.delayMs??0};
 const label=element('label','route-response','Risposta'),select=element('select');
 for(const [key,name] of ROUTE_CURVES)select.add(new Option(name,key));
 select.value=config.curve;
 const ns='http://www.w3.org/2000/svg',graph=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'polyline');
 graph.setAttribute('viewBox','0 0 100 30');graph.setAttribute('aria-hidden','true');graph.append(line);
 const details=element('details','route-window'),summary=element('summary','','Intervallo e ritardo'),bounds=element('span'),fields=element('div','route-window-fields');
 summary.append(bounds);details.append(summary,fields,element('p','help','Da e A delimitano la parte del movimento che guida la destinazione. Invertendoli inverti la risposta. Il ritardo sposta nel tempo la lettura delle automazioni a monte. A 500 ms la destinazione segue la sorgente di mezzo secondo.'));
 label.append(graph,select);box.append(label,details);
 let source=null,units;
 const native=fraction=>source.min+fraction*(source.max-source.min);
 function draw(){
  const {inputStart,inputEnd,bend,curve}=config;
  const positions=Array.from({length:65},(_,i)=>i/64);
  for(let i=0;i<=32;i++)positions.push(inputStart+(inputEnd-inputStart)*i/32);
  if(inputStart===inputEnd&&inputStart>0)positions.push(inputStart-Number.EPSILON);
  const points=positions.sort((a,b)=>a-b).map(x=>(2+96*x).toFixed(2)+','+(27-24*routeResponse(x,curve,inputStart,inputEnd,bend)).toFixed(2));
  line.setAttribute('points',points.join(' '));
  if(source)bounds.textContent=units.format(native(inputStart))+' → '+units.format(native(inputEnd))+(config.delayMs?' · '+config.delayMs+' ms':'');
 }
 select.onchange=()=>{config.curve=select.value;draw();change?.({curve:select.value},'Risposta del collegamento');};
 function setSource(next){
  details.hidden=!next;
  if(next===source)return;
  source=next;fields.replaceChildren();
  if(!source)return;
  const range=[source.name,source.min,source.max,source.step];
  for(const [key,title] of [['inputStart','Da'],['inputEnd','A'],['bend','Curvatura'],['delayMs','Ritardo animazione · ms']]){
   const isBend=key==='bend',isDelay=key==='delayMs';
   const meta=isDelay?['Ritardo animazione · ms',0,4000,1]:isBend?['Curvatura (%)',-100,100,1]:range;
   const current=()=>isDelay?config.delayMs:isBend?config.bend*100:native(config[key]);
   fields.insertAdjacentHTML('beforeend',parameterRow({key:isDelay?'route.delayMs':isBend?'route.bend':source.path,meta,value:current(),label:title,id:'route-field-'+id+'-'+key,
    rangeAttr:'data-route-range="'+key+'"',numberAttr:'data-route-number="'+key+'"'}));
   const row=fields.lastElementChild,slider=row.querySelector('input[type=range]'),number=row.querySelector('input[type=number]');
   if(!isBend&&!isDelay)units=schemaFor(slider);
   let remembered=false;
   for(const input of [slider,number]){
    input.oninput=()=>{
     if(!input.validity.valid)return;
     const raw=fieldRaw(input);if(!Number.isFinite(raw))return;
     const value=isDelay?Math.round(raw):isBend?raw/100:(raw-source.min)/(source.max-source.min);
     if(config[key]===value)return;
     config[key]=value;syncField(slider,raw);syncField(number,raw);
     draw();change?.({[key]:value},remembered?null:title+' del collegamento');remembered=true;
    };
    input.onchange=input.onblur=()=>{remembered=false;syncField(slider,current(),true);syncField(number,current(),true);};
   }
  }
  draw();
 }
 draw();setSource(null);
 return {node:box,config,setSource};
}

export function mountParameterRoutes(section,{getState,remember,mark}){
 if(!section)return null;
 const list=section.querySelector('[data-route-list]'),add=section.querySelector('[data-route-add]');
 const count=element('span','route-count');
 section.querySelector('summary').append(count);
 let catalog,entries,labels,form;
 const rows=()=>getState().parameterRoutes||[];
 function prepareCatalog(){
  if(catalog)return;
  catalog=routeCatalog(getState());
  entries=new Map(catalog.map(entry=>[entry.path,entry]));
  labels=new Map();
  const grouped=entry=>entry.group?entry.name+' · '+(groups[entry.group]||entry.group):entry.name;
  const counts=new Map();
  for(const entry of catalog){
   const label=grouped(entry);
   counts.set(label,(counts.get(label)||0)+1);
  }
  for(const entry of [...catalog].sort((a,b)=>a.name.localeCompare(b.name,'it'))){
   const label=grouped(entry);
   labels.set(entry.path,counts.get(label)===1?label:label+' ('+entry.path+')');
  }
 }
 function setRows(next,label){
  if(label)remember(undefined,label);
  getState().parameterRoutes=next;
  mark();
 }
 function replace(index,patch,label){
  setRows(rows().map((row,i)=>i===index?{...row,...patch}:row),label);
 }
 function closeForm(){
  form?.remove();form=null;
  add.hidden=false;add.disabled=rows().length>=MAX_ROUTES;
 }
 function renderList(){
  list.replaceChildren();
  const data=rows();
  count.textContent=data.length?String(data.length):'';
  add.disabled=data.length>=MAX_ROUTES;
  if(!data.length)return;
  prepareCatalog();
  for(const [index,route] of data.entries()){
   const card=element('div','route-card'),head=element('div','route-head'),actions=element('div','route-actions');
   card.dataset.routeIndex=index;
   const source=entries.get(route.source),target=entries.get(route.target);
   const from=source?.name||route.source,to=target?.name||route.target;
   const name=from+' → '+to;
   const enabled=element('input');enabled.type='checkbox';enabled.checked=route.enabled!==false;
   enabled.setAttribute('aria-label','Attiva collegamento '+name);
   card.dataset.enabled=String(enabled.checked);
   enabled.onchange=()=>{
    replace(index,{enabled:enabled.checked},enabled.checked?'Attiva collegamento':'Disattiva collegamento');
    card.dataset.enabled=String(enabled.checked);
   };
   const edit=element('button','route-name',name);edit.title='Modifica sorgente e destinazione';
   edit.onclick=()=>compose(rows()[index],index);
   const remove=element('button','quiet route-remove','Elimina');remove.setAttribute('aria-label','Elimina collegamento '+name);
   remove.onclick=()=>{setRows(rows().filter((_,i)=>i!==index),'Elimina collegamento');closeForm();renderList();add.focus();};
   actions.append(remove);head.append(enabled,edit,actions);card.append(head);
   if(!source||!target)card.append(element('p','route-warning','Un parametro è assente dalla scena. Il collegamento è sospeso.'));
   // A link into Fluoddity is kept while the simulation is off and starts with it.
   else if(target.ultra&&!getState().ultra?.enabled)card.append(element('p','route-warning','Attiva Simulazione organica in Forma. Il collegamento resta in attesa.'));
   const field=element('div','route-depth');
   const range=element('input'),number=element('input');
   range.type='range';number.type='number';range.dataset.routeDepth='';range.dataset.bipolar='';
   for(const input of [range,number]){
    input.min=-100;input.max=100;input.step=1;input.value=Math.round(route.depth*100);
    input.setAttribute('aria-label','Quantità del collegamento '+name+' (%)');
   }
   let remembered=false;
   const paint=value=>{
    range.style.setProperty('--signed-pos',((value+100)/2)+'%');
    range.setAttribute('aria-valuetext',value+' %');
   };
   paint(range.valueAsNumber);
   for(const input of [range,number]){
    input.oninput=()=>{
     if(!input.validity.valid||!Number.isFinite(input.valueAsNumber))return;
     const value=input.valueAsNumber,depth=value/100;
     if(rows()[index]?.depth===depth)return;
     replace(index,{depth},remembered?null:'Quantità del collegamento');
     remembered=true;(input===number?range:number).value=value;paint(value);
    };
    input.onchange=input.onblur=()=>{
     remembered=false;
     const value=Math.round((rows()[index]?.depth??0)*100);
     range.value=number.value=value;paint(value);
    };
   }
   field.append(element('span','','Quantità'),range,number,element('span','','%'));
   const response=responseField(route,(patch,description)=>replace(index,patch,description));
   response.setSource(source);card.append(field,response.node);list.append(card);
  }
 }
 function compose(initial={},index=-1){
  prepareCatalog();closeForm();section.open=true;add.hidden=true;
  form=element('form','route-form');
  const options=element('datalist');options.id='route-parameter-options';
  const paths=new Map();
  for(const [path,label] of labels){
   const option=new Option('',label);
   options.append(option);
   paths.set(words(label),path);paths.set(words(path),path);
  }
  function picker(caption,path){
   const label=element('label','route-picker',caption),input=element('input');
   input.type='search';input.autocomplete='off';input.spellcheck=false;input.placeholder='Cerca un parametro…';
   input.setAttribute('list',options.id);input.value=labels.get(path)||path||'';
   input.addEventListener('focus',()=>input.select());
   label.append(input);form.append(label);return input;
  }
  const source=picker('Sorgente',initial.source),target=picker('Destinazione',initial.target);
  const response=responseField(initial);form.append(response.node);
  const status=element('span','route-warning');status.setAttribute('aria-live','polite');
  const buttons=element('div','route-actions'),save=element('button','outline',index<0?'Collega':'Salva collegamento');
  save.type='submit';const cancel=element('button','quiet','Annulla');
  cancel.onclick=()=>{closeForm();add.focus();};
  buttons.append(cancel,save);form.append(options,status,buttons);
  const selected=()=>({source:paths.get(words(source.value)),target:paths.get(words(target.value)),...response.config});
  function validate(){
   const row=selected();
   response.setSource(entries.get(row.source));
   let error='';
   if(row.source&&row.target)error=routeProblem(rows().filter((_,i)=>i!==index),row);
   else if((source.value&&!row.source&&source!==document.activeElement)||(target.value&&!row.target&&target!==document.activeElement))error='Scegli un parametro dall’elenco.';
   status.textContent=error;save.disabled=!row.source||!row.target||Boolean(error);
   return !save.disabled;
  }
  form.oninput=form.onfocusin=validate;
  form.onsubmit=event=>{
   event.preventDefault();if(!validate())return;
   const row=selected();
   if(index<0)setRows([...rows(),{...row,depth:.25,enabled:true}],'Aggiungi collegamento');
   else replace(index,row,'Modifica collegamento');
   closeForm();renderList();
   list.querySelector('[data-route-index="'+(index<0?rows().length-1:index)+'"] .route-name')?.focus();
  };
  form.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();closeForm();add.focus();}};
  add.after(form);validate();
  (initial.source&&!initial.target?target:source).focus();
 }
 add.onclick=()=>compose();
 renderList();
 return {compose};
}
