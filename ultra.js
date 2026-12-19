// Simulation controls shared by every scene.
export const endpoint='http://127.0.0.1:8247';
export const DEFAULTS={integrated:1,enabled:false,rtx:false,mode:'points',name:'Core/Octoswirl',n:65536,res:128,seed:1,
 rate:60,warm:56,freeze:null,bind:.055,turn:0,follow:.45,fit:true,dist:2.8,x:0,y:0,z:0,pitch:-18,yaw:0,
 radius:2.8,length:8,bend:.32,tip:.22,material:0,power:6,sky:.72,gain:2.15,jitter:0,denoise:true,fast:false,
 aperture:0,focus:2.8,emit:0,samples:3,bounces:2,density:4,scatter:.15,stereo:'off',mix:1,add:false,
 loop:'return',shutter:0,mod:0,contain:0,dish:false,sat:.85,value:1,sunExp:15};
// Cold start without fetching the other 150 rules.
const firstRule={"version":7,"physics":{"axial_force":0.164000004529953,"lateral_force":-0.7070000171661377,"sensor_gain":3.677999973297119,"mutation_scale":0.06300000101327896,"drag":0.23100000619888306,"strafe_power":0.3799999952316284,"sensor_angle":0.2980000078678131,"global_force_mult":0.1899999976158142,"sensor_distance":2.0429999828338623,"trail_persistence":0.9010000228881836,"trail_diffusion":1,"hazard_rate":0},"slider_ranges":{"Sensor Gain":[0,10,0,10],"Sensor Angle":[-1,1,-1,1],"Sensor Distance":[0,3,0,3],"Mutation Scale":[0,1,0,1],"Global Force Mult":[0,2,0,2],"Drag":[-1,1,-1,1],"Axial/Sagittal Force":[-1,1,-1,1],"Lateral Force":[-1,1,-1,1],"Strafe Power":[0,0.5,0,0.5],"Trail Persistence":[0,1,0,1],"Trail Diffusion":[0,1,0,1],"Hazard Rate":[0,0.05,0,0.05],"Axial Force":[-1,1,-1,1]},"sweeps":{"x":{"SENSOR_GAIN":0,"SENSOR_ANGLE":0,"SENSOR_DISTANCE":0,"MUTATION_SCALE":0,"GLOBAL_FORCE_MULT":0,"DRAG":0,"AXIAL_FORCE":0,"LATERAL_FORCE":0,"STRAFE_POWER":0,"TRAIL_PERSISTENCE":0,"TRAIL_DIFFUSION":0,"HAZARD_RATE":0,"x":0},"y":{"SENSOR_GAIN":0,"SENSOR_ANGLE":0,"SENSOR_DISTANCE":0,"MUTATION_SCALE":0,"GLOBAL_FORCE_MULT":0,"DRAG":0,"AXIAL_FORCE":0,"LATERAL_FORCE":0,"STRAFE_POWER":0,"TRAIL_PERSISTENCE":0,"TRAIL_DIFFUSION":0,"HAZARD_RATE":0,"y":0},"cohort":{"SENSOR_GAIN":0,"SENSOR_ANGLE":0,"SENSOR_DISTANCE":0,"MUTATION_SCALE":0,"GLOBAL_FORCE_MULT":0,"DRAG":0,"AXIAL_FORCE":0,"LATERAL_FORCE":0,"STRAFE_POWER":0,"TRAIL_PERSISTENCE":0,"TRAIL_DIFFUSION":0,"HAZARD_RATE":0,"cohort":0}},"jitters":{"SENSOR_GAIN":0,"SENSOR_ANGLE":0,"SENSOR_DISTANCE":0,"MUTATION_SCALE":0,"GLOBAL_FORCE_MULT":0,"DRAG":0,"AXIAL_FORCE":0,"LATERAL_FORCE":0,"STRAFE_POWER":0,"TRAIL_PERSISTENCE":0,"TRAIL_DIFFUSION":0,"HAZARD_RATE":0},"parameter_sweeps_enabled":false,"settings":{"disable_symmetry":false,"gravity_force":0,"gravity_strafe":0,"hide_threshold":0,"boundary_conditions":0,"initial_conditions":0,"init_spacing":1,"num_cohorts":1,"rule_seed":0.6813231303220583},"appearance":{"hue_sensitivity":0.4269999861717224,"color_by_cohort":false},"rule":[2.465837001800537,0.6957086324691772,-1.0426702499389648,0.11918654292821884,-0.11943846940994263,0.7524204254150391,-0.1153264045715332,-0.9050770401954651,-2.579490900039673,-2.4009971618652344,-0.7731485366821289,-1.3754136562347412,-0.8935524821281433,0.8425188064575195,-0.3893403708934784,-0.27234935760498047,0.5003560185432434,1.11784827709198,-1.2693772315979004,0.49064499139785767,0.7567033171653748,0.0844392254948616,0.2710185945034027,0.3146240711212158,2.0810635089874268,-1.9217203855514526,0.9598549008369446,-0.10730958729982376,-0.33814844489097595,0.49372872710227966,-0.17530441284179688,-0.24562600255012512,0.6729488372802734,1.8077419996261597,0.8837697505950928,-1.075866937637329,-0.2689255177974701,0.49169474840164185,0.4427906572818756,-0.8991947174072266,0.7719257473945618,0.29982876777648926,0.852637529373169,0.5950296521186829,-0.7021114230155945,-0.20538924634456635,-0.928692102432251,-1.1496111154556274,1.1954843997955322,-1.6141986846923828,1.842085838317871,-1.0162702798843384,0.36044663190841675,-0.34030681848526,-0.3729132413864136,-0.05027247965335846,1.605233907699585,-0.015944480895996094,-0.20803174376487732,0.5658692121505737,0.6780259013175964,-0.8457058072090149,-1.0985949039459229,-1.5531058311462402,0.9976835250854492,-0.8792422413825989,-0.19298818707466125,0.6547974348068237,0.2558504641056061,1.3820812702178955,0.10052090883255005,0.35341349244117737,2.3685219287872314,-2.191798448562622,0.41332119703292847,0.5681172013282776,-0.9358242750167847,0.7007731199264526,-0.4218233823776245,-0.5648396015167236,2.5434298515319824,-2.214890718460083,0.7796451449394226,-0.13917815685272217,-0.5051408410072327,-1.0584890842437744,-0.5632144212722778,0.45478400588035583,-1.2606120109558105,-0.6077017188072205,-1.091592788696289,0.578536331653595,0.8630796074867249,1.0806666612625122,-0.7329891920089722,0.2931205630302429,-0.4134412705898285,-0.5508553981781006,0.12587866187095642,-0.5120253562927246,0.27694007754325867,1.2532213926315308,-0.5757666826248169,-0.44199612736701965,-1.1519906520843506,-0.7700679898262024,0.9689384698867798,-0.6915880441665649,-0.2333679497241974,0.7254408597946167,-1.1051095724105835,-1.0798530578613281,-0.6303985714912415,1.0399917364120483,0.8276311159133911,0.9497861266136169,1.2954670190811157,0.03393156826496124,-0.6105457544326782,-0.33846816420555115],"notes":"","sim_3d":{"canvas_3d_depth":256}};
export function colonyDefaults(value){
 return {...DEFAULTS,...value,config:value?.config||structuredClone(firstRule)};
}
// The section, short label and stable path are shared by the inspector, live desks and automation.
export const SIM_SECTIONS=[
 ['shape','shape','Forma','Simulazione organica','Fluoddity Colonia regola influenza risposta adesione granelli volume punti sfere fili muta seme SIM7'],
 ['birth','shape','Forma','Distribuzione iniziale','nascita guscio gruppi spaziatura piano griglia ricambio'],
 ['time','motion','Movimento','Tempo della simulazione','passi iniziali velocità fine ciclo congelare riprendi armoniche Fourier'],
 ['trails','motion','Movimento','Scie e sensori','griglia persistenza diffusione distanza angolo sensibilità curvatura estensione'],
 ['forces','fields','Campi','Forze sulle particelle','spinta attrito gravità laterale assiale vincolo confini deriva collisione vasca rigenera'],
 ['variation','fields','Campi','Variazioni spaziali','gradiente asse gruppo casualità mutazione asimmetria'],
 ['tint','color','Colori','Colore dei gruppi','sensibilità soglia visibilità'],
 ['rays','light','Luci','Tracciamento OptiX','RTX denoiser ombre raggi campioni rimbalzi emissione apertura piano focale punta'],
 ['camera','background','Scena','Ripresa e stereoscopia','gamepad scia di movimento parallela incrociata']
].map(([id,tab,category,title,keywords])=>({id,tab,category,title,keywords,group:tab==='fields'?'interaction':tab}));
export function simulationSection(path){
 const k=path.split('.').at(-1);
 const id=({mix:'shape',enabled:'shape',bind:'shape',follow:'shape',turn:'shape',hazard_rate:'birth',mod:'time',length:'trails',bend:'trails',mutation_scale:'variation',shutter:'camera',gravity_force:'forces',gravity_strafe:'forces',hue_sensitivity:'tint',hide_threshold:'tint'})[k]||
 (/^(sensor_|trail_)/.test(k)?'trails':path.includes('physics.')||k==='contain'?'forces':'rays');
 return SIM_SECTIONS.find(s=>s.id===id);
}
export const ULTRA_PARAMS=Object.entries({
 contain:['Vincolo alla superficie',0,1],mix:['Influenza',0,1],bind:['Adesione alla forma',0,1],follow:['Risposta alla scena',0,1],mod:['Modulazione Fourier',0,1],
 turn:['Torsione della distribuzione',-12,12],radius:['Raggio di campionamento',.05,16],length:['Estensione del moto',.01,60],bend:['Curvatura delle scie',-2,2],tip:['Punta delle fibre',.01,2],
 power:['Intensità diretta',0,12],sky:['Luce indiretta',0,4],emit:['Emissione dei raggi',0,12],gain:['Contributo OptiX',.01,12],shutter:['Scia di movimento',0,1],
 'config.settings.gravity_force':['Gravità delle particelle',-2,2],'config.settings.gravity_strafe':['Deriva',-2,2],
 'config.appearance.hue_sensitivity':['Sensibilità colore',0,2],'config.settings.hide_threshold':['Soglia di visibilità',0,1],
 'config.physics.strafe_power':['Scarto laterale',0,1],'config.physics.global_force_mult':['Forza globale',0,2],
 'config.physics.trail_diffusion':['Diffusione delle scie',0,1],'config.physics.hazard_rate':['Rigenerazione',0,.05],
 'config.physics.sensor_gain':['Sensibilità dei sensori',0,10],'config.physics.sensor_distance':['Distanza sensori',0,3],
 'config.physics.sensor_angle':['Angolo sensori',-1,1],'config.physics.trail_persistence':['Persistenza delle scie',0,1],
 'config.physics.axial_force':['Spinta assiale',-1,1],'config.physics.lateral_force':['Spinta laterale',-1,1],
 'config.physics.mutation_scale':['Mutazione',0,1],'config.physics.drag':['Attrito',-1,1]
}).map(([key,[label,min,max]])=>{
 const path='ultra.'+key,section=simulationSection(path);
 return {path,name:section.title+' / '+label,label,ultra:key.split('.'),min,max,step:.001,group:section.group,section:section.id};
});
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
export const hasFibres=s=>s.filLength>0||s.pTrailCount>0&&s.pTrailLength>0&&s.pTrailOpacity>0;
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
 return {...u,ruleFlow:glow,hasFibres:hasFibres(s),mode:hasFibres(s)?'curves':u.mode==='curves'?'points':u.mode,fit:u.fit&&u.config.settings.initial_conditions===0?-.85:0,config:{...u.config,physics:{...f,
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
