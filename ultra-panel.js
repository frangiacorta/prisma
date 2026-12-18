import {DEFAULTS,mutate,nativeFrame} from './ultra.js?v=83d1e9538365';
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
export function mountUltra({parent,before,read,write,getPass,variants,play}){
 const entry=node('button','Fluoddity','ultra-open outline'),panel=node('section',null,'ultra-panel'),main=node('div',null,'ultra-body'),note=node('output','Scegli una regola e attiva la simulazione.');
 entry.type='button';entry.title='Simulazione Fluoddity3D e rendering OptiX';
 panel.popover='auto';panel.id=parent.id==='playground'?'ultra-live':'ultra-editor';entry.popoverTargetElement=panel;
 const head=node('header'),close=node('button','×');close.onclick=()=>panel.hidePopover();close.ariaLabel='Chiudi';
 head.append(node('strong','Fluoddity3D'),close);panel.append(head,main,note);parent.append(panel);before.before(entry);
 let u,rules,tab=0,deck='A',axis='x',last,history=0;
 const flush=(redraw=false,gesture=false)=>{
  const t=performance.now();write(structuredClone(u),deck,!gesture||t-history>350);history=t;
  if(redraw)build();
 };
 const change=(key,v,reset=false)=>{u[key]=v;if(reset){u.seed++;u.freeze=null}flush(true)};
 const message=e=>note.textContent=e.message||String(e);
 function load(){
  const raw=read(deck);u=structuredClone({...DEFAULTS,...raw});u.config??=structuredClone(rules[u.name]||rules[DEFAULTS.name]);build();
 }
 function build(){
  main.replaceChildren();
  const row=()=>{const r=node('div',null,'ultra-row');main.append(r);return r};
  function button(r,label,call,on=false){const e=node('button',label);e.type='button';e.classList.toggle('on',on);e.onclick=()=>Promise.resolve().then(call).catch(message);r.append(e);return e}
  function select(title,items,value,call){
   const el=node('select');el.ariaLabel=title;
   for(const [k,v] of Object.entries(items))el.add(new Option(v,k));
   el.value=value;el.onchange=()=>call(el.value);const label=node('label',title);label.append(el);main.append(label)
  }
  function slider(label,key,min,max,step=.01,obj=u,reset=false){
   const l=node('label',label),r=node('input'),n=node('input');
   r.type='range';n.type='number';for(const el of [r,n]){Object.assign(el,{min,max,step,value:Number((obj[key]||0).toFixed(4))});el.ariaLabel=label}
   const input=el=>{if(!Number.isFinite(el.valueAsNumber))return;obj[key]=Math.max(min,Math.min(max,el.valueAsNumber));(el===r?n:r).value=obj[key];if(reset)u.seed++;flush(false,true)};
   const fill=()=>r.style.setProperty('--pct',(r.valueAsNumber-min)/(max-min)*100+'%');fill();
   r.oninput=()=>{input(r);fill()};n.onchange=()=>{input(n);fill()};l.append(r,n);main.append(l);
  }
  const opts=items=>Object.fromEntries(items.map(x=>[x,x]));
  const top=row();
  if(!variants)for(const id of ['A','B'])button(top,'Banco '+id,()=>{deck=id;load()},id===deck);
  button(top,u.enabled?'Attiva ✓':'Attiva',()=>{change('enabled',!u.enabled);if(u.enabled)play?.(true)},u.enabled);
  button(top,'Riparti',()=>{u.freeze=null;change('seed',u.seed+1)});
  button(top,u.freeze==null?'Congela':'Riprendi',()=>change('freeze',u.freeze==null?(getPass(deck)?.frame?.tick||0):null),u.freeze!=null);
  const tabs=row();['Scena','Fisica','Regola','Luce','Camera'].forEach((name,i)=>button(tabs,name,()=>{tab=i;build()},i===tab));
  const c=u.config,rt=u.backend==='rtx',curves=u.mode==='curves',vol=u.mode==='volume';
  const flag=(r,k,text)=>button(r,text,()=>change(k,!u[k]),u[k]);
  if(tab===0){
   select('Motore',{rtx:'Legion · Fluoddity / RTX',webgpu:'Browser · studio a punti'},u.backend,v=>{if(v==='webgpu')u.res=128;change('backend',v,true)});
   select('Regola',opts(Object.keys(rules).sort((a,b)=>+b.startsWith('Core/')-+a.startsWith('Core/'))),u.name,v=>{u.config=structuredClone(rules[v]);change('name',v,true)});
   if(rt)select('Disegno',{curves:'Filamenti · OptiX',spheres:'Particelle · OptiX',volume:'Volume · GLSL',points:'Punti · GLSL'},u.mode,v=>change('mode',v));
   select('Particelle',opts([65536,250000,500000,1000000,2000000,4000000]),u.n,v=>{if(+v>1e6)u.bend=0;change('n',+v,true)});
   if(rt)select('Scie',{128:'128³',256:'256³'},u.res,v=>change('res',+v,true));
   slider('Mix con la scena','mix',0,1);
   slider('Segui forma','bind',0,1);
   slider('Legame con Prisma','follow',0,1);
   slider('Passi / s','rate',1,120,1);slider('Passi iniziali','warm',0,120,1,u,true);
   select('Fine ciclo',{return:'Ritorno alla forma iniziale',live:'Evoluzione libera'},u.loop,v=>change('loop',v));
   if(rt&&u.stereo==='off'&&u.rate>24)slider('Scia subpassi MP4','shutter',0,1);
   const b=row();flag(b,'add','Somma luce');if(rt)flag(b,'fit','Centra alla nascita');
   if(variants)button(b,'9 varianti',()=>{panel.hidePopover();variants()});
   if(rt){const guide=node('a','Configurazione e avvio del Legion');guide.href='https://github.com/frangiacorta/prisma/tree/gh-pages/legion';guide.target='_blank';guide.rel='noopener';main.append(guide)}
   main.append(node('small',rt?'RTX richiede il servizio locale del Legion. Segui forma usa i punti 3D del corpo quando disponibili, altrimenti la sagoma visibile.':'Studio WebGPU con scie 3D e regole Fourier. La simulazione di riferimento e OptiX richiedono il Legion.'));
  }else if(tab===1){
   if(rt){
    select('Nascita',{0:'Piano',1:'Casuale',2:'Anello',3:'Griglia 3D'},c.settings.initial_conditions,v=>{c.settings.initial_conditions=+v;change('seed',u.seed+1)});
    slider('Gruppi','num_cohorts',1,16384,1,c.settings,true);slider('Spaziatura','init_spacing',0,1,.01,c.settings,true);
    slider('Seme della regola','rule_seed',0,1,.0001,c.settings,true);
   }
   select('Confini',{0:'Rimbalzo',1:'Rigenera',2:'Avvolgi'},c.settings.boundary_conditions,v=>{c.settings.boundary_conditions=+v;flush()});
   for(const [i,k] of physics.entries())if(rt||k!=='trail_diffusion')slider(labels[i],k,...limits[i],.001,c.physics);
   slider('Gravità','gravity_force',-2,2,.001,c.settings);
   if(rt){slider('Deriva','gravity_strafe',-2,2,.001,c.settings);flag(row(),'dish','Collisione con la vasca')}
  }else if(tab===2){
   const b=row();button(b,'Muta',()=>{u=mutate(u,.68);flush(true)});
   if(rt)button(b,'Preleva dalla scena',()=>{
    const pass=getPass(deck);if(!pass?.frame)throw Error('Attiva prima una scena sul Legion');
    const canvas=variants?document.querySelector('#art'):document.querySelector('#playground-output');
    panel.hidePopover();canvas.style.cursor='crosshair';
    canvas.addEventListener('pointerdown',async e=>{
     e.stopImmediatePropagation();e.preventDefault();canvas.style.cursor='';
     try{const r=canvas.getBoundingClientRect(),pick=[2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height];
      const rule=await nativeFrame({...pass.frame,pick});
      if(!Array.isArray(rule))throw Error('Ripeti il prelievo');
      c.rule=rule;change('seed',u.seed+1);message('Regola della particella acquisita');
     }catch(err){message(err)}panel.showPopover()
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
   slider('Esposizione','gain',.01,12);
   if(!vol||!rt)slider('Diametro','radius',.05,16);
   if(rt&&u.mode!=='points'){
    if(!vol){
     select('Materiale',{0:'Diffuso',1:'Lucido',2:'Specchio'},u.material,v=>change('material',+v));
     const b=row();flag(b,'denoise','Denoiser');flag(b,'fast','Ombre rapide');
     if(curves){slider('Lunghezza','length',.01,60);slider('Punta','tip',.01,2);if(u.n<=1e6)slider('Curvatura','bend',-2,2)}
     else slider('Variazione raggio','jitter',0,1);
     slider('Saturazione','sat',0,1);slider('Albedo','value',.01,2);slider('Sole','sunExp',0,100);
    }else{slider('Densità','density',.01,200,.01);slider('Diffusione luce','scatter',-.99,.99)}
    slider('Luce principale','power',0,12);slider('Cielo','sky',0,4);slider('Emissione','emit',0,12);
    slider('Rimbalzi','bounces',1,12,1);slider('Campioni export','samples',1,32,1);
    slider('Apertura','aperture',0,.4,.001);slider('Piano focale','focus',.05,12);
   }
  }else{
   flag(row(),'pad','Navigazione gamepad');
   if(rt)select('Stereoscopia',{off:'Spenta',parallel:'Parallela',cross:'Incrociata'},u.stereo,v=>change('stereo',v));
   slider('Distanza','dist',.03,8);slider('Orizzontale','yaw',-180,180);slider('Verticale','pitch',-180,180);
   for(const k of ['x','y','z'])slider('Posizione '+k.toUpperCase(),k,-2,2,.001);
   slider('Torsione sagoma','turn',-12,12);
  }
 }
 entry.addEventListener('click',async()=>{if(!rules)({RULES:rules}=await import('./ultra-rules.js?v=83d1e9538365'));load()});
 window.addEventListener('prisma-ultra-frame',e=>{if(panel.matches(':popover-open')&&getPass(deck)===e.detail.pass)message(e.detail.msg)});
 return panel;
}
