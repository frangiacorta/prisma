import {hostedGrainGLSL,hostedGrainSettings} from './hosted-grains.js?v=5d53bcb22216';
import {probe,picking} from './scene-pick.js?v=5d53bcb22216';
import {rng} from './particle-model.js?v=5d53bcb22216';
import {livingOcclusionGLSL} from './living-composition.js?v=5d53bcb22216';
import {corollaGLSL,flowerColumns,flowerDensity,flowerDensityGLSL} from './botanical-optics.js?v=5d53bcb22216';
import {botanicalAges} from './botanical-model.js?v=5d53bcb22216';
import {linearRgb} from './material-color.js?v=5d53bcb22216';
import {BOTANICAL_SPACE_GLSL,BOTANICAL_SECTION_GLSL,bindBotanicalSpace} from './botanical-space.js?v=5d53bcb22216';

const TAU=Math.PI*2;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const offset=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const ageBins=96;
const ageBin=age=>Math.min(ageBins-1,Math.max(0,Math.floor(age*ageBins)));
// Store the four vec4 attributes directly as floats while building a head.
// The bins also allow young plants to skip all the as-yet invisible flowers.
class InstanceBin{
 constructor(){this.length=0;this.data=null;this.forks=null;}
 push(fork,x,y,z,birth,endX,endY,endZ,endW,width,tip,threshold,variation,kind,hue,rank,delay){
  const i=this.length;
  if(!this.data||i===this.data.length){
   const next=new Float32Array(i?2*i:128);
   const nextForks=new Float32Array(next.length/4);
   if(i){next.set(this.data);nextForks.set(this.forks);}
   this.data=next;
   this.forks=nextForks;
  }
  const a=this.data;
  a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=birth;
  a[i+4]=endX;a[i+5]=endY;a[i+6]=endZ;a[i+7]=endW;
  a[i+8]=width;a[i+9]=tip;a[i+10]=threshold;a[i+11]=variation;
  a[i+12]=kind;a[i+13]=hue;a[i+14]=rank;a[i+15]=delay;
  this.forks.set(fork,i/4);
  this.length=i+16;
 }
}
function packByBirth(bins){
 const counts=new Uint32Array(ageBins);let records=0;
 for(let i=0;i<ageBins;i++){records+=bins[i].length/16;counts[i]=records;}
 const data=new Float32Array(records*16),forks=new Float32Array(records*4);let offset=0;
 for(const bin of bins){
  if(bin.length){
   data.set(bin.data.subarray(0,bin.length),offset);
   forks.set(bin.forks.subarray(0,bin.length/4),offset/4);
  }
  offset+=bin.length;
 }
 return {data,forks,counts};
}

// Positions and arrival times share the same curved polyline. A daughter
// therefore starts exactly at its parent's material position and time.
export function botanicalGraph(seed){
 const random=rng(seed),stems=Array.from({length:ageBins},()=>new InstanceBin()),organs=Array.from({length:ageBins},()=>new InstanceBin());
 // Refining the floral heads must not change the hierarchy of woody branches.
 const floralRandom=rng((seed^0x7d263749)>>>0);
 const bounds=[];
 // Every daughter inherits its family's insertion on the main stem. The
 // fourth component marks optional orders, with zero for the original plant.
 function axis(points,birth,end,radius,tip,threshold,hue,fork=null){
  const n=points.length-1,identity=random();
  for(let i=0;i<n;i++){
   const t=i/n,s=(i+1)/n;
   const arrival=birth+(end-birth)*t;
   stems[ageBin(arrival)].push(fork??[...points[i],0],...points[i],arrival,...points[i+1],birth+(end-birth)*s,
    radius+(tip-radius)*t,radius+(tip-radius)*s,threshold,identity,0,hue,0,Number(!fork));
  }
  const sample=(t,vertex=false)=>{
   const at=Math.min(n-.000001,Math.max(0,t)*n),i=Math.floor(at);
   const p=vertex?points[Math.round(t*n)]:mix(points[i],points[i+1],at-i);
   return {p,time:birth+(end-birth)*t,fork:fork??[...p,0]};
  };
  sample.segments=n;
  return sample;
 }
 function shoot(origin,angle,reach,height,curve,birth,end,radius,threshold,hue,divisions){
  const points=[];
  for(let k=0;k<=divisions;k++){
   const t=k/divisions,a=angle+curve*t;
   const r=reach*t*(1+.26*(1-t));
   points.push(offset(origin.p,r*Math.cos(a),height*(.45*t+.55*t*t),r*Math.sin(a)));
  }
  return axis(points,birth,end,radius,radius*.14,threshold,hue,origin.fork);
 }
 function organ(at,size,threshold,hue,type,density,angle,cluster,panicle,pedicel){
  const slope=.21+random()*.72,tilt=random()*TAU,vigor=random(),delay=random();
  if(!cluster){
   const azimuth=pedicel?Math.atan2(pedicel[2],pedicel[0]):tilt;
   const orientation=pedicel ? .5+.5*pedicel[1]/Math.max(.00001,Math.hypot(...pedicel)):vigor;
   organs[ageBin(at.time)].push(at.fork,...at.p,at.time,Math.cos(angle),slope,Math.sin(angle),0,
    size,azimuth,threshold,orientation,type,hue,density,delay);
   return;
  }
  // Each fertile pedicel carries an umbel. The short inner forks and long
  // peripheral forks occupy real depth, including the back of the panicle.
  const dx=at.p[0]-cluster[0],dy=at.p[1]-cluster[1],dz=at.p[2]-cluster[2];
  const b=bounds[panicle];
  // Long internodes leave connected empty space across neighbouring sprays.
  // Some sterile nodes still carry a calyx and all retain the supporting axis.
  let fertility=1;
  for(const gap of b.gaps){
   const x=at.p[0]-gap.x,y=at.p[1]-gap.y,z=at.p[2]-gap.z;
   const axial=(x*gap.c+z*gap.s)/gap.run,side=(z*gap.c-x*gap.s)/gap.cross;
   const q=axial*axial+side*side+y*y*gap.yScale;
   fertility=Math.min(fertility,Math.max(0,Math.min(1,(q-.54)*1.02)));
  }
  if(fertility<.999&&floralRandom()>fertility*.94+.018)return;
  const outward=Math.atan2(dz,dx),radial=Math.hypot(dx,dz);
  const inclination=Math.atan2(dy+.025,radial+.003);
  const ox=Math.cos(outward),oz=Math.sin(outward),uy=Math.sin(inclination),uh=Math.cos(inclination);
  // Thin whole sectors of a head rather than terminating every tuft on a
  // common shell. Long peripheral axes carry progressively fewer flowers.
  const edge=Math.max(0,Math.min(1,(Math.hypot(radial,dy)-.022)/.10));
  const sector=.5+.5*Math.sin(outward*2.7+dy*19+cluster[0]*12+panicle*1.9);
  const airy=edge*(.24+.76*sector);
  const loose=floralRandom()<.025+.15*airy;
  const reach=(.007+.025*floralRandom())*(loose?1.8+1.4*airy:1+.45*airy)+.084*radial;
  const florets=loose?2+Math.floor(floralRandom()*3):4+Math.floor(4*floralRandom()+2*fertility);
  const startPhase=floralRandom()*TAU,headShade=(floralRandom()-.5)*.11;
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
   const capillary=loose?.00039:.00024;
   stems[ageBin(at.time)].push(at.fork,...at.p,at.time,x,y,z,birth,capillary,capillary*.43,threshold,id,0,hue,0,0);
   const lobeX=(x-cluster[0])/.152,lobeY=(y-cluster[1])/.166,lobeZ=(z-cluster[2])/.152;
   // Follow the current palette from the oldest basal flowers toward the
   // young apex. Neighbouring heads keep their own smaller colour shifts.
   const height=Math.max(0,Math.min(1,(y-1.12)/1.66));
   const petalHue=Math.max(0,Math.min(1,.68*height+.32*hue+headShade+(floralRandom()-.5)*.077));
   // Opening propagates along fertile racemes. A partly blooming crown
   // keeps some entire ends bare rather than thinning every tuft alike.
   const bloomRank=Math.min(.99,cluster[3]*.71+density*.22+floralRandom()*.07);
   const vx=x-at.p[0],vy=y-at.p[1],vz=z-at.p[2];
   const terminalTilt=.5+.5*vy/Math.max(.00001,Math.hypot(vx,vy,vz));
   const calyx=floralRandom()<.035+.08*airy+.15*(1-fertility)+b.calyx;
   organs[ageBin(birth)].push(at.fork,x,y,z,birth,lobeX,lobeY,lobeZ,panicle+1,radius,Math.atan2(vz,vx),
    threshold,terminalTilt,calyx?1.30:type,petalHue,bloomRank,Math.min(1,delay*.78+floralRandom()*.22));
   const area=radius*radius;
   b.mass+=area;
   b.sum[0]+=area*x;b.sum[1]+=area*y;b.sum[2]+=area*z;
   b.square[0]+=area*x*x;b.square[1]+=area*y*y;b.square[2]+=area*z*z;
  }
 }
 const phase=random()*TAU,lean=phase+.7+random()*1.7;
 const trunk=[];
 for(let i=0;i<=24;i++){
  const t=i/24,curve=lean+.48*Math.sin(t*5+phase);
  const reach=.26*t*t-.055*Math.sin(t*5.3);
  trunk.push([Math.cos(curve)*reach,2.77*t,Math.sin(curve)*reach]);
 }
 const main=axis(trunk,0,.32,.0105,.0009,-1,0);
 // A panicle has a handful of upright axes, with uneven side sprays on each.
 // Its silhouette comes from the order and vigour of the forks, not a row
 // of crown layers positioned by height.
 function reed(origin,heading,reach,rise,bend,bow,duration,radius,threshold,hue,n=11){
  const points=[];
  for(let k=0;k<=n;k++){
   const t=k/n,angle=heading+bend*t*t;
   const radial=reach*t*(.24+.76*t);
   points.push(offset(origin.p,Math.cos(angle)*radial,rise*t+bow*Math.sin(Math.PI*t),Math.sin(angle)*radial));
  }
  return axis(points,origin.time,origin.time+duration,radius,radius*.14,threshold,hue,origin.fork);
 }
 function bareFork(at,heading,reach,rise,threshold,hue,fertile=false){
  const rachis=reed(at,heading,reach,rise,(random()-.5)*1.6,.02+.11*random(),.055,.0018,threshold,hue,6);
  const n=2+Math.floor(random()*4);
  for(let j=0;j<n;j++){
   const fork=rachis(.36+.61*(j+.55*random())/n);
   const phi=heading+(random()-.5)*2.5;
   const length=.037+(.079+.23*reach)*random(),dy=(random()-.38)*.17;
   const stalk=reed(fork,phi,length,dy,(random()-.5)*1.7,.025,.030,.00092,threshold,hue,5);
   const buds=fertile?Math.round(7+random()*11):1+Math.floor(2*random());
   for(let h=0;h<buds;h++){
    const along=buds===1?1:.47+.53*(h+.2*random())/buds,site=stalk(along),a=phi+h*2.08;
    const dx=Math.cos(a)*(.006+.022*random()),dz=Math.sin(a)*(.006+.022*random()),dy=.006+random()*.023;
    const tip=offset(site.p,dx,dy,dz),end=site.time+.007;
    axis([site.p,tip],site.time,end,.00053,.00019,threshold,hue,site.fork);
    organ({p:tip,time:end,fork:site.fork},.006+.011*random(),threshold,Math.min(1,hue+.07),random()<(fertile?.34:.78)?1.30:1,random(),a,null,-1,[dx,dy,dz]);
   }
  }
 }
 function flowerHead(from,heading,extension,rise,bow,fertility,bloomAt,threshold,hue){
  const panicle=bounds.length;
  const midrib=reed(from,heading,extension*1.27,rise*1.16,(random()-.5)*1.45,bow,.072,.0030,threshold,hue,9);
  const gaps=[];
  const stations=[.075+.065*random(),.47+.10*random(),.85+.08*random()];
  for(let k=0;k<2;k++){
   const p=midrib((stations[k]+stations[k+1])*.5).p,dir=heading+.65*(random()-.5);
   const vertical=.065+.05*random();
   gaps.push({x:p[0],y:p[1],z:p[2],c:Math.cos(dir),s:Math.sin(dir),
    run:.078+.052*random(),cross:.12+.082*random(),yScale:1/(vertical*vertical)});
  }
  const apex=hue>.82,pendent=rise<0;
  bounds.push({mass:0,sum:[0,0,0],square:[0,0,0],gaps,calyx:apex?.27:pendent?.10:0});
  const flowerNodes=4+Math.round(2.5*fertility+random()*2);
  const sweep=random()*TAU,hand=random()<.5?-1:1;
  for(let j=0;j<flowerNodes;j++){
   const progress=Math.max(.035,Math.min(.985,stations[j%stations.length]+.08*(random()-.5)));
   const b=midrib(progress);
   const phi=heading+sweep+hand*(j*2.08+(random()-.5)*1.2);
   const th2=Math.max(threshold,.56*random());
   const hue2=Math.max(0,Math.min(1,hue+.24*(random()-.5)));
   const lush=(.52+.65*random())*(.62+.43*fertility);
   const spreading=(apex?.055:.10)+(apex?.12:.22)*random();
   const lift=apex?.11+.24*random():pendent?-.13-.13*random():(random()-.29)*.30;
   const twig=reed(b,phi,spreading*lush,lift,(random()-.5)*2.0,.03+.035*random(),.053,.0021,th2,hue2,6);
   const center=[...twig(.68).p,random()];
   // Long, spare forks interrupt the contour of the fertile rachillae.
   if(j===0||((hue>.83||rise<0)&&j===3)){
    const bare=twig(.46+.39*random()),dir=phi+(random()-.5)*1.12;
    const run=(.17+.28*random())*(.68+.54*lush),dy=rise<0?-.09-.25*random():.08+.22*random();
    bareFork(bare,dir,run,dy,th2,hue2,true);
   }
   const airyNode=(apex&&j%3===0)||(pendent&&j%2===0)||random()<.17;
   const fingers=airyNode?3+Math.round(4*random()):7+Math.round((6+4*random())*lush);
   for(let k=0;k<fingers;k++){
    const along=k%3===0?.34+.12*random():.72+.26*(k+.60*random())/fingers;
    const c=twig(along);
    const phi3=phi+k*2.399963+(random()-.5)*1.37;
    const r=(airyNode?.07+.13*random():.021+.082*random())*lush;
    const th3=Math.max(th2,.15+.58*random());
    const spray=shoot(c,phi3,r,(random()-.34)*.17*lush,(random()-.5)*2.4,c.time,c.time+.034,.0012,th3,hue2,4);
    const florets=airyNode?2+Math.round(5*random()):9+Math.round(17*lush*fertility);
    for(let n=0;n<florets;n++){
     const along=.09+.90*(n+.65*random())/florets,d=spray(along);
     const turn=phi3+n*2.39996+(random()-.5),run=(.009+.047*random())*lush;
     const tip=offset(d.p,Math.cos(turn)*run,(random()-.26)*.054,Math.sin(turn)*run);
     const end=d.time+.015;
     axis([d.p,tip],d.time,end,.00060,.00021,th3,hue2,d.fork);
     // Flowers can differentiate after their supporting pedicel is mature.
     const arrival=Math.max(end,bloomAt+.036*progress+.024*random());
     organ({p:tip,time:arrival,fork:d.fork},.007+.012*random(),th3,Math.max(0,Math.min(1,hue2+(random()-.5)*.24)),1,random(),turn,center,panicle);
    }
   }
  }
  const tail=midrib(.87),dir=heading+(random()-.5)*.77;
  if(rise<0||hue>.83)bareFork(tail,dir,extension*(.36+.5*random())+.15,rise*.69+.05,threshold,hue,true);
 }
 // The first flowering knot sits below the bare tips. The terminal
 // flowers open after that knot, followed by the descending sprays.
 const apical=main(.78+.055*random());
 flowerHead(apical,lean,.095+.07*random(),.34+.055*random(),.045,.64,.56,0,.90);
 flowerHead(main(.64+.035*random()),lean+.85,.16+.08*random(),.36,.055,.92,.40,.17,.74);
 const majorCount=3+Math.floor(random()*3),left=phase+(random()-.5)*.36;
 // The two strong daughter axes compete. A weaker third stays near one
 // of them or behind the crown, producing an open sector that survives rotation.
 const weakSide=random()<.5?1:-1,primaryAxes=[];
 for(let i=0;i<majorCount;i++){
  const opposite=i===1,subordinate=i>1;
  const across=i===2;
  const angle=i===0?left:opposite?left+2.32+.51*random():
   left+weakSide*(across?1.39+.42*random():(i-1)*(.60+.54*random()));
  const insert=.29+.13*random()+.033*i;
  const origin=main(insert),vigor=.76+.40*random();
  const reach=(subordinate?.24+.26*random():.29+.17*random())*vigor+(across?.24:0);
  const rise=(opposite?.75+.15*random():subordinate?.52+.49*random():.98+.09*random())*vigor;
  const threshold=i===0?.025:i===1?.06:.14+random()*.38;
  const hue=.27+.43*random(),curve=(random()-.5)*1.15;
  const leader=reed(origin,angle,reach,rise,curve,.055,.21+.06*random(),.0057*vigor,threshold,hue,13);
  primaryAxes.push({leader,angle,threshold,hue});
  organ(leader(.12+.12*random()),.09+.055*random(),threshold,0,2,random(),angle+.56);
  const crown=leader(.72+.21*random());
  // One transverse fork carries a fertile tip out of the plane of the
  // two dominant leaders. Rotating the plant reveals its overlap and
  // parallax rather than another strip of flowers on the same outline.
  flowerHead(crown,angle+curve+.58*(random()-.5),(across?.19:.09)+.13*random(),.18+.32*random(),.085,
   (across?1.03:.87)+.34*random(),.49+.090*(i/majorCount),threshold,hue+.08);
  if(i<3||random()<.58){
   const b=leader(.40+.27*random()),side=angle+(opposite?-1:1)*(.50+random()*.69);
   const forth=.16+.18*random(),height=opposite?-.19-.13*random():-.06+.19*random();
   flowerHead(b,side,forth,height,.11+.10*random(),.73+.37*random(),.57+.10*random(),
    Math.max(threshold,.27+.26*random()),hue-.12);
  }
  const sparse=leader(.54+.29*random()),down=angle+curve+(random()-.5)*1.1;
  bareFork(sparse,down,.28+.26*random(),-.19-.30*random(),threshold,hue);
  if(!subordinate)bareFork(leader(.74),angle+(random()-.5)*1.7,.32+.23*random(),.15+.16*random(),threshold,hue);
 }
 // Narrow, unevenly spaced bracts leave the lower stem legible.
 let node=.055+.035*random();
 for(let i=0;i<8;i++){
  node+=.03+.046*random();
  organ(main(node),.067+random()*.112,-1,0,2,random(),phase+i*2.16);
 }
 // The first fertile knots form below the tips of the developing axes.
 // A few fine, almost parallel sterile tips project past the opening crown.
 const leaders=3+Math.floor(random()*2);
 for(let i=0;i<leaders;i++){
  const at=main(.55+.105*random()),dir=lean+(i-1)*(.54+.24*random());
  const reach=.09+.16*random(),rise=2.74+.28*random()-at.p[1];
  const tip=reed(at,dir,reach,rise,(random()-.5)*.8,.025,.060+.026*random(),.0022,.045+.09*i,.54,9);
  if(i%2===0){
   const fork=tip(.68+.19*random()),phi=dir+.47;
   reed(fork,phi,.045+.075*random(),rise*(.16+.11*random()),-.40,.014,.025,.0012,.12+.07*i,.48,5);
  }
 }
 // Three optional orders grow from the existing leaders. Successive forks
 // shorten and alternate sides. Their leaves share the exact same graft.
 // Build after the legacy plant to keep its seeded sequence unchanged.
 const lateralTips=[];
 function branchNode(branch,t){return branch(Math.round(t*branch.segments)/branch.segments,true);}
 function growLateral(origin,heading,reach,rise,threshold,hue,order){
  const fork=[origin.fork[0],origin.fork[1],origin.fork[2],order];
  const radius=.0044*Math.pow(.65,order-1);
  const branch=reed({...origin,fork},heading,reach,rise,(random()-.5)*1.1,.055/order,.09/order,radius,threshold,hue,8-order);
  lateralTips.push({at:branchNode(branch,1),heading,order,threshold,hue});
  const hand=random()<.5?-1:1;
  for(let i=0;i<3;i++){
   const at=branchNode(branch,.24+.27*i+.1*random());
   organ(at,(.07+.045*random())/Math.sqrt(order),threshold,hue,2,random(),heading+hand*(i%2?1:-1)*1.1);
  }
  if(order===3)return;
  for(let k=0;k<2;k++){
   const at=branchNode(branch,.37+.39*k+.1*random());
   const turn=heading+hand*(k?1:-1)*(.64+.55*random());
   const childThreshold=Math.max(threshold,.16+.27*random());
   growLateral(at,turn,reach*(.54+.22*random()),rise*.39+reach*(random()-.38)*.48,childThreshold,hue,order+1);
  }
 }
 for(const {leader,angle,threshold,hue} of primaryAxes){
  const hand=random()<.5?-1:1;
  for(let k=0;k<3;k++){
   const at=branchNode(leader,.18+.23*k+.11*random());
   const turn=angle+hand*(k%2?1:-1)*(.68+.74*random());
   growLateral(at,turn,.28+.21*random(),(random()-.45)*.34,threshold,hue,1);
  }
 }
 // Small terminal umbels on every order grow after their own branch. Their
 // pedicels copy the insertion and visibility threshold of the supporting tip.
 for(const {at,heading,order,threshold,hue} of lateralTips){
  const count=3+Math.floor(floralRandom()*4),turn=heading+floralRandom()*TAU;
  for(let i=0;i<count;i++){
   const angle=turn+i*2.399963,reach=(.018+.046*floralRandom())/Math.sqrt(order);
   const dx=Math.cos(angle)*reach,dy=.012+.041*floralRandom(),dz=Math.sin(angle)*reach;
   const tip=offset(at.p,dx,dy,dz),end=at.time+.016+.017*floralRandom();
   axis([at.p,tip],at.time,end,.00085,.00035,threshold,hue,at.fork);
   organ({p:tip,time:end,fork:at.fork},.012+.014*floralRandom(),threshold,Math.min(1,hue+.16),
    floralRandom()<.28?1.30:1,floralRandom(),angle,null,-1,[dx,dy,dz]);
  }
 }
 const stemsByAge=packByBirth(stems),organsByAge=packByBirth(organs);
 // The optical hull follows petal area. A solitary peripheral flower does
 // not move the apparent centre or cast the shadow of a whole panicle.
 const centers=bounds.flatMap(b=>b.sum.map(v=>v/b.mass));
 const radii=bounds.flatMap(b=>b.square.map((v,k)=>
  Math.max(.018,2.25*Math.sqrt(Math.max(0,v/b.mass-(b.sum[k]/b.mass)**2)))));
 return {stems:stemsByAge.data,organs:organsByAge.data,stemForks:stemsByAge.forks,organForks:organsByAge.forks,
  counts:[stemsByAge.counts,organsByAge.counts],centers,radii,spine:Float32Array.from(trunk.flat())};
}

export const botanicalVertex=(common,{anchors=false}={})=>`#version 300 es
precision highp float;precision highp int;
${anchors?'#define BOTANICAL_ANCHORS':''}
${common}
layout(location=0) in vec4 aStart;layout(location=1) in vec4 aEnd;
layout(location=2) in vec4 aShape;layout(location=3) in vec4 aOrgan;
layout(location=4) in vec2 aQuad;
layout(location=5) in vec4 aFork;
uniform sampler2D uPlantAnchors;
uniform vec4 uDevelopment,uCrown,uPetals;
uniform vec4 uBotDirection,uBotAzimuth,uBotVariation,uBotDimensions;
uniform vec3 uBotOrganShape,uBotBend;
uniform vec4 uPetalShape,uPetalTint;
uniform float uPetalOpacity,uPetalArea;
uniform vec3 uPetalVariation;
uniform float uContourSoftness;
uniform bool uLiveCanopy;
uniform vec3 uTrunkSpine[25];
uniform bool uSculptWood,uLeafMesh,uGatherExtinction;
${BOTANICAL_SPACE_GLSL}
${flowerDensityGLSL}
uniform int uShootCount;
out vec3 vPosition,vDye,vViewNormal,vPetalLight,vSectionPoint;
out vec2 vUV;out float vKind,vAlpha,vOpen,vFilter,vDepthWeight;
flat out float vTilt;out vec4 vRest;
flat out vec3 vPetalRight,vPetalView;
flat out vec4 vTransmissionA,vTransmissionB;
#ifdef BOTANICAL_ANCHORS
uniform bool uMistAnchors;
out vec4 point,pigment;
#endif
// The rachis is the longitudinal axis. Explicit profile details change the
// lateral reach of its branches at their own height and azimuth.
vec3 plantCurveOffset(vec3 local){
 vec3 centered=local-vec3(0.,1.385,0.),p=centered;
 if(dot(p.xz,p.xz)>1e-10){
  float azimuth=atan(p.z,p.x);
  float reach=1.+uGeometryBend.w*sin(azimuth*uGeometryFan.w);
  if(uGeometryBase.y>0.){
   float exponent=2.+6.*uGeometryBase.y;
   vec2 powers=pow(abs(normalize(p.xz)),vec2(exponent));
   reach/=pow(powers.x+powers.y,1./exponent);
  }
  if(any(greaterThan(uGeometryShapeAmount,vec3(0.)))){
   vec2 uv=vec2(azimuth/TAU+.5,1.-clamp(local.y/2.77,0.,1.));
   vec3 profile=textureLod(uGeometryProfiles,uv,0.).rgb;
   reach*=clamp(1.+dot(uGeometryShapeAmount,profile-vec3(1.,1.,0.)),.15,4.);
  }
  p.xz*=reach;
 }
 return connectedProfile(geometryWarp(geometryBendAndFold(p),uWarp,uSeed))-centered;
}
vec3 plantField(vec3 point){return dynamicsForward(point+scenePointOffset(point));}
vec4 plantProject(vec3 p){
 vec4 clip=project(p);if(uBotMotion.w>=0.&&uVolumeDolly<=0.)clip.xy=mix(p.xy*min(uResolution.x,uResolution.y)/uResolution/1.7,clip.xy,uBotMotion.w);
 return clip;
}
vec3 organPigment(float f){
 if(uPaletteCount==1)return uPalette[0];
 float t=1.+clamp(f,0.,1.)*float(max(0,uPaletteCount-2));
 int lo=int(floor(t)),hi=min(uPaletteCount-1,lo+1);
 return mix(uPalette[lo],uPalette[hi],fract(t));
}
vec3 aroundAxis(vec3 v,vec3 axis,float angle){
 float c=cos(angle),s=sin(angle);
 return v*c+cross(axis,v)*s+axis*(dot(axis,v)*(1.-c));
}
// Tip an axis along its own meridian and transport its cross section with it.
// The meridian stays available even when the new axis is exactly vertical.
vec3 aimOrgan(inout vec3 v,inout vec3 side,vec3 up,vec3 fallback,float amount,float azimuth){
 vec3 horizontal=v-up*dot(v,up);
 horizontal=dot(horizontal,horizontal)>1e-12?normalize(horizontal):fallback;
 vec3 meridian=normalize(cross(horizontal,up));
 if(amount==0.&&azimuth==0.)return meridian;
 meridian=aroundAxis(meridian,up,azimuth);
 float elevation=asin(clamp(dot(v,up),-1.,1.));
 float pitch=abs(amount)*(sign(amount)*1.57079633-elevation);
 v=aroundAxis(aroundAxis(v,up,azimuth),meridian,pitch);
 side=aroundAxis(aroundAxis(side,up,azimuth),meridian,pitch);
 return meridian;
}
float woodNoise(float x){return fract(sin(x)*4375.13)*2.-1.;}
float stemCurvature(){return sign(uBotMotion.y)*max(0.,abs(uBotMotion.y)-1.)*1.48;}
vec3 arcNode(vec3 p,float curvature,float straighten){
 float arc=curvature*p.y/2.77;
 vec3 centre;
 if(abs(arc)<.05){
  float square=arc*arc;
  centre=p.y*vec3(.5*arc*(1.-square/12.),1.-square/6.,0.);
 }else{
  float radius=2.77/curvature,halfSine=sin(.5*arc);
  centre=vec3(2.*halfSine*halfSine*radius,sin(arc)*radius,0.);
 }
 return centre+aroundAxis(vec3(p.x,0.,p.z)*straighten,vec3(0,0,1),-arc);
}
vec3 sculptWood(vec3 p,bool trunk,vec3 stemSettings,vec3 branchSettings){
 vec3 pivot=trunk?p:aFork.xyz;
 // Positive direction straightens the native lean. A descending stem turns
 // continuously through horizontal while carrying its branches with it.
 float straighten=1.-max(0.,stemSettings.x);
 vec3 turn=vec3(0,0,1);
 float tilt=min(0.,stemSettings.x)*3.14159265;
 float curvature=stemCurvature(),arc=curvature*pivot.y/2.77;
 if(curvature!=0.){
  // The stalk is drawn as 24 internodes. A fork on the middle of one
  // must use the same material interpolation as the visible segment.
  float part=clamp(24.*pivot.y/2.77,0.,24.);
  int node=min(int(part),23);float t=part-float(node);
  vec3 a=uTrunkSpine[node],b=uTrunkSpine[node+1];
  vec3 residual=pivot-mix(a,b,t);
  residual.xz*=straighten;
  pivot=mix(arcNode(a,curvature,straighten),arcNode(b,curvature,straighten),t)+aroundAxis(residual,turn,-arc);
 }else pivot.xz*=straighten;
 pivot=aroundAxis(aroundAxis(pivot,turn,tilt),vec3(0,1,0),stemSettings.y)*stemSettings.z;
 if(trunk)return pivot;
 vec3 delta=p-aFork.xyz;
 float reach=length(delta);
 if(reach<1e-8)return pivot;
 delta=aroundAxis(aroundAxis(delta,turn,tilt-arc),vec3(0,1,0),stemSettings.y);
 float aim=branchSettings.x;
 if(uBotBend.x!=0.){
  float arc=1.-exp(-2.2*reach);
  aim=mix(aim,sign(uBotBend.x),abs(uBotBend.x)*arc);
 }
 if(aim!=0.){
  vec2 h=delta.xz;float lateral=length(h);
  vec2 heading=lateral>1e-8?h/lateral:vec2(1.,0.);
  float elevation=atan(delta.y,lateral);
  elevation=mix(elevation,sign(aim)*1.48,abs(aim));
  delta=reach*vec3(heading.x*cos(elevation),sin(elevation),heading.y*cos(elevation));
 }
 delta=aroundAxis(delta,vec3(0,1,0),branchSettings.y);
 return pivot+delta*branchSettings.z;
}
vec3 plantPose(vec3 local,float jitter,float nativeHeight,vec3 stemSettings){
 float height=local.y/2.77;
 vec2 lateral=local.xz;
 local.xz*=.2+1.5*uCrown.y;
 if(uBotMotion.y!=0.){
  vec3 bendDirection=aroundAxis(aroundAxis(vec3(1,0,0),vec3(0,0,1),min(0.,stemSettings.x)*3.14159265),vec3(0,1,0),stemSettings.y);
  float heightSquared=nativeHeight*nativeHeight;
  if(abs(uBotMotion.y)>1.){
   float at=fract(24.*aFork.y/2.77);
   heightSquared+=smoothstep(1.,1.1,abs(uBotMotion.y))*at*(1.-at)/(24.*24.);
  }
  local+=bendDirection*(heightSquared*clamp(uBotMotion.y,-1.,1.)*.54*stemSettings.z);
 }
 // Deform the attachment point and its flower with the same continuous
 // field. The upright stem bends as one piece while lateral shoots lag.
 float time=uBotMotion.z+jitter;
 float flex=height*height;
 float shootLag=dot(lateral,vec2(2.15,-1.62));
 vec2 sway=vec2(sin(time+height*2.3),.53*cos(time+height*3.1));
 vec2 secondary=vec2(
  sin(2.*time+height*3.8+shootLag)-sin(2.*time+height*3.8),
  cos(2.*time-height*2.7+shootLag)-cos(2.*time-height*2.7)
 );
 local.xz+=uBotMotion.x*flex*(.82*sway+.17*secondary);
 local.y+=uBotMotion.x*flex*.065*sin(time+height*2.8+shootLag)*clamp(length(lateral),0.,1.);
 return local;
}
uniform vec3 uBotSeeds;
void main(){
#ifdef BOTANICAL_ANCHORS
 point=vec4(0.);pigment=vec4(0.);
#endif
 vec2 uv=aQuad;vKind=aOrgan.x;vAlpha=1.;vUV=vec2(0);vViewNormal=vec3(0,0,1);vOpen=0.;vTilt=aShape.y;
 vPetalLight=vec3(1);vFilter=0.;float area=1.;
 vPetalRight=vec3(1,0,0);vPetalView=vec3(0,0,1);vTransmissionA=vec4(1);vTransmissionB=vec4(1);
 int id=gl_InstanceID%uShootCount;
 float shoot=float(id),angle=shoot*2.399963,rand=fract(sin(shoot*93.71)*25694.7);
 float strength=aFork.w>0.?smoothstep(aFork.w-1.,aFork.w,uCrown.z):1.;
#ifndef BOTANICAL_ANCHORS
 if(vKind>1.5&&!uLeafMesh){gl_Position=vec4(3,3,3,1);return;}
#endif
 if((vKind<.5||aFork.w>0.)&&aShape.z>=0.)strength*=smoothstep(aShape.z-.035,aShape.z+.035,uCrown.x)*smoothstep(0.,.04,uCrown.x);
 float development=vKind<.5?(aOrgan.w>.5?uDevelopment.x:uDevelopment.y):(vKind>1.5?uDevelopment.z:uDevelopment.w);
 float age=clamp(development*(1.+.07*rand)-.07*rand,0.,1.);
 float visible=age-aStart.w;
 if(vKind>1.5)strength*=smoothstep(aOrgan.z-.035,aOrgan.z+.035,uPetals.w)*min(1.,uPetals.w*40.);
 if(vKind>.5&&vKind<1.5){
  strength*=smoothstep(aOrgan.z-.03,aOrgan.z+.03,uPetals.x)*min(1.,uPetals.x*40.);
  visible-=uPetals.z*(.985-aStart.w)*(.30+.50*aOrgan.w);
 }
 if(visible<=0.||strength<.001){gl_Position=vec4(3,3,3,1);return;}
 vec3 center=vec3(uFrame.yz,0.),up=rotatePlant(vec3(0,1,0));
 vec3 base=vec3(.11*cos(angle)*min(1.,shoot),-1.38,.11*sin(angle)*min(1.,shoot));
 vec3 freeRoot=center+rotatePlant(base*plantAxes())*uFrame.x*uPlant.y;
 vec3 root=freeRoot,host=freeRoot;
 float attachment=0.;
 vec3 axis=up,side=rotatePlant(vec3(1,0,0)),front=rotatePlant(vec3(0,0,1));
 vec3 rootPigment=uPalette[0];
 if(uPlant.x>0.){
  int index=id%max(1,int(uPlant.w));
  vec4 hit=uPlant.w>0.?texelFetch(uPlantAnchors,ivec2(index*2,0),0):vec4(0.);
  if(hit.w>0.){
   attachment=uPlant.x;host=hit.xyz;
   rootPigment=mix(rootPigment,texelFetch(uPlantAnchors,ivec2(index*2+1,0),0).rgb,attachment);
   root=mix(freeRoot,host,attachment);
   vec3 radial=host-center;
   vec3 outward=length(radial)>1e-6?normalize(radial):up;
   vec3 target=normalize(outward+up*.12);
   float vertical=dot(up,target);
   vec3 lateral=target-up*vertical;
   float horizontal=length(lateral);
   vec3 turn=horizontal>1e-5?lateral/horizontal:side;
   float tilt=attachment*atan(horizontal,vertical),ct=cos(tilt),st=sin(tilt);
   // Carry the entire shoot frame through the tilt. Switching reference
   // axes near a pole would spin a flowering branch as its support moves.
   axis=up*ct+turn*st;
   vec3 change=turn*(ct-1.)-up*st;
   side+=dot(side,turn)*change;
   front+=dot(front,turn)*change;
  }else{
   strength*=1.-uPlant.x;
   if(strength<.001){gl_Position=vec4(3,3,3,1);return;}
  }
 }
 float cs=cos(angle),ss=sin(angle);mat3 basis=mat3(side*cs+front*ss,axis,front*cs-side*ss);
 float size=mix(1.,.55+.3*rand,min(1.,shoot)) * mix(1.,.47,attachment);
 float physical=size*uFrame.x*uPlant.y;
 bool warp=uGeometryEnabled.w>0.||any(notEqual(uWarp.xyz,vec3(0.)));
 bool field=uForceCount>0||uDynAmount>0.||spatialWarpActive();
 vec3 basalOffset=warp?plantCurveOffset(vec3(0.)):vec3(0.);
 // Host positions already include all world-space motion. Add only the
 // relative field displacement from the root to each point of this shoot.
 vec3 fieldAtRoot=root,worldRoot=root;
 if(field&&attachment>0.){
  fieldAtRoot=plantField(root);
  worldRoot=attachment==1.?host:mix(plantField(freeRoot),host,attachment);
 }
 bool shapeEnd=vKind<.5;
 bool trunk=shapeEnd&&aOrgan.w>.5;
 vec3 organAxis=aEnd.xyz;
 if(vKind>.5&&vKind<1.5){
  float y=clamp(aShape.w*2.-1.,-1.,1.),horizontal=sqrt(max(0.,1.-y*y));
  organAxis=vec3(horizontal*cos(aShape.y),y,horizontal*sin(aShape.y));
 }
 vec3 stemSettings=vec3(0.,0.,1.),branchSettings=vec3(0.,0.,1.);
 if(uSculptWood){
  float stemId=shoot*81.3+uSeed*.073+1.4;
  float forkId=dot(aFork.xyz,vec3(79.1,129.7,61.3))+stemId;
  stemSettings=vec3(clamp(uBotDirection.x+.39*uBotVariation.x*woodNoise(stemId),-1.,1.),
   uBotAzimuth.x+1.8*uBotVariation.x*woodNoise(stemId+9.3),uBotDimensions.x*(1.+.46*uBotVariation.x*woodNoise(stemId+7.9)));
  branchSettings=vec3(clamp(uBotDirection.y+.67*uBotVariation.y*woodNoise(forkId),-1.,1.),
   uBotAzimuth.y+2.55*uBotVariation.y*woodNoise(forkId+9.3),uBotDimensions.y*(1.+.59*uBotVariation.y*woodNoise(forkId+7.9)));
 }
 bool bendOrgan=warp||field||uSculptWood||uBotMotion.x!=0.||uBotMotion.y!=0.;
 int positionCount=shapeEnd||bendOrgan?2:1;
 vec3 positions[2];
 for(int i=0;i<positionCount;i++){
  vec3 samplePoint=i==0?aStart.xyz:shapeEnd?aEnd.xyz:aStart.xyz+.001*organAxis;
  float nativeHeight=samplePoint.y/2.77;
  if(uSculptWood){
   bool stemLeaf=vKind>1.5&&aShape.z<0.;
   if(stemLeaf&&i==1){
    // A leaf growing directly from the main stem inherits its orientation,
    // independently of the shape or length of the lateral branches.
    samplePoint=sculptWood(aStart.xyz,true,stemSettings,branchSettings)+
     aroundAxis(aroundAxis(.001*organAxis,vec3(0,0,1),min(0.,stemSettings.x)*3.14159265-stemCurvature()*aStart.y/2.77),vec3(0,1,0),stemSettings.y);
   }else samplePoint=sculptWood(samplePoint,trunk||stemLeaf,stemSettings,branchSettings);
  }
  vec3 local=plantPose(samplePoint,angle,nativeHeight,stemSettings);
  if(warp)local+=plantCurveOffset(local)-basalOffset;
  vec3 world=root+basis*(local*plantAxes()*physical);
  positions[i]=world;
  if(field){
   vec3 moved=plantField(world);
   positions[i]=attachment>0.?worldRoot+(moved-fieldAtRoot):moved;
  }
 }
 vec3 start=positions[0];
 float branchWidth=.2+1.5*uCrown.y;
 vec3 localScale=plantAxes()*vec3(branchWidth,1.,branchWidth);
 vec3 tangent=positionCount==2?positions[1]-start:basis*(organAxis*localScale);
 tangent=dot(tangent,tangent)>1e-16?normalize(tangent):axis;
 float woodWidth=physical*uPlant.z*(trunk?uBotOrganShape.x:uBotOrganShape.y);
 float organSize=vKind>1.5?uBotDimensions.z:uPetals.y;
 vec3 bladeSide=vec3(1,0,0),meridian=vec3(0,0,1);
 if(!shapeEnd){
  bool leaf=vKind>1.5;
  vec3 restAxis=normalize(basis*(organAxis*localScale));
  vec3 reference=leaf?front:side,alternate=leaf?side:front;
  reference=abs(dot(restAxis,reference))>(leaf?.94:.90)?alternate:reference;
  // Carry the material frame from the native organ, including through a
  // pole, so that a moving leaf or corolla cannot flip its roll mid-track.
  bladeSide=normalize(cross(restAxis,reference));
  vec3 restMeridian=cross(restAxis,axis),newMeridian=cross(tangent,axis);
  restMeridian=dot(restMeridian,restMeridian)>1e-12?normalize(restMeridian):front;
  newMeridian=dot(newMeridian,newMeridian)>1e-12?normalize(newMeridian):restMeridian;
  bladeSide=dot(bladeSide,restMeridian)*newMeridian+
   dot(bladeSide,cross(restAxis,restMeridian))*cross(tangent,newMeridian);
  float variability=leaf?uBotVariation.z:uBotVariation.w;
  float direction=leaf?uBotDirection.z:uBotDirection.w,azimuth=leaf?uBotAzimuth.z:uBotAzimuth.w;
  if(variability>0.){
   float organId=aOrgan.w*173.5+aShape.y*9.7+shoot*23.9;
   direction=clamp(direction+variability*.65*woodNoise(organId),-1.,1.);
   azimuth+=variability*2.4*woodNoise(organId+3.1);
   organSize*=1.+variability*.58*woodNoise(organId+5.9);
  }
  meridian=aimOrgan(tangent,bladeSide,axis,cross(axis,newMeridian),direction,azimuth);
 }
#ifdef BOTANICAL_ANCHORS
 float radius=aShape.x*physical*organSize*sqrt(smoothstep(0.,vKind>1.5?.090:.077,visible));
 if(vKind<.5){
  vec3 end=positions[1];
  float at=(uMistAnchors?(float(gl_VertexID)+.5)*.25:.5)*clamp(visible/max(.00001,aEnd.w-aStart.w),0.,1.);
  radius=mix(aShape.x,aShape.y,at)*woodWidth;
  start=mix(start,end,at);
 }
 if(uMistAnchors&&vKind>.5){
  // Sample the blade arc or the opened cup in its own moving frame.
  float a=fract(float(gl_InstanceID)*.75487766+float(gl_VertexID)*.56984);
  float b=fract(float(gl_InstanceID)*.381966+float(gl_VertexID)*.23607);
  if(vKind>1.5){
   float turn=a*uBotBend.y*2.82;
   vec3 blade=tangent*a;
   if(abs(turn)>.0001)blade=a*(tangent*sin(turn)+cross(meridian,tangent)*(1.-cos(turn)))/turn;
   start+=radius*(blade+aroundAxis(bladeSide,meridian,turn)*(.17*(2.*b-1.)*uBotDimensions.w*sin(a*3.141593)));
   radius*=.095;
  }else{
   float petals=max(1.,uPetalShape.x>0.?uPetalShape.x:5.);
   float theta=6.283185*(aOrgan.w+(floor(a*petals)+(fract(a*petals)-.5)*uPetalShape.y)/petals);
   float open=clamp(smoothstep(0.,.077,visible)-.32*uBotBend.z,0.,1.);
   vec3 axis=cos(theta)*bladeSide+sin(theta)*cross(tangent,bladeSide);
   float radial=sqrt(b)*mix(.19,.89,open)*mix(.28,1.,uPetalOpacity);
   start+=radius*(axis*radial+tangent*uBotOrganShape.z*(.07+b*(.94-.5*open)));
   radius*=.12;
  }
 }
 if(geometrySection(plantLocal(start))<=0.){
  vec2 octant=tangent.xy/dot(abs(tangent),vec3(1.));
  if(tangent.z<0.)octant=(1.-abs(octant.yx))*mix(vec2(-1.),vec2(1.),step(0.,octant));
  vec2 encoded=floor((octant*.5+.5)*1023.+.5);
  point=vec4(start,1.+max(0.,radius));
  vec3 flowerPigment=mix(organPigment(aOrgan.y),uPetalTint.rgb,uPetalTint.a*uPetalOpacity);
  pigment=vec4(vKind<.5||vKind>1.5?rootPigment:flowerPigment,encoded.x+1024.*encoded.y);
 }
 gl_Position=vec4(0.,0.,0.,1.);
 return;
#endif
 float flowerAge=clamp(uDevelopment.w*(1.+.07*rand)-.07*rand,0.,1.);
 float shadowAge=flowerAge-uPetals.z*.20*(1.-flowerAge);
 vec4 cohorts=smoothstep(vec4(.27,.44,.60,.77),vec4(.47,.64,.80,.97),vec4(shadowAge));
 // The calyx and anthers keep a small optical cross section when petals are clear.
 float cover=uPetals.x*uPetals.y*uPetals.y*(.09+.91*uPetalArea*uPetalOpacity);
 vec3 eye=normalize(mix(vec3(0,0,7.5)-start,vec3(0,0,7.5),uStudioPerspective));
 if(uVolumeDolly>0.)eye=volumeViewDirection(start,uResolution,uVolumeCameraProjection,uVolumeDolly);
 vec3 towardNegative=vec3(0),towardPositive=vec3(0);
 if(!uGatherExtinction&&uFastBloom)sampleColumns(aStart.xyz,shadowAge,towardNegative,towardPositive);
 if(!uGatherExtinction&&cover>.001&&uFinish.y>0.){
  float energy=0.,passed=0.;
  for(int k=0;k<uLightCount;k++){
   vec3 delta=uLights[k].xyz-start;
   vec3 ray=normalize(transpose(basis)*normalize(delta)/localScale);
   float tau=(uFastBloom?axialDepth(ray,towardNegative,towardPositive):bloomPath(aStart.xyz,ray,cohorts))*cover;
   float scatter=clamp(.65*uSharedLightResponse.z+.40*uSharedLightResponse.w,0.,1.);
   float direct=exp(-tau*.72);
   float transmission=direct+.10*scatter*(exp(-.16*tau)-direct);
   if(k<4)vTransmissionA[k]=transmission;else vTransmissionB[k-4]=transmission;
   float flux=uLights[k].w*lightWindow(k,delta)*dot(uLightColors[k],vec3(.21,.72,.07))/(1.+.12*dot(delta,delta));
   energy+=flux;passed+=flux*transmission;
  }
  if(energy>.001)vPetalLight=vec3(mix(.43,1.04,sqrt(passed/energy)));
 }
 vDepthWeight=exp(clamp((start.z-center.z)/max(.25,physical)*2.6,-4.,4.));
 vec3 dye=mix(rootPigment,uPalette[0],smoothstep(0.,2.2,aStart.y));vec4 clip;
 // Carry the undeformed coordinates of each organ through wind,
 // bending and brush displacements. Zoom must not change its grain count.
 vRest=vec4(aStart.xyz+shoot*vec3(.673,.189,.341),aShape.x*organSize);
 vec2 sectionOffset=vec2(0.);
 if(vKind<.5){
  float t=uv.x*clamp(visible/max(.00001,aEnd.w-aStart.w),0.,1.);
  vec3 end=positions[1];
  vPosition=mix(start,end,t);clip=plantProject(vPosition);
  vec2 direction=(clipNdc(plantProject(end))-clipNdc(plantProject(start)))*uResolution;
  vec2 normal=normalize(vec2(-direction.y,direction.x)+vec2(1e-8));
  float worldRadius=mix(aShape.x,aShape.y,t)*woodWidth;
  sectionOffset=normal*uv.y*worldRadius;
  vRest.xyz+=t*(aEnd.xyz-aStart.xyz)+vec3(uv.y*mix(aShape.x,aShape.y,t),0.,0.);
  float px=.5*abs(clipNdc(plantProject(vPosition+vec3(worldRadius,0,0))).x-clipNdc(clip).x)*uResolution.x;
  float coc=.5*particleDefocus(vPosition);
  // Keep a bead readable even when its supporting branch is subpixel.
  float beadRadius=uBotSeeds.x*uBotSeeds.z*exp(-px*1.6);
  px+=beadRadius*.85;
  float halfWidth=sqrt((px+.37)*(px+.37)+coc*coc+.25);clip.xy+=normal*uv.y*halfWidth*2.*clip.w/uResolution;
  vUV=vec2(t,uv.y);vAlpha=strength*clamp(1.34*px/halfWidth,.0,1.);
  vViewNormal=vec3(normal*.7,0.7);
  float tipColor=clamp((aStart.y/2.77-.58)*.28,0.,.13);
  dye=mix(dye,organPigment(aOrgan.y),tipColor)*(.74+.40*aShape.w);
 }else{
  float open=smoothstep(0.,vKind>1.5?.090:.077,visible);
  float extentUV=uPetalShape.w;
  float radius=aShape.x*physical*organSize*sqrt(open);
  if(vKind>1.5){
   float turn=uv.x*uBotBend.y*2.82;
   vRest.xy+=vec2(uv.x,.17*uv.y*uBotDimensions.w)*vRest.w;
   vec3 blade=tangent*uv.x;
   if(abs(turn)>.0001)blade=uv.x*(tangent*sin(turn)+cross(meridian,tangent)*(1.-cos(turn)))/turn;
   vec3 across=aroundAxis(bladeSide,meridian,turn);
   float width=radius*uBotDimensions.w;
   vPosition=start+blade*radius+across*(.17*uv.y*width);
   if(uBotBend.y!=0.)vViewNormal=normalize(cross(across,aroundAxis(tangent,meridian,turn)));
  }else{
   vec3 n=tangent;
   vec3 x=bladeSide;
   mat3 flowerFrame=mat3(x,cross(n,x),n);
   vec3 camX=normalize(cross(vec3(0,1,0),eye)),camY=cross(eye,camX);
   vPetalView=transpose(flowerFrame)*eye;vPetalRight=transpose(flowerFrame)*camX;
   vTilt=fract(aOrgan.w+.38197*aOrgan.z);
   vOpen=open*mix(.66,1.,fract(8.13*vTilt))*(vKind>1.20?.22:1.);
   vViewNormal=n;
   float depth=uBotOrganShape.z;
   vec3 mid=start+n*(radius*.35*depth);
   vec4 centerClip=plantProject(mid);
   float px=max(.00001,.5*uResolution.x*abs(clipNdc(plantProject(mid+vec3(radius,0,0))).x-clipNdc(centerClip).x));
   float represented=max(1.,-aEnd.w);
   vec2 projectedAxis=vec2(dot(camX,n),dot(camY,n));
   vec2 extent=sqrt(max(vec2(.0001),1.+(depth*depth-1.)*projectedAxis*projectedAxis));
   float projectedArea=sqrt(max(.0001,depth*depth+(1.-depth*depth)*vPetalView.z*vPetalView.z));
   float coc=.5*particleDefocus(start);
   vec2 footprint=sqrt(represented*px*px*extent*extent+.65*sqrt(represented)+coc*coc);
   area=represented*px*px*extent.x*extent.y/(footprint.x*footprint.y);
   vFilter=1.-area/represented;
   area*=mix(1.,projectedArea/(extent.x*extent.y),smoothstep(.085,.36,vFilter));
   if(vFilter>=.36&&represented>1.){
    // Filtered tips use a compact kernel. Outside this extent the
    // fragment shader's exp(-3.9*r²/width²)-.020 is exactly clipped.
    vec2 extra=max(vec2(0),uPetalVariation.xy),uniformity=max(vec2(0),-uPetalVariation.xy);
    float spread=1.+extra.x*(.10+.56*(vTilt-.5))+extra.y*(.05+.28*(vOpen-.5))-dot(uniformity,vec2(.03,.06));
    extentUV=min(extentUV,1.005*sqrt((1.+uContourSoftness)*mix(.48,spread,uPetalOpacity)));
    if(uLiveCanopy){
     // A large aggregate sprite can shade the same pixels hundreds
     // of times. Redistribute its optical weight as the camera enters.
     float zoom=smoothstep(1.2,5.,px*sqrt(represented));
     float shrink=mix(1.,inversesqrt(sqrt(represented)),zoom);
     footprint*=shrink;
     area/=shrink*shrink;
    }
   }
   vec2 petalUV=vec2(2.*uv.x-1.,uv.y)*extentUV;
   vPosition=mid+radius*1.22*(camX*(petalUV.x*extent.x)+camY*(petalUV.y*extent.y));clip=plantProject(vPosition);
   clip.xy+=2.44*petalUV*(footprint-px*extent)*clip.w/uResolution;
   vec3 immature=mix(uPalette[0],organPigment(1.),.40+.25*aOrgan.w);
   float ripening=smoothstep(.025,.16,visible*mix(.78,1.75,vTilt))*(vKind>1.20?.18:1.);
   dye=mix(immature,organPigment(aOrgan.y),ripening)*(.78+.36*aOrgan.w);
   vec3 towardEye=normalize(transpose(basis)*eye/localScale);
   float viewPath=uFastBloom?axialDepth(towardEye,towardNegative,towardPositive):bloomPath(aStart.xyz,towardEye,cohorts);
   vDepthWeight*=exp(-min(4.5,.75*cover*viewPath));
  }
  if(vKind>1.5)clip=plantProject(vPosition);
  vUV=vec2(2.*uv.x-1.,uv.y)*(vKind>1.5?1.:extentUV);
  vAlpha=strength*min(1.,visible*115.)*area;
 }
 vSectionPoint=plantLocal(vPosition+vec3(sectionOffset,0.));
 vDye=prismaKnotBands(vPosition,prismaColorLayers(vPosition,dye));gl_Position=clip;
}`;
const fragment=common=>`#version 300 es
precision highp float;precision highp int;
flat in vec4 vTransmissionA,vTransmissionB;
#define PRISMA_INCIDENT_VISIBILITY(k) ((k)<4?vTransmissionA[(k)]:vTransmissionB[(k)-4])
${common}
${livingOcclusionGLSL}
uniform vec4 uPetalShape,uPetalTint;
uniform vec4 uPlant;
uniform vec3 uPetalVariation;
uniform float uPetalOpacity,uPetalArea;
${corollaGLSL}
${BOTANICAL_SECTION_GLSL}
in vec3 vPosition,vDye,vViewNormal,vPetalLight,vSectionPoint;
flat in vec3 vPetalRight,vPetalView;
in vec2 vUV;in float vKind,vAlpha,vOpen,vFilter,vDepthWeight;
// This stable per-flower seed must not pick up fragment interpolation error.
flat in float vTilt;in vec4 vRest;
${hostedGrainGLSL}
uniform bool uStudioPick;uniform bool uGatherBloom;
uniform float uBotCore,uContourSoftness;uniform vec3 uBotSeeds;
uniform vec3 uBotOrganShape,uBotBend;
layout(location=0) out vec4 color;
layout(location=1) out float flowerExtinction;
uniform bool uGatherExtinction;
vec3 petalPigment(vec3 base,float id){
 vec3 dye=mix(base,uPetalTint.rgb,uPetalTint.a);
 if(uPetalVariation.z>0.){
  float hue=bloomHash(id+9.7),tone=bloomHash(id+12.3);
  // The first stop is also a valid contrasting petal pigment. A single
  // stop can still give lighter and darker petals of the chosen colour.
  float stop=hue*float(max(0,uPaletteCount-1));
  int index=int(stop);
  vec3 paletteTone=mix(uPalette[index],uPalette[min(index+1,uPaletteCount-1)],fract(stop));
  vec3 varied=mix(dye,paletteTone,uPaletteCount>1?.77:.0);
  varied=mix(varied,vec3(1.),.24*tone*tone)*(.54+.46*tone);
  dye=mix(dye,varied,uPetalVariation.z);
 }
 return dye;
}
void main(){
 vec3 materialPoint=vRest.xyz;
 float coverage=vAlpha*uBotCore;vec3 dye=vDye,n=vViewNormal;
 coverage*=botanicalSectionOpacity(vSectionPoint);
 if(uGeometrySkin.x>0.){
  float materialDepth=vKind<.5||vKind>1.5?abs(vUV.y):length(vUV);
  float thickness=uGeometrySkin.y*(1.-uGeometrySkin.z*.85*min(1.,length(vSectionPoint.xy)));
  float interior=max(0.,.68-thickness*2.7);
  coverage*=mix(1.,smoothstep(interior-.06,interior+.06,materialDepth),uGeometrySkin.x);
 }
 if(vKind<.5){coverage*=1.-smoothstep(.42-uContourSoftness*.9,1.,abs(vUV.y));n=normalize(vec3(n.xy*vUV.y,sqrt(max(.02,1.-vUV.y*vUV.y))));}
 else if(vKind<1.5){
  float facing=abs(vPetalView.z),radial=dot(vUV,vUV);
  // Widen the subpixel footprint at constant integrated energy.
  float width2=1.+uContourSoftness;
  float opening=clamp(vOpen-.32*uBotBend.z,0.,1.);
  float petalMass=.91*uPetalArea*uPetalOpacity,totalMass=.09+petalMass;
  vec2 extra=max(vec2(0),uPetalVariation.xy),uniformity=max(vec2(0),-uPetalVariation.xy);
  float spread=1.+extra.x*(.10+.56*(vTilt-.5))+extra.y*(.05+.28*(vOpen-.5))-dot(uniformity,vec2(.03,.06));
  spread=mix(.48,spread,uPetalOpacity);
  width2*=spread;
  float kernel=max(0.,exp(-3.9*radial/width2)-.020)/width2*mix(.53,1.54,opening)*mix(.66,1.,facing)*totalMass;
  float integrated=smoothstep(.085,.36,vFilter);
  vec3 filteredDye=dye;
  if(integrated>0.&&(uPetalTint.a>0.||uPetalVariation.z>0.||uPetalOpacity<1.)){
   float remaining=.09*(1.-uPetalOpacity)/totalMass;
   filteredDye=mix(petalPigment(dye,vTilt*19.),mix(dye,uPalette[0],.78),remaining);
  }
  vec3 eye=normalize(mix(vec3(0,0,7.5)-vPosition,vec3(0,0,7.5),uStudioPerspective));
  if(uVolumeDolly>0.)eye=volumeViewDirection(vPosition,uResolution,uVolumeCameraProjection,uVolumeDolly);
  vec3 right=normalize(cross(vec3(0,1,0),eye)),up=cross(eye,right);
  vec3 microNormal=normalize(vViewNormal+.50*eye);
  if(integrated<.999){
   vec3 py=cross(vPetalView,vPetalRight);
   float depth=uBotOrganShape.z;
   vec3 invScale=vec3(1.,1.,1./depth);
   vec2 projectedAxis=vec2(vPetalRight.z,py.z);
   vec2 extent=sqrt(max(vec2(.0001),1.+(depth*depth-1.)*projectedAxis*projectedAxis));
   vec3 plane=vec3(0,0,.35)+1.22*invScale*(vPetalRight*(vUV.x*extent.x)+py*(vUV.y*extent.y));
   BloomHit core,petals;vec2 transmission;
   float petalEdge=clamp(fwidth(vUV.x)*.55,.007,.28)+.2*uContourSoftness;
   corolla(plane,normalize(vPetalView*invScale),vTilt,vOpen,uBotBend.z,petalEdge,core,petals,transmission);
   // Recover the visible 3D hit in the flower frame, not its billboard.
   float travel=max(core.nearest,petals.nearest);
   materialPoint+=(plane+normalize(vPetalView*invScale)*max(-3.,travel))*vRest.w;
   float silhouette=max(core.coverage,petals.coverage),petalShare=petals.nearest>core.nearest?1.:0.;
   if(uPetalOpacity<1.){
    silhouette=1.-(1.-core.coverage)*transmission.x;
    petalShare=clamp((silhouette-core.coverage*transmission.y)/max(.00001,silhouette),0.,1.);
   }
   coverage*=mix(silhouette,kernel,integrated);
   if(coverage<.0002)discard;
   vec3 hit=normalize(mix(core.normal,petals.normal,petalShare)*invScale);
   n=normalize(mix(right*dot(hit,vPetalRight)+up*dot(hit,py)+eye*dot(hit,vPetalView),microNormal,integrated));
   vec3 coreDye=core.material.x<.5?mix(dye,uPalette[0],.78):mix(dye,mix(uPalette[0],vec3(1),.64),.8);
   vec3 petalDye=petalPigment(dye,petals.material.y)*mix(.89,1.12,(petals.material.x-1.)/.35);
   dye=mix(mix(coreDye,petalDye,petalShare),filteredDye,integrated);
  }else{coverage*=kernel;n=microNormal;dye=filteredDye;}
 }else{
  float blade=pow(max(0.,1.-vUV.x*vUV.x),.85);
  float feather=uContourSoftness*blade;
  coverage*=1.-smoothstep(blade-.09-feather,blade+.04+feather,abs(vUV.y));
  n=uBotBend.y!=0.?normalize(vViewNormal):normalize(vec3(.3*sign(vUV.y),.4,.84));dye*=.74+.28*(1.-abs(vUV.y));
 }
 coverage*=uFinish.z*livingVisibility(vPosition.z);
 if(coverage<.0002||dynamicsBarrier(vPosition)>.0001)discard;
 vec3 reliefGain=vec3(1.);
 if(uBotSeeds.x>0.){
  vec3 q;float edge;
  vec3 coord=materialPoint*uBotSeeds.y+vec3(2.83,6.17,8.52);
  float footprint=max(length(dFdx(coord)),length(dFdy(coord)));
  coverage*=hostRelief(coord,uBotSeeds.z,footprint,uBotSeeds.x,reliefGain,q,edge);
 }
 coverage=clamp(coverage,0.,1.);
 if(uStudioPick){if(coverage<.012)discard;color=vec4(vPosition,vKind<.5?4.:vKind>1.5?6.:5.);flowerExtinction=0.;return;}
 if(uGatherExtinction){
  flowerExtinction=-log(max(.0002,1.-coverage));
  color=vec4(flowerExtinction,0.,0.,0.);return;
 }
 if(uSpatialAmounts.w!=0.){
  vec3 local=vSectionPoint*max(vec3(.06),vec3(uForm.xy,uForm.z*uForm.w))*uPlant.y;
  dye=spatialFieldColor(dye,spatialFieldValue(local));
 }
 vec3 lit=shadeParticle(dye,vPosition,normalize(n))*mix(vec3(1),vPetalLight,clamp(uFinish.y,0.,1.));
 lit*=reliefGain;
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

// Dense, subpixel umbels may share a filtered sample in a live arrangement.
// Both ends of a terminal pedicel use its flower position as the identity,
// so the representative remains attached throughout the animation.
function tipRank(data,i){
 let hash=Math.imul(Math.round(data[i]*65536),73856093)^Math.imul(Math.round(data[i+1]*65536),19349663)^Math.imul(Math.round(data[i+2]*65536),83492791);
 hash=Math.imul(hash^(hash>>>16),0x45d9f3b);
 return ((hash^(hash>>>16))>>>0)/4294967296;
}
function liveBotanicalGraph(graph,stride){
 const result={counts:[]},axes=new Set();
 for(let i=0;i<graph.stems.length;i+=16)if(graph.stems[i+8]>=.00115)axes.add(graph.stems[i+11]);
 for(const [kind,key] of ['stems','organs'].entries()){
  const src=graph[key],bins=graph.counts[kind],counts=new Uint32Array(bins.length);
  const forkKey=kind?'organForks':'stemForks',forks=graph[forkKey];
  const dst=new Float32Array(src.length),dstForks=new Float32Array(forks.length);let out=0,ordinal=0;
  for(let bin=0;bin<bins.length;bin++){
   for(;ordinal<bins[bin];ordinal++){
    const i=16*ordinal;
    const terminal=!kind&&Math.abs(src[i+9]-.43*src[i+8])<.0000001;
    const fine=forks[ordinal*4+3]===0&&(kind?src[i+7]>0:terminal||!axes.has(src[i+11]));
    if(fine){
     const rank=kind||terminal?tipRank(src,kind?i:i+4):(Math.imul(Math.floor(src[i+11]*16777216),0x45d9f3b)>>>0)/4294967296;
     if(rank>=1/stride)continue;
    }
    dst.set(src.subarray(i,i+16),out);
    dstForks.set(forks.subarray(ordinal*4,ordinal*4+4),out/4);
    if(fine&&kind)dst[out+7]=-stride;
    if(fine&&!kind){
     const width=Math.min(3,Math.sqrt(stride));
     dst[out+8]*=width;dst[out+9]*=width;
    }
    out+=16;
   }
   counts[bin]=out/16;
  }
  result[key]=dst.slice(0,out);result[forkKey]=dstForks.slice(0,out/4);result.counts.push(counts);
 }
 return result;
}
function petalBounds(s){
 // Enlarge only edited billboards; the ray intersection stays in the same
 // local coordinates when extra space is needed for a long or broad lobe.
 if(s.botPetalOpacity===0)return 1.;
 return 1.+.73*Math.max(0,s.botPetalSizeVariation??0)+.20*Math.max(0,(s.botPetalWidth??1)-1)+
  .14*Math.abs(s.botPetalTip??0)+.12*Math.max(0,s.botPetalFoldVariation??0);
}
function liveBotanicalStride(o,s,shoots){
 // Keep the budget fixed for a generated take. Zoom, sound and the output
 // resolution must not continuously swap the graph as it crosses a threshold.
 // The same ranked tips and their stems carry the integrated footprint.
 if(o.liveBotany)return liveStride(shoots,o.performancePlant);
 if(!o.botanicalPreview||shoots<2)return 1;
 const extent=Math.max(s.stretchX??1,s.stretchY??1,s.stretchZ??1);
 const blossom=(s.botFlowerSize??1)*Math.max(1,s.botFlowerDepth??1)*(1.+.58*(s.botFlowerVariation??0))*petalBounds(s);
 const px=.003*Math.min(o.width,o.height)*(s.scale??1)*(s.structWeaveReach??1)*blossom*extent*(1.-.5*(s.botAttach??1));
 if(px>2.2)return 1;
 const group=shoots>=8?12:shoots>=4?6:3;
 return px>1.3?Math.ceil(group*.5):group;
}

export function bindBotanicalPose(o,p,s,phase,texture){
 const development=botanicalAges(s),shoots=Math.max(1,Math.min(12,Math.round(s.botShoots??1)));
 o.settings(p,s,phase);o.tex(p,'uPlantAnchors',texture,3);
 o.gl.uniform1i(o.loc(p,'uShootCount'),shoots);
 o.u(p,'uDevelopment',...development);
 bindBotanicalSpace(o,p,s);
 o.u(p,'uCrown',s.botBranching??.65,s.botSpread??.55,s.botBranchDepth??0,0);
 o.u(p,'uPetals',s.botBloom??.8,s.botFlowerSize??1,s.botBloomDelay??.56,s.botLeaves??.45);
 const petalCount=Math.min(12,Math.max(0,Math.round(s.botPetalCount??0))),width=s.botPetalWidth??1,tip=s.botPetalTip??0;
 o.u(p,'uPetalShape',petalCount,width,tip,petalBounds(s));
 o.u(p,'uPetalVariation',s.botPetalSizeVariation??0,s.botPetalFoldVariation??0,s.botPetalColorVariation??0);
 o.u(p,'uPetalTint',...linearRgb(s.botPetalTintColor??'#ffffff'),s.botPetalTintAmount??0);
 o.u(p,'uPetalOpacity',s.botPetalOpacity??1);
 // A dense head filters the projected areas of overlapping petals. The
 // power accounts for overlap as additional or wider lobes fill the crown.
 const area=Math.pow(width*(petalCount?petalCount/5:1),.70)*(1.-.19*tip)*(1.+.16*Math.max(0,s.botPetalSizeVariation??0));
 o.u(p,'uPetalArea',area);
 const parts=['Stem','Branch','Leaf','Flower'];
 const values=(suffix,unit=1)=>parts.map(part=>(s['bot'+part+suffix]??0)*unit);
 o.u(p,'uBotDirection',...values('Direction'));
 o.u(p,'uBotAzimuth',...values('Azimuth',Math.PI/180));
 o.u(p,'uBotVariation',...values('Variation'));
 o.u(p,'uBotDimensions',s.botStemLength??1,s.botBranchLength??1,s.botLeafSize??1,s.botLeafWidth??1);
 o.u(p,'uBotOrganShape',s.botStemWidth??1,s.botBranchWidth??1,s.botFlowerDepth??1);
 o.u(p,'uBotBend',s.botBranchBend??0,s.botLeafBend??0,s.botFlowerBend??0);
 const sculptWood=Math.abs(s.stemBend??0)>1||(s.botStemLength??1)!==1||(s.botBranchLength??1)!==1||s.botStemDirection||s.botBranchDirection||
  s.botStemAzimuth||s.botBranchAzimuth||s.botStemVariation||s.botBranchVariation||s.botBranchBend;
 o.gl.uniform1i(o.loc(p,'uSculptWood'),sculptWood?1:0);
 if(Math.abs(s.stemBend??0)>1){
  const spine=o.surfaceWeb?.botanical?.graph?.spine;
  if(spine)o.gl.uniform3fv(o.loc(p,'uTrunkSpine[0]'),spine);
 }
 return development;
}

// Subdivide only the blades. A plant can carry hundreds of thousands of
// subpixel flower billboards but comparatively few articulated leaves.
const bladeSections=12;
function bladeRecords(graph){
 const records=[],forks=[],counts=new Uint32Array(ageBins);
 let ordinal=0;
 for(let bin=0;bin<ageBins;bin++){
  for(;ordinal<graph.counts[1][bin];ordinal++){
   const i=ordinal*16;
   if(graph.organs[i+12]<=1.5)continue;
   records.push(...graph.organs.subarray(i,i+16));
   forks.push(...graph.organForks.subarray(ordinal*4,ordinal*4+4));
  }
  counts[bin]=records.length/16;
 }
 return {records:new Float32Array(records),forks:new Float32Array(forks),counts};
}

// Generated banks can play two canopies plus two volume passes. Keep
// one stable, area-compensated set of fine tips per seed through the
// crossfade. The full graph remains available for anchors and exports.
const liveStride=(shoots,performancePlant)=>Math.min(32,(performancePlant?6:4)*shoots);
// This data contains only typed arrays and scalar metadata, never a GL handle.
export function prepareBotanicalGeometry({seed,shoots,order,performancePlant}){
 const graph=botanicalGraph(seed),stride=liveStride(shoots,performancePlant);
 const field=flowerDensity(graph.organs,graph.organForks,order);
 field.columns=flowerColumns(field);
 return {seed,graph,stride,order,field,leaves:bladeRecords(graph),reduced:liveBotanicalGraph(graph,stride)};
}

export class BotanicalPass{
 constructor(owner,common){
  this.owner=owner;this.gl=owner.gl;this.program=owner.program(botanicalVertex(common),fragment(common),null,true);
  // On D3D11 switching to a second colour attachment can trigger an
  // extra synchronous compile even after COMPLETION_STATUS_KHR. Keep
  // location 0 for both optical integrals in the live mixer.
  this.split=!!owner.featureVariant?.liveColumns;
  this.resolve=owner.float?owner.program(resolveVertex,resolveFragment):null;
  const gl=this.gl;
  this.buffers=Array.from({length:3},()=>gl.createBuffer());
  this.forks=Array.from({length:3},()=>gl.createBuffer());
  this.vaos=Array.from({length:3},()=>gl.createVertexArray());
  this.geometries=[1,bladeSections].map(segments=>{
   const vertices=[];
   for(let i=0;i<segments;i++){
    const a=i/segments,b=(i+1)/segments;
    // A strip preserves the diagonal and winding of both triangles while
    // evaluating the heavy flower vertex shader four times instead of six.
    if(segments===1)vertices.push(b,-1,b,1,a,-1,a,1);
    else vertices.push(a,-1,b,-1,b,1,a,-1,b,1,a,1);
   }
   const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
   return buffer;
  });
 }
 releaseLayer(){
  this.gatherUnsupported=false;
  if(!this.gather)return;
  const gl=this.gl;
  gl.deleteTexture(this.gather.texture);gl.deleteTexture(this.gather.tau);
  this.owner.pendingTargets?.delete(this.gather.fbo);
  if(this.gather.tauFbo){
   this.owner.pendingTargets?.delete(this.gather.tauFbo);
   gl.deleteFramebuffer(this.gather.tauFbo);
  }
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
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,layer.depth);
   if(this.split){
    this.gather.tauFbo=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.gather.tauFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tau,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,layer.depth);
   }else{
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,tau,0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
   }
   // A synchronous status query can wait for the entire driver queue.
   // In live preview validate both targets together after the frame fence.
   if(o.deferTargetChecks){
    o.pendingTargets.add(this.gather.tauFbo||this.gather.fbo);
   }else if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
    this.releaseLayer();this.gatherUnsupported=true;o.bind(layer);return false;
   }
  }
  o.bind(this.gather);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  return true;
 }
 update(seed,shoots,stride){
  const gl=this.gl,changed=seed!==this.seed;
  if(!changed&&shoots===this.shoots&&stride===this.stride)return;
  if(changed){
   const ready=this.owner.botanicalData;
   this.reduced=new Map();this.fields=new Map();this.field=null;this.columnsField=null;
   if(ready&&ready.seed===seed){
    this.graph=ready.graph;this.leaves=ready.leaves;
    this.fields.set(ready.order,ready.field);this.reduced.set(ready.stride,ready.reduced);
   }else{
    this.graph=botanicalGraph(seed);this.leaves=bladeRecords(this.graph);
   }
  }
  if(stride>1&&!this.reduced.has(stride))this.reduced.set(stride,liveBotanicalGraph(this.graph,stride));
  const graph=stride===1?this.graph:this.reduced.get(stride);this.counts=[...graph.counts,this.leaves.counts];
  for(let i=0;i<3;i++){
   gl.bindVertexArray(this.vaos[i]);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffers[i]);
   const upload=changed||(i!==2&&stride!==this.stride);
   if(upload){
    const data=i===2?this.leaves.records:i===1?graph.organs:graph.stems;
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   }
   for(let a=0;a<4;a++){
    gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,64,a*16);gl.vertexAttribDivisor(a,shoots);
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,this.forks[i]);
   if(upload)gl.bufferData(gl.ARRAY_BUFFER,i===2?this.leaves.forks:i===1?graph.organForks:graph.stemForks,gl.STATIC_DRAW);
   gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(5,shoots);
   gl.bindBuffer(gl.ARRAY_BUFFER,this.geometries[i===2?1:0]);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,2,gl.FLOAT,false,0,0);
  }
  gl.bindVertexArray(null);this.seed=seed;this.shoots=shoots;this.stride=stride;
 }
 selectFlowerDensity(depth,columnsOnly=false){
  const order=Math.min(3,Math.max(0,Math.round(depth)));
  if(!this.fields.has(order))this.fields.set(order,flowerDensity(this.graph.organs,this.graph.organForks,order));
  const field=this.fields.get(order);
  this.field=field;this.origin=field.origin;this.inverseSize=field.inverseSize;
  // The column integrator never samples the original volume. Defer the
  // second 3D texture and mip chain until a full-resolution draw needs it.
  if(columnsOnly||this.uploadedField===field)return;
  this.uploadedField=field;
  const gl=this.gl;
  this.density??=gl.createTexture();gl.activeTexture(gl.TEXTURE13);gl.bindTexture(gl.TEXTURE_3D,this.density);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,...field.dimensions,0,gl.RGBA,gl.UNSIGNED_BYTE,field.pixels);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,wrap,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_3D);
 }
 bindColumns(program,fast){
  const gl=this.gl,o=this.owner;
  gl.uniform1i(o.loc(program,'uFastBloom'),fast?1:0);
  gl.activeTexture(gl.TEXTURE14);
  if(fast&&this.columnsField!==this.field){
   const table=this.field.columns??=flowerColumns(this.field);this.columns??=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,this.columns);
   gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,...table.dimensions,0,gl.RGBA,gl.UNSIGNED_BYTE,table.pixels);
   gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,wrap,gl.CLAMP_TO_EDGE);
   this.columnsField=this.field;
  }
  gl.bindTexture(gl.TEXTURE_3D,fast?this.columns:this.density);gl.uniform1i(o.loc(program,'uFlowerColumns'),14);
 }
 prepareHost(s){
  const shoots=Math.max(1,Math.min(12,Math.round(s.botShoots??1)));
  this.update(s.seed,shoots,liveBotanicalStride(this.owner,s,shoots));
 }
 draw(s,phase,texture,core=1){
  const o=this.owner,gl=this.gl,p=this.program,shoots=Math.max(1,Math.min(12,Math.round(s.botShoots??1)));
  this.update(s.seed,shoots,liveBotanicalStride(o,s,shoots));
  if(core<=0)return;
  const columnsOnly=this.stride>1||o.botanicalPreview&&o.geometryBudget<=.5;
  this.selectFlowerDensity(s.botBranchDepth??0,columnsOnly);
  const layer=!o.shadowPass&&o.surfaceWeb?.layer,gather=!!(this.resolve&&layer&&this.beginGather(layer));
  const development=bindBotanicalPose(o,p,s,phase,texture);
  o.u(p,'uBotCore',core);
  const [size,dye]=hostedGrainSettings(s);
  o.u(p,'uHostSize',...size);o.u(p,'uHostDye',...dye);
  o.u(p,'uBotSeeds',s.pCount>0?(s.sceneGrains??1):0,Math.sqrt(Math.max(0,s.pCount||0))*.78,Math.min(.89,.405*Math.pow((s.pSize??1.1)/1.1,.32)));
  o.u(p,'uContourSoftness',s.edge??0);
  gl.uniform1i(o.loc(p,'uLiveCanopy'),o.performancePlant?1:0);
  gl.uniform1i(o.loc(p,'uGatherBloom'),gather?1:0);
  // Column shadows are independent of sprout density. Preserve close-up
  // silhouettes even when the live budget calls for faster light integration.
  this.bindColumns(p,columnsOnly);
  gl.activeTexture(gl.TEXTURE13);gl.bindTexture(gl.TEXTURE_3D,columnsOnly?this.columns:this.density);gl.uniform1i(o.loc(p,'uFlowerVolume'),13);
  gl.activeTexture(gl.TEXTURE14);
  gl.uniform3fv(o.loc(p,'uFlowerOrigin'),this.origin);gl.uniform3fv(o.loc(p,'uFlowerInvSize'),this.inverseSize);
  gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);o.opticalDrawState();
  if(!o.shadowPass){
   gl.enable(gl.DEPTH_TEST);gl.depthMask(!gather);gl.depthFunc(gl.LEQUAL);
   if(gather)gl.blendFunc(gl.ONE,gl.ONE);
  }
  const batchAges=[Math.max(development[0],development[1]),development[3],development[2]];
  const split=gather&&this.split;
  for(let pass=0;pass<(split?2:1);pass++){
   if(pass){
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.gather.tauFbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
   }
   gl.uniform1i(o.loc(p,'uGatherExtinction'),pass);
   for(let i=0;i<3;i++){
    const count=batchAges[i]>0?this.counts[i][ageBin(batchAges[i])]*shoots:0;
    if(count){
     gl.uniform1i(o.loc(p,'uLeafMesh'),i===2?1:0);
     gl.bindVertexArray(this.vaos[i]);
     if(!pass&&picking(gl)&&!o.shadowPass)probe(gl,()=>gl.drawArraysInstanced(i===2?gl.TRIANGLES:gl.TRIANGLE_STRIP,0,i===2?6*bladeSections:4,count));
     gl.drawArraysInstanced(i===2?gl.TRIANGLES:gl.TRIANGLE_STRIP,0,i===2?6*bladeSections:4,count);
    }
   }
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
  const gl=this.gl;this.releaseLayer();if(this.density)gl.deleteTexture(this.density);if(this.columns)gl.deleteTexture(this.columns);
  for(const buffer of [...this.buffers,...this.forks,...this.geometries])gl.deleteBuffer(buffer);
  for(const vao of this.vaos)gl.deleteVertexArray(vao);
  if(this.resolve){this.owner.pendingPrograms.delete(this.resolve);gl.deleteProgram(this.resolve.program);}
  gl.deleteProgram(this.program.program);
 }
}
