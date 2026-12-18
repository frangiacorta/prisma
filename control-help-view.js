import {applyConditionPatch,conditionChangeTitle,conditionPlan,controlHelp} from './control-help.js?v=2e60925ea907';
import {controlContext} from './control-help-context.js?v=2e60925ea907';
import {CONTROL_NAMES,RELATED_PARAMETERS} from './control-vocabulary.js?v=2e60925ea907';
import {META} from './model.js?v=2e60925ea907';
import {fieldRaw,schemaFor} from './parameter-fields.js?v=2e60925ea907';
import {italianNumber} from './parameter-units.js?v=2e60925ea907';

let api={},tip,owner,pinned=false,queued=false;
let sequence=0;
const bindings=new WeakMap();
let previewButton;
function stopPreview(){
 if(!previewButton)return;
 previewButton.setAttribute('aria-pressed','false');
 previewButton.textContent='Prova le modifiche';
 previewButton=null;
 window.dispatchEvent(new CustomEvent('prisma-audition',{detail:null}));
}
window.addEventListener('blur',stopPreview);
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

export function hideControlHelp(restore=false){
 stopPreview();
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
 stopPreview();
 const key=button.dataset.helpKey,scope=button.closest('#animation-editor,dialog[open],#controls');
 if(flag)flag.click();else api.applyPatch?.(patch);
 const replacement=button.isConnected?button:(scope?.isConnected?scope:document).querySelector('[data-help-key="'+CSS.escape(key)+'"]');
 if(replacement)open(replacement,true,true);
}

function relatedControls(root,key){
 const group=RELATED_PARAMETERS.find(({items})=>items.some(item=>item.key===key));
 if(!group)return null;
 const nav=build('nav','help-related');
 nav.setAttribute('aria-label',group.title);
 nav.append(build('small','',group.title));
 for(const item of group.items){
  if(item.key===key)continue;
  const title=CONTROL_NAMES[item.key]||META[item.key]?.[0];
  if(!title)continue;
  const link=build('button','',title);
  link.type='button';link.dataset.relatedParam=item.key;
  link.onclick=event=>{
   event.stopPropagation();hideControlHelp();
   root.dispatchEvent(new CustomEvent('prisma-related',{detail:{...item,title}}));
  };
  nav.append(link);
 }
 return nav;
}

function open(button,pin=false,focus=false){
 const binding=bindings.get(button);if(!binding)return;
 stopPreview();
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
 const {condition,patch}=binding.el.disabled&&key.startsWith('editor.')?{condition:'Seleziona un punto sulla curva.'}:conditionPlan(s,key,selection);
 const context=controlContext(s,key,selection);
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
  const changes=patch?Object.entries(patch).map(([k,v])=>conditionChangeTitle(k,v,document.querySelector('[data-help-key="'+CSS.escape(k)+'"]')?.dataset.helpLabel)):[];
  const directFlag=condition&&selection.enabled===false&&selection.flag;
  if(directFlag||api.applyPatch&&patch&&changes.length&&changes.every(Boolean)){
   const label=directFlag?(key.startsWith('guide.')?'Attiva il percorso':'Attiva il campo'):changes.length===1?'Applica':'Applica tutto';
   // Refresh the offer if another edit changed its prerequisites meanwhile.
   const current=()=>directFlag||JSON.stringify(conditionPlan(api.getState?.()||s,key,selectionFor(key,button)).patch)===JSON.stringify(patch);
   if(changes.length){
    const list=build('ul','help-changes');
    for(const line of changes)list.append(build('li','',line));
    content.push(list);
    const preview=build('button','help-preview','Prova le modifiche');
    preview.type='button';preview.setAttribute('aria-pressed','false');
    preview.onclick=event=>{
     event.stopPropagation();
     if(previewButton){stopPreview();return;}
     if(!current()){open(button,true,true);return;}
     previewButton=preview;
     preview.setAttribute('aria-pressed','true');preview.textContent='Torna alla scena';
     window.dispatchEvent(new CustomEvent('prisma-audition',{detail:scene=>applyConditionPatch(scene,patch)}));
    };
    content.push(preview,document.createTextNode(' '));
   }
   const apply=build('button','help-apply',label);apply.type='button';
   apply.onclick=event=>{
    event.stopPropagation();
    if(!current()){open(button,true,true);return;}
    editPrerequisite(button,patch,directFlag);
   };
   content.push(apply);buttonToFocus=apply;
  }
  const root=button.closest('#controls');
  if(root&&!button.closest('dialog')){
   const related=relatedControls(root,key);
   if(related)content.push(related);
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
