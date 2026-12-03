// Optical density comes from the actual microflowers. Four channels record
// their birth times, so petals still to come do not shade the first buds.
const width=40,height=48,depth=40;
export function flowerDensity(organs,forks,visibleOrder=0){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<organs.length;i+=16){
  if(organs[i+12]<.5||organs[i+12]>=1.5||(forks&&forks[i/4+3]>visibleOrder))continue;
  for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],organs[i+k]);hi[k]=Math.max(hi[k],organs[i+k]);}
 }
 const dimensions=[width,height,depth];
 if(!Number.isFinite(lo[0])){lo.fill(0);hi.fill(1);}
 const cell=lo.map((v,k)=>Math.max(.005,(hi[k]-v)/(dimensions[k]-4)));
 const first=lo.map((v,k)=>v-1.5*cell[k]);
 const volume=cell[0]*cell[1]*cell[2],density=new Float32Array(width*height*depth*4);
 for(let i=0;i<organs.length;i+=16){
  if(organs[i+12]<.5||organs[i+12]>=1.5||(forks&&forks[i/4+3]>visibleOrder))continue;
  const x=(organs[i]-first[0])/cell[0],y=(organs[i+1]-first[1])/cell[1],z=(organs[i+2]-first[2])/cell[2];
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
  const cohort=Math.max(0,Math.min(3,Math.floor((organs[i+3]-.30)*5.5)));
  const area=organs[i+8]*organs[i+8]*(organs[i+12]>1.2?.22:.95)/volume;
  for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
   const w=(1-Math.abs(x-ix-dx))*(1-Math.abs(y-iy-dy))*(1-Math.abs(z-iz-dz));
   density[4*(ix+dx+width*(iy+dy+height*(iz+dz)))+cohort]+=area*w;
  }
 }
 const pixels=new Uint8Array(density.length);
 for(let i=0;i<density.length;i++)pixels[i]=Math.round(255*density[i]/(16+density[i]));
 return {pixels,dimensions,origin:first.map((v,k)=>v-.5*cell[k]),inverseSize:cell.map((v,k)=>1/(v*dimensions[k]))};
}

// Two trilinear samples give all six axial optical depths. These columns
// approximate light transport on small repeated shoots in live preview.
export function flowerColumns(field){
 const {pixels,dimensions,inverseSize}=field,[w,h,d]=dimensions;
 const result=new Uint8Array(w*2*h*4*d*4);
 const values=new Float32Array(w*h*d),strides=[1,w,w*h];
 const step=dimensions.map((n,k)=>1/(inverseSize[k]*n));
 for(let cohort=0;cohort<4;cohort++){
  for(let i=0;i<values.length;i++){
   const encoded=pixels[4*i+cohort];values[i]+=16*encoded/Math.max(1,255-encoded);
  }
  for(let axis=0;axis<3;axis++){
   const a=(axis+1)%3,b=(axis+2)%3;
   for(let j=0;j<dimensions[a];j++)for(let k=0;k<dimensions[b];k++){
    const first=j*strides[a]+k*strides[b],last=dimensions[axis]-1;
    for(let side=0;side<2;side++){
     let sum=0;
     for(let q=0;q<=last;q++){
      const index=first+(side?last-q:q)*strides[axis],slice=values[index]*step[axis];
      const x=index%w,y=Math.floor(index/w)%h,z=Math.floor(index/(w*h));
      const dest=4*(x+side*w+2*w*(y+cohort*h+4*h*z))+axis;
      const tau=sum+.5*slice;
      result[dest]=Math.round(255*tau/(2+tau));sum+=slice;
     }
    }
   }
  }
 }
 return {pixels:result,dimensions:[2*w,4*h,d]};
}

export const flowerDensityGLSL=`
uniform highp sampler3D uFlowerVolume;
uniform highp sampler3D uFlowerColumns;
uniform bool uFastBloom;
uniform vec3 uFlowerOrigin,uFlowerInvSize;
void sampleColumns(vec3 p,float age,out vec3 towardNegative,out vec3 towardPositive){
 vec3 uv=clamp((p-uFlowerOrigin)*uFlowerInvSize,vec3(.0125),vec3(.9875));
 float level=clamp((age-.40)/.175,0.,3.);
 vec3 at=vec3(uv.x*.5,(uv.y+floor(level))*.25,uv.z);
 vec3 dy=vec3(0.,floor(level)<3.?.25:0.,0.),dx=vec3(.5,0.,0.);
 vec3 lo=textureLod(uFlowerColumns,at,0.).rgb,hi=textureLod(uFlowerColumns,at+dx,0.).rgb;
 if(fract(level)>.001){
  lo=mix(lo,textureLod(uFlowerColumns,at+dy,0.).rgb,fract(level));
  hi=mix(hi,textureLod(uFlowerColumns,at+dy+dx,0.).rgb,fract(level));
 }
 float sprout=smoothstep(.26,.40,age);
 towardNegative=2.*sprout*lo/max(vec3(.004),1.-lo);
 towardPositive=2.*sprout*hi/max(vec3(.004),1.-hi);
}
float axialDepth(vec3 ray,vec3 lo,vec3 hi){
 // Oblique rays leave the head through its shorter lateral chord.
 vec3 axes=ray*ray;
 return dot(axes,mix(lo,hi,step(vec3(0),ray)))*mix(.68,1.,dot(axes,axes));
}
float bloomPath(vec3 p,vec3 ray,vec4 cohort){
 vec3 uv=(p-uFlowerOrigin)*uFlowerInvSize,stepUV=ray*uFlowerInvSize;
 float path=0.,t=.018,ds=.039;
 for(int i=0;i<7;i++){
  vec4 v=textureLod(uFlowerVolume,uv+t*stepUV,max(0.,float(i)*.27-.32));
  path+=ds*dot(16.*v/max(vec4(.006),1.-v),cohort);
  t+=ds;ds*=1.53;
 }
 return path;
}`;

// Intersect the ray with thin, cupped petals, the basal calyx and anthers.
// All intersections are measured in the flower's own pedicel coordinates.
export const corollaGLSL=`
float bloomHash(float x){return fract(sin(x*71.37+3.1)*5291.171);}
struct BloomHit {float nearest; vec3 normal; vec2 material; float coverage;};
void petalHit(vec3 p,vec3 ray,vec3 center,mat3 axes,vec3 radii,vec2 material,float pixel,float point,
 inout BloomHit hit){
 vec3 q=transpose(axes)*(p-center)/radii,d=transpose(axes)*ray/radii;
 float dd=dot(d,d),mid=-dot(q,d)/dd;
 vec3 closest=q+mid*d;
 float dist2=dot(closest,closest);
 float aa=clamp(pixel/max(.08,min(radii.x,radii.y)),.015,.63);
 float a=1.-smoothstep(1.-aa,1.+aa,dist2);
 if(a<=.001)return;
 float span=sqrt(max(0.,1.-dist2)/dd),t=mid+span;
 vec3 gradient=q+t*d;
 // Two planes cut the distal lobe into a lanceolate tip. Clip the ray
 // interval as well as the outline so the taper survives side views.
 if(point>0.){
  float lo=mid-span;
  for(int flank=0;flank<2;flank++){
   vec3 plane=vec3(flank==0?-1.:1.,1.,0.);
   float limit=mix(1.42,1.,point),slope=dot(plane,d),room=limit-dot(plane,q);
   if(abs(slope)<.00001){a*=smoothstep(-aa,aa,room);continue;}
   float cut=room/slope;
   if(slope<0.)lo=max(lo,cut);
   else if(cut<t){t=cut;gradient=plane;}
  }
  if(lo>mid-span||t<mid+span)a*=smoothstep(-aa,aa,(t-lo)*sqrt(dd));
  if(a<=.001)return;
 }
 hit.coverage=max(hit.coverage,a);
 if(t>hit.nearest){
  hit.nearest=t;hit.normal=normalize(axes*(gradient/radii));hit.material=material;
 }
}
void corolla(vec3 p,vec3 ray,float shapeSeed,float openness,float bend,float pixel,
 out BloomHit core,out BloomHit petals,out vec2 transmittance){
 core=BloomHit(-40.,vec3(0,0,1),vec2(0),0.);petals=core;
 transmittance=vec2(1.);
 float type=bloomHash(shapeSeed+6.),turn=6.2831853*shapeSeed;
 int count=uPetalShape.x>0.?int(uPetalShape.x):(type<.18?4:type>.81?6:5);
 float cup=mix(.37,1.16,openness)*(.67+.41*type);
 petalHit(p,ray,vec3(0,0,.11),mat3(1),vec3(.23,.20,.24),vec2(0),pixel,0.,core);
 if(openness>.52){
  for(int j=0;j<3;j++){
   float angle=turn+float(j)*2.39996;vec3 anther=vec3(.12*cos(angle),.12*sin(angle),.34+.055*float(j));
   petalHit(p,ray,anther,mat3(1),vec3(.051,.055,.067),vec2(2.,0.),pixel,0.,core);
  }
 }
 if(uPetalOpacity==0.)return;
 for(int j=0;j<count;j++){
  float id=float(j)+shapeSeed*19.,f=bloomHash(id+1.),g=bloomHash(id+3.);
  float theta=turn+6.2831853*(float(j)+.22*(f-.5))/float(count);
  vec3 radial=vec3(cos(theta),sin(theta),0),side=vec3(-radial.y,radial.x,0);
  vec2 naturalSize=mix(vec2(f,g),vec2(.5),max(0.,-uPetalVariation.x));
  vec2 naturalFold=mix(vec2(f,g),vec2(.5),max(0.,-uPetalVariation.y));
  float fold=0.,size=0.;
  if(uPetalVariation.y>0.)fold=uPetalVariation.y*(2.*bloomHash(id+23.4)-1.);
  if(uPetalVariation.x>0.)size=uPetalVariation.x*(2.*bloomHash(id+17.6)-1.);
  float angle=clamp(cup*(.71+.62*naturalFold.y)-.70*bend+.68*fold,.05,2.4);vec3 pole=vec3(0,0,1);
  vec3 along=sin(angle)*radial+cos(angle)*pole;
  vec3 crosswise=normalize(side+(.14*(naturalFold.x-.5)+.78*fold)*pole);
  vec3 face=normalize(cross(along,crosswise));crosswise=cross(face,along);
  float len=(.43+.20*naturalSize.x)*(.47+.53*openness)*(1.+.65*size);
  float wide=mix(.16,.33,naturalSize.y)*(.60+.40*openness)*uPetalShape.y*(1.+.38*size);
  vec3 petalBase=.10*pole+.10*radial,center=petalBase+along*(len*.72);
  BloomHit lobe=petals;
  if(uPetalOpacity<1.)lobe=BloomHit(-40.,vec3(0,0,1),vec2(0),0.);
  petalHit(p,ray,center,mat3(crosswise,along,face),vec3(wide,len,.045+.04*naturalSize.y),vec2(1.+.18*f,id),pixel,0.,lobe);
  // The distal section folds outward, giving a real lip in side view.
  float curl=angle+.32+.26*naturalFold.x-bend*1.15+1.34*fold;
  vec3 lip=sin(curl)*radial+cos(curl)*pole;
  vec3 lipSide=normalize(side+.75*fold*cross(lip,side)),lipFace=normalize(cross(lip,lipSide));
  float tip=uPetalShape.z;
  petalHit(p,ray,center+along*(len*.56)+lip*(len*.27),mat3(lipSide,lip,lipFace),
   vec3(wide*(.80-.60*tip),len*(.47+.16*tip),.041),vec2(1.22+.12*g,id),pixel,max(0.,tip),lobe);
  if(uPetalOpacity<1.){
   // Each petal absorbs once through both of its folded sections. Keep
   // separate paths through the entire flower and up to its opaque centre.
   float transmission=1.-uPetalOpacity*lobe.coverage;
   transmittance.x*=transmission;
   if(lobe.nearest>core.nearest)transmittance.y*=transmission;
   if(lobe.nearest>petals.nearest)petals=lobe;
  }else petals=lobe;
 }
}`;
