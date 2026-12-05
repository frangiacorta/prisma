import {BASE_FORMS} from './base-forms.js?v=b1846682a65b';
import {grainMix} from './body-layers.js?v=b1846682a65b';
import {newCreation} from './creative-model.js?v=b1846682a65b';
import {createImageNode,MAX_IMAGE_NODES,normalizeImageGraph} from './image-graph.js?v=b1846682a65b';
import {META} from './model.js?v=b1846682a65b';
import {MAX_MOTION_POINTS} from './motion-keyframes.js?v=b1846682a65b';
import {MAX_ROUTES,routeProblem} from './parameter-routing.js?v=b1846682a65b';
import {LIGHT_META,syncMaterialControl} from './studio-model.js?v=b1846682a65b';

export function createGuidedProject(){
 const state=newCreation();
 Object.assign(state,{sceneGrains:0,grainSource:'body',grainMotion:false,pFill:0,
  pCount:18000,filCount:7000,pOpacity:.85});
 return {prismaProject:2,name:'Studio del campo',ratio:16/9,phase:0,state};
}

function range(id,label,min,max,step,get,set,unit='',disabled){
 return {id,label,type:'range',min,max,step,unit,get,set,disabled};
}
function parameter(id,label,unit='',disabled){
 const [,min,max,step]=META[id];
 return range(id,label,min,max,step,s=>s[id],(s,v)=>{s[id]=v;syncMaterialControl(s,id);},unit,disabled);
}
function choices(id,label,labels){
 return {id,label,type:'select',choices:labels.map((label,value)=>({label,value})),
  get:s=>s[id]??0,set:(s,v)=>{s[id]=v;}};
}
function toggle(id,label,get,set,disabled){
 return {id,label,type:'toggle',get,set,disabled};
}
function action(id,label,set,disabled){
 return {id,label,type:'action',set,disabled};
}
const firstLight=s=>s.lights?.find(light=>light.enabled!==false);
const noLight=s=>!firstLight(s);
function lampRange(id,key,label){
 const [,min,max,step]=LIGHT_META[key];
 return range(id,label,min,max,step,s=>firstLight(s)?.[key]??0,(s,v)=>{firstLight(s)[key]=v;},'',noLight);
}
const noGrains=s=>grainMix(s)<=0&&!s.motions?.sceneGrains?.enabled;
const noFilaments=s=>!(s.filLength>0||s.motions?.filLength?.enabled);
const track=s=>s.motions?.fieldShift;
const stops=[{at:0,offset:0},{at:.25,offset:.55},{at:.75,offset:-.35}];
const pointAt=(s,at)=>track(s)?.points?.find(point=>point.at===at);
const curveIsReady=s=>track(s)?.mode==='points'&&stops.every(p=>pointAt(s,p.at));
function installCurve(s){
 const previous=track(s)||{},points=[...(previous.points||[])];
 for(const stop of stops)if(!points.some(point=>point.at===stop.at))points.push({...stop,shape:'smooth'});
 if(points.length>MAX_MOTION_POINTS)return false;
 s.motions={...s.motions,fieldShift:{...previous,enabled:true,mode:'points',clock:'loop',
  points:points.sort((a,b)=>a.at-b.at)}};
}
function pointControl(at,label){
 return range('point'+at,label,-1,1,.01,s=>pointAt(s,at)?.offset??0,
  (s,v)=>{pointAt(s,at).offset=v;},'',s=>!curveIsReady(s));
}
const connection={source:'fieldShift',target:'roughness'};
const route=s=>s.parameterRoutes?.find(row=>row.source===connection.source&&row.target===connection.target);
const noRoute=s=>!route(s);
function routeUnavailable(s){
 const rows=s.parameterRoutes||[];
 return !!route(s)||rows.length>=MAX_ROUTES||!!routeProblem(rows,connection);
}

// Keep the incoming output, including an artist's existing composition, as the
// base of the new branch. Identify the pair by both operators and connections.
function bloomBranch(s){
 const nodes=s.imageGraph?.nodes||[];
 for(const mix of nodes){
  if(mix.op!=='composite'||!/^guideBloom\d+$/.test(mix.id))continue;
  const blur=nodes.find(node=>node.id==='guideBlur'+mix.id.slice('guideBloom'.length));
  if(blur?.op==='blur'&&mix.inputs[1]===blur.id&&mix.inputs[0]===blur.inputs[0])return {blur,mix};
 }
}
const noBranch=s=>!bloomBranch(s);
function addBranch(s){
 const graph=s.imageGraph||normalizeImageGraph();
 if(bloomBranch(s)||graph.nodes.length>MAX_IMAGE_NODES-2)return false;
 const ids=new Set(graph.nodes.map(n=>n.id));
 let suffix=1;
 while(ids.has('guideBlur'+suffix)||ids.has('guideBloom'+suffix))suffix++;
 const blur=createImageNode('blur','guideBlur'+suffix,[graph.output]);
 blur.params.radius=16;
 const mix=createImageNode('composite','guideBloom'+suffix,[graph.output,blur.id]);
 mix.params.mode='screen';
 mix.params.mix=.55;
 s.imageGraph={...graph,output:mix.id,nodes:[...graph.nodes,blur,mix]};
}

export const GUIDED_STUDIO_STEPS=[
 {id:'shape',title:'Costruisci la forma',panel:'shape',
  instruction:'Parti dalla sfera. Porta Altezza a 0,7 e apri i lobi fino a 0,25. Ruota la forma per controllarne il profilo.',
  controls:[choices('baseForm','Forma di base',BASE_FORMS),parameter('stretchY','Altezza','×'),
   parameter('lobeAmount','Rilievo dei lobi'),parameter('rotateY','Rotazione orizzontale','°')]},
 {id:'surface',title:'Distribuisci granelli e fili',panel:'shape',
  instruction:'Porta i granelli al 45% per vederli sulla superficie. Aumenta il diametro, poi allunga i fili a 0,18 e pettinali verso un lato.',
  controls:[range('sceneGrains','Granelli sulla forma',0,100,.1,s=>grainMix(s)*100,(s,v)=>{s.sceneGrains=v/100;},'%'),
   parameter('pSize','Diametro dei granelli','px',noGrains),parameter('filLength','Lunghezza dei fili'),
   parameter('filComb','Pettinatura dei fili','',noFilaments)]},
 {id:'field',title:'Deforma una zona',panel:'fields',
  instruction:'Scegli Gradiente e porta Spostamento a 0,45. Ruota la direzione o sposta il centro per scegliere quale lato deformare. Prova la torsione sui lobi.',
  controls:[choices('fieldPattern','Profilo',['Sferico','Gradiente','Rumore 3D']),
   parameter('fieldShift','Spostamento'),parameter('fieldAngle','Direzione','°'),parameter('fieldTilt','Inclinazione in profondità','°'),parameter('fieldX','Centro X'),
   parameter('fieldRadius','Estensione'),parameter('fieldTwist','Torsione','°')]},
 {id:'light',title:'Modella il riflesso',panel:'material',
  instruction:'Scegli il colore del materiale, poi riduci la rugosità. Sposta la prima luce attiva da sinistra a destra per osservare il riflesso sulle pieghe.',
  controls:[{id:'color',label:'Primo colore della palette',type:'color',get:s=>s.palette?.[0]||'#ffffff',
   set:(s,v)=>{s.palette=[v,...(s.palette||[]).slice(1)];}},
   parameter('roughness','Rugosità'),parameter('metal','Metallicità'),
   lampRange('lightX','x','Luce · posizione X'),lampRange('lightPower','power','Luce · intensità')]},
 {id:'curve',title:'Disegna il movimento',panel:'motion',
  instruction:'Aggiungi tre punti allo spostamento del campo e avvia la riproduzione. Alza il primo picco e abbassa il secondo. Nella timeline puoi trascinare i punti anche nel tempo.',
  controls:[action('addCurve','Aggiungi i punti alla curva',installCurve,curveIsReady),
   toggle('enabled','Curva attiva',s=>!!track(s)?.enabled,(s,v)=>{track(s).enabled=v;},s=>!curveIsReady(s)),
   pointControl(.25,'Scostamento a ¼ del loop'),pointControl(.75,'Scostamento a ¾ del loop')]},
 {id:'signal',title:'Ritarda un segnale',panel:'motion',
  instruction:'Collega lo spostamento del campo alla rugosità. Durante la riproduzione confronta 0 e 900 ms di ritardo guardando quando il riflesso si allarga.',
  controls:[action('connect','Collega campo e rugosità',s=>{
    s.parameterRoutes=[...(s.parameterRoutes||[]),{...connection,enabled:true,depth:.42,curve:'smooth',inputStart:.28,inputEnd:.8}];
   },routeUnavailable),
   toggle('enabled','Collegamento attivo',s=>!!route(s)&&route(s).enabled!==false,(s,v)=>{route(s).enabled=v;},noRoute),
   range('depth','Influenza',-100,100,1,s=>(route(s)?.depth??0)*100,(s,v)=>{route(s).depth=v/100;},'%',noRoute),
   range('delay','Ritardo',0,4000,10,s=>route(s)?.delayMs??0,(s,v)=>{route(s).delayMs=v;},'ms',noRoute)]},
 {id:'composite',title:'Componi due rami',panel:'photo',
  instruction:'Sdoppia il render. Un ramo mantiene il dettaglio, l’altro diffonde la luce. Regola il raggio e il mix, poi accendi e spegni il ramo per confrontare prima e dopo.',
  controls:[action('add','Aggiungi il ramo di luce',addBranch,s=>!noBranch(s)||(s.imageGraph?.nodes?.length||0)>MAX_IMAGE_NODES-2),
   toggle('graph','Rete effetti attiva',s=>s.imageGraph?.enabled!==false,(s,v)=>{s.imageGraph.enabled=v;},noBranch),
   toggle('compare','Mostra il ramo di luce',s=>bloomBranch(s)?.mix.enabled??false,(s,v)=>{bloomBranch(s).mix.enabled=v;},noBranch),
   range('radius','Raggio della diffusione',0,64,.1,s=>bloomBranch(s)?.blur.params.radius??0,(s,v)=>{bloomBranch(s).blur.params.radius=v;},'px',noBranch),
   range('mix','Mix di luce',0,100,1,s=>(bloomBranch(s)?.mix.params.mix??0)*100,(s,v)=>{bloomBranch(s).mix.params.mix=v/100;},'%',noBranch)]}
];

const controlsByStep=new Map(GUIDED_STUDIO_STEPS.map(step=>[step.id,new Map(step.controls.map(control=>[control.id,control]))]));
export function readGuidedControl(state,stepId,controlId){
 return controlsByStep.get(stepId)?.get(controlId)?.get?.(state);
}
export function applyGuidedControl(state,stepId,controlId,value){
 const control=controlsByStep.get(stepId)?.get(controlId);
 if(!state||!control||control.disabled?.(state))return false;
 if(control.type==='range'){
  if(typeof value==='boolean'||value==null||String(value).trim()===''||!Number.isFinite(Number(value)))return false;
  const bounded=Math.min(control.max,Math.max(control.min,Number(value)));
  value=Number((control.min+Math.round((bounded-control.min)/control.step)*control.step).toFixed(6));
 }else if(control.type==='select'){
  const choice=control.choices.find(choice=>String(choice.value)===String(value));
  if(!choice)return false;
  value=choice.value;
 }else if(control.type==='color'){
  if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))return false;
 }else if(control.type==='toggle'&&typeof value!=='boolean')return false;
 if(control.type!=='action'&&control.get(state)===value)return false;
 return control.set(state,value)!==false;
}
