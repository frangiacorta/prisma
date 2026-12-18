import {Tree,triTable} from './vendor/growth/geometry.js?v=69a7898a0337';
import {bakeGrowth} from './growth-material.js?v=69a7898a0337';
import {evolveField,swarmFrames} from './growth-field.js?v=69a7898a0337';
export {meshConfig} from './growth-model.js?v=69a7898a0337';
const tau=2*Math.PI;
// Vertex layout: local xyz, organ kind, growth time, secondary coordinate, hue, variation.
export function makeGrowth(cfg,cache={}){
 let seed=cfg.seed>>>0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const v=[],ix=[],dust=[];
 const point=(...args)=>{v.push(...args);return v.length/8-1};
 const quad=(a,b,c,d)=>ix.push(a,b,c,c,b,d);
 if(cfg.tree){
  const tree=new Tree(),b=tree.options.branch,[count,levels,angle]=cfg.tree;
  tree.options.seed=seed%2147483646+1;
  b.levels=Math.round(levels);
  for(let i=0;i<3;i++){b.children[i]=Math.round(count);b.angle[i+1]=angle*(1-.07*i)}
  tree.options.leaves.count=2;tree.generate();
  let max=1;
  for(let i=1;i<tree.branches.verts.length;i+=3)max=Math.max(max,tree.branches.verts[i]);
  for(const g of [tree.branches,tree.leaves]){
   const start=v.length/8,leaf=g===tree.leaves;
   for(let i=0;i<g.verts.length;i+=3){
    const y=g.verts[i+1]/max;
    point(g.verts[i]/max,y,g.verts[i+2]/max,+leaf,Math.min(.99,Math.max(0,y)),g.uvs[i/3*2],leaf?.67:.14,leaf?g.uvs[i/3*2+1]:0);
   }
   for(const i of g.indices)ix.push(start+i);
  }
 }
 seed=cfg.seed>>>0;
 if(cfg.fan){
  const [leaves,layers,repel]=cfg.fan.map((x,i)=>i===2?x:Math.round(x));
  // Differential edge growth. Split the most stretched segments, relax
  // tensile strain, then repel non-neighbouring samples in the curling rim.
  const rows=52;
  for(let layer=0;layer<layers;layer++)for(let leaf=0;leaf<leaves;leaf++){
   const yaw=tau*(leaf+.5*layer)/leaves+.035*rand(),base=rand()*tau;
   const h=(.90+.17*rand())*(1-.13*layer),reach=(.16+.42*(layer+1)/layers);
   let rim=[[-.01,0,-1],[0,0,0],[.01,0,1]],prev=[];
   for(let j=0;j<=rows;j++){
    const t=j/rows,width=.009+(.17+1.24/leaves)*Math.pow(t,.83);
    const rest=width*2*(1+.64*t*t);
    const prior=rim;
    if(j===3||j===9||j===19||j===32){
     rim=[];
     for(let i=0;i<prior.length;i++){
      if(i)rim.push(prior[i].map((x,k)=>(x+prior[i-1][k])*.5));
      rim.push(prior[i]);
     }
    }
    const step=rest/(rim.length-1);
    for(const a of rim){a[0]+=(width*a[2]-a[0])*.25;a[1]+=.0055*t*Math.sin(10*a[2]+base+4*t)}
    for(let k=0;k<5;k++)for(let i=0;i<rim.length;i++)for(let l=i+1;l<rim.length;l++){
     const a=rim[i],b=rim[l],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1e-6;
     if(l!==i+1&&d>step*1.9)continue;
     const f=(l===i+1?.37*(d-step):-.42*repel*Math.max(0,1.9*step-d))/d;
     a[0]+=dx*f;a[1]+=dy*f;b[0]-=dx*f;b[1]-=dy*f;
    }
    const ring=rim.map(([u,z,a])=>{
     const radius=reach*t*t+z+.028*Math.sin(base+4*t)*t;
     const theta=yaw+.41*t+.32*repel*a*t;
     return point(radius*Math.cos(theta)-u*Math.sin(theta),t*h+.057*z,radius*Math.sin(theta)+u*Math.cos(theta),2,t,a,.24+.57*(layer+1)/layers,base);
    });
    if(prev.length)for(let i=1;i<prev.length;i++){
     if(prev.length===ring.length)quad(prev[i-1],prev[i],ring[i-1],ring[i]);
     else ix.push(prev[i-1],prev[i],ring[2*i-1],prev[i-1],ring[2*i-1],ring[2*i-2],prev[i],ring[2*i],ring[2*i-1]);
    }
    prev=ring;
   }
  }
 }
 seed=cfg.seed>>>0;
 if(cfg.on[2]){
  // Sparse cell cage with dense suspended aerosol advected in the same frame.
  const rows=80,cols=36;
  let previous=[];
  const plume=(a,t,r)=>[r*Math.cos(a)+.082*t*Math.sin(t*7),t,r*Math.sin(a)+.11*t*Math.cos(t*9)];
  for(let j=0;j<=rows;j++){
   const row=[];
   for(let i=0;i<cols;i++){
    const t=(j+.23*rand())/(rows+1),a=tau*(i+.24*rand())/cols+t*3;
    const r=(.015+.25*t**1.5)*(.79+.044*rand()+.32*Math.sin(22*t+2*a));
    row.push(point(...plume(a,t,r),3,t,i/cols,.18+.71*t,rand()));
   }
   if(j)for(let i=0;i<cols;i++){const k=(i+1)%cols;quad(previous[i],previous[k],row[i],row[k])}
   previous=row;
  }
  for(let i=0;i<9400;i++){
   const t=rand(),a=tau*rand(),r=(.009+.24*t**1.5)*Math.sqrt(rand())*(.78+.31*Math.sin(t*22+a*2));
   dust.push(point(...plume(a,t,r),4,t,a,.1+.76*t,rand()));
  }
 }
 if(cfg.coral){
  const [iso,feed,kill,diffusion,age,gs]=cfg.coral,n=48;
  const key=JSON.stringify(cfg.coral.slice(1));
  if(cache.coralKey!==key){
   cache.volume=bakeGrowth({size:n,feed,kill,diffusion,age:Math.round(age),seed:gs}).data;
   cache.coralKey=key;
  }
  march(cache.volume.slice(),n,iso,point,ix);
 }
 if(cfg.on[4]||cfg.on[5]){
  const n=112;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const a=tau*i/n,b=Math.PI*j/n,r=.42*Math.sin(b);
   const id=point(r*Math.cos(a),.44-.42*Math.cos(b),r*Math.sin(a),6,j/n,i/n,.36,0);
   if(i&&j)quad(id-n-2,id-n-1,id-1,id);
  }
 }
 seed=cfg.seed>>>0;
 if(cfg.on[6])for(let i=0;i<3800;i++){
  const t=rand(),a=tau*rand(),r=(.12+.43*rand())*Math.sin(Math.PI*t);
  dust.push(point(r*Math.cos(a),t,r*Math.sin(a),7,t,a/tau,rand(),rand()));
 }
 // Area-weighted normals, shared by adjacent triangles.
 const normals=new Float32Array(v.length/8*3);
 for(let i=0;i<ix.length;i+=3){
  const a=8*ix[i],b=8*ix[i+1],c=8*ix[i+2];
  const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],u=v[c]-v[a],w=v[c+1]-v[a+1],t=v[c+2]-v[a+2];
  for(let j=i;j<i+3;j++){const k=3*ix[j];normals[k]+=y*t-z*w;normals[k+1]+=z*u-x*t;normals[k+2]+=x*w-y*u}
 }
 let field=null;
 if(cfg.field!=null){
  const key=cfg.seed+':'+cfg.field;
  if(cache.fieldKey!==key){cache.field=evolveField(cfg.seed,cfg.field);cache.swarm=null;cache.fieldKey=key}
  field={...cache.field,key:key+':'+cfg.on[6],frames:cache.field.frames.slice()};
 }
 if(cfg.on[6])field.swarm=(cache.swarm??=swarmFrames(v,3800,field)).slice();
 return {normals,vertices:new Float32Array(v),indices:new Uint32Array(ix),dust:new Uint32Array(dust),field};
}

// Indexed marching cubes. Clamp the enclosing volume so boundary cells close.
function march(data,n,iso,point,ix){
 const edge=[0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7],memo=new Map();
 const plane=n*n,offsets=[0,1,n+1,n,plane,plane+1,plane+n+1,plane+n];
 const xOf=i=>i%n, yOf=i=>Math.floor(i/n)%n, zOf=i=>Math.floor(i/plane);
 for(let i=0;i<n**3;i++){
  const d=Math.hypot(xOf(i)/(n-1)-.5,yOf(i)/(n-1)-.5,zOf(i)/(n-1)-.5);
  data[i*4]*=Math.min(1,Math.max(0,(.495-d)*15));
 }
 for(let z=0;z<n-1;z++)for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
  const base=x+n*y+plane*z;let mask=0;
  for(let k=0;k<8;k++)if(data[(base+offsets[k])*4]<iso)mask|=1<<k;
  for(let t=mask*16;triTable[t]!==-1;t++){
   const k=2*triTable[t],a=base+offsets[edge[k]],b=base+offsets[edge[k+1]];
   const hash=Math.min(a,b)*n**3+Math.max(a,b);
   let id=memo.get(hash);
   if(id==null){
    const f=(iso-data[a*4])/(data[b*4]-data[a*4]),lerp=fn=>(fn(a)*(1-f)+fn(b)*f)/(n-1);
    const u=lerp(xOf),v=lerp(yOf),w=lerp(zOf);
    id=point(u-.5,v,w-.5,5,v,u,.15+.66*v,w);memo.set(hash,id);
   }
   ix.push(id);
  }
 }
}
