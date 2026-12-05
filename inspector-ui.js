import {controlHelp} from './control-help.js?v=99a93da0f5ef';
import {attachHelp,hideControlHelp as hideTip} from './control-help-view.js?v=99a93da0f5ef';
export {configureControlHelp} from './control-help-view.js?v=99a93da0f5ef';

const STORE='prisma-interface-v2';
let preferences={};try{preferences=JSON.parse(localStorage.getItem(STORE)||'{}')||{};}catch{}
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(preferences));}catch{}};
const slug=text=>text.toLowerCase().trim();
function keyFor(el){const d=el.dataset;
 if(el.hasAttribute('data-sequence-value'))return 'editor.step';
 if(el.hasAttribute('data-automation-value'))return 'editor.value';
 if(el.closest('.automation-slope'))return 'editor.slope';
 if(el.closest('.automation-field'))return el.tagName==='SELECT'?'editor.segment':'editor.time';
 return  (d.audioSetting?'audio.'+d.audioSetting:null)||(d.audioMap?'audio.'+d.audioMap:null)||(d.bodyParam?'body.'+d.bodyParam:null)||(d.bodyCheck?'body.'+d.bodyCheck:null)||(d.bodySelect?'body.'+d.bodySelect:null)||(d.grainSource?'grainSource':null)||d.param||d.path||d.color||d.check||d.pathColor||d.pathCheck||d.pathSelect||d.particleSelect||d.finishSelect||(d.palette!==undefined?'palette.'+d.palette:null)||(d.forceParam?'force.'+d.forceParam:null)||(d.forceEnabled!==undefined?'force.enabled':null)||(d.guideParam?'guide.'+d.guideParam:null)||(d.guideFlag?'guide.'+d.guideFlag:null)||(d.guideSelect?'guide.'+d.guideSelect:null)||el.id;}
export function addHelp(root,state){
 for(const el of root.querySelectorAll('input:not(.number):not(.hex-input),select')){
  const key=keyFor(el),engine=root.dataset.inspectorEngine||root.closest('[data-inspector-engine]')?.dataset.inspectorEngine,text=controlHelp(key||'',engine,state);if(!text)continue;
  const host=el.closest('.param,.field,.color-field,.check,.palette-item,.automation-field,.mod-value');if(!host||host.querySelector('[data-help-text]'))continue;
  const labelNode=(host.matches('label')?host:host.querySelector('label'))?.cloneNode(true);labelNode?.querySelectorAll('output,[hidden],button,.sr-only,input,select').forEach(e=>e.remove());
  const label=labelNode?.textContent.trim()||el.getAttribute('aria-label')||[...host.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()||key;
  attachHelp(el,host,key,label,state,text);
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
