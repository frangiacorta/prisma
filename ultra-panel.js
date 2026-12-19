import {DEFAULTS,mutate,ULTRA_PARAMS} from './ultra.js?v=df8263e987bb';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const labels=['Spinta assiale','Spinta laterale','Sensibilità','Mutazione','Attrito','Scarto laterale','Angolo sensori','Forza','Distanza sensori','Persistenza','Diffusione','Ricambio'];
const physics=['axial_force','lateral_force','sensor_gain','mutation_scale','drag','strafe_power','sensor_angle','global_force_mult','sensor_distance','trail_persistence','trail_diffusion','hazard_rate'];
const limits=[[-1,1],[-1,1],[0,10],[0,1],[-1,1],[0,1],[-1,1],[0,2],[0,3],[0,1],[0,1],[0,.05]];
async function sim7(c){
 const bytes=await new Response(new Blob([JSON.stringify(c)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
 return 'SIM7:'+btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_');
}
async function fromCode(s){
 if(!s.startsWith('SIM7:')||s.length>50000)throw Error('Serve un codice SIM7');
 const raw=Uint8Array.from(atob(s.slice(5).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 const data=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).json();
 if(data.rule?.length!==120||!data.rule.every(Number.isFinite)||!data.settings||!data.sweeps||!data.jitters||!data.appearance||!physics.every(k=>Number.isFinite(data.physics?.[k])))throw Error('Regola incompleta');
 return data;
}
export function mountUltra({parent,before,navigate,open,read,write,getPass,variants,play,readScene,editScene}){
 const entry=node('button','Fluoddity','ultra-open outline'),panel=node('section',null,'ultra-panel'),main=node('div',null,'ultra-body'),note=node('output','Scegli una regola e attiva la simulazione.');
 entry.type='button';entry.title='Regola il movimento della materia e delle scie';
 panel.id=open?'ultra-editor':'ultra-live';
 if(!open){panel.popover='auto';entry.popoverTargetElement=panel}
 else {entry.textContent='Colonia';panel.classList.add('docked');panel.hidden=true}
 const dismiss=()=>{if(open){if(panel.parentElement?.tagName==='DETAILS')panel.parentElement.open=false}else panel.hidePopover()};
 const head=node('header'),close=node('button','×');close.onclick=dismiss;close.ariaLabel='Chiudi';
 head.append(node('strong','Colonia · Fluoddity3D'),close);if(open)head.hidden=true;panel.append(head,main,note);parent.append(panel);before.before(entry);
 let u,rules,shared,tab=0,deck='A',axis='x',last,history=0;
 const flush=(redraw=false,gesture=false)=>{
  const t=performance.now();write(structuredClone(u),deck,!gesture||t-history>350);history=t;
  if(redraw)build();
 };
 const change=(key,v,reset=false)=>{u[key]=v;if(reset){u.seed++;u.freeze=null}flush(true)};
 const message=e=>note.textContent=e.message||String(e);
 function load(){
  shared={...(readScene(deck)||{})};shared.sceneGrains??=(shared.engine==='particles'||shared.pLiving?1:0);const raw=read(deck);u=structuredClone({...DEFAULTS,...raw});u.config??=structuredClone(rules[u.name]||rules[DEFAULTS.name]);build();
 }
 function build(){
  main.replaceChildren();message(u.enabled?(u.mix?'Regola attiva · '+u.name.split('/').pop():'In pausa · alza Influenza per riprendere'):'Attiva la colonia per vedere la simulazione.');
  const row=()=>{const r=node('div',null,'ultra-row');main.append(r);return r};
  function button(r,label,call,on=false){const e=node('button',label);e.type='button';e.classList.toggle('on',on);e.onclick=()=>Promise.resolve().then(call).catch(message);r.append(e);return e}
  function select(title,items,value,call){
   const el=node('select');el.ariaLabel=title;
   for(const [k,v] of Object.entries(items))el.add(new Option(v,k));
   el.value=value;el.onchange=()=>call(el.value);const label=node('label',title);label.append(el);main.append(label)
  }
  function slider(label,key,min,max,step=.01,obj=u,reset=false){
   const l=node('label',label),r= node('input'),n=node('input');
   const hint=({contain:'Aumenta il vincolo al profilo. Il rimbalzo dipende dalla dinamica della scena.',mix:'A zero la colonia si ferma e la scena torna alla sua forma. Rialza il valore per riprendere.',bind:'Richiama le particelle verso la loro posizione sulla forma.',follow:'Trasmette alla colonia le variazioni di geometria, crescita e suono.',warm:'Passi calcolati prima del primo fotogramma. Aumentano il tempo di preparazione.',mod:'Varia le forze nel tempo attraverso le armoniche della regola.',sensor_angle:'Aumenta la distanza angolare tra i sensori della particella.',sensor_distance:'Quanto lontano la particella cerca una scia da seguire.',trail_diffusion:'Allarga le scie che orientano le particelle vicine.',shutter:'Estende la scia nella direzione del moto.'})[key];
   if(hint){l.title=hint;r.setAttribute('aria-description',hint);r.onfocus=()=>message(hint)}
   const control=ULTRA_PARAMS.find(e=>e.ultra.at(-1)===key&&(obj===u&&e.ultra.length===1||obj===u.config.physics&&e.ultra.length>1));
   if(control){
    const path=control.path;
    l.dataset.target=path;
    const locked=shared.controlLocks?.includes(path);
    l.classList.toggle('is-fixed',!!locked);
    l.title=(hint?hint+' ':'')+'Tasto destro per '+(locked?'sbloccare':'bloccare')+' in Flow e Regia.';
    l.oncontextmenu=e=>{
     if(e.target===n)return;
     e.preventDefault();e.stopPropagation();
     const locks=new Set(shared.controlLocks||[]);
     if(locked)locks.delete(path);else locks.add(path);
     shared.controlLocks=[...locks];editScene(deck,{controlLocks:shared.controlLocks},true);
     build();message(locked?'Controllo sbloccato':'Valore fissato in Flow e Regia.');
    }
   }
   r.type='range';n.type='number';for(const el of [r,n]){Object.assign(el,{min,max,step,value:Number((obj[key]||0).toFixed(4))});el.ariaLabel=label}
   const input=el=>{if(!Number.isFinite(el.valueAsNumber))return;obj[key]=Math.max(min,Math.min(max,el.valueAsNumber));(el===r?n:r).value=obj[key];if(obj===shared){editScene(deck,{[key]:obj[key]},performance.now()-history>350);history=performance.now();return}if(reset)u.seed++;flush(false,true)};
   const fill=()=>r.style.setProperty('--pct',(r.valueAsNumber-min)/(max-min)*100+'%');fill();
   r.oninput=()=>{input(r);fill()};n.onchange=()=>{input(n);fill();if(obj===shared)build()};
   if(obj===shared&&['pTrailOpacity','pTrailLength','pVolumeContinuity'].includes(key))r.onchange=()=>build();l.append(r,n);main.append(l);
  }
  const opts=items=>Object.fromEntries(items.map(x=>[x,x]));
  const top=row();
  if(!open)for(const id of ['A','B'])button(top,'Banco '+id,()=>{deck=id;load()},id===deck);
  button(top,u.enabled?'Attiva ✓':'Attiva',()=>{change('enabled',!u.enabled);if(u.enabled)play?.(true);else message('Evoluzione disattivata')},u.enabled);
  button(top,'Nuovo seme',()=>{u.freeze=null;change('seed',u.seed+1)});
  button(top,u.freeze==null?'Congela':'Riprendi',()=>{u.freezeReturn=getPass(deck)?.frame?.back||0;change('freeze',u.freeze==null?(getPass(deck)?.tick||0):null)},u.freeze!=null);
  const tabs=row();['Forma','Moto','Regola','Luce','Scena'].forEach((name,i)=>button(tabs,name,()=>{
   if(open){panel.openTab=i;navigate(['shape','motion','fields','light','background'][i]);return}
   tab=i;build()
  },i===tab));
  if(!u.enabled&&open&&tab>1){main.append(node('small','Attiva la colonia per usare questi controlli.'));return}
  const c=u.config,rt=true;
  const flag=(r,k,text)=>button(r,text,()=>change(k,!u[k]),u[k]);
  if(tab===0){
   select('Regola',opts([...(rules[u.name]?[]:[u.name]),...Object.keys(rules)].sort((a,b)=>+b.startsWith('Core/')-+a.startsWith('Core/'))),u.name,v=>{if(!rules[v])return;u.config=structuredClone(rules[v]);change('name',v,true)});
   slider('Influenza','mix',0,1);
   slider('Adesione alla forma','bind',0,1);
   slider('Risposta alla scena','follow',0,1);
   const actions=row();
   const apply=(patch,mode)=>{
    Object.assign(shared,patch);u.mode=mode;editScene(deck,{...patch,ultra:structuredClone(u)},true);build()
   };
   button(actions,'Punti',()=>apply({pVolumeContinuity:0,pSprite:0,sceneGrains:1,pTrailOpacity:0},'points'));
   button(actions,'Sfere',()=>apply({pVolumeContinuity:0,pSprite:1,sceneGrains:1,pSize:Math.max(shared.pSize,4),pTrailOpacity:0},'spheres'));
   button(actions,'Fili',()=>apply({pVolumeContinuity:0,sceneGrains:1,pTrailCount:Math.min(60000,shared.pCount||12000),pTrailLength:.27,pTrailOpacity:.82,pTrailWidth:.93,pTrailQuality:16},'curves'));
   button(actions,'Volume',()=>apply({pVolumeSource:2,pVolumeContinuity:1,pVolumeDensity:1.55,pVolumeSmoke:.48,pVolumeShadow:.32},'volume'));
   if(open)main.append(node('small','Numero e diametro seguono i granelli della scena. Le scie usano la stessa traiettoria.'));
   if(!open){
   slider('Superficie / granelli','sceneGrains',0,1,.01,shared);
   slider('Numero di granelli','pCount',0,4000000,100,shared);
   slider('Diametro (px)','pSize',.08,256,.01,shared);
   slider('Volume','pVolumeContinuity',0,1,.01,shared);
   if(shared.pVolumeContinuity)slider('Densit\u00e0 del fumo','pVolumeDensity',0,12,.01,shared);
   slider('Lunghezza scie','pTrailLength',0,1,.005,shared);
   slider('Opacit\u00e0 scie','pTrailOpacity',0,1,.01,shared);
   if(shared.pTrailOpacity)slider('Spessore (px)','pTrailWidth',.015,64,.005,shared);
   }
   if(shared.filLength||shared.pTrailOpacity&&shared.pTrailLength&&shared.pTrailCount){slider('Curvatura delle scie','bend',-2,2);slider('Estensione del moto','length',.01,60)}
   slider('Torsione sagoma','turn',-12,12);
   slider('Passi / s','rate',1,120,1);slider('Passi iniziali','warm',0,120,1,u,true);
   select('Griglia scie',{128:'128\u00b3',256:'256\u00b3'},u.res,v=>change('res',+v,true));
   select('Fine ciclo',{return:'Raccordo morbido',swing:'Andata e ritorno',live:'Evoluzione libera'},u.loop,v=>change('loop',v));
   const b=row();if(c.settings.initial_conditions===0)flag(b,'fit','Centra alla nascita');
   if(variants)button(b,'9 varianti',()=>{dismiss();variants()});
   main.append(node('small','Salvi seme, regola e parametri. Il movimento dal vivo pu\u00f2 differire da una nuova esportazione. Per conservare la performance registra il mix.'));
  }else if(tab===1){
   if(rt){
    select('Nascita',{0:'Piano',1:'Casuale',2:'Guscio',3:'Griglia 3D'},c.settings.initial_conditions,v=>{c.settings.initial_conditions=+v;change('seed',u.seed+1)});
    slider('Gruppi','num_cohorts',1,16384,1,c.settings,true);slider('Spaziatura','init_spacing',0,1,.01,c.settings,true);
    slider('Seme della regola','rule_seed',0,1,.0001,c.settings,true);
   }
   slider('Vincolo alla superficie','contain',0,1,.001);
   select('Confini',{0:'Rimbalzo',1:'Rigenera',2:'Avvolgi'},c.settings.boundary_conditions,v=>{c.settings.boundary_conditions=+v;flush()});
   for(const [i,k] of physics.entries())slider(labels[i],k,...limits[i],.001,c.physics);
   slider('Gravità','gravity_force',-2,2,.001,c.settings);
   if(rt){slider('Deriva','gravity_strafe',-2,2,.001,c.settings);flag(row(),'dish','Collisione con la vasca')}
  }else if(tab===2){
   const b=row();button(b,'Muta',()=>{u=mutate(u,.68);flush(true)});
   button(b,'Nuova regola',()=>{
    const r=crypto.getRandomValues(new Uint32Array(120));
    c.rule=Array.from(r,x=>(x/4294967296-.5)*2);
    u.name='Personale';change('seed',u.seed+1,true)
   });
   if(rt)button(b,'Preleva dalla scena',()=>{
    const pass=getPass(deck);if(!pass?.frame||u.mix<=0)throw Error('Attiva la simulazione e alza Influenza prima del prelievo');
    const canvas=variants?document.querySelector('#art'):document.querySelector('#playground-output');
    dismiss();canvas.style.cursor='crosshair';
    canvas.addEventListener('pointerdown',async e=>{
     e.stopImmediatePropagation();e.preventDefault();canvas.style.cursor='';
     try{const r=canvas.getBoundingClientRect(),pick=[2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height];
      const rule=await pass.pick(pick);
      if(!Array.isArray(rule))throw Error('Ripeti il prelievo');
      c.rule=rule;change('seed',u.seed+1);message('Regola della particella acquisita');
     }catch(err){message(err)}if(open){if(panel.parentElement?.tagName==='DETAILS')panel.parentElement.open=true}else panel.showPopover()
    },{once:true,capture:true})
   });
   slider('Modulazione Fourier','mod',0,1);
   const actions=row(),code=node('textarea');code.placeholder='SIM7…';code.ariaLabel='Configurazione SIM7';
   button(actions,'Copia SIM7',async()=>{code.value=await sim7(c);await navigator.clipboard.writeText(code.value);message('Regola copiata')});
   button(actions,'Importa SIM7',async()=>{u.config=await fromCode(code.value.trim());change('seed',u.seed+1)});main.append(code);
   if(rt){
    const toggles=row();
    for(const [k,name,obj] of [['disable_symmetry','Asimmetria',c.settings],['color_by_cohort','Colore per gruppo',c.appearance],['parameter_sweeps_enabled','Gradiente',c]])button(toggles,name,()=>{obj[k]=!obj[k];flush(true)},obj[k]);
    slider('Sensibilità colore','hue_sensitivity',0,2,.001,c.appearance);
    slider('Soglia di visibilità','hide_threshold',0,1,.001,c.settings);
    select('Variazione',{x:'Asse X',y:'Asse Y',cohort:'Gruppo',jitter:'Casualità'},axis,v=>{axis=v;build()});
    const values=axis==='jitter'?c.jitters:c.sweeps[axis];
    if(axis==='jitter'||c.parameter_sweeps_enabled)for(const [i,k] of physics.entries()){
     if(axis==='cohort'&&k.startsWith('trail'))continue;
     if(axis==='jitter')slider(labels[i],k.toUpperCase(),0,1,.01,values);
     else select(labels[i],{'0':'Costante','1':'Crescente','-1':'Decrescente'},values[k.toUpperCase()]||0,v=>{values[k.toUpperCase()]=+v;flush()});
    }
   }
  }else if(tab===3){
   if(!open){slider('Esposizione','exposure',-4,4,.01,shared);
   slider('Rugosit\u00e0','roughness',0,1,.01,shared);
   slider('Metallo','metal',0,1,.01,shared);
   slider('Trasparenza','transparency',0,1,.01,shared);
   slider('Emissione','emission',0,4,.01,shared);
   slider('Iridescenza','iridescence',0,1,.01,shared)}
   const b=row();
   button(b,'Luce OptiX',()=>{change('rtx',!u.rtx);message(u.rtx?'Connessione locale in corso':'Luci di Prisma')},u.rtx);
   main.append(node('small','Solo il tracciamento dei raggi richiede il Legion. Il servizio riceve coordinate 3D e restituisce una mappa di luce.'));
   if(u.rtx){
    const c=row();flag(c,'denoise','Denoiser');flag(c,'fast','Ombre rapide');
    select('Materiale dei raggi',{0:'Diffuso',1:'Riflettente',2:'Rifrazione'},u.material,v=>change('material',+v));
    slider('Raggio di campionamento','radius',.05,16);slider('Intensit\u00e0 diretta','power',0,12);
    if(shared.pTrailOpacity||shared.filLength)slider('Punta delle fibre','tip',.01,2);
    slider('Rimbalzi','bounces',1,12,1);slider('Campioni export','samples',1,32,1);
    slider('Luce indiretta','sky',0,4);
    slider('Contributo OptiX','gain',.01,12);
    slider('Apertura','aperture',0,.4,.001);slider('Piano focale','focus',.05,12);
    const guide=node('a','Configurazione e avvio del Legion');guide.href='https://github.com/frangiacorta/prisma/tree/gh-pages/legion';guide.target='_blank';guide.rel='noopener';main.append(guide)
   }
  }else{
   if(!open){slider('Scala','scale',.22,4.5,.01,shared);
   for(const k of ['X','Y','Z'])slider('Rotazione '+k,'rotate'+k,-180,180,.1,shared);
   for(const k of ['X','Y'])slider('Posizione '+k,'position'+k,-2,2,.001,shared);
   slider('Messa a fuoco','focusDepth',-3,3,.01,shared);
   slider('Sfocatura','focusBlur',0,1,.01,shared)}
   flag(row(),'pad','Navigazione gamepad');
   select('Stereoscopia',{off:'Spenta',parallel:'Parallela',cross:'Incrociata'},u.stereo,v=>change('stereo',v));
   slider('Scia di movimento','shutter',0,1);
  }
 }
 panel.dock=async(host,i)=>{
  panel.hidden=false;host.append(panel);tab=i;
  if(!rules)({RULES:rules}=await import('./ultra-rules.js?v=df8263e987bb'));
  if(panel.parentElement===host&&host.isConnected)load()
 };
 entry.addEventListener('click',async()=>{if(open)return open();if(!rules)({RULES:rules}=await import('./ultra-rules.js?v=df8263e987bb'));load()});
 window.addEventListener('prisma-ultra-frame',e=>{if((open?panel.parentElement?.open:panel.matches(':popover-open'))&&getPass(deck)===e.detail.pass)message(e.detail.msg)});
 return panel;
}
