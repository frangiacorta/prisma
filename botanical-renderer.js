import {rng} from './particle-model.js?v=6a555e8c70e6';
import {livingOcclusionGLSL} from './living-composition.js?v=6a555e8c70e6';

const TAU=Math.PI*2;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const offset=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const ageBins=96;
const ageBin=age=>Math.min(ageBins-1,Math.max(0,Math.floor(age*ageBins)));
// Store the four vec4 attributes directly as floats while building a head.
// The bins also allow young plants to skip all the as-yet invisible flowers.
class InstanceBin{
 constructor(){this.length=0;this.data=null;}
 push(x,y,z,birth,endX,endY,endZ,endW,width,tip,threshold,variation,kind,hue,rank,delay){
  const i=this.length;
  if(!this.data||i===this.data.length){
   const next=new Float32Array(i?2*i:128);
   if(i)next.set(this.data);
   this.data=next;
  }
  const a=this.data;
  a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=birth;
  a[i+4]=endX;a[i+5]=endY;a[i+6]=endZ;a[i+7]=endW;
  a[i+8]=width;a[i+9]=tip;a[i+10]=threshold;a[i+11]=variation;
  a[i+12]=kind;a[i+13]=hue;a[i+14]=rank;a[i+15]=delay;
  this.length=i+16;
 }
}
function packByBirth(bins){
 const counts=new Uint32Array(ageBins);let records=0;
 for(let i=0;i<ageBins;i++){records+=bins[i].length/16;counts[i]=records;}
 const data=new Float32Array(records*16);let offset=0;
 for(const bin of bins){
  if(bin.length)data.set(bin.data.subarray(0,bin.length),offset);
  offset+=bin.length;
 }
 return {data,counts};
}

// Positions and arrival times share the same curved polyline. A daughter
// therefore starts exactly at its parent's material position and time.
export function botanicalGraph(seed){
 const random=rng(seed),stems=Array.from({length:ageBins},()=>new InstanceBin()),organs=Array.from({length:ageBins},()=>new InstanceBin());
 // Refining the floral heads must not change the hierarchy of woody branches.
 const floralRandom=rng((seed^0x7d263749)>>>0);
 const bounds=[],fringeSites=[];
 function axis(points,birth,end,radius,tip,threshold,hue){
  const n=points.length-1,identity=random();
  for(let i=0;i<n;i++){
   const t=i/n,s=(i+1)/n;
   const arrival=birth+(end-birth)*t;
   stems[ageBin(arrival)].push(...points[i],arrival,...points[i+1],birth+(end-birth)*s,
    radius+(tip-radius)*t,radius+(tip-radius)*s,threshold,identity,0,hue,0,0);
  }
  return t=>{
   const at=Math.min(n-.000001,Math.max(0,t)*n),i=Math.floor(at);
   return {p:mix(points[i],points[i+1],at-i),time:birth+(end-birth)*t};
  };
 }
 function shoot(base,angle,reach,height,curve,birth,end,radius,threshold,hue,divisions){
  const points=[];
  for(let k=0;k<=divisions;k++){
   const t=k/divisions,a=angle+curve*t;
   const r=reach*t*(1+.26*(1-t));
   points.push(offset(base,r*Math.cos(a),height*(.45*t+.55*t*t),r*Math.sin(a)));
  }
  return axis(points,birth,end,radius,radius*.14,threshold,hue);
 }
 function organ(at,size,threshold,hue,type,density,angle,cluster,panicle){
  const slope=.21+random()*.72,tilt=random()*TAU,vigor=random(),delay=random();
  if(!cluster){
   organs[ageBin(at.time)].push(...at.p,at.time,Math.cos(angle),slope,Math.sin(angle),0,
    size,tilt,threshold,vigor,type,hue,density,delay);
   return;
  }
  // Each fertile pedicel carries an umbel. The short inner forks and long
  // peripheral forks occupy real depth, including the back of the panicle.
  const dx=at.p[0]-cluster[0],dy=at.p[1]-cluster[1],dz=at.p[2]-cluster[2];
  const outward=Math.atan2(dz,dx),radial=Math.hypot(dx,dz);
  const inclination=Math.atan2(dy+.025,radial+.003);
  const ox=Math.cos(outward),oz=Math.sin(outward),uy=Math.sin(inclination),uh=Math.cos(inclination);
  // Thin whole sectors of a head rather than terminating every tuft on a
  // common shell. Long peripheral axes carry progressively fewer flowers.
  const edge=Math.max(0,Math.min(1,(Math.hypot(radial,dy)-.022)/.10));
  const sector=.5+.5*Math.sin(outward*2.7+dy*19+cluster[0]*12+panicle*1.9);
  const airy=edge*(.24+.76*sector);
  const loose=floralRandom()<.09+.56*airy;
  const reach=(.014+.031*floralRandom())*(loose?2.3+3.1*airy:1+.45*airy)+.17*radial;
  const florets=loose?2+Math.floor(floralRandom()*3):5+Math.floor(floralRandom()*5);
  const b=bounds[panicle],startPhase=floralRandom()*TAU,headShade=(floralRandom()-.5)*.11;
  for(let f=0;f<florets;f++){
   const azimuth=startPhase+f*2.399963+(floralRandom()-.5)*.65;
   const elevation=(f+.45*floralRandom())/florets;
   const along=reach*(.14+.88*elevation)*(.75+.43*floralRandom());
   const across=reach*Math.sqrt(1-elevation*elevation)*(.36+.77*floralRandom());
   const tangent=Math.cos(azimuth)*across,normal=Math.sin(azimuth)*across;
   const axial=uh*along-uy*normal;
   const x=at.p[0]+ox*axial-oz*tangent,y=at.p[1]+uy*along+uh*normal,z=at.p[2]+oz*axial+ox*tangent;
   const birth=at.time+.007+.020*(along+across)/(.10+reach);
   const id=floralRandom(),radius=size*(.78+.44*floralRandom())*(loose?.81:1);
   // At normal viewing distance these subpixel capillaries integrate into
   // the head. In macro the fine stems still connect every individual flower.
   const capillary=loose?.00070:.00030;
   stems[ageBin(at.time)].push(...at.p,at.time,x,y,z,birth,capillary,capillary*.43,threshold,id,0,hue,0,0);
   const lobeX=(x-cluster[0])/.152,lobeY=(y-cluster[1])/.166,lobeZ=(z-cluster[2])/.152;
   // Follow the current palette from the oldest basal flowers toward the
   // young apex. Neighbouring heads keep their own smaller colour shifts.
   const height=Math.max(0,Math.min(1,(y-1.12)/1.66));
   const petalHue=Math.max(0,Math.min(1,.68*height+.32*hue+headShade+(floralRandom()-.5)*.077));
   const bloomRank=(density+.19*(floralRandom()-.5)+1)%1;
   organs[ageBin(birth)].push(x,y,z,birth,lobeX,lobeY,lobeZ,panicle+1,radius,tilt+azimuth,
    threshold,id,type,petalHue,bloomRank,Math.min(1,delay*.78+floralRandom()*.22));
   const area=radius*radius;
   b.mass+=area;
   b.sum[0]+=area*x;b.sum[1]+=area*y;b.sum[2]+=area*z;
   b.square[0]+=area*x*x;b.square[1]+=area*y*y;b.square[2]+=area*z*z;
  }
 }
 const trunk=[];
 for(let i=0;i<=24;i++){
  const t=i/24;
  trunk.push([.060*Math.sin(5.1*t)*t,2.77*t,.036*Math.sin(t*7.9)*t]);
 }
 const main=axis(trunk,0,.62,.012,.0013,-1,0);
 const phase=random()*TAU;
 // Upright forks bear sprays at their tips. Fertile and sterile pedicels
 // share an insertion; the latter emerge beyond the flower mass as curls.
 const leaders=13;
 for(let i=0;i<leaders;i++){
  bounds.push({mass:0,sum:[0,0,0],square:[0,0,0]});
  const tier=i/(leaders-1),apical=i===leaders-1;
  const origin=main(apical?.87:.30+.50*Math.pow(tier,1.8)+.045*random());
  const a=phase+i*2.399963+(random()-.5)*1.1;
  const vigour=.53+.47*random(),reach=apical?.055:(.20+.47*(1-tier))*vigour;
  const rise=apical?.28:(.29+.57*random())*(1.-.34*tier);
  const arrival=origin.time+.12+.11*vigour;
  const hue=Math.max(0,Math.min(1,(apical?.97:.04+.88*random())));
  const threshold=i<3?.015+.07*i:((i*5)%leaders)/leaders*.70;
  const branch=shoot(origin.p,a,reach,rise,(random()-.5)*1.6,origin.time,arrival,.0062*vigour,threshold,hue,9);
  organ(branch(.16),.07+.07*vigour,threshold,0,2,random(),a+.5);
  const lobes=i%4===0?3:4+Math.floor(random()*4);
  for(let j=0;j<lobes;j++){
   const v=.37+.61*(j+.65*random())/lobes,b=branch(v);
   const phi=a+j*2.399963+(random()-.5)*1.15;
   const th2=Math.max(threshold,.62*random());
   const hue2=Math.max(0,Math.min(1,hue+.36*(random()-.5)));
   const lush=(.48+.65*random())*(apical?.79:1);
   const twig=shoot(b.p,phi,(.055+.16*random())*lush,.12+.21*random(),(random()-.5)*2,
    b.time,b.time+.085,.0030,th2,hue2,5);
   // Loosely coiled outward sterile ends give each panicle a distinct fringe.
   const neck=twig(.68),curl=[],side=phi+(random()-.5)*1.8,hand=random()<.5?-1:1;
   const hair=.06+.16*random(),arc=.025+.08*random();
   for(let k=0;k<=11;k++){
    const t=k/11,theta=t*4.4*hand,r=hair*t;
    const off=arc*(1-Math.cos(theta))*.55;
    curl.push(offset(neck.p,Math.cos(side)*r-Math.sin(side)*off,
      arc*(Math.sin(theta)+t*.7),Math.sin(side)*r+Math.cos(side)*off));
   }
   const fringe=axis(curl,neck.time,neck.time+.12,.0019,.00045,th2,hue2);
   for(let k=0;k<4;k++)organ(fringe(.68+.1*k),.0025+.003*random(),th2,hue2,1,random(),side);
   const fingers=6+Math.round(8*lush);
   const cluster=twig(.80).p;
   fringeSites.push({twig,phi,th2,hue2,lush});
   for(let k=0;k<fingers;k++){
    const u=.45+.53*(k+.6*random())/fingers,c=twig(u);
    const phi3=phi+k*2.39996+(random()-.5)*.85;
    const r=(.028+.103*random())*lush;
    const th3=Math.max(th2,.10+.68*random());
    const spray=shoot(c.p,phi3,r,(random()-.28)*.14*lush,(random()-.5)*2.1,
     c.time,c.time+.055,.0017,th3,hue2,4);
    const florets=6+Math.round(13*lush);
    for(let n=0;n<florets;n++){
     const along=.10+.89*(n+.65*random())/florets,d=spray(along);
     const turn=phi3+n*2.39996+(random()-.5),radius=(.008+.038*random())*lush;
     const tip=offset(d.p,Math.cos(turn)*radius,(random()-.24)*.049,Math.sin(turn)*radius);
     axis([d.p,tip],d.time,d.time+.018,.00072,.00029,th3,hue2);
     organ({p:tip,time:d.time+.018},.007+.012*random(),th3,
      Math.min(1,Math.max(0,hue2+(random()-.5)*.28)),1,random(),turn,cluster,i);
    }
   }
  }
 }
 // Sparse lanceolate leaves at the lower nodes articulate the bare stem.
 for(let i=0;i<9;i++){
  const at=main(.10+.58*i/9);
  organ(at,.10+random()*.10,-1,0,2,random(),phase+i*2.39996);
 }
 // Some peripheral pedicels carry a single bud beyond the lobes. Grow
 // them after the dense sprays so the underlying seeded specimen is stable.
 for(const {twig,phi,th2,hue2,lush} of fringeSites){
  const fans=2+Math.floor(random()*4);
  for(let j=0;j<fans;j++){
   const at=twig(.46+.50*random()),turn=phi+(random()-.5)*3.1;
   const reach=(.11+.19*random())*lush,rise=(random()-.47)*.33;
   const arm=shoot(at.p,turn,reach,rise,(random()-.5)*1.2,at.time,at.time+.08,.00155,th2,hue2,4);
   const fingers=1+Math.floor(4*random());
   for(let k=0;k<fingers;k++){
    const finger=arm(.51+.47*random()),angle=turn+(random()-.5)*2.;
    const stalk=shoot(finger.p,angle,.024+.077*random(),.012+.085*random(),(random()-.5)*.8,
     finger.time,finger.time+.05,.0010,th2,hue2,3);
    organ(stalk(1),.0055+.0075*random(),th2,Math.min(1,hue2+.09),1,random(),angle);
   }
  }
 }
 const stemsByAge=packByBirth(stems),organsByAge=packByBirth(organs);
 // The optical hull follows petal area. A solitary peripheral flower does
 // not move the apparent centre or cast the shadow of a whole panicle.
 const centers=bounds.flatMap(b=>b.sum.map(v=>v/b.mass));
 const radii=bounds.flatMap(b=>b.square.map((v,k)=>
  Math.max(.018,2.25*Math.sqrt(Math.max(0,v/b.mass-(b.sum[k]/b.mass)**2)))));
 return {stems:stemsByAge.data,organs:organsByAge.data,counts:[stemsByAge.counts,organsByAge.counts],centers,radii};
}

const vertex=common=>`#version 300 es
precision highp float;precision highp int;
${common}
layout(location=0) in vec4 aStart;layout(location=1) in vec4 aEnd;
layout(location=2) in vec4 aShape;layout(location=3) in vec4 aOrgan;
layout(location=4) in vec2 aQuad;
uniform sampler2D uPlantAnchors;
uniform vec4 uPlant,uCrown,uPetals,uBotMotion;
uniform vec3 uPanicleCenter[13],uPanicleRadii[13];
uniform ivec4 uAdjacentHeads[13];
uniform vec3 uHeadOptics[13];
uniform int uShootCount;
out vec3 vPosition,vDye,vViewNormal,vPetalLight;
out vec2 vUV;out float vKind,vAlpha,vTilt,vOpen,vFilter,vDepthWeight;
vec3 rotatePlant(vec3 v){
 if(uBotMotion.w>=0.||uStudioPerspective>.5){v.yz=rot(-uRotation.x)*v.yz;v.xz=rot(uBotMotion.w>=0.?uRotation.y:-uRotation.y)*v.xz;v.xy=rot(-uRotation.z)*v.xy;}
 else {v.xy=rot(uRotation.z)*v.xy;v.yz=rot(uRotation.x)*v.yz;v.xz=rot(uRotation.y)*v.xz;}
 return v;
}
vec4 plantProject(vec3 p){
 vec4 clip=project(p);if(uBotMotion.w>=0.)clip.xy=mix(p.xy*min(uResolution.x,uResolution.y)/uResolution/1.7,clip.xy,uBotMotion.w);
 return clip;
}
vec3 organPigment(float f){
 if(uPaletteCount==1)return uPalette[0];
 float t=1.+clamp(f,0.,1.)*float(max(0,uPaletteCount-2));
 int lo=int(floor(t)),hi=min(uPaletteCount-1,lo+1);
 return mix(uPalette[lo],uPalette[hi],fract(t));
}
// Integral of a parabolic density along the ray through an ellipsoid.
// The tapered density leaves a soft fringe, independent of screen size.
float opticalLength(vec3 at,vec3 direction){
 float ray=dot(at,direction),chord2=1.18-dot(at,at)+ray*ray;
 if(chord2<=0.)return 0.;
 float halfChord=sqrt(chord2),entry=clamp(ray,-halfChord,halfChord);
 return max(0.,(halfChord-entry)*chord2-(halfChord*chord2-entry*entry*entry)/3.);
}
float neighborExtinction(int parent,vec3 p,vec3 ray,float age){
 float depth=0.;
 for(int j=0;j<4;j++){
  int id=uAdjacentHeads[parent][j];
  vec3 radii=uPanicleRadii[id],local=(p-uPanicleCenter[id])/radii;
  vec3 props=uHeadOptics[id];
  float born=smoothstep(props.x-.10,props.x+.15,age-uPetals.z*.22*(1.-props.x));
  float branches=smoothstep(props.y-.24,props.y+.22,uCrown.x);
  depth+=opticalLength(local,normalize(ray/radii))*born*branches*props.z;
 }
 return depth;
}
vec3 plantPoint(vec3 local,vec3 root,mat3 basis,float jitter,float size){
 float height=local.y/2.77;
 local.xz*=.2+1.5*uCrown.y;
 local.x+=height*height*uBotMotion.y*.54;
 local.xz+=uBotMotion.x*height*height*vec2(sin(uBotMotion.z+height*2.4+jitter),.53*cos(uBotMotion.z+height*3.1+jitter));
 return root+basis*(local*size*uFrame.x*uPlant.z*vec3(uForm.xy,uForm.z*uForm.w));
}
void main(){
 vec2 uv=aQuad;vKind=aOrgan.x;vAlpha=1.;vUV=vec2(0);vViewNormal=vec3(0,0,1);vOpen=0.;vTilt=aShape.y;
 vPetalLight=vec3(1);vFilter=0.;float area=1.;
 int id=gl_InstanceID%uShootCount;
 float shoot=float(id),angle=shoot*2.399963,rand=fract(sin(shoot*93.71)*25694.7);
 float strength=smoothstep(aShape.z-.035,aShape.z+.035,uCrown.x);
 if(aShape.z>=0.)strength*=smoothstep(0.,.04,uCrown.x);
 float age=clamp(uPlant.x*(1.+.07*rand)-.07*rand,0.,1.);
 float visible=age-aStart.w;
 if(vKind>1.5)strength*=smoothstep(aOrgan.z-.035,aOrgan.z+.035,uPetals.w)*min(1.,uPetals.w*40.);
 if(vKind>.5&&vKind<1.5){
  strength*=smoothstep(aOrgan.z-.03,aOrgan.z+.03,uPetals.x)*min(1.,uPetals.x*40.);
  visible-=uPetals.z*(.985-aStart.w)*(.30+.50*aOrgan.w);
 }
 if(visible<=0.||strength<.001){gl_Position=vec4(3,3,3,1);return;}
 vec3 center=vec3(uFrame.yz,0.),up=rotatePlant(vec3(0,1,0));
 vec3 base=vec3(.11*cos(angle)*min(1.,shoot),-1.38,.11*sin(angle)*min(1.,shoot));
 vec3 root=center+rotatePlant(base*vec3(uForm.xy,uForm.z*uForm.w))*uFrame.x*uPlant.z;
 vec3 axis=up,rootPigment=uPalette[0];
 if(uPlant.y>0.){
  vec4 hit=texelFetch(uPlantAnchors,ivec2(id*2,0),0);
  if(hit.w>0.){
   rootPigment=mix(rootPigment,texelFetch(uPlantAnchors,ivec2(id*2+1,0),0).rgb,uPlant.y);
   vec3 outward=normalize(hit.xyz-center+up*.001);
   root=mix(root,hit.xyz,uPlant.y);
   axis=normalize(mix(up,normalize(outward+up*.12),uPlant.y)+rotatePlant(vec3(.0001,0,0)));
  }
 }
 vec3 ref=rotatePlant(vec3(0,0,1));if(abs(dot(ref,axis))>.94)ref=rotatePlant(vec3(1,0,0));
 vec3 side=normalize(cross(axis,ref)),front=cross(side,axis);
 float cs=cos(angle),ss=sin(angle);mat3 basis=mat3(side*cs+front*ss,axis,front*cs-side*ss);
 float size=mix(1.,.55+.3*rand,min(1.,shoot)) * mix(1.,.47,uPlant.y);
 vec3 start=plantPoint(aStart.xyz,root,basis,angle,size);
 float physical=size*uFrame.x*uPlant.z;
 vDepthWeight=exp(clamp((start.z-center.z)/max(.25,physical)*2.6,-4.,4.));
 vec3 dye=mix(rootPigment,uPalette[0],smoothstep(0.,2.2,aStart.y));vec4 clip;
 if(vKind<.5){
  float t=uv.x*clamp(visible/max(.00001,aEnd.w-aStart.w),0.,1.);
  vec3 end=plantPoint(aEnd.xyz,root,basis,angle,size);
  vPosition=mix(start,end,t);clip=plantProject(vPosition);
  vec2 direction=(plantProject(end).xy-plantProject(start).xy)*uResolution;
  vec2 normal=normalize(vec2(-direction.y,direction.x)+vec2(1e-8));
  float worldRadius=mix(aShape.x,aShape.y,t)*physical*uPlant.w;
  float px=.5*abs(plantProject(vPosition+vec3(worldRadius,0,0)).x-clip.x)*uResolution.x;
  float coc=.5*particleDefocus(vPosition);
  float halfWidth=sqrt((px+.37)*(px+.37)+coc*coc+.25);clip.xy+=normal*uv.y*halfWidth*2./uResolution;
  vUV=vec2(t,uv.y);vAlpha=strength*clamp(1.34*px/halfWidth,.0,1.);
  vViewNormal=vec3(normal*.7,0.7);
  float tipColor=clamp((aStart.y/2.77-.35)*.64,0.,.45);
  dye=mix(dye,organPigment(aOrgan.y),tipColor)*(.70+.42*aShape.w);
 }else{
  float open=smoothstep(0.,vKind>1.5?.090:.077,visible);
  float radius=aShape.x*physical*(vKind>1.5?1.:uPetals.y)*sqrt(open);
  vec3 axisX,axisY;
  if(vKind>1.5){
   axisY=basis*normalize(aEnd.xyz);axisX=normalize(cross(axisY,front)+vec3(.02,0,0))*.17;
   vPosition=start+(axisY*uv.x+axisX*uv.y)*radius;
  }else{
   vec3 tuft=basis*aEnd.xyz;
   int parent=max(0,int(aEnd.w)-1);
   vec3 head=aEnd.w>.5?(aStart.xyz-uPanicleCenter[parent])/uPanicleRadii[parent]:vec3(0);
   vec3 n=normalize(.52*tuft+.75*basis*head+.21*basis*vec3(cos(aShape.y),aShape.w-.5,sin(aShape.y)));
   // A disc perpendicular to the camera collapses to a line. The calyx
   // keeps a rounded side profile while its petal face turns with the stem.
   vec2 sideView=normalize(vec2(-n.y,n.x)+vec2(.0001));
   vec2 topView=vec2(-sideView.y,sideView.x);
   float profile=mix(.53,1.,abs(n.z));
   vec4 centerClip=plantProject(start);
   float px=max(.00001,.5*uResolution.x*abs(plantProject(start+vec3(radius,0,0)).x-centerClip.x));
   vec2 geometric=px*vec2(1.,profile);
   float coc=.5*particleDefocus(start);
   vec2 footprint=sqrt(geometric*geometric+vec2(.65+coc*coc));
   area=geometric.x*geometric.y/(footprint.x*footprint.y);
   vFilter=1.-area;
   vec2 petalUV=vec2(2.*uv.x-1.,uv.y);
   vPosition=start+radius*vec3(sideView*petalUV.x+topView*petalUV.y*profile,petalUV.y*.42*n.y);
   // Expand only the lens footprint in screen space. Material and shadow
   // sampling keep the true position and projected area of this floret.
   clip=plantProject(vPosition);
   vec2 padding=footprint-geometric;
   clip.xy+=2.*(sideView*petalUV.x*padding.x+topView*petalUV.y*padding.y)/uResolution;
   vViewNormal=normalize(vec3(n.xy,n.z*.72+.36));vOpen=open;
   vec3 bud=mix(uPalette[0],organPigment(1.),.43);
   dye=mix(bud,organPigment(aOrgan.y),smoothstep(.06,.89,open))*(.74+.50*aOrgan.w);
   // The inner corollas receive filtered light through the surrounding
   // spray. Estimate tissue along each studio-light path to its outer hull.
   if(aEnd.w>.5){
    float width=.2+1.5*uCrown.y;
    vec3 scale=max(vec3(.035),abs(vec3(uForm.xy,uForm.z*uForm.w)*vec3(width,1.,width)));
    vec3 viewDir=normalize((transpose(basis)*vec3(0,0,1))/scale);
    float viewPath=.55*opticalLength(aEnd.xyz,viewDir)+1.05*opticalLength(head,normalize(viewDir/uPanicleRadii[parent]));
    float density=uPetals.x*open*mix(.67,1.4,smoothstep(.35,2.4,uPetals.y));
    vDepthWeight*=exp(-min(5.,density*(viewPath+.50*neighborExtinction(parent,aStart.xyz,viewDir,age))));
    vec3 energy=vec3(0.),passed=vec3(0.);
    for(int k=0;k<uLightCount;k++){
     vec3 toLight=uLights[k].xyz-start;
     vec3 lightDir=normalize(toLight);
     vec3 ray=normalize((transpose(basis)*lightDir)/scale);
     float fine=opticalLength(aEnd.xyz,ray);
     vec3 macroRay=normalize(ray/uPanicleRadii[parent]);
     float broad=opticalLength(head,macroRay);
     float path=1.05*fine+1.95*broad+.94*neighborExtinction(parent,aStart.xyz,ray,age);
     vec3 flux=max(0.,uLights[k].w)*uLightColors[k]/(1.+.10*dot(toLight,toLight));
     energy+=flux;passed+=flux*exp(-path*density);
    }
    if(dot(energy,vec3(1))>.001){
     vec3 transmission=passed/max(energy,vec3(.0001));
     float scatter=clamp(.65*uSharedLightResponse.z+.40*uSharedLightResponse.w,0.,1.);
     vPetalLight=vec3(.042)+1.28*transmission+.22*scatter*sqrt(transmission);
    }
   }
  }
  if(vKind>1.5)clip=plantProject(vPosition);vUV=vec2(2.*uv.x-1.,uv.y);
  vAlpha=strength*min(1.,visible*115.)*area;
 }
 vDye=prismaKnotBands(vPosition,prismaColorLayers(vPosition,dye));gl_Position=clip;
}`;
const fragment=common=>`#version 300 es
precision highp float;precision highp int;
${common}
${livingOcclusionGLSL}
in vec3 vPosition,vDye,vViewNormal,vPetalLight;
in vec2 vUV;in float vKind,vAlpha,vTilt,vOpen,vFilter,vDepthWeight;
uniform bool uGatherBloom;
layout(location=0) out vec4 color;
layout(location=1) out float flowerExtinction;
void main(){
 float coverage=vAlpha;vec3 dye=vDye,n=vViewNormal;
 if(vKind<.5){coverage*=1.-smoothstep(.42,1.,abs(vUV.y));n=normalize(vec3(n.xy*vUV.y,sqrt(max(.02,1.-vUV.y*vUV.y))));}
 else if(vKind<1.5){
  float r=length(vUV),angle=atan(vUV.y,vUV.x)+vTilt;
  float lobe=cos(angle*5.);float edge=mix(.56,.77+.18*lobe,vOpen);
  float aa=clamp(fwidth(r)*.70,.015,.35);
  float resolved=1.-smoothstep(edge-aa,edge+aa,r);
  float kernel=max(0.,exp(-2.8*r*r)-.061)*1.90;
  coverage*=mix(resolved,kernel,vFilter);
  n=normalize(n+vec3(vUV*(.38+.10*lobe),.3));
  dye*=mix(mix(.72,1.25,smoothstep(.15,.83,r))*(.92+.08*lobe),1.,vFilter);
  dye=mix(dye,mix(uPalette[0],vec3(1),.43),.56*(1.-vFilter)*(1.-smoothstep(.10,.21,r)));
  float facing=clamp(normalize(vViewNormal).z,0.,1.);
  float tip=smoothstep(.57,.89,r)*(.18+.82*(1.-facing))*dot(vPetalLight,vec3(.2126,.7152,.0722))*(1.-vFilter);
  dye=mix(dye,vec3(max(dye.r,max(dye.g,dye.b))),.55*tip);
  dye*=1.+.52*tip;
 }else{
  float blade=pow(max(0.,1.-vUV.x*vUV.x),.85);
  coverage*=1.-smoothstep(blade-.09,blade+.04,abs(vUV.y));
  n=normalize(vec3(.3*sign(vUV.y),.4,.84));dye*=.74+.28*(1.-abs(vUV.y));
 }
 coverage*=uFinish.z*livingVisibility(vPosition.z);
 if(coverage<.0002||dynamicsBarrier(vPosition)>.0001)discard;
 vec3 lit=shadeParticle(dye,vPosition,normalize(n))*mix(vec3(1),vPetalLight,clamp(uFinish.y,0.,1.));
 coverage=clamp(coverage,0.,1.);
 flowerExtinction=0.;color=vec4(lit*coverage,coverage);
 if(uGatherBloom){
  flowerExtinction=-log(max(.0002,1.-coverage));
  float weight=flowerExtinction*vDepthWeight;
  color=vec4(lit*weight,weight);
 }
}`;

const resolveVertex=`#version 300 es
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const resolveFragment=`#version 300 es
precision highp float;
uniform sampler2D uFlowerRadiance,uFlowerDepth;
out vec4 color;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);
 vec4 sum=texelFetch(uFlowerRadiance,px,0);
 float tau=texelFetch(uFlowerDepth,px,0).r;
 if(sum.a<=0.||tau<=0.)discard;
 float opacity=1.-exp(-tau);
 color=vec4(sum.rgb*(opacity/sum.a),opacity);
}`;

function opticalNeighborhood(graph){
 const {centers,radii,organs}=graph,heads=centers.length/3,adjacent=[],props=new Float32Array(heads*3),counts=new Uint32Array(heads);
 for(let i=0;i<organs.length;i+=16){
  const head=organs[i+7]-1;
  if(head<0)continue;
  counts[head]++;
  props[3*head]+=organs[i+3];props[3*head+1]+=organs[i+10];props[3*head+2]+=organs[i+8]*organs[i+8];
 }
 for(let h=0;h<heads;h++){
  const c=h*3,count=Math.max(1,counts[h]),neighbors=[];
  props[c]/=count;props[c+1]/=count;
  const section=(radii[c]*radii[c+1]+radii[c]*radii[c+2]+radii[c+1]*radii[c+2])/3;
  props[c+2]=Math.min(3,Math.max(0,props[c+2]/Math.max(.0001,section))*.15);
  for(let k=0;k<heads;k++)if(k!==h){
   let distance=0;
   for(let j=0;j<3;j++)distance+=((centers[c+j]-centers[3*k+j])/(radii[c+j]+radii[3*k+j]))**2;
   neighbors.push([k,distance]);
  }
  neighbors.sort((a,b)=>a[1]-b[1]);for(const [id]of neighbors.slice(0,4))adjacent.push(id);
 }
 return {adjacent:new Int32Array(adjacent),props};
}

export class BotanicalPass{
 constructor(owner,common){
  this.owner=owner;this.gl=owner.gl;this.program=owner.program(vertex(common),fragment(common),null,true);
  this.resolve=owner.float?owner.program(resolveVertex,resolveFragment):null;
  this.buffers=[this.gl.createBuffer(),this.gl.createBuffer()];this.vaos=[this.gl.createVertexArray(),this.gl.createVertexArray()];
  const gl=this.gl;this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,-1,1,-1,1,1,0,-1,1,1,0,1]),gl.STATIC_DRAW);
 }
 releaseLayer(){
  this.gatherUnsupported=false;
  if(!this.gather)return;
  const gl=this.gl;
  gl.deleteTexture(this.gather.texture);gl.deleteTexture(this.gather.tau);
  gl.deleteFramebuffer(this.gather.fbo);
  this.gather=null;
 }
 beginGather(layer){
  const o=this.owner,gl=this.gl;
  if(this.gatherUnsupported)return false;
  if(!this.gather){
   this.gather=o.target(layer.w,layer.h);
   const tau=gl.createTexture();this.gather.tau=tau;
   gl.bindTexture(gl.TEXTURE_2D,tau);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.R16F,layer.w,layer.h);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,tau,0);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,layer.depth);
   gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
    this.releaseLayer();this.gatherUnsupported=true;o.bind(layer);return false;
   }
  }
  o.bind(this.gather);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  return true;
 }
 update(seed,shoots){
  const gl=this.gl,changed=seed!==this.seed;
  if(!changed&&shoots===this.shoots)return;
  const graph=changed?botanicalGraph(seed):null;
  if(changed){
   this.counts=graph.counts;this.centers=graph.centers;this.radii=graph.radii;
   this.neighborhood=opticalNeighborhood(graph);
  }
  for(let i=0;i<2;i++){
   gl.bindVertexArray(this.vaos[i]);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffers[i]);
   if(changed){
    const data=i?graph.organs:graph.stems;
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   }
   for(let a=0;a<4;a++){
    gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,64,a*16);gl.vertexAttribDivisor(a,shoots);
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,2,gl.FLOAT,false,0,0);
  }
  gl.bindVertexArray(null);this.seed=seed;this.shoots=shoots;
 }
 draw(s,phase,texture){
  const o=this.owner,gl=this.gl,p=this.program,shoots=Math.max(1,Math.min(12,Math.round(s.botShoots??1)));
  const layer=!o.shadowPass&&o.surfaceWeb?.layer,gather=!!(this.resolve&&layer&&this.beginGather(layer));
  this.update(s.seed,shoots);o.settings(p,s,phase);o.tex(p,'uPlantAnchors',texture,3);
  gl.uniform1i(o.loc(p,'uGatherBloom'),gather?1:0);
  gl.uniform1i(o.loc(p,'uShootCount'),shoots);
  gl.uniform3fv(o.loc(p,'uPanicleCenter'),this.centers);gl.uniform3fv(o.loc(p,'uPanicleRadii'),this.radii);
  gl.uniform4iv(o.loc(p,'uAdjacentHeads'),this.neighborhood.adjacent);gl.uniform3fv(o.loc(p,'uHeadOptics'),this.neighborhood.props);
  o.u(p,'uPlant',s.botGrowth,s.botAttach??1,s.structWeaveReach??1,(s.stemRadius??.09)/.09);
  o.u(p,'uCrown',s.botBranching??.65,s.botSpread??.55,0,0);
  o.u(p,'uPetals',s.botBloom??.8,s.botFlowerSize??1,s.botBloomDelay??.56,s.botLeaves??.45);
  const veilCamera=s.pLiving===4?(s.pVeilFromForm&&!s.pVeilSourceKind?s.pVeilMorph:1):-1;
  o.u(p,'uBotMotion',s.filWind||0,s.stemBend||0,o.botanicalPhase*TAU,veilCamera);
  gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);o.opticalDrawState();
  if(!o.shadowPass){
   gl.enable(gl.DEPTH_TEST);gl.depthMask(!gather);gl.depthFunc(gl.LEQUAL);
   if(gather)gl.blendFunc(gl.ONE,gl.ONE);
  }
  for(let i=0;i<2;i++){
   const count=this.counts[i][ageBin(s.botGrowth)]*shoots;
   if(count){gl.bindVertexArray(this.vaos[i]);gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);}
  }
  if(!o.shadowPass){gl.disable(gl.DEPTH_TEST);gl.depthMask(false);}
  if(gather){
   // Sum extinction independently of drawing order and keep the colour
   // of front-facing petals dominant through their shorter optical path.
   o.bind(layer);gl.useProgram(this.resolve.program);gl.bindVertexArray(o.empty);
   o.tex(this.resolve,'uFlowerRadiance',this.gather.texture,0);o.tex(this.resolve,'uFlowerDepth',this.gather.tau,1);
   gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  gl.bindVertexArray(null);
  gl.blendFunc(gl.ONE,o.shadowPass?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);
 }
 dispose(){
  const gl=this.gl;this.releaseLayer();
  for(const buffer of [...this.buffers,this.quad])gl.deleteBuffer(buffer);
  for(const vao of this.vaos)gl.deleteVertexArray(vao);
  if(this.resolve){this.owner.pendingPrograms.delete(this.resolve);gl.deleteProgram(this.resolve.program);}
  gl.deleteProgram(this.program.program);
 }
}
