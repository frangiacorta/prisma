// Simulation controls shared by every scene.
export const endpoint='http://127.0.0.1:8247';
export const DEFAULTS={integrated:1,enabled:false,rtx:false,mode:'points',name:'Core/Octoswirl',n:65536,res:128,seed:1,
 rate:60,warm:56,freeze:null,bind:.055,turn:0,follow:.45,fit:true,dist:2.8,x:0,y:0,z:0,pitch:-18,yaw:0,
 radius:2.8,length:8,bend:.32,tip:.22,material:0,power:6,sky:.72,gain:2.15,jitter:0,denoise:true,fast:false,
 aperture:0,focus:2.8,emit:0,samples:3,bounces:2,density:4,scatter:.15,stereo:'off',mix:1,add:false,
 loop:'return',shutter:0,mod:0,contain:0,dish:false,sat:.85,value:1,sunExp:15};
export const ULTRA_PARAMS=Object.entries({
 contain:['Vincolo alla superficie',0,1],mix:['Influenza',0,1],bind:['Adesione alla forma',0,1],follow:['Risposta alla scena',0,1],mod:['Modulazione Fourier',0,1],
 turn:['Torsione',-12,12],radius:['Diametro',.05,16],length:['Lunghezza',.01,60],bend:['Curvatura',-2,2],tip:['Punta',.01,2],
 power:['Luce principale',0,12],sky:['Cielo',0,4],emit:['Emissione',0,12],gain:['Contributo OptiX',.01,12],shutter:['Scia di movimento',0,1],
 'config.physics.strafe_power':['Scorrimento',0,.5],'config.physics.global_force_mult':['Forza globale',0,2],
 'config.physics.trail_diffusion':['Diffusione delle scie',0,1],'config.physics.hazard_rate':['Rigenerazione',0,.05],
 'config.physics.sensor_gain':['Sensibilita',0,10],'config.physics.sensor_distance':['Distanza sensori',0,3],
 'config.physics.sensor_angle':['Angolo sensori',-1,1],'config.physics.trail_persistence':['Persistenza',0,1],
 'config.physics.axial_force':['Spinta assiale',-1,1],'config.physics.lateral_force':['Spinta laterale',-1,1],
 'config.physics.mutation_scale':['Mutazione',0,1],'config.physics.drag':['Attrito',-1,1]
}).map(([key,[name,min,max]])=>({path:'ultra.'+key,name:'Fluoddity / '+name,ultra:key.split('.'),min,max,step:.001,group:'shape'}));
export function ultraParameters(u,scene){
 if(!u?.enabled)return [];
 const kind=scene?hasFibres(scene)?'curves':'points':u.mode;
 return ULTRA_PARAMS.filter(({ultra:[k]})=>{
  if(['length','tip','bend'].includes(k))return kind==='curves'&&(k!=='tip'||!!u.rtx);

  if(['gain','emit','power','sky'].includes(k))return !!u.rtx;
  if(k==='radius')return !!u.rtx;
  return true;
 });
}
const tau=2*Math.PI,clamp=(x,l=0,h=1)=>Math.max(l,Math.min(x,h));
const rgb=c=>[1,3,5].map(i=>parseInt((c||'#ffffff').slice(i,i+2),16)/255);
export function mutate(u,strength=.5,rand=Math.random){
 const v=structuredClone(u),r=v.config.rule;
 v.seed=Math.floor(rand()*2147483646)+1;v.freeze=null;
 const p=v.config.physics;
 for(const key of ['axial_force','lateral_force','drag','sensor_angle'])p[key]=clamp(p[key]+strength*(rand()-.5)*.8,-1,1);
 p.sensor_distance=clamp(p.sensor_distance*(1+strength*(rand()-.5)),0,3);
 v.length=clamp(v.length*Math.exp((rand()-.5)*strength*1.6),.01,60);
 if(v.n<=1e6)v.bend=clamp(v.bend+strength*(rand()-.5),-2,2);
 v.turn+=strength*1.6*(rand()-.5);
 for(let i=0;i<r.length;i++)if(rand()<.38)r[i]+=strength*(rand()+rand()-1);
 v.config.settings.rule_seed=rand();return v;
}
export function brain(rule,t){
 const a=[0,0,0,0],v=[Math.cos(t),Math.sin(t),Math.sin(2*t),Math.cos(2*t),Math.sin(3*t),Math.cos(3*t)];
 for(let i=0;i<120;i+=12){
  let p=0;for(let j=0;j<6;j++)p+=rule[i+(j<4?j:j+4)]*v[j];
  const off=i/12*1.2566+rule[i+7]*Math.PI;
  const basis=[Math.sin(p+off),Math.cos(p+.7*off),Math.sin(2*p+1.3*off),Math.cos(2*p+.5*off)];
  for(let j=0;j<4;j++)a[j]+=rule[i+4+j]*basis[j];
 }
 return a.map(x=>Math.tanh(x*.38));
}
const hasFibres=s=>s.filLength>0||s.pTrailCount>0&&s.pTrailLength>0&&s.pTrailOpacity>0;
export function parameters(s,timeline){
 const u={...DEFAULTS,...s.ultra},f=u.config?.physics;
 u.n=Math.min(4000000,Math.max(1,Math.round(s.pCount??u.n)));if(!Number.isSafeInteger(u.n)||u.n<1||u.n>4000000||![128,256].includes(u.res))throw Error('Dimensione della simulazione non valida');
 if(!f||u.config.rule?.length!==120||!u.config.settings||!u.config.appearance||!u.config.rule.every(Number.isFinite))throw Error('Scegli una regola Fluoddity.');
 for(const [key,lo,hi] of [['rate',1,120],['warm',0,120],['freeze',0,36000]]){
  if(u[key]!=null)u[key]=Number.isFinite(u[key])?Math.round(clamp(u[key],lo,hi)):DEFAULTS[key];
 }
 if(!Number.isFinite(timeline))throw Error('Tempo della simulazione non valido.');
 const t=(timeline/tau%1+1)%1,sec=(u.loop==='swing'?.25-.25*Math.cos(t*tau):t)*(s.duration||12),step=Math.round(sec*u.rate);
 const sound=s._ultraAudio||[0,0,0,0];
 const glow=brain(u.config.rule,t*tau),m=u.mod,b=u.follow;
 const lights=(s.lights||[]).filter(l=>l.enabled&&l.power>0).slice(0,8),light=lights[0],field=s.forcePoints?.find(x=>x.enabled!==false);
 // The simulation takes eight fields. Tracked hands and arms come first:
 // they are the performer's live gesture, and Prisma's own grains feel them too.
 const live=f=>f.enabled!==false,body=(s.bodyForces||[]).filter(live).slice(0,4);
 const fields=body.concat((s.forcePoints||[]).filter(live).slice(0,8-body.length));
 const q=u.loop==='return'?clamp((t-.65)/.35):0;
 const p=q*q*q*(10.+q*(-15.+6.*q));
 return {...u,hasFibres:hasFibres(s),mode:hasFibres(s)?'curves':u.mode==='curves'?'points':u.mode,fit:u.fit&&u.config.settings.initial_conditions===0?-.85:0,config:{...u.config,physics:{...f,
  axial_force:f.axial_force+m*glow[0]*.37+b*((s.deform||0)*.4+.5*sound[0]),
  lateral_force:f.lateral_force+m*glow[1]*.45+b*((s.twist||0)*.17+.56*sound[1]),
  sensor_gain:clamp(f.sensor_gain*(1+m*.8*glow[2])+b*((s.waves||0)*3+sound[2]*2),0,30)}},
  envelope:[s.stretchX||1,s.stretchY||1,(s.stretchZ||1)*(s.volume||.75)/.75].map(x=>clamp(.8*x,.03,2)).concat(clamp(u.contain||0)),
  baseForm:s.baseForm||0,sculpt:[s.twist||0,s.waves||0,s.waveScale||1,s.loopAmount||0],
  boundary:[s.hole||0,s.holeX||0,s.holeY||0,s.dynBounce??.15],
  lamps:lights.map(l=>({light:[l.x,l.y,l.z],color:rgb(l.color),power:clamp(u.power*l.power/1.8,0,40)})),
  tick:u.freeze??step,reverse:u.loop==='swing'&&t>.5&&u.freeze==null,span:Math.ceil(.5*(s.duration||12)*u.rate),back:u.freeze==null?p:u.freezeReturn||0,forcePoints:fields,turn:u.turn+b*(s.twist||0),
  light:light?[light.x,light.y,light.z]:[-1,2,1],color:rgb(light?.color),power:u.power*(light?light.power/1.8:0),
  yaw:u.yaw+(s.rotateY||0),pitch:u.pitch+(s.rotateX||0),x:u.x-(s.positionX||0),y:u.y-(s.positionY||0),
  dist:u.dist*.92/Math.max(.05,s.scale||.92),ior:s.refraction||1.5,emit:u.emit+(s.emission||0),
  bend:u.bend+b*((s.filBend??.2)-.2),length:u.length*(1+b*((s.filLength||0)*2+sound[3]*1.3)),
  radius:u.radius*(1+m*.3*glow[3]),
  wind:field?(field.mode==='repel'?-1:1)*field.strength:0,magnet:field?[field.x,field.y,field.z||0]:[0,0,0],
  tint:rgb(s.palette?.[0]),palette:b};
}
