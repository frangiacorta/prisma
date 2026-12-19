import {flowMood,FLOW_COLORS,FLOW_CAMERA_MODES} from './flow-model.js?v=8ebd98b0900c';
import {MIX_CHOICES} from './playground-model.js?v=8ebd98b0900c';

const ready=s=>s?.mode==='flow'&&s.flow.sceneHeld;
const inFlow=s=>s?.mode==='flow';
const action=(id,label,run,enabled)=>({id,label,type:'action',run,enabled});
function select(id,label,items,read,target,enabled){
 return {id,label,type:'select',choices:items.map(([value,label])=>({value,label})),read,enabled,
  run:(pg,value)=>pg.setControl(target,items.findIndex(([v])=>v===value)/(items.length-1))};
}
function range(id,label,min,max,step,unit,read,target,enabled){
 return {id,label,type:'range',min,max,step,unit,read,enabled,
  run:(pg,v)=>pg.setControl(target,(v-min)/(max-min))};
}
const goManual=action('manual','Apri i banchi A/B',pg=>{
 if(pg.getStatus()?.mode!=='flow')pg.setControl('flow.enabled',1);
 pg.setControl('flow.mode',1);pg.openScenes();
},s=>!ready(s));
const flowStart=action('start','Riprendi auto',pg=>{
 pg.setControl('flow.enabled',1);pg.setControl('flow.paused',0);
 pg.setControl('flow.holdEvolution',0);pg.setControl('flow.mode',0);
},s=>!inFlow(s)||ready(s)||s.flowSettings.paused||s.flowSettings.holdEvolution);
const spare=s=>s?.mix===0?'B':s?.mix===1?'A':null;
const take=id=>action('take'+id,'Transizione verso '+id,pg=>pg.setControl('take.'+id,1),s=>ready(s)&&!!s.decks[id]&&!s.pending[id]);
export const GUIDED_LIVE_STEPS=[
 {id:'cue',section:'Playground',title:'Prepara una scena fuori onda',instruction:'Blocca i cambi automatici e scegli Casuale sul banco libero. Il banco che stai guardando continua a suonare. Prova la transizione nel passaggio successivo.',controls:[
  goManual,
  action('generate','Genera nel banco libero',pg=>{pg.openScenes();return pg.drawScene(spare(pg.getStatus()));},s=>ready(s)&&!!spare(s)&&!s.pending[spare(s)]&&!s.transitioning)
 ]},
 {id:'colore-b',section:'Playground',title:'Prepara il colore sul monitor B',instruction:'Porta il mix su A e apri il monitor B. Su una scena colorata, imposta la desaturazione massima all’80%. A segnale zero il monitor applica il 40%. Muovi il segnale da −1 a +1, poi alza il mix per portare il risultato in onda.',controls:[
  goManual,
  {id:'monitor',label:'Monitor B',type:'toggle',enabled:ready,read:s=>!!s?.previewB,run:(pg,on)=>pg.setControl('preview.B',Number(on))},
  range('dose','Desaturazione massima di B',0,100,1,'%',s=>(s?.bColor?.dose??0)*100,'bDesaturation',ready),
  range('signal','Segnale di modulazione',-1,1,.01,'',s=>s?.bColor?.signal??1,'bSignal',ready),
  range('mix','Mix A → B',0,100,.1,'%',s=>(s?.mix??0)*100,'mix',ready)
 ]},
 {id:'mix',section:'Playground',title:'Scegli quando cambiare',instruction:'A sinistra va in onda A, a destra B. Muovi il cursore per miscelare a mano, oppure scegli una durata e premi il banco di arrivo.',controls:[
  goManual,
  range('mix','Mix A → B',0,100,.1,'%',s=>(s?.mix??0)*100,'mix',ready),
  select('transition','Transizione',MIX_CHOICES,s=>s?.transition?.type??'fade','transition',ready),
  select('curve','Andamento',[['linear','Lineare'],['smooth','Morbido'],['in','Accelera'],['out','Rallenta']],s=>s?.transition?.curve??'smooth','curve',ready),
  select('unit','Unità di durata',[['seconds','Secondi'],['beats','Battiti']],s=>s?.transition?.unit??'seconds','unit',ready),
  range('duration','Durata',.05,64,.05,'',s=>s?.transition?.duration??2,'duration',ready),take('A'),take('B')
 ]},
 {id:'live-routing',section:'Playground',title:'Suona il mixer',instruction:'Assegna il mix a un tasto o a un controller. Apri LFO e sequencer, scegli una destinazione e prova la profondità del movimento sul segnale in uscita.',controls:[
  goManual,action('map','Assegna il mix',pg=>pg.openMapping('mix'),ready),
  action('modulators','Apri LFO e sequencer',pg=>pg.openModulation(),ready)
 ]},
 {id:'flow',section:'Flow',title:'Dirigi la sequenza',instruction:'Avvia Flow quando vuoi affidargli i cambi di scena. Imposta il ritmo e la varietà, poi trattieni la scena che vuoi sviluppare.',controls:[
  flowStart,
  range('organic','Geometria → Organico',0,100,1,'%',s=>flowMood(s?.flowSettings).x*100,'flow.moodX',inFlow),
  range('energy','Calma → Energia',0,100,1,'%',s=>flowMood(s?.flowSettings).y*100,'flow.moodY',inFlow),
  select('colors','Palette',FLOW_COLORS,s=>s?.flowSettings.colors??'auto','flow.colors',inFlow),
  range('speed','Velocità',.25,3,.05,'×',s=>s?.flowSettings.speed??1,'flow.speed',inFlow),
  range('variety','Varietà',0,100,1,'%',s=>(s?.flowSettings.variety??.5)*100,'flow.variety',inFlow),
  {id:'hold',label:'Blocca scena',type:'toggle',enabled:inFlow,read:s=>!!s?.flow?.sceneHeld,run:(pg,on)=>pg.setControl('flow.mode',Number(on))},
  {id:'motion',label:'Blocca evoluzione',type:'toggle',enabled:inFlow,read:s=>!!s?.flowSettings?.holdEvolution,run:(pg,on)=>pg.setControl('flow.holdEvolution',Number(on))},
  {id:'bg',label:'Blocca sfondo',type:'toggle',enabled:inFlow,read:s=>!!s?.flowSettings?.backgroundLock,run:(pg,on)=>pg.setControl('flow.backgroundLock',Number(on))}
 ]},
 {id:'passages',section:'Flow',title:'Attraversa le scene',instruction:'Prova il moto in avanti fra i dettagli. Genera il passaggio successivo o riprendi il mixer manuale per tornare ai tuoi due banchi.',controls:[
  flowStart,select('camera','Percorso della camera',FLOW_CAMERA_MODES,s=>s?.flowSettings.cameraMode??'auto','flow.cameraMode',inFlow),
  action('next','Genera il passaggio successivo',pg=>pg.setControl('flow.next',1),s=>inFlow(s)&&!s.flowSettings.paused),
  goManual
 ]}
];
