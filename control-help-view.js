import {conditionActivation,controlCondition,controlHelp} from './control-help.js?v=970cbfa3be5f';
import {controlContext} from './control-help-context.js?v=970cbfa3be5f';
import {CONTROL_NAMES} from './control-vocabulary.js?v=970cbfa3be5f';
import {META} from './model.js?v=970cbfa3be5f';
import {FINISH_FILTERS} from './finishing.js?v=970cbfa3be5f';
import {fieldRaw,schemaFor} from './parameter-fields.js?v=970cbfa3be5f';
import {italianNumber,parameterUnits} from './parameter-units.js?v=970cbfa3be5f';

let api={},tip,owner,pinned=false,queued=false;
let sequence=0;
const bindings=new WeakMap();
export function configureControlHelp(options){api=options;}
const build=(tag,className,text)=>{
 const element=document.createElement(tag);
 if(className)element.className=className;
 if(text!==undefined)element.textContent=text;
 return element;
};

function selectionFor(key,button){
 const root=button.closest('#controls');
 if(key.startsWith('force.')){
  const flag=root?.querySelector('[data-force-enabled]');
  return {id:root?.querySelector('.selected[data-force-select]')?.dataset.forceSelect,enabled:flag?.checked,flag};
 }
 if(key.startsWith('guide.')){
  const flag=root?.querySelector('[data-guide-flag=enabled]');
  return {id:root?.querySelector('.selected[data-guide-pick]')?.dataset.guidePick,enabled:flag?.checked,flag};
 }
 return {};
}

function changeTitle(key,value){
 if(key==='palette')return 'Aggiungi il colore '+value.at(-1);
 if(key.startsWith('lights.')){
  const [,id,field,property]=key.split('.');
  if(field==='enabled')return 'Accendi la luce '+id;
  if(property==='enabled')return 'Attiva '+(field==='pulse'?'la pulsazione':'l’orbita')+' della luce '+id;
  if(field==='power')return 'Imposta la potenza della luce '+id+' a '+italianNumber(value);
 }
 if(key.startsWith('motions.')){
  const [,target,property]=key.split('.'),label=CONTROL_NAMES[target]||META[target]?.[0]||target;
  return property==='enabled'?'Attiva la traccia «'+label+'»':'Imposta l’accelerazione di «'+label+'» al '+italianNumber(value*100)+'%';
 }
 if(key.startsWith('bodyTracking.sources.'))return 'Attiva '+({'hand-a':'Mano A','hand-b':'Mano B','arm-a':'Braccio A','arm-b':'Braccio B'})[key.split('.')[2]];
 if(key==='bodyTracking.loss')return 'Usa attenuazione';
 if(key.startsWith('audioReactive.mappings.'))return 'Attiva il collegamento '+(Number(key.split('.')[2])+1);
 if(key==='bgMode')return 'Scegli '+({studio:'Fondale morbido',gradient:'Gradiente'})[value];
 const switches={finishEnabled:'la catena dei filtri',finishCompare:'il confronto Prima',finishTone:'la correzione tonale'};
 const meta=META[key],text=switches[key]||Object.values(FINISH_FILTERS).find(filter=>filter.enabled===key)?.name||CONTROL_NAMES[key]||meta?.[0]||document.querySelector('[data-help-key="'+CSS.escape(key)+'"]')?.dataset.helpLabel;
 if(!text)return null;
 if(typeof value==='boolean')return (value?'Attiva ':'Disattiva ')+text;
 if(typeof value==='number')return text+' → '+(meta?parameterUnits(key,meta).format(value):italianNumber(value));
 if(typeof value==='string')return text+' → '+value;
 return null;
}

export function hideControlHelp(restore=false){
 const previous=owner;
 if(!previous)return;
 owner=null;pinned=false;
 previous.setAttribute('aria-expanded','false');
 if(tip.matches(':popover-open'))tip.hidePopover();
 tip.hidden=true;
 if(restore&&previous.isConnected){ignoreFocus=true;previous.focus({preventScroll:true});ignoreFocus=false;}
}
let ignoreFocus=false;

function position(){
 if(!owner)return;
 if(!owner.isConnected){hideControlHelp();return;}
 const r=owner.getBoundingClientRect(),box=tip.getBoundingClientRect();
 tip.style.left=Math.max(8,Math.min(innerWidth-box.width-8,r.left))+'px';
 tip.style.top=Math.max(8,r.bottom+box.height+16<=innerHeight?r.bottom+6:r.top-box.height-6)+'px';
}

function editPrerequisite(button,patch,flag){
 const key=button.dataset.helpKey,scope=button.closest('#animation-editor,dialog[open],#controls');
 if(flag)flag.click();else api.applyPatch?.(patch);
 const replacement=button.isConnected?button:(scope?.isConnected?scope:document).querySelector('[data-help-key="'+CSS.escape(key)+'"]');
 if(replacement)open(replacement,true,true);
}

function open(button,pin=false,focus=false){
 const binding=bindings.get(button);if(!binding)return;
 if(!tip){tip=build('div','parameter-tooltip');tip.id='parameter-tooltip';tip.popover='manual';tip.hidden=true;}
 const parent=button.closest('dialog[open],:popover-open')||document.fullscreenElement||document.body;
 if(tip.parentElement!==parent)parent.append(tip);
 if(owner!==button)owner?.setAttribute('aria-expanded','false');
 owner=button;pinned=pin;
 button.setAttribute('aria-expanded',String(pin));
 tip.setAttribute('role',pin?'dialog':'tooltip');tip.setAttribute('aria-labelledby','parameter-help-title');
 tip.classList.toggle('is-pinned',pin);
 const key=button.dataset.helpKey,s=api.getState?.()||binding.state||{},selection=selectionFor(key,button);
 const text=controlHelp(key,s.engine,s)||button.dataset.helpText;
 const condition=binding.el.disabled&&key.startsWith('editor.')?'Seleziona un punto sulla curva.':controlCondition(s,key,selection),context=controlContext(s,key,selection);
 const info=[text,condition||context].filter(Boolean).join(' ');
 const description=button.parentElement.querySelector('#'+button.getAttribute('aria-describedby'))||document.getElementById(button.getAttribute('aria-describedby'));
 if(description&&description.textContent!==info)description.textContent=info;
 const title=build('strong','',button.dataset.helpLabel);title.id='parameter-help-title';
 const header=build('div','help-heading');header.append(title);
 const body=build('span','help-description',text);
 const content=[header,body];
 const row=button.closest('.param,.control-with-help'),el=binding.el,field=row?.querySelector('input[type=number]')||el;
 if(field&&['number','range'].includes(field.type)&&Number.isFinite(field.valueAsNumber)){
  const units=schemaFor(field),format=value=>units?units.format(value):italianNumber(value);
  const values=build('dl','parameter-help-values');
  const pair=(label,value)=>values.append(build('dt','',label),build('dd','',value));
  if(!el.matches('.automation-transport input,.mod-ruler input')){
   pair('Valore',format(fieldRaw(field)));
   if(units?.unitName)pair('Unità',units.unitName);
   if(units?.displayStep>0&&!units.choices)pair('Passo',italianNumber(units.displayStep,units.precision));
   if(units?.bipolar)pair('Centro','0');
   else if(['log','log1p'].includes(units?.curve))pair('Scala','Più precisa sui valori bassi');
   if(field.hasAttribute('min')&&field.hasAttribute('max'))pair('Intervallo',units?[units.displayMin,units.displayMax].map(n=>units.format(units.raw(n))).join(' – '):[field.min,field.max].map(Number).map(format).join(' – '));
   content.push(values);
  }
 }
 if(condition)content.push(build('p','parameter-help-condition',condition));
 else if(context)content.push(build('p','help-context',context));
 else if(pin&&row?.querySelector('[data-animate-path],[data-animate-open]'))content.push(build('small','help-available','Puoi animare questo valore nella timeline.'));
 let buttonToFocus;
 if(pin){
  const close=build('button','help-dismiss','×');close.type='button';close.setAttribute('aria-label','Chiudi informazioni');close.onclick=event=>{event.stopPropagation();hideControlHelp(true);};header.append(close);buttonToFocus=close;
  const patch=condition&&conditionActivation(s,key,condition,selection);
  const changes=patch?Object.entries(patch).map(([k,v])=>changeTitle(k,v)):[];
  const directFlag=condition&&selection.enabled===false&&selection.flag;
  if(directFlag||api.applyPatch&&patch&&changes.length&&changes.every(Boolean)){
   const label=directFlag?(key.startsWith('guide.')?'Attiva il percorso':'Attiva il campo'):changes.length===1?changes[0]:'Applica queste modifiche';
   if(changes.length>1){const list=build('ul','help-changes');for(const line of changes)list.append(build('li','',line));content.push(list);}
   const apply=build('button','help-apply',label);apply.type='button';apply.onclick=event=>{event.stopPropagation();editPrerequisite(button,patch,directFlag);};content.push(apply);buttonToFocus=apply;
  }
 }
 const keep=tip.contains(document.activeElement)?document.activeElement?.className:null;
 tip.replaceChildren(...content);tip.hidden=false;
 if(tip.showPopover&&!tip.matches(':popover-open'))tip.showPopover();
 position();
 if(focus||keep) (keep&&tip.querySelector('.'+CSS.escape(keep))||buttonToFocus)?.focus({preventScroll:true});
}

document.addEventListener('pointerover',e=>{const b=e.target.closest?.('[data-help-key]');if(b&&!pinned&&e.pointerType!=='touch')open(b);});
document.addEventListener('pointerout',e=>{if(!pinned&&owner?.contains(e.target)&&!owner.contains(e.relatedTarget))hideControlHelp();});
document.addEventListener('focusin',e=>{if(ignoreFocus||tip?.contains(e.target))return;const b=e.target.closest?.('[data-help-key]');if(b)open(b,pinned&&owner===b);else hideControlHelp();});
document.addEventListener('click',e=>{if(tip?.contains(e.target))return;const b=e.target.closest?.('[data-help-key]');if(!b){hideControlHelp();return;}e.preventDefault();if(pinned&&owner===b)hideControlHelp(true);else open(b,true,true);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&owner){e.preventDefault();e.stopImmediatePropagation();hideControlHelp(pinned);}},true);
function refresh(){
 if(!owner||queued)return;
 queued=true;queueMicrotask(()=>{queued=false;if(owner?.isConnected)open(owner,pinned);else hideControlHelp();});
}
document.addEventListener('input',refresh);document.addEventListener('change',refresh);
window.addEventListener('resize',position);document.addEventListener('scroll',position,true);

export function attachHelp(el,host,key,label,state,text){
 if(bindings.has(el))return;
 const button=build('button','parameter-info','i');button.type='button';button.dataset.helpText=text;button.dataset.helpLabel=label;button.dataset.helpKey=key;
 button.setAttribute('aria-label','Informazioni su '+label);button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','parameter-tooltip');
 const desc=build('span','sr-only',text);desc.id='parameter-help-'+(++sequence);button.setAttribute('aria-describedby',desc.id);
 for(const field of host.matches('input,select')?[host]:host.querySelectorAll('input,select')){const ids=[...new Set([...(field.getAttribute('aria-describedby')||'').split(' ').filter(Boolean),desc.id])];field.setAttribute('aria-describedby',ids.join(' '));}
 const line=host.querySelector('.param-line');if(line){line.insertBefore(button,line.querySelector('input'));host.append(desc);}
 else{const wrap=build('div','control-with-help');host.before(wrap);wrap.append(host,button,desc);}
 bindings.set(button,{el,state});bindings.set(el,button);
}
