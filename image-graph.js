import {motionPointOffset,normalizeMotionPoints} from './motion-keyframes.js?v=c5ec6f21111a';

const number=(label,min,max,step,value)=>({label,min,max,step,default:value});
export const MAX_IMAGE_NODES=32;
export const IMAGE_OPERATORS={
 ramp:{label:'Gradiente',inputs:[],params:{
  shape:{label:'Profilo',choices:['linear','radial'],default:'linear'},centerX:number('Centro X',0,1,.005,.5),
  centerY:number('Centro Y',0,1,.005,.5),width:number('Ampiezza',.01,2,.005,.7),angle:number('Inclinazione · °',-180,180,.1,0)}},
 noise:{label:'Rumore',inputs:[],params:{
  scale:number('Scala',1,16,.05,4),cycles:number('Cicli nel loop',0,8,1,1),seed:number('Seme',0,9999,1,42)}},
 blur:{label:'Sfocatura',inputs:['Immagine'],params:{radius:number('Raggio · px',0,64,.1,12)}},
 level:{label:'Livelli',inputs:['Immagine'],params:{exposure:number('Esposizione · EV',-4,4,.01,0),gamma:number('Gamma',.25,4,.01,1)}},
 edge:{label:'Contorni',inputs:['Immagine'],params:{strength:number('Intensità',0,4,.01,1)}},
 transform:{label:'Trasformazione 2D',inputs:['Immagine'],params:{
  x:number('Posizione X · px',-1080,1080,.5,0),y:number('Posizione Y · px',-1080,1080,.5,0),
  angle:number('Rotazione · °',-180,180,.1,0),zoom:number('Scala',.1,5,.005,1),
  border:{label:'Bordi',choices:['transparent','hold','mirror','repeat'],default:'transparent'}}},
 matte:{label:'Maschera',inputs:['Immagine','Maschera'],params:{
  channel:{label:'Canale della maschera',choices:['luma','alpha','red','green','blue'],default:'luma'},
  low:number('Nero',0,1,.005,0),high:number('Bianco',0,1,.005,1),mix:number('Intensità',0,1,.005,1)}},
 displace:{label:'Spostamento',inputs:['Immagine','Mappa XY'],params:{
  amountX:number('Spostamento X · px',-180,180,.1,32),amountY:number('Spostamento Y · px',-180,180,.1,32),
  neutral:number('Livello neutro',0,1,.005,.5)}},
 composite:{label:'Composizione',inputs:['Base','Secondo ramo'],params:{
  mode:{label:'Fusione',choices:['normal','add','screen','multiply','difference'],default:'screen'},mix:number('Mix',0,1,.005,.5)}}
};
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const numeric=(v,lo,hi,fallback)=>Number.isFinite(v)?clamp(v,lo,hi):fallback;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(id)&&id!=='scene';
const validSource=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9.]{0,99}$/.test(s);
const tau=Math.PI*2;

export function createImageNode(op,id,inputs=[]){
 const def=IMAGE_OPERATORS[op];
 if(!Object.hasOwn(IMAGE_OPERATORS,op)||!validId(id))throw Error('Operatore o nome del nodo non valido');
 return {id,op,enabled:true,inputs:def.inputs.map((_,i)=>inputs[i]||'scene'),
  params:Object.fromEntries(Object.entries(def.params).map(([k,p])=>[k,p.default])),tracks:{},drivers:{}};
}

function reaches(nodes,from,target,seen=new Set()){
 if(from===target)return true;
 if(from==='scene'||seen.has(from))return false;
 seen.add(from);
 return nodes.find(n=>n.id===from)?.inputs.some(id=>reaches(nodes,id,target,seen))||false;
}
export function canConnectImageNode(graph,id,input,source){
 const node=graph.nodes.find(n=>n.id===id);
 return !!node&&Number.isInteger(input)&&input>=0&&input<node.inputs.length&&
  (source==='scene'||graph.nodes.some(n=>n.id===source))&&!reaches(graph.nodes,source,id);
}
export function removeImageNode(graph,id){
 const removed=graph.nodes.find(n=>n.id===id);
 if(!removed)return graph;
 const replacement=removed.inputs[0]||'scene';
 return {...graph,output:graph.output===id?replacement:graph.output,nodes:graph.nodes.filter(n=>n.id!==id)
  .map(n=>({...n,inputs:n.inputs.map(input=>input===id?replacement:input)}))};
}

export function normalizeImageGraph(raw){
 const graph={enabled:raw?.enabled!==false,after:typeof raw?.after==='string'&&/^[a-z]{1,16}$/.test(raw.after)?raw.after:'finish',output:'scene',nodes:[]};
 const entries=new Map();
 for(const item of Array.isArray(raw?.nodes)?raw.nodes.slice(0,MAX_IMAGE_NODES):[]){
  if(!validId(item?.id)||!Object.hasOwn(IMAGE_OPERATORS,item.op)||entries.has(item.id))continue;
  const node=createImageNode(item.op,item.id);node.enabled=item.enabled!==false;
  for(const [key,p] of Object.entries(IMAGE_OPERATORS[item.op].params)){
   const val=item.params?.[key];
   if(p.choices){if(p.choices.includes(val))node.params[key]=val;continue;}
   const span=p.max-p.min,bounded=numeric(val,p.min,p.max,p.default);
   node.params[key]=p.step===1?Math.round(bounded):bounded;
   const t=item.tracks?.[key],d=item.drivers?.[key];
   if(t&&typeof t==='object'){
    const points=normalizeMotionPoints(t.points,[p.label,p.min,p.max,p.step]);
    node.tracks[key]={enabled:t.enabled===true,mode:t.mode==='points'&&points.length>=2?'points':'wave',
     amplitude:numeric(t.amplitude,-span,span,span*.1),cycles:Math.round(numeric(t.cycles,0,16,1)),phase:numeric(t.phase,-360,360,0),points};
   }
   if(d&&validSource(d.source))node.drivers[key]={source:d.source,depth:numeric(d.depth,-span,span,0)};
  }
  graph.nodes.push(node);entries.set(node.id,item);
 }
 // Resolve forward references too. A malformed edge falls back to the scene
 // without deleting editable branches or the rest of an imported project.
 for(const n of graph.nodes){
  const edges=entries.get(n.id).inputs;
  for(let i=0;i<n.inputs.length;i++)if(canConnectImageNode(graph,n.id,i,edges?.[i]))n.inputs[i]=edges[i];
 }
 if(entries.has(raw?.output))graph.output=raw.output;
 return graph;
}

// Draw in dependency order. A bypass forwards only its first input, including
// at the output, so its unselected input trees allocate no textures.
function forwardsInput(op,p){
 switch(op){
  case 'blur':return p.radius===0;
  case 'edge':return p.strength===0;
  case 'composite':case 'matte':return p.mix===0;
  case 'level':return p.gamma===1&&p.exposure===0;
  case 'transform':return p.zoom===1&&!p.angle&&!p.x&&!p.y;
  case 'displace':return !p.amountX&&!p.amountY;
  default:return false;
 }
}
export function planImageGraph(graph,evaluate,canForward=forwardsInput){
 if(!graph?.enabled||!graph.nodes?.length||graph.output==='scene')return {nodes:[],output:'scene'};
 const source=new Map(graph.nodes.map(n=>[n.id,n])),done=new Map(),visiting=new Set(),nodes=[];
 function visit(id){
  if(done.has(id))return done.get(id);
  const node=source.get(id);
  if(!node||visiting.has(id))return 'scene';
  visiting.add(id);
  let out=id;
  if(node.enabled===false)out=visit(node.inputs[0]);
  else{
   const params=evaluate?evaluate(node):node.params;
   if(evaluate&&canForward(node.op,params,node))out=visit(node.inputs[0]);
   else nodes.push({...node,params,inputs:node.inputs.map(visit)});
  }
  visiting.delete(id);done.set(id,out);return out;
 }
 const output=visit(graph.output);
 return {nodes,output};
}

export function sampleImageGraph(graph,phase,signal=()=>undefined){
 const turn=((phase/tau)%1+1)%1;
 return planImageGraph(graph,n=>{
  const specs=IMAGE_OPERATORS[n.op].params,params={...n.params};
  for(const [k,p] of Object.entries(specs)){
   if(p.choices)continue;
   let v=params[k],t=n.tracks?.[k],d=n.drivers?.[k];
   if(t?.enabled){
    const at=turn*(t.cycles??1)+(t.phase??0)/360;
    v+=t.mode==='points'&&t.points?.length>1?motionPointOffset(t.points,at):Math.sin(at*tau)*(t.amplitude??0);
   }
   if(d?.depth){const value=signal(d.source);if(Number.isFinite(value))v+=d.depth*clamp(value,0,1);}
   params[k]=clamp(p.step===1?Math.round(v):v,p.min,p.max);
  }
  return params;
 });
}
export function imageGraphAnimates(graph){
 // An identity node can hide an animated second input. Keep the branch only
 // when a track or live driver can bring it back into the output.
 const plan=planImageGraph(graph,n=>n.params,(op,params,node)=>forwardsInput(op,params)&&
  !Object.values(node.tracks||{}).some(track=>track.enabled)&&!Object.values(node.drivers||{}).some(driver=>driver.depth));
 return plan.nodes.some(n=>n.op==='noise'&&(n.params.cycles>0||n.tracks?.cycles?.enabled||n.drivers?.cycles?.depth>0)||
  Object.values(n.tracks||{}).some(t=>t.enabled&&t.cycles>0&&(t.mode==='points'?t.points?.length>1:t.amplitude!==0)));
}

export function imageGraphRecipe(kind){
 const nodes=[];
 function add(id,op,inputs,params){
  const n=createImageNode(op,id,inputs);Object.assign(n.params,params);nodes.push(n);return id;
 }
 let output='scene';
 if(kind==='lens'){
  const ramp=add('window','ramp',[],{shape:'radial',width:.65});
  const zoom=add('detail','transform',['scene'],{zoom:1.55});
  const clipped=add('mask','matte',[zoom,ramp],{low:.85,high:.35});
  output=add('mix','composite',['scene',clipped],{mode:'normal',mix:1});
 }else if(kind==='light'){
  const highlights=add('lights','level',['scene'],{exposure:-.6,gamma:.44});
  const glow=add('glow','blur',[highlights],{radius:26});
  output=add('mix','composite',['scene',glow],{mode:'screen',mix:.78});
 }else if(kind==='relief'||kind==='weave'){
  const noise=add('map','noise',[],{scale:kind==='weave'?6:2.4,cycles:1,seed:312});
  const shift=add('shift','displace',['scene',noise],{amountX:kind==='weave'?65:32,amountY:-42});
  if(kind==='weave'){
   const contours=add('edges','edge',[shift],{strength:1.75});
   const halo=add('soft','blur',[contours],{radius:9});
   output=add('mix','composite',[shift,halo],{mode:'screen',mix:.58});
  }else output=shift;
 }
 return {enabled:true,after:'finish',nodes,output};
}
