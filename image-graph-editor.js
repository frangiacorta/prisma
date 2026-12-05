import {IMAGE_OPERATORS,MAX_IMAGE_NODES,createImageNode,canConnectImageNode,removeImageNode,imageGraphRecipe} from './image-graph.js?v=c5ec6f21111a';
import {FINISH_FILTERS} from './finishing.js?v=c5ec6f21111a';
import {routeCatalog} from './parameter-routing.js?v=c5ec6f21111a';
import {parameterRow,fieldRaw,syncField} from './parameter-fields.js?v=c5ec6f21111a';
import {automationEditor} from './automation-editor.js?v=c5ec6f21111a';
import {bindDesktopMenu} from './desktop-menu.js?v=c5ec6f21111a';

const svgNS='http://www.w3.org/2000/svg';
const opNames={normal:'Normale',add:'Somma',screen:'Scolora',multiply:'Moltiplica',difference:'Differenza',
 linear:'Lineare',radial:'Radiale',transparent:'Trasparente',hold:'Estendi il bordo',mirror:'Specchia',repeat:'Ripeti',
 luma:'Luminanza',alpha:'Alfa',red:'Rosso',green:'Verde',blue:'Blu'};
const units={mix:'finishWarpMix',neutral:'finishWarpNeutral',radius:'finishGlyphRadius',amountX:'finishWarpAmount',amountY:'finishWarpAmount',scale:'finishWarpScale',exposure:'exposure',gamma:'gamma',strength:'finishEdgeMix',x:'finishWarpAmount',y:'finishWarpAmount',zoom:'scale',angle:'gradientAngle',centerX:'finishWarpMix',centerY:'finishWarpMix',width:'finishWarpMix',low:'finishWarpMix',high:'finishWarpMix'};
const element=(tag,cls='',text='')=>{
 const node=document.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node;
};
const button=(text,action,cls='quiet')=>{const b=element('button',cls,text);b.type='button';b.onclick=action;return b;};
const select=(name,choices,current,change)=>{
 const el=element('select');el.setAttribute('aria-label',name);
 for(const [key,label] of choices)el.add(new Option(label,key));
 el.value=current;el.onchange=()=>change(el.value);return el;
};
const field=(label,control)=>{const box=element('label','ig-field');box.append(element('span','',label),control);return box;};
const check=(label,on,change)=>{const box=element('label','ig-check'),c=element('input');c.type='checkbox';c.checked=on;c.onchange=()=>change(c.checked);box.append(c,document.createTextNode(label));return box;};
const svg=(tag,attrs)=>{const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const wrap=t=>t-Math.floor(t);
let controlId=0;
function numeric(holder,key,meta,value,change){
 const html=parameterRow({key,meta,value,id:'ig-param-'+(++controlId),rangeAttr:'data-ig-range',numberAttr:'data-ig-number'});
 holder.insertAdjacentHTML('beforeend',html);
 const row=holder.lastElementChild,inputs=[...row.querySelectorAll('input')];
 let last=value,first=true;
 for(const el of inputs){
  el.oninput=()=>{
   if(!el.validity.valid)return;
   const next=fieldRaw(el);if(!Number.isFinite(next)||last===next)return;
   last=next;change(next,first);first=false;
   inputs.forEach(i=>syncField(i,next));
  };
  el.onchange=el.onblur=()=>{first=true;inputs.forEach(i=>syncField(i,last,true));};
 }
 return row;
}

function mapLayout(graph){
 const nodes=new Map(graph.nodes.map(n=>[n.id,n])),levels=new Map([['scene',0]]);
 function depth(id){
  if(levels.has(id))return levels.get(id);
  const n=nodes.get(id),d=1+Math.max(0,...n.inputs.map(depth));levels.set(id,d);return d;
 }
 const rows=[['scene']];
 for(const node of nodes.values())(rows[depth(node.id)]??=[]).push(node.id);
 const width=Math.max(270,...rows.map(row=>row.length*122+16)),height=rows.length*56+8,positions=new Map();
 rows.forEach((row,i)=>row.forEach((id,j)=>positions.set(id,{x:width*(j+.5)/row.length,y:28+i*56})));
 return {width,height,positions};
}

export function mountImageGraphEditor(panel,api,view){
 const stack=panel.querySelector('.finish-order');if(!stack)return;
 const section=element('details','ig-panel'),summary=element('summary','','Rete di filtri'),count=element('span','ig-count');
 section.id='image-graph';summary.append(count);section.append(summary);stack.before(section);
 const body=element('div','ig-workspace');section.append(body);
 const graph=()=>api.getState().imageGraph||{nodes:[],output:'scene',enabled:true};
 const find=id=>graph().nodes.find(n=>n.id===id);
 const selected=()=>find(view.id);
 const title=id=>{
  if(id==='scene')return 'Scena';
  const n=find(id);if(!n)return id;
  const peers=graph().nodes.filter(p=>p.op===n.op);
  return IMAGE_OPERATORS[n.op].label+(peers.length>1?' '+(peers.indexOf(n)+1):'');
 };
 let dialog=null,animation=null,connecting=null,candidates=null;
 function closeCurve(){animation?.dispose();animation=null;dialog?.remove();dialog=null;}
 function stats(){count.textContent=graph().nodes.length?String(graph().nodes.length):'';}
 function save(next,label,refresh=true){
  if(label)api.remember(undefined,label);
  api.getState().imageGraph=next;api.mark();stats();
  if(refresh)render();
 }
 function changeNode(id,patch,label,refresh=true){
  const g=graph();save({...g,nodes:g.nodes.map(n=>n.id===id?{...n,...patch}:n)},label,refresh);
 }
 function choose(id){
  if(connecting){
   const {target,slot}=connecting;
   if(!canConnectImageNode(graph(),target,slot,id))return;
   const inputs=[...find(target).inputs];inputs[slot]=id;connecting=null;
   changeNode(target,{inputs},'Collega nodo immagine');return;
  }
  view.id=id;view.mod=null;render();
 }
 function newId(){return 'n'+crypto.randomUUID().slice(0,8);}
 function add(branch){
  const g=graph(),op=view.op||'blur',id=newId(),inputs=IMAGE_OPERATORS[op].inputs.map((_,i)=>i?'scene':view.id);
  const node=createImageNode(op,id,inputs),next={...g,nodes:[...g.nodes,node],output:branch?g.output:id};
  if(g.nodes.length>=MAX_IMAGE_NODES){api.toast('È stato raggiunto il numero massimo di nodi.');return;}
  view.id=id;view.mod=null;save(next,branch?'Crea ramo immagine':'Aggiungi nodo immagine');
 }
 function duplicate(id){
  const g=graph(),copy={...structuredClone(find(id)),id:newId()},next={...g,nodes:[...g.nodes,copy]};
  if(g.nodes.length>=MAX_IMAGE_NODES){api.toast('È stato raggiunto il numero massimo di nodi.');return;}
  view.id=copy.id;view.mod=null;save(next,'Duplica nodo immagine');
 }
 function remove(id){
  const next=removeImageNode(graph(),id);view.id=next.output;view.mod=null;save(next,'Elimina nodo immagine');
 }
 function output(id){save({...graph(),output:id},'Imposta uscita della rete');}
 function toggle(id){changeNode(id,{enabled:find(id).enabled===false},'Attiva o sospendi nodo');}
 function drawMap(holder){
  const g=graph(),{width,height,positions}=mapLayout(g);
  const viewport=element('div','ig-map'),stage=element('div','ig-stage');stage.style.minWidth=width+'px';stage.style.height=height+'px';
  const wires=svg('svg',{viewBox:'0 0 '+width+' '+height,preserveAspectRatio:'none','aria-hidden':'true'});
  const used=new Set();function visit(id){
   if(used.has(id))return;used.add(id);const n=find(id);if(n)(n.enabled===false?n.inputs.slice(0,1):n.inputs).forEach(visit);
  }if(g.enabled!==false)visit(g.output);
  for(const n of g.nodes){
   const to=positions.get(n.id);
   n.inputs.forEach((from,i)=>{
    const start=positions.get(from);if(!start)return;
    const x=to.x+(i-(n.inputs.length-1)/2)*28,top=start.y+17,bottom=to.y-17,mid=(top+bottom)/2;
    const side=start.x+x>width?width-5:5;
    const d=to.y-start.y>56?
     `M ${start.x} ${top} Q ${start.x} ${top+8} ${side} ${top+8} L ${side} ${bottom-8} Q ${x} ${bottom-8} ${x} ${bottom}`:
     `M ${start.x} ${top} C ${start.x} ${mid}, ${x} ${mid}, ${x} ${bottom}`;
    wires.append(svg('path',{d,class:used.has(n.id)&&(n.enabled!==false||i===0)?'ig-wire active':'ig-wire'}));
   });
  }
  stage.append(wires);
  for(const [id,p] of positions){
   const selected=id===view.id;
   const b=button(title(id),()=>choose(id),'ig-node');
   b.dataset.graphNode=id;b.setAttribute('aria-pressed',String(selected));b.dataset.output=String(id===g.output);b.dataset.active=String(used.has(id));
   b.dataset.bypass=String(find(id)?.enabled===false);b.title=title(id)+(id===g.output?' · Uscita':'');
   if(connecting)b.disabled=!canConnectImageNode(g,connecting.target,connecting.slot,id);
   b.style.left=p.x/width*100+'%';b.style.top=p.y+'px';stage.append(b);
   const node=find(id);
   if(node?.inputs.length>1&&!connecting){
    node.inputs.forEach((src,i)=>{
     const port=button(String.fromCharCode(65+i),()=>{view.id=id;connecting={target:id,slot:i};render();},'ig-port');
     port.style.left=(p.x+(i-(node.inputs.length-1)/2)*28)/width*100+'%';port.style.top=p.y-18+'px';
     port.setAttribute('aria-label','Collega '+title(id)+' · '+IMAGE_OPERATORS[node.op].inputs[i]);port.title=IMAGE_OPERATORS[node.op].inputs[i]+' ← '+title(src);stage.append(port);
    });
   }
  }
  viewport.append(stage);holder.append(viewport);
  if(connecting){const notice=element('div','ig-inline');notice.append(element('span','','Scegli il nodo da collegare.'),button('Annulla',()=>{connecting=null;render();}));holder.append(notice);}
  bindDesktopMenu(stage,target=>{
   const anchor=target.closest('[data-graph-node]');if(!anchor)return;
   const id=anchor.dataset.graphNode,items=[{label:'Imposta come uscita',disabled:g.output===id,action:()=>output(id)}];
   if(id!=='scene')items.push({label:'Duplica',action:()=>duplicate(id)},{label:find(id).enabled===false?'Riattiva':'Sospendi',action:()=>toggle(id)},{label:'Elimina',action:()=>remove(id)});
   return {anchor,items,label:title(id)};
  });
 }
 function sources(){
  if(candidates)return candidates;
  const entries=routeCatalog(api.getState()),categories={shape:'Forma',light:'Luci',color:'Colori',filters:'Filtri',material:'Materiale',background:'Scena',interaction:'Interazione',motion:'Movimento',tone:'Esposizione'};
  candidates=new Map();
  for(const e of entries){
   let name=e.name+' · '+(categories[e.group]||e.group);
   if(candidates.has(name))name+=' ('+e.path+')';
   candidates.set(name,e.path);
  }
  return candidates;
 }
 function patchTrack(id,key,patch,label,refresh=true){
  const n=find(id),tracks={...n.tracks,[key]:{...n.tracks?.[key],...patch}};
  changeNode(id,{tracks},label,refresh);
 }
 function openPoints(id,key,meta){
  closeCurve();
  const base=find(id).params[key],track=()=>find(id)?.tracks?.[key];
  const proxy={mode:'points',clock:'loop',get points(){return track()?.points||[];},set points(points){
   const g=graph(),n=find(id);if(!n)return;
   api.getState().imageGraph={...g,nodes:g.nodes.map(node=>node.id===id?{...node,tracks:{...n.tracks,[key]:{...track(),points}}}:node)};
  }};
  const cycles=track().cycles??1,offset=(track().phase||0)/360;
  const pos=()=>wrap(api.getLoopPosition()*cycles+offset);
  const editApi={...api,getState:()=>({...api.getState(),duration:api.getState().duration/Math.max(1,cycles)}),getLoopPosition:pos,getTimelineTurns:pos,
   seekLoop:t=>{if(cycles)api.seekLoop(wrap((Math.floor(api.getLoopPosition()*cycles+offset)+t-offset)/cycles));}};
  dialog=element('dialog','ig-automation');dialog.setAttribute('aria-label',meta[0]+' · punti nel ciclo');
  const header=element('div','ig-inline');header.append(element('strong','',title(id)+' · '+meta[0]),button('Chiudi',closeCurve));
  animation=automationEditor(units[key]||key,proxy,meta,editApi,base);
  dialog.append(header,animation.box);document.body.append(dialog);dialog.addEventListener('cancel',e=>{e.preventDefault();closeCurve();});dialog.showModal();
  animation.playhead();
 }
 function modulation(holder,n,key,meta){
  const id=n.id,def=IMAGE_OPERATORS[n.op].params[key],span=def.max-def.min;
  const details=element('details','ig-mod'),sum=element('summary','','Modula '+def.label);
  details.append(sum);holder.append(details);
  const tag=id+'.'+key;details.open=view.mod===tag;let paint=null;
  details.ontoggle=()=>{
   if(!details.isConnected)return;
   if(details.open){
    view.mod=tag;
    for(const other of body.querySelectorAll('.ig-mod[open]'))if(other!==details)other.open=false;
    if(details.childElementCount===1)controls();
   }
   else if(view.mod===tag)view.mod=null;
  };
  function controls(){
   const track=n.tracks?.[key]||{enabled:false,amplitude:Math.max(def.step,span*.15),cycles:1,phase:0},driver=n.drivers?.[key];
   const area=element('div','ig-mod-fields');details.append(area);
   const modes=[['off','Spenta'],['sine','Oscillatore'],['points','Punti nel ciclo']];
   area.append(field('Animazione',select('Animazione '+def.label,modes,track.enabled?(track.mode==='points'?'points':'sine'):'off',mode=>{
    const next={...track,enabled:mode!=='off'};
    if(mode!=='off')next.mode=mode==='points'?'points':'wave';
    if(mode==='points'&&!next.points?.length)next.points=[{at:0,offset:0},{at:.25,offset:next.amplitude??span*.15},{at:.5,offset:0},{at:.75,offset:-(next.amplitude??span*.15)}];
    patchTrack(id,key,next,'Animazione del nodo');
   })));
   if(track.enabled){
    if(track.mode==='points')area.append(button('Modifica punti…',()=>openPoints(id,key,meta),'outline'));
    else{
     const wave=svg('svg',{viewBox:'0 0 170 34',class:'ig-wave','aria-label':'Risposta sul ciclo',role:'img'}),line=svg('polyline',{});
     wave.append(line);area.append(wave);
     const draw=()=>{
      const current=find(id),t=current.tracks[key],base=current.params[key];
      line.setAttribute('points',Array.from({length:121},(_,i)=>{
       const value=base+t.amplitude*Math.sin(Math.PI*2*(i/120*t.cycles+t.phase/360));
       return (i/120*168+1).toFixed(2)+','+(32-30*Math.max(0,Math.min(1,(value-def.min)/span))).toFixed(2);
      }).join(' '));
     };
     paint=draw;draw();
     numeric(area,units[key]||key,['Ampiezza',-span,span,def.step],track.amplitude,(value,first)=>{patchTrack(id,key,{amplitude:value},first?'Ampiezza del nodo':null,false);draw();});
    }
    for(const [k,label,low,hi,unit] of [['cycles','Cicli',0,16,'pVeilCycles'],['phase','Fase',-360,360,'motion.phase']]){
     numeric(area,unit,[label,low,hi,1],track[k]??(k==='cycles'?1:0),(value,first)=>{patchTrack(id,key,{[k]:value},first?label+' del nodo':null,false);paint?.();});
    }
   }
   const options=element('datalist'),data=sources();options.id='ig-sources-'+(++controlId);
   for(const name of data.keys())options.append(new Option('',name));
   const input=element('input');input.type='search';input.autocomplete='off';input.placeholder='Cerca un parametro…';input.setAttribute('list',options.id);
   input.value=[...data].find(([,path])=>path===driver?.source)?.[0]||driver?.source||'';
   const sourceTitle='Parametro sorgente';input.setAttribute('aria-label',sourceTitle+' per '+def.label);
   input.onchange=()=>{
    const text=input.value.trim(),source=data.get(text)||[...data.values()].find(path=>path===text),drivers={...find(id).drivers};
    if(!text)delete drivers[key];else if(source)drivers[key]={source,depth:driver?.depth??span*.25};
    else{input.setCustomValidity('Scegli un parametro dall’elenco.');input.reportValidity();return;}
    changeNode(id,{drivers},'Sorgente del nodo');
   };
   input.oninput=()=>input.setCustomValidity('');area.append(field(sourceTitle,input),options);
   if(driver)numeric(area,units[key]||key,['Quantità dalla sorgente',-span,span,def.step],driver.depth,(depth,first)=>{
    const current=find(id);changeNode(id,{drivers:{...current.drivers,[key]:{...current.drivers[key],depth}}},first?'Quantità dalla sorgente':null,false);
   });
  }
  if(details.open)controls();
  return ()=>paint?.();
 }
 function render(){
  closeCurve();
  const g=graph();if(view.id!=='scene'&&!find(view.id))view.id=g.output||'scene';
  body.replaceChildren();stats();if(!section.open)return;
  const picks=[['scene','Scena'],...g.nodes.map(n=>[n.id,title(n.id)])];
  const top=element('div','ig-top');top.append(check('Rete attiva',g.enabled!==false,on=>save({...graph(),enabled:on},'Attiva o sospendi rete')),
   field('Uscita',select('Uscita della rete',picks,g.output||'scene',output)));body.append(top);
  const insert=[['scene','Prima dei filtri'],['finish','Dopo tutti i filtri'],...(api.getState().finishOrder||Object.keys(FINISH_FILTERS)).filter(id=>FINISH_FILTERS[id]).map(id=>[id,'Dopo '+FINISH_FILTERS[id].name])];
  body.append(field('Inserisci la rete',select('Inserisci la rete',insert,g.after||'finish',after=>save({...graph(),after},'Posizione della rete'))));
  drawMap(body);
  const addBar=element('div','ig-add');
  addBar.append(select('Tipo di nodo',Object.entries(IMAGE_OPERATORS).map(([op,s])=>[op,s.label]),view.op||'blur',op=>view.op=op),
   button('Aggiungi',()=>add(false),'outline'),button('Crea ramo',()=>add(true)));
  addBar.children[1].title='Collega al nodo selezionato e usa il nuovo nodo come uscita';
  addBar.children[2].title='Collega al nodo selezionato e conserva l’uscita attuale';body.append(addBar);
  if(!g.nodes.length){
   body.append(field('Esempi',select('Esempi di reti',[['','Scegli una rete…'],['light','Alone di luce'],['relief','Rilievo da rumore'],['weave','Contorni e trama'],['lens','Lente con maschera radiale']],'',recipe=>{
    if(!recipe)return;
    const graphFromRecipe=imageGraphRecipe(recipe);view.id=graphFromRecipe.output;save({...graphFromRecipe,after:g.after||'finish'},'Apri esempio di rete');
   })));
  }
  const presetButton=panel.querySelector('#finish-save-preset');
  if(presetButton)body.append(button('Preset filtri…',()=>{
   for(let d=presetButton.closest('details');d;d=d.parentElement.closest('details'))d.open=true;
   presetButton.focus();presetButton.scrollIntoView({block:'center'});
  },'quiet ig-preset'));
  const n=selected();if(!n)return;
  const spec=IMAGE_OPERATORS[n.op],inspector=element('div','ig-inspector'),header=element('div','ig-head');
  header.append(element('strong','',title(n.id)),check('Attivo',n.enabled!==false,()=>toggle(n.id)),button('Duplica',()=>duplicate(n.id)),button('Elimina',()=>remove(n.id)));
  inspector.append(header);
  spec.inputs.forEach((label,i)=>{
   const source=select('Ingresso '+label,picks.filter(([id])=>canConnectImageNode(g,n.id,i,id)),n.inputs[i],id=>{
    const current=find(n.id),inputs=[...current.inputs];inputs[i]=id;changeNode(n.id,{inputs},'Collega ingresso '+label);
   });
   const row=element('div','ig-input');row.append(field('Ingresso '+label,source),button('Mappa',()=>{connecting={target:n.id,slot:i};render();}));
   row.lastElementChild.title='Scegli l’ingresso '+label+' sulla mappa';inspector.append(row);
  });
  for(const [key,def] of Object.entries(spec.params)){
   const value=n.params[key];
   const set=(v,label,refresh)=>changeNode(n.id,{params:{...find(n.id).params,[key]:v}},label,refresh);
   if(def.choices)inspector.append(field(def.label,select(def.label,def.choices.map(c=>[c,opNames[c]||c]),value,v=>set(v,def.label,true))));
   else{
    const group=element('div','ig-property'),meta=[def.label,def.min,def.max,def.step];group.dataset.graphParam=key;
    numeric(group,units[key]||key,meta,value,(v,first)=>{set(v,first?def.label+' del nodo':null,false);refreshWave();});
    const refreshWave=modulation(group,n,key,meta);inspector.append(group);
   }
  }
  body.append(inspector);
 }
 section.open=!!view.open;
 section.ontoggle=()=>{view.open=section.open;render();};
 render();return {dispose:closeCurve,playhead:()=>animation?.playhead()};
}
