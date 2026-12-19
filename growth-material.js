// Gray–Scott finite differences adapted from dueyama/gray-scott-3d (MIT).
// Copyright (c) 2026 Daishin Ueyama. License: vendor/gray-scott/LICENSE.
// Prisma: periodic object-space material volume, seeded domains, cached worker
// baking and packed gradients. The same periodic volume drives material and shape.
export const GROWTH_DEFAULTS={growthAmount:0,growthVeins:0,growthScale:1.1,growthDepth:.55,growthExtrusion:0,growthOpening:0,growthColor:.7,growthContrast:1.4,growthCoverage:.5,growthRoughness:.2,growthWarp:.2,growthFlow:0,growthCycles:1,growthFeed:.028,growthKill:.058,growthDiffusion:1,growthAge:650,growthSeed:42};
export const GROWTH_META={growthVeins:['Rete di bordi',0,1,.01],growthAmount:['Intensità reazione-diffusione',0,1,.01],growthScale:['Densità del disegno',.3,6,.01],growthDepth:['Rilievo apparente (bump)',-1,1,.01],growthColor:['Colorazione del campo',0,1,.01],growthContrast:['Definizione dei bordi',.3,3,.01],growthCoverage:['Estensione',0,1,.01],growthRoughness:['Rugosità delle zone',0,1,.01],growthWarp:['Irregolarità del campo',0,1,.01],growthFlow:['Scorrimento del disegno',0,1,.01],growthCycles:['Cicli del disegno',1,6,1],growthFeed:['Alimentazione (feed)',.015,.065,.0005],growthKill:['Rimozione (kill)',.045,.07,.0005],growthDiffusion:['Diffusione',.7,1.3,.01],growthAge:['Iterazioni della simulazione',100,1200,20],growthSeed:['Seed della simulazione',1,9999,1]};
Object.assign(GROWTH_META,{growthExtrusion:['Estrusione della trama',0,1,.01],growthOpening:['Aperture nella trama',0,1,.01]});
export const GROWTH_GEOMETRY_KEYS=['growthAmount','growthVeins','growthScale','growthExtrusion','growthOpening','growthContrast','growthCoverage','growthWarp','growthFlow','growthCycles','growthFeed','growthKill','growthDiffusion','growthAge','growthSeed'];
const growthActive=s=>s.growthAmount>0||!!s.motions?.growthAmount?.enabled;
export const GROWTH_TRACKS=Object.fromEntries(['growthAmount','growthExtrusion','growthOpening'].map(k=>[k,GROWTH_META[k]]));
export const growthGeometryEnabled=s=>growthActive(s)&&['growthExtrusion','growthOpening'].some(k=>s[k]>0||s.motions?.[k]?.enabled);
export const GROWTH_STUDIES=[{name:'Venature',values:{growthAmount:1,growthFeed:.028,growthKill:.056,growthAge:800,growthDiffusion:1,growthDepth:.9,growthScale:2.6,growthVeins:.9,growthCoverage:.6,growthContrast:1.4,growthColor:1,growthRoughness:.35,growthWarp:.2,growthSeed:42}},{name:'Cellule',values:{growthAmount:1,growthFeed:.0367,growthKill:.0649,growthAge:1000,growthDiffusion:1,growthDepth:.7,growthScale:2.5,growthVeins:0,growthCoverage:.75,growthContrast:1,growthColor:1,growthRoughness:.15,growthWarp:.15,growthSeed:42}}];

// Self-contained so the same worker can be embedded in an offline wallpaper.
// The volume evolves in one worker. Keep the two 3D fields on the device
// across time steps. Read the final field once for packing and gradients.
// The numerical reference below still handles small grids, the mesh path,
// missing adapters and lost devices, including file:// offline exports.
export async function bakeGrowthGPU(config){
 const n=config.size||64,count=n*n*n;
 if(config.geometry||!globalThis.navigator?.gpu||n!==64||config.age<200)return null;
 const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
 if(!adapter||adapter.info?.isFallbackAdapter||adapter.isFallbackAdapter)return null;
 const device=await adapter.requestDevice();
 try{
  device.pushErrorScope('validation');
  const U=GPUBufferUsage;
  const shader=device.createShaderModule({code:`
   struct Settings{feed:f32, removal:f32, du:f32, dv:f32, dt:f32}
   @group(0) @binding(0) var<uniform> cfg:Settings;
   @group(0) @binding(1) var<storage,read> src:array<vec2f>;
   @group(0) @binding(2) var<storage,read_write> dst:array<vec2f>;
   fn indexOf(q:vec3u)->u32{
    let p=q & vec3u(63u);
    return p.x+64u*(p.y+64u*p.z);
   }
   @compute @workgroup_size(8,8,4)
   fn update(@builtin(global_invocation_id) p:vec3u){
    let x=vec3u(1,0,0);let y=x.zxy;let z=x.yzx;
    let i=indexOf(p);let c=src[i];
    let lap=(src[indexOf(p-x)]+src[indexOf(p+x)])+(src[indexOf(p-y)]+src[indexOf(p+y)])+(src[indexOf(p-z)]+src[indexOf(p+z)])-6.*c;
    let rx=c.x*c.y*c.y;
    let change=vec2f(cfg.du*lap.x-rx+cfg.feed*(1.-c.x),cfg.dv*lap.y+rx-cfg.removal*c.y);
    dst[i]=clamp(c+cfg.dt*change,vec2f(0.),vec2f(1.));
   }`});
  const pipe=await device.createComputePipelineAsync({layout:'auto',compute:{module:shader,entryPoint:'update'}});
  const bytes=count*8,make=(size,usage)=>device.createBuffer({size,usage});
  const fields=[0,1].map(()=>make(bytes,U.STORAGE|U.COPY_SRC|U.COPY_DST));
  const read=make(bytes,U.MAP_READ|U.COPY_DST),settings=make(32,U.UNIFORM|U.COPY_DST);
  const k=config.diffusion;
  device.queue.writeBuffer(settings,0,new Float32Array([config.feed,config.feed+config.kill,.18*k,.09*k,.8/Math.max(1,k)]));
  device.queue.writeBuffer(fields[0],0,bakeGrowth(config,'seed'));
  const groups=[0,1].map(i=>device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[settings,fields[i],fields[1-i]].map((buffer,binding)=>({binding,resource:{buffer}}))}));
  // Do not fill the GPU queue for the entire bake. Leave room for Flow.
  for(let step=0;step<config.age;){
   const enc=device.createCommandEncoder(),pass=enc.beginComputePass();
   pass.setPipeline(pipe);
   const end=Math.min(step+48,config.age);
   for(;step<end;step++){
    pass.setBindGroup(0,groups[step&1]);pass.dispatchWorkgroups(8,8,16);
   }
   pass.end();
   if(step===config.age)enc.copyBufferToBuffer(fields[step&1],0,read,0,bytes);
   device.queue.submit([enc.finish()]);await device.queue.onSubmittedWorkDone();
  }
  if(await device.popErrorScope())throw Error('Gray-Scott GPU');
  await read.mapAsync(GPUMapMode.READ);
  const values=new Float32Array(read.getMappedRange()),b=new Float32Array(count);
  for(let i=0;i<count;i++){
   const v=values[2*i+1];if(!(v>=0&&v<=1))throw Error('Concentrazione non valida');
   b[i]=v;
  }
  read.unmap();
  return {...bakeGrowth(config,b),backend:'webgpu'};
 }finally{device.destroy()}
}
export function bakeGrowth(config,stage){
 const n=config.size||64,n2=n*n,count=n*n2;let a=new Float32Array(count),b=new Float32Array(count),aa=new Float32Array(count),bb=new Float32Array(count),seed=config.seed>>>0;
 const rand=()=>{seed+=0x6D2B79F5;let x=Math.imul(seed^seed>>>15,1|seed);x^=x+Math.imul(x^x>>>7,61|x);return ((x^x>>>14)>>>0)/4294967296;};
 const minus=Int32Array.from({length:n},(_,i)=>(i+n-1)%n),plus=Int32Array.from({length:n},(_,i)=>(i+1)%n);a.fill(1);
 // Numerous irregular nuclei fill the periodic volume, without a pole or seam.
 if(!(stage instanceof Float32Array))for(let j=0;j<140;j++){const cx=rand()*n,cy=rand()*n,cz=rand()*n,r=1.4+rand()*3.1;for(let z=Math.floor(cz-r);z<=cz+r;z++)for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++)if((x-cx)**2+(y-cy)**2+(z-cz)**2<r*r){const i=((z+n)%n)*n2+((y+n)%n)*n+(x+n)%n;a[i]=.45+rand()*.1;b[i]=.22+rand()*.08;}}
 if(stage==='seed'){
  const uv=new Float32Array(count*2);for(let i=0;i<count;i++){uv[i*2]=a[i];uv[i*2+1]=b[i]}return uv;
 }
 if(stage instanceof Float32Array)b=stage;
 const f=config.feed,k=config.kill,du=.18*config.diffusion,dv=.09*config.diffusion,dt=.8/Math.max(1,config.diffusion);
 if(!stage)for(let step=0;step<config.age;step++){
  for(let z=0;z<n;z++){const zz=z*n2,zm=minus[z]*n2,zp=plus[z]*n2;for(let y=0;y<n;y++){const yy=y*n,ym=minus[y]*n,yp=plus[y]*n;for(let x=0;x<n;x++){
   const i=zz+yy+x,u=a[i],v=b[i],rx=u*v*v;
   const lu=a[zz+yy+minus[x]]+a[zz+yy+plus[x]]+a[zz+ym+x]+a[zz+yp+x]+a[zm+yy+x]+a[zp+yy+x]-6*u;
   const lv=b[zz+yy+minus[x]]+b[zz+yy+plus[x]]+b[zz+ym+x]+b[zz+yp+x]+b[zm+yy+x]+b[zp+yy+x]-6*v;
   aa[i]=Math.min(1,Math.max(0,u+dt*(du*lu-rx+f*(1-u))));bb[i]=Math.min(1,Math.max(0,v+dt*(dv*lv+rx-(f+k)*v)));
  }}}
  [a,aa]=[aa,a];[b,bb]=[bb,b];
 }
 // Height and central gradients in one filtered sample. Signed gradients are
 // stored in a half-float GPU volume to preserve smooth shading gradients.
 const data=new Float32Array(count*4);let max=0,sum=0;
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=z*n2+y*n+x,v=b[i],q=i*4;max=Math.max(max,v);sum+=v;
  data[q]=Math.min(1,v*2);
  data[q+1]=Math.min(1,Math.max(0,.5+(b[z*n2+y*n+plus[x]]-b[z*n2+y*n+minus[x]])*2));
  data[q+2]=Math.min(1,Math.max(0,.5+(b[z*n2+plus[y]*n+x]-b[z*n2+minus[y]*n+x])*2));
  data[q+3]=Math.min(1,Math.max(0,.5+(b[plus[z]*n2+y*n+x]-b[minus[z]*n2+y*n+x])*2));
 }
 return {data,size:n,max,mean:sum/count};
}
const growthCache=new Map(),growthContexts=new WeakMap(),growthLocations=new WeakMap();let growthWorkerURL,previewEntry;
// Float rounding in the volume can move a ray across the edge of a
// perforation. Keep the CPU reference for displacement and openings,
// including animated ones, and never share their cache with a colour bake.
function growthConfig(s){return {size:64,geometry:growthGeometryEnabled(s),feed:s.growthFeed??.028,kill:s.growthKill??.058,diffusion:s.growthDiffusion??1,age:Math.round(s.growthAge??650),seed:Math.round(s.growthSeed??42)};}
export function growthNormalOffset(s){
 const base=.00016*s.scale,influence=Math.max(0,Math.min(1,(s.growthAmount||0)*Math.max(s.growthExtrusion||0,s.growthOpening||0)));
 if(!influence)return base;
 const config=growthConfig(s),resolution=growthCache.get(JSON.stringify(config))?.result?.size||config.size;
 // Difference over one eighth of a volume texel, not an output pixel. Tiny
 // subtexel differences amplify the filtered half-float volume's precision.
 // The minimum world axis and the warp Jacobian bound limit smoothing;
 // the hit pass separately clamps this offset to the smallest sheet feature.
 const axes=s.scale*Math.min(s.stretchX??1,s.stretchY??1,Math.max(.06,(s.volume??1)*(s.stretchZ??1)));
 const warpSlope=1+.035*(2*Math.PI+.6*(2*Math.PI)**2)*(s.growthWarp||0);
 const texel=axes/(resolution*.45*(s.growthScale??1.1)*warpSlope);
 return base+Math.max(0,texel/8-base)*influence;
}
function cancelGrowthEntry(e){if(!e||e.result||e.pins)return;clearTimeout(e.timer);e.worker?.terminate();e.worker=null;e.cancelled=true;growthCache.delete(e.key);}
function startGrowthEntry(e){
 if(e.started||e.cancelled)return;e.started=true;clearTimeout(e.timer);const start=performance.now();
 growthWorkerURL??=URL.createObjectURL(new Blob([bakeGrowth.toString(),'\n',bakeGrowthGPU.toString(),
  ';onmessage=async e=>{let r;if(!e.data.cpu)try{r=await bakeGrowthGPU(e.data.config)}catch{}r??=bakeGrowth(e.data.config);postMessage(r,[r.data.buffer]);};'
 ],{type:'text/javascript'}));
 const launch=cpu=>{
  const worker=new Worker(growthWorkerURL);e.worker=worker;
  const timer=cpu?null:setTimeout(()=>{if(e.worker===worker&&!e.cancelled){worker.terminate();launch(true)}},4000);
  worker.onmessage=event=>{
   clearTimeout(timer);if(e.worker!==worker||e.cancelled)return;
   e.result=event.data;e.ms=performance.now()-start;worker.terminate();e.worker=null;
   for(const [k,v]of growthCache)if(growthCache.size>6&&v.result&&!v.pins&&k!==e.key)growthCache.delete(k);
  };
  worker.onerror=event=>{
   clearTimeout(timer);if(e.worker!==worker||e.cancelled)return;
   worker.terminate();e.worker=null;if(!cpu){event.preventDefault();launch(true);return}
   e.error=Error(event.message||'Impossibile calcolare la crescita organica.');
  };worker.postMessage({config:e.config,cpu});
 };launch(e.config.geometry||e.config.age<200||!globalThis.navigator?.gpu);
}
function growthEntry(s,pinned=false){
 const config=growthConfig(s),key=JSON.stringify(config);let e=growthCache.get(key);
 if(!pinned&&previewEntry?.key!==key){cancelGrowthEntry(previewEntry);previewEntry=null;}
 if(!e){e={key,config,pins:0};growthCache.set(key,e);e.timer=setTimeout(()=>startGrowthEntry(e),120);}
 if(!pinned)previewEntry=e;
 if(e.error)throw e.error;return e;
}
export function prepareGrowth(s){if(!growthActive(s)){cancelGrowthEntry(previewEntry);previewEntry=null;return true;}return !!growthEntry(s).result;}
export function growthDiagnostics(){return {gpu:[...growthCache.values()].filter(e=>e.result?.backend==="webgpu").length,cached:growthCache.size,running:[...growthCache.values()].filter(e=>e.worker).length,pending:[...growthCache.values()].filter(e=>!e.started).length,completed:[...growthCache.values()].filter(e=>e.result).length};}
export async function prepareGrowthAsync(s,options={}){if(!growthActive(s))return true;const e=growthEntry(s,true);e.pins++;startGrowthEntry(e);try{while(!e.result){if(options.cancelled?.())return false;if(e.error)throw e.error;await new Promise(r=>setTimeout(r,16));}return true;}finally{e.pins--;if(!e.pins&&!e.result&&options.cancelled?.())cancelGrowthEntry(e);}}
function growthShell(s){
 const supported=(s.baseForm||0)===0||s.baseForm===2;
 const independent=Math.max(0,...['loopAmount','cellMorph','fractalAmount','petalAmount','stemAmount','structFan'].map(k=>s[k]||0));
 // Coordinates already include twist, bending, taper and the structure warp.
 // Radial projection is only approximate for displacement waves/lobes and
 // mixed polyhedron rounding, so those reduce it continuously to zero.
 const displacement=8*(s.deform||0)+2*(s.waves||0)+8*(s.lobeAmount||0)+(s.baseForm===2?3*(s.roundness||0):0);
 return supported?(s.structShell||0)*(s.growthVeins||0)*Math.max(0,1-displacement)*Math.max(0,1-independent*8):0;
}
function growthSurfacePosition(s,p){
 const amount=growthShell(s);if(!amount)return p;
 const cube=s.baseForm===2,exponent=2+(s.roundness||0)*6,r=cube?Math.max(...p.map(Math.abs)):p.reduce((sum,v)=>sum+Math.abs(v)**exponent,0)**(1/exponent),surface=(cube?1/Math.sqrt(3):1)-(s.structThickness??.09)*.5;
 return p.map(v=>v*(1-amount+amount*surface/Math.max(.0001,r)));
}
export function growthFieldAt(s,d,p){
 if(!growthGeometryEnabled(s)||d>.24)return d;
 const field=growthCache.get(JSON.stringify(growthConfig(s)))?.result;
 if(!field)return d;
 const n=field.size,phase=(s._growthPhase||0)*Math.round(s.growthCycles||1),flow=(s.growthFlow||0)*.12;
 const shift=[Math.cos(phase)-1,Math.sin(phase),Math.sin(phase*2)*.25];
 const q=growthSurfacePosition(s,p).map((v,i)=>v*(s.growthScale??1.1)*.45+.5+shift[i]*flow);
 const at=q.map((v,i)=>(v+Math.sin(q[(i+1)%3]*Math.PI*2+Math.sin(q[(i+2)%3]*Math.PI*2)*.6)*(s.growthWarp??.2)*.035)*n-.5);
 const low=at.map(Math.floor),f=at.map((v,i)=>v-low[i]);let value=0;
 for(let z=0;z<2;z++)for(let y=0;y<2;y++)for(let x=0;x<2;x++){
  const index=[x,y,z].map((v,i)=>((low[i]+v)%n+n)%n);
  value+=field.data[(index[2]*n*n+index[1]*n+index[0])*4]*(x?f[0]:1-f[0])*(y?f[1]:1-f[1])*(z?f[2]:1-f[2]);
 }
 const limit=.65*(1-(s.growthCoverage??.5)),raw=Math.max(0,Math.min(1,(value-limit)/(1-limit)));
 const t=raw**(s.growthContrast??1.4),solid=t*t*(3-2*t),border=4*solid*(1-solid);
 // A concentrated isovalue ridge produces actual fine veins, rather than a
 // broad band covering most of each chemical transition. Zero veins is exact.
 const height=solid+(border**4-solid)*(s.growthVeins||0);
 const raised=d-(s.growthExtrusion||0)*s.growthAmount*.21*height,open=(s.growthOpening||0)*s.growthAmount;
 // Higher spatial density changes the field gradient, not the shape bounds.
 // Reduce distance steps above the previous density range to keep narrow
 // channels visible. Multiplication preserves the exact zero isosurface.
 return Math.max(raised,(.32+.50*open-height)*.17-(1-open)*(.44+Math.max(0,-raised)))*(1-.38*Math.max(open,(s.growthExtrusion||0)*s.growthAmount))/(Math.max(1,(s.growthScale??1.1)/3)*(1+(s.growthVeins||0)*.5));
}
export function bindGrowth(gl,program,s,phase=0,unit=7){
 let c=growthContexts.get(gl);if(!c){c={texture:gl.createTexture()};growthContexts.set(gl,c);gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_3D,c.texture);for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,p,gl.LINEAR);for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,p,gl.REPEAT);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA16F,1,1,1,0,gl.RGBA,gl.FLOAT,new Float32Array([0,.5,.5,.5]));}
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_3D,c.texture);let e=s.growthAmount>0?growthEntry(s):null;if(e?.result&&c.key!==e.key){const r=e.result;gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA16F,r.size,r.size,r.size,0,gl.RGBA,gl.FLOAT,r.data);c.key=e.key;}
 let u=growthLocations.get(program);if(!u){u=Object.fromEntries(['uGrowthVolume','uGrowthShape','uGrowthLook','uGrowthMotion','uGrowthGeometry','uGrowthShell'].map(n=>[n,gl.getUniformLocation(program,n)]));growthLocations.set(program,u);}
 const active=e?.result?s.growthAmount:0;gl.uniform1i(u.uGrowthVolume,unit);gl.uniform4f(u.uGrowthShape,active,s.growthScale??1.1,s.growthDepth??.55,s.growthContrast??1.4);gl.uniform4f(u.uGrowthLook,s.growthColor??.7,s.growthCoverage??.5,s.growthRoughness??.2,s.growthWarp??.2);gl.uniform4f(u.uGrowthMotion,((phase%(2*Math.PI)+2*Math.PI)%(2*Math.PI))*Math.round(s.growthCycles||1),s.growthFlow||0,e?.result?.size||growthConfig(s).size,s.growthVeins||0);gl.activeTexture(gl.TEXTURE0);
 gl.uniform2f(u.uGrowthGeometry,(s.growthExtrusion||0)*active,(s.growthOpening||0)*active);
 gl.uniform4f(u.uGrowthShell,growthShell(s),s.structThickness??.09,s.baseForm===2?1:0,2+(s.roundness||0)*6);
}
export function disposeGrowth(gl){const c=growthContexts.get(gl);if(c)gl.deleteTexture(c.texture);growthContexts.delete(gl);}
export const GROWTH_GLSL=`
uniform highp sampler3D uGrowthVolume;uniform vec4 uGrowthShape,uGrowthLook,uGrowthMotion;
uniform vec2 uGrowthGeometry;
uniform vec4 uGrowthShell;
float growthShellRadius(vec3 p){
 if(uGrowthShell.z>.5)return max(max(abs(p.x),abs(p.y)),abs(p.z));
 vec3 a=pow(abs(p),vec3(uGrowthShell.w));return pow(a.x+a.y+a.z,1./uGrowthShell.w);
}
vec3 growthSurfacePosition(vec3 p){
 float r=growthShellRadius(p);
 float surface=mix(1.,.57735026919,uGrowthShell.z)-uGrowthShell.y*.5;
 return p*mix(1.,surface/max(.0001,r),uGrowthShell.x);
}
vec3 growthSurfaceGradient(vec3 p,vec3 gradient){
 if(uGrowthShell.x<=0.)return gradient;
 float r;vec3 axis;
 if(uGrowthShell.z>.5){
  vec3 a=abs(p);r=max(max(a.x,a.y),a.z);
  axis=a.x>=a.y&&a.x>=a.z?vec3(sign(p.x),0.,0.):a.y>=a.z?vec3(0.,sign(p.y),0.):vec3(0.,0.,sign(p.z));
 }else{r=growthShellRadius(p);axis=sign(p)*pow(abs(p)/max(.0001,r),vec3(uGrowthShell.w-1.));}
 float surface=mix(1.,.57735026919,uGrowthShell.z)-uGrowthShell.y*.5;
 vec3 projected=surface/max(.0001,r)*(gradient-axis*dot(gradient,p)/max(.0001,r));
 return mix(gradient,projected,uGrowthShell.x);
}
vec4 growthVolume(vec3 q){
 // Cubic B-spline reconstruction: eight linearly filtered volume reads.
 // Smooth derivatives remain smooth under macro magnification.
 vec3 x=q*uGrowthMotion.z-.5,i=floor(x),f=fract(x),one=1.-f;
 vec3 w0=one*one*one/6.,w1=(3.*f*f*f-6.*f*f+4.)/6.;
 vec3 w2=(-3.*f*f*f+3.*f*f+3.*f+1.)/6.,w3=f*f*f/6.;
 vec3 g0=w0+w1,g1=w2+w3,a=(i-1.+w1/g0+.5)/uGrowthMotion.z,b=(i+1.+w3/g1+.5)/uGrowthMotion.z;
 return mix(mix(mix(textureLod(uGrowthVolume,vec3(a.x,a.y,a.z),0.),textureLod(uGrowthVolume,vec3(b.x,a.y,a.z),0.),g1.x),mix(textureLod(uGrowthVolume,vec3(a.x,b.y,a.z),0.),textureLod(uGrowthVolume,vec3(b.x,b.y,a.z),0.),g1.x),g1.y),mix(mix(textureLod(uGrowthVolume,vec3(a.x,a.y,b.z),0.),textureLod(uGrowthVolume,vec3(b.x,a.y,b.z),0.),g1.x),mix(textureLod(uGrowthVolume,vec3(a.x,b.y,b.z),0.),textureLod(uGrowthVolume,vec3(b.x,b.y,b.z),0.),g1.x),g1.y),g1.z);
}
vec3 growthPosition(vec3 p){
 // On a hollow convex surface, extruded vein contours share a common chart
 // through the wall. Sampling unrelated chemical slices would fill the gaps.
 vec3 q=growthSurfacePosition(p)*uGrowthShape.y*.45+vec3(.5);float phase=uGrowthMotion.x;
 q+=vec3(cos(phase)-1.,sin(phase),sin(phase*2.)*.25)*uGrowthMotion.y*.12;
 q+=sin(q.yzx*6.2831853+sin(q.zxy*6.2831853)*.6)*uGrowthLook.w*.035;
 return q;
}
float growthHeight(float value){
 float threshold=.65*(1.-uGrowthLook.y),raw=clamp((value-threshold)/(1.-threshold),0.,1.);
 float t=pow(raw,uGrowthShape.w),height=t*t*(3.-2.*t);
 float border=4.*height*(1.-height);
 return mix(height,border*border*border*border,uGrowthMotion.w);
}
float growthGeometryField(float d,vec3 p){
 if(uGrowthGeometry.x+uGrowthGeometry.y<=0.||d>.24)return d;
 float height=growthHeight(textureLod(uGrowthVolume,growthPosition(p),0.).r);
 float raised=d-uGrowthGeometry.x*.21*height;
 return max(raised,(.32+.50*uGrowthGeometry.y-height)*.17-(1.-uGrowthGeometry.y)*(.44+max(0.,-raised)))*(1.-.38*max(uGrowthGeometry.x,uGrowthGeometry.y))/(max(1.,uGrowthShape.y/3.)*(1.+uGrowthMotion.w*.5));
}
vec4 organicGrowth(vec3 p){
 vec3 q=growthPosition(p);
 vec4 field=growthVolume(q);float threshold=mix(.65,0.,uGrowthLook.y),span=1.-threshold;
 float raw=clamp((field.r-threshold)/span,0.,1.),t=pow(raw,uGrowthShape.w);
 float height=t*t*(3.-2.*t),slope=6.*t*(1.-t)*uGrowthShape.w*pow(max(.0001,raw),uGrowthShape.w-1.)/span;
 if(raw<=0.||raw>=1.)slope=0.;
 vec3 grad=(field.gba-vec3(.5))*.5*uGrowthMotion.z*uGrowthShape.y*.45*slope;
 float border=4.*height*(1.-height);
 grad*=mix(1.,4.*border*border*border*(4.-8.*height),uGrowthMotion.w);
 height=mix(height,border*border*border*border,uGrowthMotion.w);
 return vec4(height,growthSurfaceGradient(p,grad));
}
`;
