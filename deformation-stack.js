// All stages preserve their primary coordinate. This gives implicit surfaces and
// volume samples the exact inverse of the point map, including a reordered stack.
export const DEFORM_ORDERS=[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]];
export const DEFORM_KINDS=['Disattivato','Torsione','Flessione','Rastremazione'];
export const DEFORM_HELP={deformOrder:'Le operazioni agiscono una dopo l’altra, da sinistra a destra. Scambia due lettere per cambiare il risultato usando gli stessi valori.'};
export const DEFORM_DEFAULTS={deformOrder:0},DEFORM_META={},DEFORM_TRACKS={};
for(let slot=1;slot<=3;slot++){
 for(const [suffix,label,initial,min,max,step] of [
  ['Kind','Operazione',0,0,3,1],['Axis','Asse',1,0,2,1],['Gain','Intensità',.65,-1,1,.01],
  ['Center','Centro lungo l’asse',0,-2,2,.01],['Width','Estensione',1,.15,3,.01]
 ]){
  const key='deform'+slot+suffix;
  DEFORM_DEFAULTS[key]=initial;DEFORM_META[key]=[label+' '+String.fromCharCode(64+slot),min,max,step];
  DEFORM_HELP[key]={
   Kind:'Scegli come modificare i punti della scena in questo passaggio.',
   Axis:'Asse della scena lungo il quale cambia la deformazione.',
   Gain:'A zero la geometria attraversa questo passaggio intatta. I valori negativi invertono la torsione, il verso della flessione o la rastremazione.',
   Center:'Sposta la zona deformata lungo l’asse scelto. Lo zero coincide con il centro della figura.',
   Width:'Allarga la zona deformata lungo l’asse. L’influenza sfuma verso le estremità. La misura segue la scala della figura.'
  }[suffix];
  if(['Gain','Center','Width'].includes(suffix))DEFORM_TRACKS[key]=[DEFORM_META[key][0],0,max-min,step];
 }
}
DEFORM_META.deformOrder=['Ordine delle deformazioni',0,5,1];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function deformationOrder(s){return DEFORM_ORDERS[clamp(Math.round(s.deformOrder||0),0,5)];}
export function deformationActive(s){
 return !s._undeformedSource&&[1,2,3].some(slot=>s['deform'+slot+'Kind']>.5&&
  (Math.abs(s['deform'+slot+'Gain']??.65)>0||s.motions?.['deform'+slot+'Gain']?.enabled));
}
export function deformationRows(s){
 if(s._undeformedSource||!(s.deform1Kind||s.deform2Kind||s.deform3Kind))return [];
 const scale=Math.max(.001,s.scale??1),rows=[];
 for(const slot of deformationOrder(s)){
  const prefix='deform'+slot,kind=clamp(Math.round(s[prefix+'Kind']||0),0,3),strength=clamp(s[prefix+'Gain']??.65,-1,1);
  if(!kind||!strength)continue;
  const axis=clamp(Math.round(s[prefix+'Axis']??1),0,2);
  rows.push([(kind-1)*3+axis,strength,clamp(s[prefix+'Center']??0,-2,2)*scale,clamp(s[prefix+'Width']??1,.15,3)*scale]);
 }
 return rows;
}
const programUniforms=new WeakMap();
export function bindDeformationStack(gl,program,s,rows){
 let uniforms=programUniforms.get(program);
 if(!uniforms){
  uniforms={count:gl.getUniformLocation(program,'uDeformCount'),rows:gl.getUniformLocation(program,'uDeformRows[0]')};
  programUniforms.set(program,uniforms);
 }
 if(uniforms.count===null)return;
 rows??=deformationRows(s);
 gl.uniform1i(uniforms.count,rows.length);
 if(rows.length)gl.uniform4fv(uniforms.rows,rows.flat());
}
export function deformationBound(s){
 return deformationRows(s).reduce((sum,[code,gain,,width])=>sum+Math.abs(gain)*width*(code<3?1.88:1),0);
}
export function deformationStretch(s){
 return deformationRows(s).reduce((k,[code,gain])=>k*(1+(code<3?3.7:code<6?.61:2.5)*Math.abs(gain)),1);
}
const around=(p,axis)=>axis===0?[p[1],p[2],p[0]]:axis===1?[p[2],p[0],p[1]]:p;
const restore=(p,axis)=>axis===0?[p[2],p[0],p[1]]:axis===1?[p[1],p[2],p[0]]:p;
export function deformPoint(point,rows,inverse=false){
 let p=point;
 for(let i=0;i<rows.length;i++){
  const [code,gain,center,width]=rows[inverse?rows.length-1-i:i],axis=code%3;
  let [x,y,z]=around(p,axis);
  const t=(z-center)/width,bell=Math.exp(-.5*t*t),r=Math.hypot(x,y)/width;
  if(code<3){
   const a=3.1*gain*t*bell/(1+r)*(inverse?-1:1),co=Math.cos(a),si=Math.sin(a);
   [x,y]=[co*x-si*y,si*x+co*y];
  }else if(code<6)x+=(inverse?-1:1)*width*gain*bell;
  else if(r>0){
   const k=gain*1.14*t*bell,b=1+k-r;
   const factor=!inverse?1+k/(1+r):b<0?(Math.sqrt(b*b+4*r)-b)/(2*r):2/(Math.sqrt(b*b+4*r)+b);
   x*=factor;y*=factor;
  }
  p=restore([x,y,z],axis);
 }
 return p;
}

export const DEFORM_STACK_GLSL=`
uniform highp int uDeformCount;
uniform vec4 uDeformRows[3];
vec3 deformStage(vec3 point,vec4 row,bool inverseMap){
 int code=int(row.x+.5),axis=code%3;
 vec3 p=axis==0?point.yzx:axis==1?point.zxy:point;
 float t=(p.z-row.z)/row.w,bell=exp(-.5*t*t),r=length(p.xy)/row.w;
 float signMap=inverseMap?-1.:1.;
 if(code<3){
  float a=3.1*row.y*t*bell/(1.+r)*signMap,co=cos(a),si=sin(a);
  p.xy=mat2(co,si,-si,co)*p.xy;
 }else if(code<6)p.x+=signMap*row.w*row.y*bell;
 else if(r>0.){
  float k=row.y*1.14*t*bell,b=1.+k-r,factor;
  if(!inverseMap)factor=1.+k/(1.+r);
  else if(b<0.)factor=(sqrt(b*b+4.*r)-b)/(2.*r);
  else factor=2./(sqrt(b*b+4.*r)+b);
  p.xy*=factor;
 }
 return axis==0?p.zxy:axis==1?p.yzx:p;
}
vec3 deformStack(vec3 p,bool inverseMap){
 for(int i=0;i<3;i++){if(i>=uDeformCount)break;p=deformStage(p,uDeformRows[inverseMap?uDeformCount-1-i:i],inverseMap);}
 return p;
}
`;
