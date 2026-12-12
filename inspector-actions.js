import {showDesktopMenu,bindDesktopMenu} from './desktop-menu.js?v=1f81210cfd04';
import {schemaFor,fieldRaw} from './parameter-fields.js?v=1f81210cfd04';
import {describeControl,primaryControl} from './inspector-shelf.js?v=1f81210cfd04';

const rowSelector='.param,.color-field,.check,.field';
const actionHost=row=>row?.closest('.control-with-help')||row;

export function installParameterActions({root,getTab,getState,shelf,remember,mark,routeAvailable,connectParameter}){
 let copied=null;
 function open(row,anchor,event){
  const input=primaryControl(row),entry=describeControl(row,getTab()),units=schemaFor(row),num=row?.querySelector('input[type=number]');
  if(!entry&&!(num&&units))return;
  const host=actionHost(row),state=getState(),key=entry?.key,items=[];
  const item=(label,action,options={})=>items.push({label,action,...options});
  if(units&&num){
   const range=row.querySelector('input[type=range]'),raw=fieldRaw(range||num);
   const id=JSON.parse(row.dataset.scaleSchema)[0],title=entry?.title||row.querySelector('label')?.textContent;
   function write(value){
    num.focus({preventScroll:true});num.value=units.number(units.snap(value));
    num.dispatchEvent(new Event('input',{bubbles:true}));num.dispatchEvent(new Event('change',{bubbles:true}));
   }
   const compatible=copied&&(copied.id===id||(!['choice','native','count'].includes(units.kind)&&copied.unit===units.unit&&copied.kind===units.kind));
   const pasteValue=compatible?units.raw(copied.display):NaN;
   item('Modifica valore…',()=>{num.focus({preventScroll:true});num.select();},{icon:'edit'});
   item('Copia valore',()=>{
    copied={id,display:units.number(raw),formatted:units.format(raw),kind:units.kind,unit:units.unit};
    navigator.clipboard?.writeText(copied.formatted).catch(()=>{});
   },{hint:units.format(raw)});
   if(copied)item('Incolla valore',()=>write(pasteValue),{disabled:!compatible||copied.display<units.displayMin||copied.display>units.displayMax,hint:copied.formatted});
   if(units.displayMin<0&&units.displayMax>0&&!units.choices)item('Porta a zero',()=>write(0),{disabled:raw===0});
   if(!entry){showDesktopMenu({event,anchor:anchor||num,items,label:title});return;}
  }
  const reset=host.querySelector('.parameter-reset');
  if(reset)item('Ripristina valore iniziale',()=>reset.click(),{disabled:reset.disabled,hint:reset.dataset.initialDisplay});
  const animation=row.querySelector('[data-animate-path]');
  if(animation)item(animation.getAttribute('aria-pressed')==='true'?'Modifica animazione…':'Anima parametro…',()=>animation.click(),{separatorBefore:true,icon:'motion'});
  if(routeAvailable?.(key))item('Modula con Audio PC…',()=>window.dispatchEvent(new CustomEvent('prisma-music-target',{detail:key})));
  if(routeAvailable?.(key))item('Collega a un parametro…',()=>connectParameter(key));
  item(shelf.isPinned(key)?'Rimuovi dai fissati':'Fissa parametro',()=>shelf.pin(entry),{separatorBefore:!animation,icon:'pin'});
  if(input.hasAttribute('data-param')){
   const locked=(state.controlLocks||[]).includes(key);
   item(locked?'Sblocca nelle variazioni':'Blocca nelle variazioni',()=>{
    const lockedKeys=new Set(state.controlLocks||[]);lockedKeys.has(key)?lockedKeys.delete(key):lockedKeys.add(key);
    remember(undefined,locked?'Sblocca '+entry.title:'Blocca '+entry.title);state.controlLocks=[...lockedKeys];mark(false);row.classList.toggle('is-variation-locked',!locked);
   });
  }
  const info=host.querySelector('[data-help-text]');
  if(info)item('Informazioni',()=>{info.focus({preventScroll:true});info.click();},{separatorBefore:true});
  const activation=row.querySelector('.condition-action:not([hidden])');
  if(activation)item(activation.textContent,()=>activation.click());
  showDesktopMenu({event,anchor:anchor||input,items,label:entry.title});
 }
 function getRow(target){
  const trigger=target.closest('[data-parameter-menu]');
  if(trigger)return trigger.closest('.param')||trigger.closest('.control-with-help')?.querySelector(rowSelector);
  return target.closest(rowSelector);
 }
 function context(e){
  if(e.defaultPrevented||e.target.matches('textarea,input:not([type=range]):not([type=checkbox]):not([type=color]):not([type=number])'))return;
  const row=getRow(e.target);if(!primaryControl(row)&&!schemaFor(row))return;
  open(row,e.target.matches('input')?e.target:actionHost(row).querySelector('[data-parameter-menu]'),e);
 }
 root.addEventListener('contextmenu',context);
 root.addEventListener('click',e=>{const b=e.target.closest('[data-parameter-menu]');if(!b)return;e.preventDefault();open(getRow(b),b);});
 root.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')context(e);});
 bindDesktopMenu(root,target=>{
  const summary=target.closest('summary');if(!summary)return;
  const section=summary.parentElement,subs=[...section.querySelectorAll('details')];
  const items=[{label:section.open?'Richiudi sezione':'Apri sezione',action:()=>{section.open=!section.open;}}];
  if(subs.length)items.push({label:'Apri tutte le sottosezioni',action:()=>{section.open=true;subs.forEach(s=>s.open=true);}},
   {label:'Richiudi le sottosezioni',action:()=>subs.forEach(s=>s.open=false)});
  return {anchor:summary,label:summary.textContent.trim(),items};
 });
 root.addEventListener('change',e=>{
  const row=getRow(e.target),entry=describeControl(row,getTab());if(entry)shelf.record(entry);
 },true);
 root.addEventListener('dblclick',e=>{if(e.target.matches('input[type=range][data-param],input[type=range][data-path]'))getRow(e.target)?.querySelector('.parameter-reset:not(:disabled)')?.click();});
 function decorate(){
  for(const row of root.querySelectorAll(rowSelector)){
   const input=primaryControl(row),entry=describeControl(row,getTab());if(!entry)continue;
   const host=actionHost(row),line=row.querySelector('.param-line')||(host!==row?host:null);
   if(!line||line.querySelector('[data-parameter-menu]'))continue;
   const b=document.createElement('button');b.type='button';b.className='parameter-more';b.dataset.parameterMenu=entry.key;b.textContent='⋯';b.title='Azioni per '+entry.title+' (anche con tasto destro)';b.setAttribute('aria-label','Azioni per '+entry.title);b.setAttribute('aria-haspopup','menu');line.append(b);
   const animation=row.querySelector('.animate-toggle');
   if(animation){animation.textContent=animation.getAttribute('aria-pressed')==='true'?'Curva':'Anima';animation.title='Apri la curva di animazione di '+entry.title;}
   const locked=input.hasAttribute('data-param')&&(getState().controlLocks||[]).includes(entry.key);row.classList.toggle('is-variation-locked',!!locked);
  }
 }
 return {decorate};
}
