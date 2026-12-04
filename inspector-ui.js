import {controlHelp} from './control-help.js?v=ea6d9c0521f3';
import {formatControl} from './inspector-shelf.js?v=ea6d9c0521f3';
import {fieldRaw,schemaFor} from './parameter-fields.js?v=ea6d9c0521f3';
const STORE='prisma-interface-v2';
let preferences={};try{preferences=JSON.parse(localStorage.getItem(STORE)||'{}')||{};}catch{}
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(preferences));}catch{}};
const slug=text=>text.toLowerCase().trim();
let tip,owner,pinned=false,serial=0;
function hideTip(){if(tip)tip.hidden=true;owner=null;pinned=false;}
function showTip(button,pin=false){
 if(!tip){tip=document.createElement('div');tip.id='parameter-tooltip';tip.className='parameter-tooltip';tip.setAttribute('role','tooltip');document.body.append(tip);}
 const surface=button.closest('dialog[open]')||document.body;if(tip.parentElement!==surface)surface.append(tip);
 owner=button;pinned=pin;tip.replaceChildren();
 const title=document.createElement('strong');title.textContent=button.dataset.helpLabel;
 const body=document.createElement('span');body.textContent=button.dataset.helpText;
 tip.append(title,body);
 const row=button.closest('.param,.control-with-help');
 const slider=row?.querySelector('input[type=range]'),input=slider&&(row.querySelector('input[type=number]')||slider);
 if(input){
  const key=button.dataset.helpKey,values=document.createElement('dl');values.className='parameter-help-values';
  const units=schemaFor(input);
  const describe=value=>units?units.format(value):formatControl(key,value);
  const data=[['Valore',fieldRaw(input)]];
  if(input.hasAttribute('min')&&input.hasAttribute('max'))data.push(['Intervallo',units?[units.raw(units.displayMin),units.raw(units.displayMax)]:[Number(input.min),Number(input.max)]]);
  for(const [label,value] of data){const term=document.createElement('dt'),definition=document.createElement('dd');term.textContent=label;definition.textContent=Array.isArray(value)?value.map(describe).join(' – '):describe(value);values.append(term,definition);}
  tip.append(values);
 }
 if(button.dataset.helpCondition){const condition=document.createElement('p');condition.className='parameter-help-condition';condition.textContent=button.dataset.helpCondition;tip.append(condition);}
 tip.hidden=false;
 const r=button.getBoundingClientRect(),box=tip.getBoundingClientRect();
 tip.style.left=Math.max(10,Math.min(innerWidth-box.width-10,r.right-box.width))+'px';
 tip.style.top=Math.max(10,r.bottom+box.height+16>innerHeight?r.top-box.height-8:r.bottom+8)+'px';
}
document.addEventListener('pointerover',e=>{const b=e.target.closest('[data-help-text]');if(b&&!pinned&&e.pointerType!=='touch')showTip(b);});
document.addEventListener('pointerout',e=>{if(!pinned&&e.target.closest('[data-help-text]')&&!e.relatedTarget?.closest?.('[data-help-text]'))hideTip();});
document.addEventListener('focusin',e=>{const b=e.target.closest('[data-help-text]');if(b)showTip(b);else hideTip();});
document.addEventListener('click',e=>{const b=e.target.closest('[data-help-text]');if(b){e.preventDefault();if(pinned&&owner===b)hideTip();else showTip(b,true);}else hideTip();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&owner){e.preventDefault();e.stopImmediatePropagation();hideTip();}});
window.addEventListener('resize',hideTip);document.addEventListener('scroll',hideTip,true);
function keyFor(el){const d=el.dataset;return (d.audioSetting?'audio.'+d.audioSetting:null)||(d.audioMap?'audio.'+d.audioMap:null)||(d.bodyParam?'body.'+d.bodyParam:null)||(d.bodyCheck?'body.'+d.bodyCheck:null)||(d.bodySelect?'body.'+d.bodySelect:null)||(d.grainSource?'grainSource':null)||d.param||d.path||d.color||d.check||d.pathColor||d.pathCheck||d.pathSelect||d.particleSelect||d.finishSelect||(d.palette!==undefined?'palette.'+d.palette:null)||(d.forceParam?'force.'+d.forceParam:null)||(d.forceEnabled!==undefined?'force.enabled':null)||(d.guideParam?'guide.'+d.guideParam:null)||(d.guideFlag?'guide.'+d.guideFlag:null)||(d.guideSelect?'guide.'+d.guideSelect:null)||el.id;}
export function addHelp(root,state){
 for(const el of root.querySelectorAll('input:not(.number):not(.hex-input),select')){
  const key=keyFor(el),engine=root.dataset.inspectorEngine||root.closest('[data-inspector-engine]')?.dataset.inspectorEngine,text=controlHelp(key||'',engine,state);if(!text)continue;
  const host=el.closest('.param,.field,.color-field,.check,.palette-item');if(!host||host.querySelector('[data-help-text]'))continue;
  const labelNode=(host.matches('label')?host:host.querySelector('label'))?.cloneNode(true);labelNode?.querySelectorAll('output,[hidden],button,.sr-only,input,select').forEach(e=>e.remove());
  const label=labelNode?.textContent.trim()||el.getAttribute('aria-label')||[...host.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()||key;
  const button=document.createElement('button');button.type='button';button.className='parameter-info';button.textContent='i';button.dataset.helpText=text;button.dataset.helpLabel=label;button.dataset.helpKey=key;button.setAttribute('aria-label','Informazioni: '+label);
  const desc=document.createElement('span');desc.id='parameter-help-'+(++serial);desc.className='sr-only';desc.textContent=text;button.setAttribute('aria-describedby',desc.id);
  for(const input of host.querySelectorAll('input,select'))input.setAttribute('aria-describedby',desc.id);
  const line=host.querySelector('.param-line');if(line){line.insertBefore(button,line.querySelector('input'));host.append(desc);}
  else{const wrap=document.createElement('div');wrap.className='control-with-help';host.before(wrap);wrap.append(host,button,desc);}
 }
}
export function captureInspector(root){for(const d of root.querySelectorAll('details[data-disclosure-key]'))preferences[d.dataset.disclosureKey]=d.open;save();}
export function prepareInspector(root,scope,state){
 hideTip();
 root.dataset.inspectorEngine=scope.split('/')[0];
 const nodes=[...root.querySelectorAll('details')];
 for(const [index,d] of nodes.entries()){
  const parent=d.parentElement.closest('details'),id=d.id||slug(d.querySelector(':scope > summary')?.textContent||'');
  const key=scope+'/'+(parent?.dataset.disclosurePath||'')+'/'+id;d.dataset.disclosureKey=key;d.dataset.disclosurePath=(parent?.dataset.disclosurePath||'')+'/'+id;
  d.open=Object.hasOwn(preferences,key)?preferences[key]:d.dataset.defaultOpen==='true'||index===0;
  d.addEventListener('toggle',()=>{if(!d.isConnected)return;preferences[key]=d.open;save();});
 }
 addHelp(root,state);
}
export function mountStudioLayout(){
 // Randomisation dialogs follow the same precision rule as the main inspector.
 for(const id of ['variation','similar-intensity']){
  const range=document.getElementById(id),label=range.closest('label')||document.querySelector('label[for="'+id+'"]');
  const row=document.createElement('div');row.className='param';const line=document.createElement('div');line.className='param-line';label.before(row);label.classList.remove('field');label.htmlFor=id;for(const output of label.querySelectorAll('output'))output.hidden=true;
  const number=document.createElement('input');number.type='number';number.className='number';number.id=id+'-number';number.setAttribute('aria-label',label.firstChild.textContent.trim()+' : percentuale');for(const attr of ['min','max','step'])number.setAttribute(attr,range.getAttribute(attr)||'1');number.value=range.value;
  line.append(label,number);row.append(line,range);
  const sync=()=>{if(document.activeElement!==number)number.value=range.value;};range.addEventListener('input',sync);range.addEventListener('change',sync);
  number.addEventListener('input',()=>{if(number.value===''||!Number.isFinite(number.valueAsNumber))return;range.value=number.value;range.dispatchEvent(new Event('input',{bubbles:true}));});
  number.addEventListener('change',()=>{number.value=range.value;range.dispatchEvent(new Event('change',{bubbles:true}));});addHelp(row);
 }
 const restart=document.getElementById('reset');restart.className='quiet new-creation';document.querySelector('.random-bar').prepend(restart);
 // Keep scene actions short; infrequent options stay in their own dialog.
 const randomBody=document.querySelector('#random-dialog .dialog-body');
 const similar=document.getElementById('similar');similar.className='outline full';randomBody.append(similar);
 similar.addEventListener('click',()=>document.getElementById('random-dialog').close(),{capture:true});
 randomBody.insertBefore(document.querySelector('.seed'),randomBody.querySelector('#scene-seed-help'));
 const settings=document.getElementById('random-settings');settings.classList.remove('icon-button');settings.classList.add('quiet');settings.textContent='Varia…';
 document.querySelector('.random-bar').append(restart,document.getElementById('favorite'),document.getElementById('gallery-open'),document.getElementById('randomize'),settings);
 const tools=document.querySelector('.canvas-tools'),menu=document.createElement('details');menu.className='scene-interactions';
 const summary=document.createElement('summary');summary.textContent='Interagisci';menu.append(summary);
 const choices=document.createElement('div');choices.className='scene-interaction-options';menu.append(choices);
 for(const id of ['attract-tool','repel-tool','guide-tool','avoid-tool','body-tracking-tool','audio-tool']){const tool=document.getElementById(id);if(tool)choices.append(tool);}
 tools.querySelector('.tool-separator').before(menu);
 choices.addEventListener('click',e=>{if(e.target.closest('button'))menu.open=false;});
 document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.open=false;});
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;summary.focus();}});
 for(const [id,open] of [['sections-open',true],['sections-close',false]])document.getElementById(id).addEventListener('click',()=>{hideTip();const root=document.getElementById('controls');for(const section of root.querySelectorAll('details'))if(!section.closest('.inspector-overview'))section.open=open;root.scrollTop=0;});
 const button=document.querySelector('#expand-preview');
 let expanded=false,scroll=0;
 const expand=value=>{if(value===expanded)return;expanded=value;if(value)scroll=window.scrollY;document.body.classList.toggle('preview-expanded',value);button.setAttribute('aria-pressed',String(value));button.querySelector('.expand-label').textContent=value?'Torna ai controlli':'Amplia anteprima';button.title=value?'Torna ai controlli (Esc)':'Amplia anteprima';for(const el of document.querySelectorAll('.preset-rail,.inspector,.topbar,.description-bar,.random-bar'))el.inert=value;if(!value){window.scrollTo(0,scroll);button.focus();}hideTip();};
 button.addEventListener('click',()=>expand(!expanded));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded&&!document.querySelector('dialog[open]')){e.preventDefault();expand(false);}});
 for(const id of ['assistant-section','examples-section']){const d=document.getElementById(id);if(!d)continue;const key='layout/'+id;d.open=preferences[key]??false;d.addEventListener('toggle',()=>{preferences[key]=d.open;save();document.body.classList.toggle('examples-open',document.getElementById('examples-section').open);});}
 document.body.classList.toggle('examples-open',document.getElementById('examples-section').open);
 return {expand};
}
