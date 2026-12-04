import {showDesktopMenu} from './desktop-menu.js?v=211dc5eb9cd0';
import {describeControl,primaryControl} from './inspector-shelf.js?v=211dc5eb9cd0';

const rowSelector='.param,.color-field,.check,.field';
const actionHost=row=>row?.closest('.control-with-help')||row;

export function installParameterActions({root,getTab,getState,shelf,remember,mark}){
 function open(row,anchor,event){
  const input=primaryControl(row),entry=describeControl(row,getTab());if(!entry)return;
  const host=actionHost(row),state=getState(),key=entry.key,items=[];
  const item=(label,action,options={})=>items.push({label,action,...options});
  const animation=row.querySelector('[data-animate-path]');
  if(animation)item(animation.getAttribute('aria-pressed')==='true'?'Modifica animazione…':'Anima parametro…',()=>animation.click());
  item(shelf.isPinned(key)?'Rimuovi dai fissati':'Fissa parametro',()=>shelf.pin(entry));
  if(input.hasAttribute('data-param')){
   const locked=(state.controlLocks||[]).includes(key);
   item(locked?'Sblocca nelle variazioni':'Blocca nelle variazioni',()=>{
    const lockedKeys=new Set(state.controlLocks||[]);lockedKeys.has(key)?lockedKeys.delete(key):lockedKeys.add(key);
    remember(undefined,locked?'Sblocca '+entry.title:'Blocca '+entry.title);state.controlLocks=[...lockedKeys];mark(false);row.classList.toggle('is-variation-locked',!locked);
   });
  }
  const reset=host.querySelector('.parameter-reset');
  if(reset)item('Ripristina valore iniziale',()=>reset.click(),{disabled:reset.disabled,shortcut:reset.dataset.initialDisplay});
  const info=host.querySelector('[data-help-text]');
  if(info)item('Informazioni',()=>{info.focus({preventScroll:true});info.click();});
  const activation=row.querySelector('.condition-action:not([hidden])');
  if(activation)item(activation.textContent,()=>activation.click());
  showDesktopMenu({event,anchor:anchor||input,items,label:entry.title});
 }
 function getRow(target){
  const trigger=target.closest('[data-parameter-menu]');
  if(trigger)return trigger.closest('.param')||trigger.closest('.control-with-help')?.querySelector(rowSelector);
  return target.closest(rowSelector);
 }
 root.addEventListener('contextmenu',e=>{
  if(e.target.matches('input:not([type=range]):not([type=checkbox]):not([type=color]),textarea'))return;
  const row=getRow(e.target);if(!primaryControl(row))return;
  e.preventDefault();open(row,actionHost(row).querySelector('[data-parameter-menu]'),e);
 });
 root.addEventListener('click',e=>{const b=e.target.closest('[data-parameter-menu]');if(!b)return;e.preventDefault();open(getRow(b),b);});
 root.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){
  const row=getRow(e.target);if(!primaryControl(row))return;
  e.preventDefault();open(row,actionHost(row).querySelector('[data-parameter-menu]'));
 }});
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
