import {DEFAULTS,mutate,hasFibres,colonyDefaults,ULTRA_PARAMS} from './ultra.js?v=aade9976d11e';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const physics=['axial_force','lateral_force','sensor_gain','mutation_scale','drag','strafe_power','sensor_angle','global_force_mult','sensor_distance','trail_persistence','trail_diffusion','hazard_rate'];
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
let rules;
const descriptions={
 shape:'Le particelle percepiscono le scie e cambiano direzione. La regola stabilisce come si muovono.',
 birth:'Distribuisci le particelle alla nascita. Cambiare disposizione riavvia il calcolo.',
 time:'I passi determinano quanto evolve la simulazione durante il ciclo. Congela conserva il passo corrente.',
 trails:'Le scie guidano il moto anche quando sono invisibili. Regola il loro aspetto in Forma.',
 forces:'Le spinte agiscono sulle particelle della simulazione. I campi della scena si sommano a queste forze.',
 variation:'Fai variare ogni forza lungo un asse, fra gruppi o casualmente tra particelle.',
 tint:'Distingui i gruppi di particelle con variazioni di colore sulla palette della scena.',
 rays:'Il servizio OptiX del Legion riceve coordinate 3D e restituisce una mappa di luce.',
 camera:'Regola la ripresa della simulazione. La posizione della scena resta condivisa.'
};
const hints={
 mix:'A zero la simulazione si ferma e torna visibile la forma di partenza.',
 bind:'Richiama ogni particella verso il punto di partenza sulla forma.',
 contain:'Limita quanto le particelle si allontanano dal profilo della superficie.',
 follow:'Trasmette le variazioni di geometria, crescita e musica alla simulazione.',
 warm:'Più passi prima del primo fotogramma richiedono più tempo per preparare la scena.',
 sensor_distance:'Distanza alla quale ogni particella cerca una scia.',
 sensor_angle:'Apertura fra le direzioni di ricerca delle scie.',
 trail_diffusion:'Allarga la traccia percepita dalle particelle vicine.',
 mod:'Varia le forze nel tempo con le armoniche della regola.',
 shutter:'Estende la scia nella direzione del moto.'
};
export function simulationMatches(s,query){
 return [s.title,s.keywords,'simulazione organica colonia fluoddity',...ULTRA_PARAMS.filter(e=>e.section===s.id).map(e=>e.label+' '+e.path)].join(' ').toLowerCase().includes(query);
}
export function simulationPanel({section,read,commit,pass,play,variants,learn,pick,live=false}){
 const host=node('details',null,'control-details simulation-section'),title=node('summary',section.title),status=node('span'),panel=node('div',null,'ultra-panel'),main=node('div',null,'ultra-body'),note=node('output');
 const id=section.id;
 host.dataset.simulation=id;
 if(!live)host.dataset.disclosureKey='studio/'+section.tab+'/sim-'+id;
 title.append(status);host.append(title,panel);panel.append(main,note);
 const message=e=>{note.textContent=e?.message||String(e);note.hidden=!note.textContent};
 let axis='x',history=0;
 function badge(){
  const u=read()?.ultra;
  status.textContent=!u?.enabled?(id==='shape'?'Spenta':'Richiede simulazione'):id==='shape'?(u.name||DEFAULTS.name).split('/').pop():id==='rays'?(u.rtx?'Attivo':'Spento'):u.freeze!=null?'Congelata':'';
 }
 function save(u,patch={},redraw=true,remember=true){
  if(!host.isConnected||!read())return;
  commit({...patch,ultra:u},remember,redraw);
  badge();
  if(redraw&&host.isConnected)build();
 }
 function current(){return colonyDefaults(read()?.ultra)}
 function change(key,v,reset=false,patch={}){
  const u=current();u[key]=v;
  if(reset){u.seed++;u.freeze=null;}
  save(u,patch);
 }
 function build(){
  if(!host.open||!read())return;
  const scene=read(),u=current(),c=u.config;
  main.replaceChildren();message('');badge();
  function row(){const r=node('div',null,'ultra-row');main.append(r);return r}
  const help=text=>main.append(node('small',text));
  function button(r,label,call,on){
   const b=node('button',label);b.type='button';
   if(on!==undefined){b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',String(!!on))}
   b.onclick=async()=>{try{await call()}catch(e){message(e)}};r.append(b);return b
  }
  function select(label,values,value,call){
   const l=node('label',label),s=node('select');s.ariaLabel=label;
   for(const [k,v] of Object.entries(values))s.add(new Option(v,k));
   s.value=value;s.onchange=()=>call(s.value);l.append(s);main.append(l);return s
  }
  function mapping(target,path){
   target.dataset.target=path;
   if(learn){const link=learn(path);if(link)target.append(link)}
   else if(path!=='ultra.enabled'){
    const entry=ULTRA_PARAMS.find(e=>e.path===path),key=entry.ultra.at(-1);
    const animate=node('button','Anima','sim-animate');animate.type='button';
    animate.dataset.animatePath='ultra.motions.'+key;animate.dataset.animationLabel=entry.label;
    animate.setAttribute('aria-label','Anima '+entry.label);
    animate.classList.toggle('on',!!scene.ultra?.motions?.[key]?.enabled);
    target.append(animate);
   }
   target.classList.toggle('is-fixed',!!scene.controlLocks?.includes(path));
   target.oncontextmenu=e=>{
    if(e.target.type==='number')return;
    e.preventDefault();e.stopPropagation();
    const locks=new Set(read().controlLocks||[]);
    if(locks.has(path))locks.delete(path);else locks.add(path);
    save(current(),{controlLocks:[...locks]});message(locks.has(path)?'Fissato in Flow e Regia':'Sbloccato in Flow e Regia');
   }
  }
  function slider(label,keys,min,max,step=.001,reset=false,route){
   const k=keys.at(-1),l=node('div',null,'sim-range'),name=node('span',label),r=node('input'),n=node('input');
   const value=Number(keys.reduce((o,k)=>o?.[k],u))||0;
   l.append(name,r,n);
   if(route)mapping(l,route.path);
   l.title=[hints[k],route?'Tasto destro per fissare il valore in Flow e Regia.':''].filter(Boolean).join(' ');
   r.type='range';n.type='number';
   for(const el of [r,n]){Object.assign(el,{min,max,step,value:Number(value.toFixed(5))});el.ariaLabel=label}
   const fill=()=>r.style.setProperty('--pct',(r.valueAsNumber-min)/(max-min)*100+'%');
   const input=el=>{
    if(!Number.isFinite(el.valueAsNumber)){n.value=r.value;return}
    const next=structuredClone(current()),obj=keys.slice(0,-1).reduce((o,k)=>o[k],next);
    r.value=Math.max(min,Math.min(max,el.valueAsNumber));n.value=r.value;obj[k]=r.valueAsNumber;
    if(reset){next.seed++;next.freeze=null;}
    const now=performance.now();save(next,{},false,!history||now-history>350);history=now;fill();
   };
   r.oninput=()=>input(r);r.onchange=()=>{history=0};
   n.onchange=()=>{history=0;input(n);history=0};fill();main.append(l);
  }
  const param=k=>{
   const e=ULTRA_PARAMS.find(p=>p.ultra.at(-1)===k);
   slider(e.label,e.ultra,e.min,e.max,e.step,false,e);
  };
  const flag=(r,k,text)=>button(r,text,()=>change(k,!u[k]),u[k]);
  function updateConfig(fn,reset=false){
   const next=structuredClone(current());fn(next.config);
   if(reset){next.seed++;next.freeze=null;}
   save(next);
  }
  if(id==='shape'||!u.enabled){
   const top=row();
   const toggle=button(top,u.enabled?'Simulazione attiva':'Attiva simulazione',()=>{change('enabled',!u.enabled);if(!u.enabled)play?.(true)},u.enabled);
   toggle.dataset.simToggle='';
   if(id==='shape')mapping(top,'ultra.enabled');
  }
  help(descriptions[id]);
  if(!u.enabled)return;
  if(id==='shape'){
   const sel=select('Regola',Object.fromEntries([u.name,...Object.keys(rules||{})].map(k=>[k,k])),u.name,v=>{
    if(!rules?.[v])return;
    const next=current();next.name=v;next.config=structuredClone(rules[v]);next.seed++;next.freeze=null;save(next);
   });
   if(!rules){
    sel.disabled=true;
    import('./ultra-rules.js?v=aade9976d11e').then(m=>{rules=m.RULES;if(!sel.isConnected)return;
     for(const name of Object.keys(rules).sort((a,b)=>+b.startsWith('Core/')-+a.startsWith('Core/')))if(name!==u.name)sel.add(new Option(name,name));
     sel.disabled=false;
    }).catch(()=>message('Regole non disponibili. Riapri la sezione per riprovare.'));
   }
   for(const k of ['mix','bind','follow','turn'])param(k);
   const actions=row();
   const apply=(patch,mode)=>change('mode',mode,false,patch);
   actions.setAttribute('aria-label','Imposta la rappresentazione della scena');
   button(actions,'Punti',()=>apply({pVolumeContinuity:0,pSprite:0,sceneGrains:1,pTrailOpacity:0},'points'));
   button(actions,'Sfere',()=>apply({pVolumeContinuity:0,pSprite:1,sceneGrains:1,pSize:Math.max(scene.pSize||0,4),pTrailOpacity:0},'spheres'));
   button(actions,'Fili',()=>apply({pVolumeContinuity:0,sceneGrains:1,pTrailCount:Math.min(60000,scene.pCount||12000),pTrailLength:.27,pTrailOpacity:.82,pTrailWidth:.93,pTrailQuality:16},'curves'));
   button(actions,'Volume',()=>apply({pVolumeSource:2,pVolumeContinuity:1,pVolumeDensity:1.55,pVolumeSmoke:.48,pVolumeShadow:.32},'volume'));
   const extras=node('details',null,'sim-code');extras.append(node('summary','Genera o preleva regola'));main.append(extras);
   const b=row();extras.append(b);
   button(b,'Nuovo seme',()=>save({...current(),seed:u.seed+1,freeze:null}));
   button(b,'Muta',()=>save(mutate(current(),.68)));
   if(variants)button(b,'9 varianti',variants);
   button(b,'Nuova regola',()=>{
    const r=crypto.getRandomValues(new Uint32Array(120)),next=structuredClone(current());
    next.config.rule=Array.from(r,x=>(x/4294967296-.5)*2);next.name='Personale';next.seed++;next.freeze=null;save(next);
   });
   button(b,'Preleva dalla scena',async()=>{
    const p=pass();if(!p?.frame||u.mix<=0)throw Error('Alza Influenza e attendi il primo fotogramma.');
    const rule=await pick(p);
    if(rule){updateConfig(c=>{c.rule=rule},true);message('Regola acquisita.')}
   });
   const code=node('textarea');code.placeholder='SIM7…';code.ariaLabel='Configurazione SIM7';code.rows=1;
   const io=node('details',null,'sim-code');io.append(node('summary','Scambia regola SIM7'),code);
   const actions2=row();io.append(actions2);main.append(io);
   button(actions2,'Copia SIM7',async()=>{code.value=await sim7(current().config);await navigator.clipboard.writeText(code.value);message('Regola copiata')});
   button(actions2,'Importa SIM7',async()=>change('config',await fromCode(code.value.trim()),true));
  }else if(id==='birth'){
   select('Nascita',{0:'Piano',1:'Casuale',2:'Guscio',3:'Griglia 3D'},c.settings.initial_conditions,v=>updateConfig(c=>c.settings.initial_conditions=+v,true));
   if(c.settings.initial_conditions===0)flag(row(),'fit','Centra alla nascita');
   for(const [label,k,max,step] of [['Gruppi','num_cohorts',16384,1],['Spaziatura','init_spacing',1,.01],['Seme della regola','rule_seed',1,.0001]])
    slider(label,['config','settings',k],max>1?1:0,max,step,true);
   param('hazard_rate');
  }else if(id==='time'){
   button(row(),u.freeze==null?'Congela':'Riprendi',()=>save({...current(),freezeReturn:pass()?.frame?.back||0,freeze:u.freeze==null?(pass()?.tick||0):null}),u.freeze!=null);
   slider('Passi / s',['rate'],1,120,1);slider('Passi iniziali',['warm'],0,120,1,true);
   param('mod');
   select('Fine ciclo',{return:'Raccordo morbido',swing:'Andata e ritorno',live:'Evoluzione libera'},u.loop,v=>change('loop',v));
   if(u.loop==='live')help('Per conservare il movimento esatto registra la performance.');
  }else if(id==='trails'){
   for(const k of ['sensor_gain','sensor_angle','sensor_distance','trail_persistence','trail_diffusion'])param(k);
   select('Griglia scie',{128:'128³',256:'256³'},u.res,v=>change('res',+v,true));
   if(hasFibres(scene)){param('bend');param('length')}
   else help('Per curvatura ed estensione attiva i filamenti o le scie visibili in Forma.');
  }else if(id==='forces'){
   for(const k of ['global_force_mult','axial_force','lateral_force','strafe_power','drag','gravity_force','gravity_strafe','contain'])param(k);
   select('Confini',{0:'Rimbalzo',1:'Rigenera',2:'Avvolgi'},c.settings.boundary_conditions,v=>updateConfig(c=>c.settings.boundary_conditions=+v));
   flag(row(),'dish','Collisione con la vasca');
  }else if(id==='variation'){
   param('mutation_scale');
   const toggles=row();
   button(toggles,'Asimmetria',()=>updateConfig(c=>c.settings.disable_symmetry=!c.settings.disable_symmetry),c.settings.disable_symmetry);
   button(toggles,'Gradiente',()=>updateConfig(c=>c.parameter_sweeps_enabled=!c.parameter_sweeps_enabled),c.parameter_sweeps_enabled);
   select('Variazione',{x:'Asse X',y:'Asse Y',cohort:'Gruppo',jitter:'Casualità'},axis,v=>{axis=v;build()});
   if(axis==='jitter'||c.parameter_sweeps_enabled)for(const k of physics){
    if(axis==='cohort'&&k.startsWith('trail'))continue;
    const label=ULTRA_PARAMS.find(e=>e.ultra.at(-1)===k).label;
    if(axis==='jitter')slider(label,['config','jitters',k.toUpperCase()],0,1,.01);
    else select(label,{0:'Costante',1:'Crescente','-1':'Decrescente'},c.sweeps[axis][k.toUpperCase()]||0,v=>updateConfig(c=>c.sweeps[axis][k.toUpperCase()]=+v));
   }else help('Attiva Gradiente per scegliere come cambiano le forze o scegli Casualità.');
  }else if(id==='tint'){
   button(row(),'Colore per gruppo',()=>updateConfig(c=>c.appearance.color_by_cohort=!c.appearance.color_by_cohort),c.appearance.color_by_cohort);
   param('hue_sensitivity');param('hide_threshold');
  }else if(id==='rays'){
   flag(row(),'rtx','Luce OptiX');
   if(u.rtx){
    const b=row();flag(b,'denoise','Denoiser');flag(b,'fast','Ombre rapide');
    select('Materiale dei raggi',{0:'Diffuso',1:'Riflettente',2:'Rifrazione'},u.material,v=>change('material',+v));
    param('radius');if(hasFibres(scene))param('tip');
    for(const k of ['power','sky','emit','gain'])param(k);
    slider('Rimbalzi',['bounces'],1,12,1);slider('Campioni export',['samples'],1,32,1);
    slider('Apertura',['aperture'],0,.4,.001);slider('Piano focale',['focus'],.05,12);
   }
   const guide=node('a','Configurazione e avvio del Legion');guide.href='https://github.com/frangiacorta/prisma/tree/gh-pages/legion';guide.target='_blank';guide.rel='noopener';main.append(guide);
  }else{
   flag(row(),'pad','Navigazione gamepad');
   select('Stereoscopia',{off:'Spenta',parallel:'Parallela',cross:'Incrociata'},u.stereo,v=>change('stereo',v));
   param('shutter');
  }
  if(u.mix===0)message('Influenza a zero. Aumentala in Forma per riprendere il movimento.');
 }
 for(const type of ['change','input'])host.addEventListener(type,e=>e.stopPropagation());
 host.addEventListener('toggle',()=>{if(host.open)build()});
 host.refresh=()=>{badge();if(host.open)build()};
 host.notify=message;badge();return host;
}

// Pick from the actual output, cancelling cleanly if the user leaves the inspector.
export function pickRule(canvas,pass,valid){
 return new Promise((resolve,reject)=>{
  const abort=new AbortController(),cursor=canvas.style.cursor;
  const finish=()=>{abort.abort();canvas.style.cursor=cursor};
  const cancel=()=>{finish();resolve(null)};
  canvas.style.cursor='crosshair';
  const options={signal:abort.signal,capture:true};
  window.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel()}},options);
  window.addEventListener('pointerdown',async e=>{
   if(e.target!==canvas||!valid())return cancel();
   e.stopImmediatePropagation();e.preventDefault();finish();
   try{
    const r=canvas.getBoundingClientRect();
    const rule=await pass.pick([2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height]);
    if(!Array.isArray(rule)||rule.length!==120)throw Error('Ripeti il prelievo');
    resolve(valid()?rule:null);
   }catch(e){reject(e)}
  },options);
 });
}
