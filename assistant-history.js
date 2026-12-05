import {META} from './model.js?v=65960eda48d0';
import {LIGHT_META} from './studio-model.js?v=65960eda48d0';
import {PATH_META} from './particle-paths.js?v=65960eda48d0';
import {parameterUnits,italianNumber} from './parameter-units.js?v=65960eda48d0';

const text=(value,limit)=>typeof value==='string'?value.slice(0,limit):'';
const outcomes=['applied','unchanged','question','error'];

export function readAssistantHistory(entries){
 if(!Array.isArray(entries))return [];
 return entries.filter(e=>e&&typeof e.request==='string'&&outcomes.includes(e.outcome)).map(e=>({
  request:text(e.request,4000),reply:text(e.reply,4000),outcome:e.outcome,
  at:Number.isFinite(e.at)&&e.at>0&&e.at<=8640000000000000?e.at:0,
  changes:Array.isArray(e.changes)?e.changes.filter(s=>typeof s==='string').map(s=>text(s,700)):[],
  ...(e.undone===true?{undone:true}:{})
 }));
}

// Keep the complete transcript with the project. Only a recent window travels
// with an interpretation request, alongside the authoritative current scene.
export function assistantContext(entries){
 return entries.filter(e=>e.outcome!=='error').slice(-12).map(e=>({
  request:e.request,reply:[e.undone?'Modifica annullata.':'',e.reply,...e.changes].filter(Boolean).join(' · ').slice(0,1800)
 }));
}

const names={bgMode:'Tipo di sfondo',background:'Colore dello sfondo',background2:'Secondo colore dello sfondo',
 internalColor:'Colore interno',sssColor:'Colore sottopelle',perfectLoop:'Loop perfetto',environment:'Ambiente',
 materialName:'Materiale',palette:'Palette',enabled:'Attivo',visible:'Visibile',color:'Colore',type:'Tipo',
 amplitude:'Ampiezza',cycles:'Cicli',phase:'Fase',direction:'Verso',curve:'Curva',mode:'Modalità',
 pace:'Variazione di velocità',pacePhase:'Fase della velocità',hold:'Pausa',orbit:'Orbita',pulse:'Pulsazione',
 points:'Punti',clock:'Tempo',at:'Posizione',offset:'Scostamento',axis:'Asse',closed:'Chiuso'};
function valueText(value,key,meta){
 if(value==null)return '—';
 if(typeof value==='number')return meta?parameterUnits(key,meta).format(value):italianNumber(value,4);
 if(typeof value==='boolean')return value?'Sì':'No';
 return String(value);
}
export function assistantDifferences(before,after){
 const changes=[];
 function visit(a,b,label,key,meta){
  if(a===b)return;
  if(Array.isArray(a)||Array.isArray(b)){
   const from=a??[],to=b??[];
   if(from.every(v=>typeof v!=='object')&&to.every(v=>typeof v!=='object')){
    if(from.length!==to.length||from.some((v,i)=>v!==to[i]))changes.push(label+' · '+(from.join(', ')||'—')+' → '+(to.join(', ')||'—'));
   }else for(let i=0;i<Math.max(from.length,to.length);i++)visit(from[i],to[i],label+' '+(i+1),key);
   return;
  }
  if((a&&typeof a==='object')||(b&&typeof b==='object')){
   for(const k of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){
    const m=key==='lights'?LIGHT_META[k]:key==='forcePaths'?PATH_META[k]:undefined;
    visit(a?.[k],b?.[k],label+' · '+(m?.[0]||names[k]||k),k,m);
   }
   return;
  }
  changes.push(label+' · '+valueText(a,key,meta)+' → '+valueText(b,key,meta));
 }
 for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
  if(['audioClip','playground','renderVersion','particleVersion'].includes(key))continue;
  const a=before[key],b=after[key];
  if(key==='motions'){
   for(const k of new Set([...Object.keys(a||{}),...Object.keys(b||{})]))visit(a?.[k],b?.[k],'Animazione · '+(META[k]?.[0]||k),k);
  }else if(key==='lights'||key==='forcePaths'){
   const label=key==='lights'?'Luce':'Percorso';
   const from=new Map((a||[]).map(v=>[v.id,v])),to=new Map((b||[]).map(v=>[v.id,v]));
   for(const id of new Set([...from.keys(),...to.keys()])){
    const title=label+' '+id;
    if(!to.has(id)){changes.push(title+(key==='lights'?' · rimossa':' · rimosso'));continue;}
    if(!from.has(id))changes.push(title+(key==='lights'?' · aggiunta':' · aggiunto'));
    visit(from.get(id),to.get(id),title,key);
   }
  }else visit(a,b,META[key]?.[0]||names[key]||key,key,META[key]);
 }
 return changes;
}
