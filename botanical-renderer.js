import {rng} from './particle-model.js?v=9eaf032be7bc';
import {livingOcclusionGLSL} from './living-composition.js?v=9eaf032be7bc';

const TAU=Math.PI*2;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const offset=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const ageBins=96;
const ageBin=age=>Math.min(ageBins-1,Math.max(0,Math.floor(age*ageBins)));
function packByBirth(bins){
 const counts=new Uint32Array(ageBins);let records=0;
 for(let i=0;i<ageBins;i++){records+=bins[i].length/16;counts[i]=records;}
 const data=new Float32Array(records*16);let offset=0;
 for(const bin of bins){data.set(bin,offset);offset+=bin.length;}
 return {data,counts};
}

// Positions and arrival times share the same curved polyline. A daughter
// therefore starts exactly at its parent's material position and time.
export function botanicalGraph(seed){
 const random=rng(seed),stems=Array.from({length:ageBins},()=>[]),organs=Array.from({length:ageBins},()=>[]);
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
  const slope=.21+random()*.72,tilt=random()*TAU;
  const dir=[Math.cos(angle),slope,Math.sin(angle)];
  let exposed=0;
  if(cluster){
   // Normalized ellipsoid coordinates are used for optical path length.
   // They stay attached while the shoot turns or the camera moves.
   for(let i=0;i<3;i++)dir[i]=(at.p[i]-cluster[i])/(i===1?.134:.129);
   exposed=panicle+1;
   const b=bounds[panicle];
   for(let i=0;i<3;i++){b.min[i]=Math.min(b.min[i],at.p[i]);b.max[i]=Math.max(b.max[i],at.p[i]);}
  }
  organs[ageBin(at.time)].push(...at.p,at.time,...dir,exposed,
   size,tilt,threshold,random(),type,hue,density,random());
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
  bounds.push({min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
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
   const reach=(.07+.12*random())*lush,rise=(random()-.24)*.22;
   const arm=shoot(at.p,turn,reach,rise,(random()-.5)*1.2,at.time,at.time+.08,.0013,th2,hue2,4);
   const fingers=1+Math.floor(4*random());
   for(let k=0;k<fingers;k++){
    const finger=arm(.51+.47*random()),angle=turn+(random()-.5)*2.;
    const stalk=shoot(finger.p,angle,.018+.058*random(),.016+.07*random(),(random()-.5)*.8,
     finger.time,finger.time+.05,.00085,th2,hue2,3);
    organ(stalk(1),.0035+.0055*random(),th2,Math.min(1,hue2+.09),1,random(),angle);
   }
  }
 }
 const stemsByAge=packByBirth(stems),organsByAge=packByBirth(organs);
 const centers=bounds.flatMap(b=>mix(b.min,b.max,.5));
 const radii=bounds.flatMap(b=>b.max.map((v,i)=>Math.max(.01,(v-b.min[i])*.5)));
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
uniform int uShootCount;
out vec3 vPosition,vDye,vViewNormal;out vec2 vUV;out float vKind,vAlpha,vTilt,vOpen,vTransmission;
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
float opticalLength(vec3 at,vec3 direction){
 float ray=dot(at,direction),chord=1.09-dot(at,at)+ray*ray;
 return chord>0.?max(0.,sqrt(chord)-ray):0.;
}
vec3 plantPoint(vec3 local,vec3 root,mat3 basis,float jitter,float size){
 float height=local.y/2.77;
 local.xz*=.2+1.5*uCrown.y;
 local.x+=height*height*uBotMotion.y*.54;
 local.xz+=uBotMotion.x*height*height*vec2(sin(uBotMotion.z+height*2.4+jitter),.53*cos(uBotMotion.z+height*3.1+jitter));
 return root+basis*(local*size*uFrame.x*uPlant.z*vec3(uForm.xy,uForm.z*uForm.w));
}
void main(){
 vec2 uv=aQuad;vKind=aOrgan.x;vAlpha=1.;vUV=vec2(0);vViewNormal=vec3(0,0,1);vOpen=0.;vTilt=aShape.y;vTransmission=1.;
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
 vec3 dye=mix(rootPigment,uPalette[0],smoothstep(0.,2.2,aStart.y));vec4 clip;
 if(vKind<.5){
  float t=uv.x*clamp(visible/max(.00001,aEnd.w-aStart.w),0.,1.);
  vec3 end=plantPoint(aEnd.xyz,root,basis,angle,size);
  vPosition=mix(start,end,t);clip=plantProject(vPosition);
  vec2 direction=(plantProject(end).xy-plantProject(start).xy)*uResolution;
  vec2 normal=normalize(vec2(-direction.y,direction.x)+vec2(1e-8));
  float worldRadius=mix(aShape.x,aShape.y,t)*physical*uPlant.w;
  float px=.5*abs(plantProject(vPosition+vec3(worldRadius,0,0)).x-clip.x)*uResolution.x;
  float halfWidth=max(.72,px+.37);clip.xy+=normal*uv.y*halfWidth*2./uResolution;
  vUV=vec2(t,uv.y);vAlpha=strength*clamp(1.7*px,.0,1.);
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
   vPosition=start+radius*vec3(sideView*(2.*uv.x-1.)+topView*uv.y*profile,uv.y*.42*n.y);
   vViewNormal=normalize(vec3(n.xy,n.z*.56+.52));vOpen=open;
   vec3 bud=mix(uPalette[0],organPigment(1.),.43);
   dye=mix(bud,organPigment(aOrgan.y),smoothstep(.06,.89,open))*(.74+.50*aOrgan.w);
   // The inner corollas receive filtered light through the surrounding
   // spray. Estimate tissue along each studio-light path to its outer hull.
   if(aEnd.w>.5&&uLightCount>0){
    float energy=0.,passed=0.,density=uPetals.x*open*mix(.78,1.48,clamp(uPetals.y-1.,0.,1.));
    for(int k=0;k<uLightCount;k++){
     vec3 toLight=uLights[k].xyz-start;
     vec3 lightDir=normalize(toLight);
     float fine=opticalLength(tuft,lightDir);
     vec3 macroRay=normalize((transpose(basis)*lightDir)/uPanicleRadii[parent]);
     float broad=opticalLength(head,macroRay);
     float path=.67*fine+1.50*broad;
     float flux=max(0.,uLights[k].w)*dot(uLightColors[k],vec3(.2126,.7152,.0722))/(1.+.10*dot(toLight,toLight));
     energy+=flux;passed+=flux*exp(-1.28*path*density);
    }
    if(energy>.001)vTransmission=.065+1.36*passed/energy;
   }
  }
  clip=plantProject(vPosition);vUV=vec2(2.*uv.x-1.,uv.y);
  vAlpha=strength*min(1.,visible*115.);
 }
 vDye=prismaKnotBands(vPosition,prismaColorLayers(vPosition,dye));gl_Position=clip;
}`;
const fragment=common=>`#version 300 es
precision highp float;precision highp int;
${common}
${livingOcclusionGLSL}
in vec3 vPosition,vDye,vViewNormal;in vec2 vUV;in float vKind,vAlpha,vTilt,vOpen,vTransmission;out vec4 color;
void main(){
 float coverage=vAlpha;vec3 dye=vDye,n=vViewNormal;
 if(vKind<.5){coverage*=1.-smoothstep(.42,1.,abs(vUV.y));n=normalize(vec3(n.xy*vUV.y,sqrt(max(.02,1.-vUV.y*vUV.y))));}
 else if(vKind<1.5){
  float r=length(vUV),angle=atan(vUV.y,vUV.x)+vTilt;
  float lobe=cos(angle*5.);float edge=mix(.56,.77+.18*lobe,vOpen);
  float aa=clamp(fwidth(r)*.70,.015,.35);
  coverage*=1.-smoothstep(edge-aa,edge+aa,r);
  n=normalize(n+vec3(vUV*(.38+.10*lobe),.3));
  dye=mix(dye*.72,dye*1.25,smoothstep(.15,.83,r))*(.92+.08*lobe);
  dye=mix(dye,mix(uPalette[0],vec3(1),.43),.67*(1.-smoothstep(.13,.25,r)));
  float facing=clamp(normalize(vViewNormal).z,0.,1.);
  float tip=smoothstep(.57,.89,r)*(.18+.82*(1.-facing))*vTransmission;
  dye=mix(dye,vec3(max(dye.r,max(dye.g,dye.b))),.55*tip);
  dye*=1.+.52*tip;
 }else{
  float blade=pow(max(0.,1.-vUV.x*vUV.x),.85);
  coverage*=1.-smoothstep(blade-.09,blade+.04,abs(vUV.y));
  n=normalize(vec3(.3*sign(vUV.y),.4,.84));dye*=.74+.28*(1.-abs(vUV.y));
 }
 coverage*=uFinish.z*livingVisibility(vPosition.z);
 if(coverage<.002||dynamicsBarrier(vPosition)>.0001)discard;
 vec3 lit=shadeParticle(dye,vPosition,normalize(n))*mix(1.,vTransmission,clamp(uFinish.y,0.,1.));
 color=vec4(lit*coverage,coverage);
}`;

export class BotanicalPass{
 constructor(owner,common){
  this.owner=owner;this.gl=owner.gl;this.program=owner.program(vertex(common),fragment(common),null,true);
  this.buffers=[this.gl.createBuffer(),this.gl.createBuffer()];this.vaos=[this.gl.createVertexArray(),this.gl.createVertexArray()];
  const gl=this.gl;this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,-1,1,-1,1,1,0,-1,1,1,0,1]),gl.STATIC_DRAW);
 }
 update(seed,shoots){
  const gl=this.gl,changed=seed!==this.seed;
  if(!changed&&shoots===this.shoots)return;
  const graph=changed?botanicalGraph(seed):null;
  if(changed){this.counts=graph.counts;this.centers=graph.centers;this.radii=graph.radii;}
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
  this.update(s.seed,shoots);o.settings(p,s,phase);o.tex(p,'uPlantAnchors',texture,3);
  gl.uniform1i(o.loc(p,'uShootCount'),shoots);
  gl.uniform3fv(o.loc(p,'uPanicleCenter'),this.centers);gl.uniform3fv(o.loc(p,'uPanicleRadii'),this.radii);
  o.u(p,'uPlant',s.botGrowth,s.botAttach??1,s.structWeaveReach??1,(s.stemRadius??.09)/.09);
  o.u(p,'uCrown',s.botBranching??.65,s.botSpread??.55,0,0);
  o.u(p,'uPetals',s.botBloom??.8,s.botFlowerSize??1,s.botBloomDelay??.56,s.botLeaves??.45);
  const veilCamera=s.pLiving===4?(s.pVeilFromForm&&!s.pVeilSourceKind?s.pVeilMorph:1):-1;
  o.u(p,'uBotMotion',s.filWind||0,s.stemBend||0,o.botanicalPhase*TAU,veilCamera);
  gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);o.opticalDrawState();
  if(!o.shadowPass){gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);}
  for(let i=0;i<2;i++){
   const count=this.counts[i][ageBin(s.botGrowth)]*shoots;
   if(count){gl.bindVertexArray(this.vaos[i]);gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);}
  }
  gl.bindVertexArray(null);if(!o.shadowPass){gl.disable(gl.DEPTH_TEST);gl.depthMask(false);}
  gl.blendFunc(gl.ONE,o.shadowPass?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);
 }
 dispose(){const gl=this.gl;for(const buffer of [...this.buffers,this.quad])gl.deleteBuffer(buffer);for(const vao of this.vaos)gl.deleteVertexArray(vao);gl.deleteProgram(this.program.program);}
}
