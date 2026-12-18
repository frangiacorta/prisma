// Fluoddity3D • opt-in layer shared by the editor, both decks and MP4.
export const endpoint='http://127.0.0.1:8247';
export const DEFAULTS={enabled:false,backend:'rtx',mode:'curves',name:'Core/Octoswirl',n:65536,res:128,seed:1,
 rate:60,warm:90,freeze:null,bind:0,turn:0,follow:.45,fit:true,dist:2.8,x:0,y:0,z:0,pitch:-18,yaw:0,
 radius:2.8,length:8,bend:.32,tip:.22,material:0,power:6,sky:.72,gain:2.15,jitter:0,denoise:true,fast:false,
 aperture:0,focus:2.8,emit:0,samples:3,bounces:2,density:4,scatter:.15,stereo:'off',mix:1,add:false,
 loop:'return',shutter:0,mod:0,dish:false,sat:.85,value:1,sunExp:15};
export const ULTRA_PARAMS=Object.entries({
 mix:['Mix',0,1],bind:['Segui forma',0,1],follow:['Legame con Prisma',0,1],mod:['Modulazione Fourier',0,1],
 turn:['Torsione',-12,12],radius:['Diametro',.05,16],length:['Lunghezza',.01,60],bend:['Curvatura',-2,2],tip:['Punta',.01,2],
 power:['Luce principale',0,12],sky:['Cielo',0,4],emit:['Emissione',0,12],density:['Densita volume',.01,200],
 scatter:['Diffusione luce',-.99,.99],gain:['Esposizione',.01,12],pitch:['Camera verticale',-180,180],yaw:['Camera orizzontale',-180,180],dist:['Distanza',.03,8],
 'config.physics.sensor_gain':['Sensibilita',0,10],'config.physics.sensor_distance':['Distanza sensori',0,3],
 'config.physics.sensor_angle':['Angolo sensori',-1,1],'config.physics.trail_persistence':['Persistenza',0,1],
 'config.physics.axial_force':['Spinta assiale',-1,1],'config.physics.lateral_force':['Spinta laterale',-1,1],
 'config.physics.mutation_scale':['Mutazione',0,1],'config.physics.drag':['Attrito',-1,1]
}).map(([key,[name,min,max]])=>({path:'ultra.'+key,name:'Fluoddity / '+name,ultra:key.split('.'),min,max,step:.001,group:'shape'}));
export function ultraParameters(u){
 if(!u?.enabled)return [];
 const kind=u.backend==='webgpu'?'points':u.mode;
 return ULTRA_PARAMS.filter(({ultra:[k]})=>{
  if(['length','tip','bend'].includes(k))return kind==='curves'&&(k!=='bend'||u.n<=1e6);
  if(['density','scatter'].includes(k))return kind==='volume';
  if(['emit','power','sky'].includes(k))return kind!=='points';
  if(k==='radius')return kind!=='volume';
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
 v.yaw+=strength*50*(rand()-.5);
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
export function parameters(s,timeline){
 const u={...DEFAULTS,...s.ultra},f=u.config?.physics;
 if(!Number.isSafeInteger(u.n)||u.n<1||u.n>4000000||![128,256].includes(u.res))throw Error('Dimensione della simulazione non valida');
 if(!f||u.config.rule?.length!==120)throw Error('Scegli una regola Fluoddity.');
 const t=(timeline/tau%1+1)%1,sec=t*(s.duration||12),step=Math.round(sec*u.rate);
 const sound=s._ultraAudio||[0,0,0,0];
 const glow=brain(u.config.rule,t*tau),m=u.mod,b=u.follow;
 const light=s.lights?.find(v=>v.enabled),field=s.forcePoints?.find(x=>x.enabled!==false);
 const p=u.loop==='return'?clamp((t-.86)/.14):0;
 return {...u,config:{...u.config,physics:{...f,
  axial_force:f.axial_force+m*glow[0]*.37+b*((s.deform||0)*.4+.5*sound[0]),
  lateral_force:f.lateral_force+m*glow[1]*.45+b*((s.twist||0)*.17+.56*sound[1]),
  sensor_gain:clamp(f.sensor_gain*(1+m*.8*glow[2])+b*((s.waves||0)*3+sound[2]*2),0,30)}},
  tick:u.freeze??step,back:u.freeze==null?p*p*(3-2*p):0,turn:u.turn+b*(s.twist||0),
  light:light?[light.x,light.y,light.z]:[-1,2,1],color:rgb(light?.color),power:u.power*(light?light.power/1.8:0),
  yaw:u.yaw+(s.rotateY||0),pitch:u.pitch+(s.rotateX||0),x:u.x-(s.positionX||0),y:u.y-(s.positionY||0),
  dist:u.dist*.92/Math.max(.05,s.scale||.92),ior:s.refraction||1.5,emit:u.emit+(s.emission||0),
  bend:u.bend+b*((s.filBend??.2)-.2),length:u.length*(1+b*((s.filLength||0)*2+sound[3]*1.3)),
  radius:u.radius*(1+b*Math.sqrt(Math.max(0,s.pSize||0))*.3+m*.3*glow[3]),
  wind:field?(field.mode==='repel'?-1:1)*field.strength:0,magnet:field?[field.x,field.y,field.z||0]:[0,0,0],
  tint:rgb(s.palette?.[0]),palette:b};
}
function samples3d(g,body,s){
 if(!body)return null;
 const out=[],push=(x,y,z)=>out.push(x*(s.stretchX||1)*.68,y*(s.stretchY||1)*.68,z*(s.stretchZ||1)*(s.volume||1)*.68,1);
 if(body.kind===1){
  for(let i=0;i<4096;i++){
   const y=(i+.5)/2048-1,r=Math.sqrt(1-y*y),t=i*2.399963;
   push(r*Math.cos(t),y,r*Math.sin(t));
  }
 }else if(body.texture){
  const fb=g.createFramebuffer(),prev=g.getParameter(g.READ_FRAMEBUFFER_BINDING);
  g.bindFramebuffer(g.READ_FRAMEBUFFER,fb);g.framebufferTexture2D(g.READ_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,body.texture,0);
  const w=Math.min(128,body.width),h=Math.min(64,body.height);
  const float=g.getParameter(g.IMPLEMENTATION_COLOR_READ_TYPE)!==g.UNSIGNED_BYTE;
  const buf=float?new Float32Array(w*h*4):new Uint8Array(w*h*4),k=float?1:1/255;
  g.readPixels(0,0,w,h,g.RGBA,float?g.FLOAT:g.UNSIGNED_BYTE,buf);
  g.bindFramebuffer(g.READ_FRAMEBUFFER,prev);g.deleteFramebuffer(fb);
  for(let i=0;i<buf.length&&out.length<16384;i+=4)if(buf[i+3]*k>.5)
   push(...[0,1,2].map(j=>body.lo[j]+buf[i+j]*k*(body.hi[j]-body.lo[j])));
 }
 return out.length?out:null;
}
function sample(g,s){
 // Projected silhouette, sampled BEFORE post effects. Depth is seeded, not inferred.
 const w=80,h=60,src=g.getParameter(g.READ_FRAMEBUFFER_BINDING),dst=g.getParameter(g.DRAW_FRAMEBUFFER_BINDING);
 const fb=g.createFramebuffer(),r=g.createRenderbuffer(),a=new Uint8Array(w*h*4);
 g.bindRenderbuffer(g.RENDERBUFFER,r);g.renderbufferStorage(g.RENDERBUFFER,g.RGBA8,w,h);
 g.bindFramebuffer(g.DRAW_FRAMEBUFFER,fb);g.framebufferRenderbuffer(g.DRAW_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.RENDERBUFFER,r);
 g.blitFramebuffer(0,0,g.drawingBufferWidth,g.drawingBufferHeight,0,0,w,h,g.COLOR_BUFFER_BIT,g.LINEAR);
 g.bindFramebuffer(g.READ_FRAMEBUFFER,fb);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,a);
 g.bindFramebuffer(g.READ_FRAMEBUFFER,src);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,dst);g.deleteRenderbuffer(r);g.deleteFramebuffer(fb);
 const out=[],c=rgb(s.background);
 for(let i=0;i<w*h;i++)if(a[4*i+3]>16&&c.some((v,j)=>Math.abs(a[4*i+j]-255*v)>20)){
  out.push(((i%w+.5)/w-.5)*2*g.drawingBufferWidth/g.drawingBufferHeight,((Math.floor(i/w)+.5)/h-.5)*2,.24*Math.sin(i*2.39),1);
 }
 return out;
}
export async function nativeFrame(data,signal){
 const res=await fetch(endpoint+'/frame',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal});
 if(!res.ok)throw Error(await res.text());
 if(data.pick)return res.json();
 return createImageBitmap(await res.blob());
}
export class UltraPass{
 constructor(renderer){this.renderer=renderer;this.g=renderer.gl;this.id=crypto.randomUUID();this.abort=new AbortController();this.errors=0}
 init(){
  const g=this.g,p=this.p=g.createProgram();
  for(const [type,src] of [[g.VERTEX_SHADER,`#version 300 es
   out vec2 uv;void main(){vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}`],
   [g.FRAGMENT_SHADER,`#version 300 es
   precision highp float;in vec2 uv;uniform sampler2D tex;uniform float amount;uniform vec3 tint;out vec4 outColor;
   void main(){outColor=vec4(texture(tex,uv).rgb*tint,amount);}`]]){
   const shader=g.createShader(type);g.shaderSource(shader,src);g.compileShader(shader);g.attachShader(p,shader);g.deleteShader(shader);
  }
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
  this.tex=g.createTexture();g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.tex);
  for(const param of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,param,g.LINEAR);
  for(const param of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,param,g.CLAMP_TO_EDGE);
 }
 event(msg){window.dispatchEvent(new CustomEvent('prisma-ultra-frame',{detail:{msg,pass:this}}))}
 data(s,t,offline){
  const g=this.g,d=parameters(s,t),k=offline?1:Math.min(1,1120/g.drawingBufferWidth,720/g.drawingBufferHeight);
  Object.assign(d,{session:this.id+(offline?'-export':''),w:Math.round(g.drawingBufferWidth*k),h:Math.round(g.drawingBufferHeight*k),offline});
  if(d.pad&&!offline){
   const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
   if(pad){
    const axes=pad.axes.map(x=>Math.abs(x)<.14?0:x),view=this.padView??={yaw:0,pitch:0,x:0,dist:0};
    const now=performance.now(),dt=Math.min(.09,(now-(this.padTime||now))/1000);this.padTime=now;
    view.yaw+=(axes[2]||0)*dt*70;view.pitch+=(axes[3]||0)*dt*70;view.x+=(axes[0]||0)*dt;view.dist+=(axes[1]||0)*dt;
    if(pad.buttons[0]?.pressed)this.padView=null;
    for(const k of Object.keys(view))d[k]+=view[k];
   }
  }
  if(d.bind>0){const anchors=samples3d(g,this.renderer.ultraBody,s)||sample(g,s);if(anchors.length)d.anchors=anchors;else d.bind=0}
  if(!offline)d.samples=1;
  return d;
 }
 async request(d){
  if(d.backend==='webgpu'){
   if(!this.gpu){const {Colony}=await import('./ultra-webgpu.js?v=4b73ff7e7dbb');this.gpu=new Colony()}
   return this.gpu.render(d);
  }
  return nativeFrame(d,this.abort.signal);
 }
 async exact(s,t){
  const d=this.data(s,t,true);
  try{const img=await this.request(d);this.offline={img,d}}
  catch(e){throw Error('Fotogramma Fluoddity non disponibile. '+e.message)}
 }
 draw(s,t){
  if(this.offline){const {img,d}=this.offline;this.offline=null;this.paint(img,d);img.close();return}
  if(!this.pending&&performance.now()>=(this.retry||0)){
   const d=this.data(s,t,false);
   const key=JSON.stringify(d);
   if(this.key!==key){
    this.pending=true;this.key=key;
    this.request(d).then(img=>{
     if(this.abort.signal.aborted){img.close();return}
     this.img?.close();this.img=img;this.frame=d;this.errors=0;
     this.renderer.canvas.dataset.ultraTick=String(d.tick);
     this.event((d.backend==='rtx'?'Legion':'WebGPU')+' · '+d.w+' × '+d.h+' · passo '+d.tick);
    }).catch(e=>{this.key=null;this.retry=performance.now()+3000;this.event(e instanceof TypeError?'Avvia Prisma RTX sul Legion e consenti la connessione locale.':e.message)}).finally(()=>{this.pending=false});
   }
  }
  if(this.img&&this.frame.seed===s.ultra.seed&&this.frame.backend===s.ultra.backend&&this.frame.name===s.ultra.name)this.paint(this.img,this.frame);
 }
 paint(img,d){
  const g=this.g;if(!this.p)this.init();
  g.viewport(0,0,g.drawingBufferWidth,g.drawingBufferHeight);g.disable(g.DEPTH_TEST);g.disable(g.SCISSOR_TEST);g.disable(g.CULL_FACE);
  g.bindVertexArray(null);g.useProgram(this.p);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.tex);
  if(this.sent!==img){g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);this.sent=img}
  g.uniform3fv(g.getUniformLocation(this.p,'tint'),d.tint.map(x=>1+d.palette*(x-.85)));
  g.uniform1f(g.getUniformLocation(this.p,'amount'),d.mix);
  g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFuncSeparate(g.SRC_ALPHA,d.add?g.ONE:g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);
  g.drawArrays(g.TRIANGLES,0,3);g.disable(g.BLEND);g.bindTexture(g.TEXTURE_2D,null);
 }
 dispose(){this.abort.abort();this.gpu?.dispose();this.img?.close();this.offline?.img.close();if(this.p){this.g.deleteProgram(this.p);this.g.deleteTexture(this.tex)}}
}
