// Two periodic species and a damped shallow wave field. Density is transported
// with positive bilinear weights. No births, clipping or global rescaling.
export function evolveField(seed,competition,n=48,steps=64){
 const m=n*n,frames=new Float32Array(m*steps*4);
 const zeros=()=>new Float32Array(m);
 const mass=[zeros(),zeros()],destination=[zeros(),zeros()],affinity=[zeros(),zeros()];
 let height=zeros(),last=zeros(),next=zeros();
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const idx=(x,y)=>(x+n)%n+((y+n)%n)*n;
 const neighbors=Array.from({length:m},(_,i)=>{
  const x=i%n,y=i/n|0;
  return [idx(x-1,y),idx(x+1,y),idx(x,y-1),idx(x,y+1),idx(x-2,y),idx(x+2,y),idx(x,y-2),idx(x,y+2),idx(x-1,y-1),idx(x+1,y-1),idx(x-1,y+1),idx(x+1,y+1)];
 });
 for(const layer of mass)for(let k=0;k<16;k++){
  const cx=random()*n|0,cy=random()*n|0;
  for(let x=-5;x<=5;x++)for(let y=-5;y<=5;y++)
   layer[idx(cx+x,cy+y)]+=(.34+.3*random())*Math.exp(-(x*x+y*y)/8);
 }
 for(let frame=0;frame<steps;frame++){
  for(let i=0;i<m;i++){
   const nb=neighbors[i],j=4*(m*frame+i);
   frames[j]=mass[0][i];frames[j+1]=mass[1][i];frames[j+2]=height[i];
   frames[j+3]=height[nb[1]]-height[nb[0]];
   const lap=height[nb[0]]+height[nb[1]]+height[nb[2]]+height[nb[3]]-4*height[i];
   next[i]=height[i]+.948*(height[i]-last[i])+.18*lap+.025*(mass[0][i]-mass[1][i])-.021*height[i];
   for(let c=0;c<2;c++){
    const layer=mass[c];let sum=0;
    for(let k=4;k<12;k++)sum+=layer[nb[k]];
    const gap=(sum/8-(c?.245:.30))/.152;
    affinity[c][i]=2*Math.exp(-.5*gap*gap)-1-competition*mass[1-c][i]*1.7+.12*height[i];
   }
  }
  for(let c=0;c<2;c++){
   const dst=destination[c],a=affinity[c];dst.fill(0);
   for(let i=0;i<m;i++){
    const nb=neighbors[i],v=mass[c][i],pressure=Math.min(1,(mass[0][i]+mass[1][i])**2);
    const velocity=(l,r)=>.56*Math.tanh((1-pressure)*(a[r]-a[l])+pressure*(mass[0][l]+mass[1][l]-mass[0][r]-mass[1][r]));
    const x=i%n+velocity(nb[0],nb[1]),y=(i/n|0)+velocity(nb[2],nb[3]);
    const xx=Math.floor(x),yy=Math.floor(y),u=x-xx,t=y-yy;
    dst[idx(xx,yy)]+=v*(1-u)*(1-t);dst[idx(xx+1,yy)]+=v*u*(1-t);
    dst[idx(xx,yy+1)]+=v*(1-u)*t;dst[idx(xx+1,yy+1)]+=v*u*t;
   }
   destination[c]=mass[c];mass[c]=dst;
  }
  [last,height,next]=[height,next,last];
 }
 return {frames,n,steps};
}

// Integrate the same pressure and wave gradients that move the colony.
// Spatial buckets constrain pairs, including neighbours across cell edges.
// The atlas stores both end positions for interpolation on the GPU.
export function swarmFrames(vertices,count,field){
 const {frames,n,steps}=field;
 const atlas=new Float32Array(count*steps*4),pos=new Float32Array(3*count),vel=new Float32Array(3*count);
 const head=new Int32Array(48**3),next=new Int32Array(count);
 for(let i=0;i<count;i++)pos.set(vertices.slice(vertices.length-8*(count-i),vertices.length-8*(count-i)+3),i*3);
 const cell=x=>Math.max(1,Math.min(46,Math.floor(x*25)+24));
 for(let step=0;step<steps;step++){
  head.fill(-1);
  for(let i=0;i<count;i++){
   const j=i*3,x=pos[j],y=pos[j+1]-.5,z=pos[j+2];
   const k=cell(x)+48*cell(y)+2304*cell(z);
   for(let p=-2304;p<=2304;p+=2304)for(let q=-48;q<=48;q+=48)for(let e=k+p+q-1;e<=k+p+q+1;e++){
    for(let b=head[e];b>=0;b=next[b]){
     const a=b*3,dx=x-pos[a],dy=y+.5-pos[a+1],dz=z-pos[a+2],d2=dx*dx+dy*dy+dz*dz;
     if(d2>=.0009||d2<1e-12)continue;
     const f=.17*(.03/Math.sqrt(d2)-1);
     vel[j]+=dx*f;vel[j+1]+=dy*f;vel[j+2]+=dz*f;
     vel[a]-=dx*f;vel[a+1]-=dy*f;vel[a+2]-=dz*f;
    }
   }
   next[i]=head[k];head[k]=i;
   const u=Math.floor((x+.5)*n),v=Math.floor((z+.5)*n);
   function at(a,b){const h=4*(step*n*n+((v+b+3*n)%n)*n+(u+a+3*n)%n);return frames[h]-frames[h+1]+.5*frames[h+2]}
   const over=Math.max(0,Math.sqrt(x*x+y*y+z*z)-.46)*.08;
   vel[j]+=.004*(at(1,0)-at(-1,0))-.003*z-x*over;
   vel[j+1]+=.0017*at(0,0)-y*over;
   vel[j+2]+=.004*(at(0,1)-at(0,-1))+.003*x-z*over;
  }
  for(let i=0;i<count;i++)for(let d=0;d<3;d++){
   const j=i*3+d;vel[j]*=.85;
   atlas[4*(step*count+i)+d]=pos[j]+=vel[j];
  }
 }
 return atlas;
}
