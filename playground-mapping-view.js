import {controlAliases} from './control-vocabulary.js?v=718f362643c8';
import {CATEGORIES,locationFor} from './parameter-directory.js?v=718f362643c8';
import {FACTORY_MAP,FACTORY_NAME,bindingName,exportMapping,importMapping,mappingName,recordMappingEdit,renameMapping,saveMappingAs,selectMapping,unlistMapping} from './playground-mapping.js?v=718f362643c8';
import {uniqueDownloadName} from './preset-files.js?v=718f362643c8';

function element(tag,text,className){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 if(className)node.className=className;
 return node;
}
function button(text,run,className='outline'){
 const node=element('button',text,className);node.type='button';node.onclick=run;return node;
}
function field(name,input){
 const label=element('label',undefined,'pg-field');input.setAttribute('aria-label',name);
 label.append(element('span',name),input);return label;
}
function options(select,rows,selected){
 select.replaceChildren(...rows.map(([value,name])=>new Option(name,value)));
 select.value=selected;
}
function disclosure(title){
 const box=element('details',undefined,'pg-mapping-tools');box.append(element('summary',title));return box;
}
const groups=['Mix e gesti','Effetti','LFO e sequencer','Flow','Scene e parametri'];
function groupOf(key){
 if(key.startsWith('fx.'))return 1;
 if(/^(lfo\.|step:|sequence)/.test(key))return 2;
 if(key.startsWith('flow.'))return 3;
 if(/^(cue\.|param:|macro:|mutate\.|variant\.|close\.|play:)/.test(key))return 4;
 return 0;
}

export function drawMappingDialog({dialog,config,inputs,catalog,key,redraw,changed,notice=''}) {
 const names=new Map(catalog),current=config.bindings[key],head=element('header',undefined,'pg-dialog-head');
 head.append(element('h2','Mappature'),button('Chiudi',()=>dialog.close()));
 dialog.classList.add('pg-mapping-dialog');
 dialog.setAttribute('aria-label','Mappature');
 const status=element('p',notice,'pg-mapping-notice');status.setAttribute('role','status');
 const profile=element('select'),profileList=[[FACTORY_MAP,FACTORY_NAME],...config.mappingProfiles.map(p=>[p.id,p.name])];
 if(!config.mappingPreset)profileList.push(['',mappingName(config)]);
 options(profile,profileList,config.mappingPreset);
 const reload=(message='',selected=key)=>redraw(selected,message);
 profile.onchange=()=>{inputs.release();inputs.learning=null;if(selectMapping(config,profile.value)){changed();reload('Mappatura attiva: '+mappingName(config));}};
 const presets=disclosure('Salva o trasferisci una mappatura');presets.dataset.mappingPresets='';
 const name=element('input');name.type='text';name.placeholder='Nome della mappatura';name.maxLength=60;
 const personal=config.mappingProfiles.find(p=>p.id===config.mappingPreset);
 if(personal)name.value=personal.name;
 const save=()=>{try{const p=saveMappingAs(config,name.value);changed();reload('Salvata nel progetto: '+p.name);}catch(e){status.textContent=e.message;name.focus();}};
 name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save();}};
 const upload=element('input');upload.type='file';upload.hidden=true;upload.accept='.json,application/json';
 upload.setAttribute('aria-label','File di mappatura');
 upload.onchange=async()=>{
  const file=upload.files[0];if(!file)return;
  try{
   if(file.size>500000)throw new Error('Il file è troppo grande per una mappatura.');
   const data=JSON.parse(await file.text());
   inputs.release();const p=importMapping(config,data);changed();reload('Importata: '+p.name);
  }catch(e){status.textContent=e instanceof SyntaxError?'Il file non contiene una mappatura JSON valida.':e.message;}
  upload.value='';
 };
 const download=()=>{
  const blob=new Blob([JSON.stringify(exportMapping(config),null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),link=element('a');link.href=url;link.download=uniqueDownloadName(mappingName(config),'json').replace(/\.json$/,'.prisma-map.json');
  dialog.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 };
 const saveRow=element('div',undefined,'pg-mapping-save'),files=element('div',undefined,'pg-row');
 saveRow.append(field('Nome della mappatura',name),button('Salva con nome',save));
 if(personal){
  saveRow.append(button('Rinomina',()=>{try{const p=renameMapping(config,name.value);changed();reload('Nuovo nome: '+p.name);}catch(e){status.textContent=e.message;name.focus();}}));
  files.append(button('Rimuovi dalla lista',()=>{unlistMapping(config);changed();reload('Mappatura rimossa dalla lista. Le assegnazioni restano attive nel progetto.');},'quiet'));
 }
 files.append(button('Esporta mappatura',download),button('Importa mappatura',()=>upload.click()),upload);
 presets.append(saveRow,files);
 const legend=element('div',undefined,'pg-binding-legend');
 const sections=groups.map(text=>{const box=element('section'),items=element('div',undefined,'pg-binding-grid');box.append(element('h3',text),items);return {box,items};});
 for(const [target,b] of Object.entries(config.bindings)){
  if(!names.has(target))continue;
  const item=button('',()=>{reload('',target);if(matchMedia('(max-width:680px)').matches)dialog.querySelector('.pg-mapping-edit')?.scrollIntoView({block:'start'});},'pg-binding-chip');item.dataset.bindingTarget=target;
  item.setAttribute('aria-pressed',String(target===key));item.append(element('kbd',bindingName(b.input)),element('span',names.get(target)||target));
  sections[groupOf(target)].items.append(item);
 }
 for(const {box,items} of sections)if(items.childElementCount)legend.append(box);
 if(!legend.childElementCount)legend.append(element('p','Seleziona un controllo e assegna il primo tasto.','pg-help'));
 const edit=element('section',undefined,'pg-mapping-edit');
 const search=element('input');search.type='search';search.placeholder='Cerca mix, luce, LFO…';search.setAttribute('aria-label','Cerca controllo da assegnare');
 const choose=element('select');
 const fold=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const pool=catalog.map(([id,label])=>{
  const path=id.replace(/^param:[AB]:/,''),part=locationFor(path);
  return {id,label,order:part?.order??-1,haystack:fold([id,label,CATEGORIES[part?.group],part?.section,part?.title,controlAliases(path)].join(' '))};
 });
 const more=button('Mostra altri risultati',()=>{limit+=100;searchable(search.value);},'quiet pr-more-bindings');
 let limit=60;
 const searchable=query=>{
  const terms=fold(query).split(/\s+/);
  const hits=pool.filter(x=>terms.every(t=>x.haystack.includes(t))).sort((a,b)=>a.order-b.order);
  const matches=hits.slice(0,limit).map(x=>[x.id,x.label]);
  more.hidden=hits.length<=limit;more.textContent='Mostra altri '+Math.min(100,hits.length-limit)+' · '+hits.length+' risultati';
  if(names.has(key)&&!matches.some(([k])=>k===key))matches.unshift([key,names.get(key)]);
  options(choose,matches,key);
  if(!hits.length){const none=new Option('Nessun risultato','');none.disabled=true;choose.append(none);}
 };
 search.oninput=()=>{limit=60;searchable(search.value);};searchable('');
 choose.onchange=()=>reload('',choose.value);
 const mode=element('select');options(mode,[['toggle','Alterna'],['hold','Mentre premi'],['step','Avanza di un passo']],current?.mode||'toggle');
 const invert=element('input'),pickup=element('input');invert.type=pickup.type='checkbox';
 invert.checked=!!current?.invert;pickup.checked=current?.pickup!==false;
 const update=()=>{if(current){inputs.release();Object.assign(current,{mode:mode.value,invert:invert.checked,pickup:pickup.checked});recordMappingEdit(config);changed();reload('Comportamento salvato.');}};
 mode.onchange=invert.onchange=pickup.onchange=update;
 const learn=()=>{inputs.learn(key,mode.value,invert.checked,pickup.checked);status.textContent='In ascolto. Premi un tasto o muovi il controller. Esc annulla.';};
 const devices=element('div',undefined,'pg-row');
 devices.append(button('Impara assegnazione',learn,'primary'),button('Collega MIDI',async()=>{if(await inputs.connectMidi())status.textContent='MIDI collegato.';}));
 const mouse=element('div',undefined,'pg-mapping-mouse');
 mouse.append(element('span','Mouse sull’anteprima'));
 for(const [control,label] of [['x','Trascina X'],['y','Trascina Y'],['wheel','Rotella']])mouse.append(button(label,()=>inputs.assign(key,{kind:'pointer',control},mode.value,invert.checked,false)));
 const settings=element('div',undefined,'pg-mapping-behavior');
 settings.append(field('Tasti e pulsanti',mode),field('Inverti direzione',invert),field('Aggancia al valore attuale',pickup));
 if(current){
  const remove=button('Rimuovi assegnazione',()=>{inputs.release();inputs.learning=null;delete config.bindings[key];recordMappingEdit(config);changed();reload('Assegnazione rimossa.');},'quiet');
  settings.append(remove);
 }
 const picked=element('p',undefined,'pg-current-input');
 picked.append(element('kbd',bindingName(current?.input)),element('strong',names.get(key)||key));
 edit.append(element('h3','Assegna un controllo'),search,field('Controllo',choose),more,picked,devices,mouse,settings);
 const scroll=dialog.querySelector('.pg-mapping-body')?.scrollTop||0;
 const body=element('div',undefined,'pg-mapping-body'),columns=element('div',undefined,'pg-mapping-columns');
 const guide=element('section',undefined,'pg-mapping-guide');
 guide.append(element('h2','Comandi assegnati'),legend);
 columns.append(guide,edit);
 body.append(field('Mappatura attiva',profile),presets,status,columns);
 dialog.replaceChildren(head,body);
 if(!dialog.open)dialog.showModal();
 body.scrollTop=scroll;
 return status;
}
