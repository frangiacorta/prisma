// Low-resolution, two-frame registration. Every texel stores local attraction
// from the two contrast centroids and their mean light. Never read it on CPU.
export const transportFragment=`#version 300 es
precision highp float;precision highp sampler2D;
in vec2 uv;out vec4 frag;
uniform sampler2D first,second;
uniform vec2 aspects;
uniform float aspect;
vec2 fitFrame(vec2 p,float r){return (p-.5)/vec2(min(1.,r),min(1.,1./r))+.5;}
float light(sampler2D tex,vec2 p){
 vec4 c=texture(tex,clamp(p,0.,1.));
 if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1))))return 0.;
 return clamp(dot(c.rgb,vec3(.23,.66,.11))*c.a,0.,1.);
}
vec2 pairAt(vec2 p){return vec2(light(first,fitFrame(p,aspects.x)),light(second,fitFrame(p,aspects.y)));}
void main(){
 vec2 center=pairAt(uv),total=vec2(0),mx=vec2(0),my=vec2(0),energy=center*3.;
 // Two rings at interleaved angles keep the displacement isotropic.
 vec2 a=vec2(.38,0.);
 for(int i=0;i<16;i++){
  vec2 d=a*(i%2==0?1.:2.45);
  vec2 pair=pairAt(uv+d*vec2(.089/aspect,.089));
  vec2 delta=abs(pair-center);
  vec2 mass=.08*pair+delta*(.32+delta);
  mx+=mass*d.x;my+=mass*d.y;total+=mass;
  energy+=pair;
  a=mat2(.92387953,.38268343,-.38268343,.92387953)*a;
 }
 vec2 x=mx/(total+.42),y=my/(total+.42);
 frag=vec4(clamp(.5+.41*vec2(x.y-x.x,y.y-y.x),0.,1.),energy/19.);
}`;

// Both live decks follow one continuous velocity field. No threshold sweeps
// over the image. Ripples and refraction are modulated by light in the banks.
export const transportComposite=`
uniform sampler2D registration;
uniform vec3 liveSound;
// Signed gesture number, intensity, recurring motif, timing bias.
// Manual and legacy transitions always receive zero for the first channel.
uniform vec4 flowPhrase;
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
vec2 curl(vec2 p,float k){
 return vec2(sin(p.y+k+sin(p.x*.62)),cos(p.x-k+cos(p.y*.82)));
}
vec4 readFlow(vec2 p){
 vec2 d=vec2(.016/screenAspect,.016);
 vec4 f=texture(registration,p)*4.;
 f+=texture(registration,p+d)+texture(registration,p-d);
 d.y=-d.y;
 return (f+texture(registration,p+d)+texture(registration,p-d))*.125;
}
vec4 flowComposite(vec2 p){
 float t=flowReverse==1?1.-progress:progress;
 bool scored=flowPhrase.x!=0.&&flowStyle.y>0.;
 if(scored)t+=t*(1.-t)*flowPhrase.w*.42*min(1.,flowStyle.y*2.);
 float angle=flowStyle.x,pitch=flowStyle.z,seed=flowStyle.w;
 vec2 metric=vec2(screenAspect,1.),axis=vec2(cos(angle),sin(angle)),side=vec2(-axis.y,axis.x);
 float gate=4.*t*(1.-t),dose=flowStyle.y,drive=gate*dose;
 float low=liveSound.x,high=liveSound.y,hit=liveSound.z;
 vec2 center=mix(flowCenters.xy,flowCenters.zw,t);
 vec2 q=(p-center)*metric;
 vec2 v=vec2(dot(q,axis),dot(q,side));
 float r=length(q);
 vec2 normal=q/max(.002,r),swirl=vec2(-q.y,q.x);
 vec4 f=readFlow(p);
 vec2 light=f.ba;
 vec2 pull=f.rg*2.-1.;
 float energy=clamp(light.x+light.y,0.,1.);
 float delta=light.y-light.x;
 vec2 adv=curl(q*(4.+4.*pitch)+seed,t*2.7+.3*low);
 vec2 drift=curl(q*(11.+4.*pitch)+adv+seed*.13,t*3.1+seed);
 float body=.29+.71*energy;
 float fine=0.,radiance=.22,spread=.011,colour=.0;
 vec2 push=pull*.24+body*(adv*.043+drift*.016);
 float zoom=.11,spin=.0;
 if(flowKind==1){
  // Elastic focus pull. The foreground stays registered as the lens opens.
  push+=.07*pull+.026*adv;
  zoom=.32+.23*pitch;spin=.12*delta;spread=.067; radiance=.42;
 }else if(flowKind==2){
  // Marbling aligned with the density of both surfaces.
  vec2 vein=curl(q*19.+adv*3.+drift*1.7,t*4.+seed);
  push+=(adv*.18+drift*.083+vein*.024)*(.44+.56*energy);
  spin=.18*dot(adv,axis);fine=dot(vein,side)*.17;colour=.31;
 }else if(flowKind==3){
  // Streamwise bundles rather than an ordered grid of pixels.
  vec2 lane=vec2(v.x*8.-t*3.,v.y*58.+dot(adv,side)*3.);
  float s=noise2(lane+seed)-.5;
  float dust=noise2(lane*vec2(3.2,2.1)+s*2.+seed*.8)-.5;
  push+=axis*(.54*s+.21*dust)*body+side*.041*drift.x;
  fine=s*.46+dust*.2;spread=.036;radiance=.53;
 }else if(flowKind==4){
  float arc=v.y*13.+adv.x*.95+sin(v.x*4.+seed)*2.-t*3.;
  float ridge=sin(arc+sin(arc*1.73)*.44);
  push+=axis*(ridge*.12+.09*delta)*body+side*drift*.025;
  spin=.27*ridge;fine=ridge*.17;colour=.65;
 }else if(flowKind==5){
  // Refraction through a smooth, optically active surface.
  vec2 ray=pull*.42+adv*.08;
  push+=ray;spin=.22*delta;spread=.048;colour=1.;radiance=.48;
 }else if(flowKind==6){
  float filament=sin(34.*v.y+6.*adv.y+sin(v.x*11.+seed)-5.*t);
  push+=axis*(.13*filament+.12*drift.x)*body+.035*adv;
  fine=filament*.19;radiance=.43;spread=.049;
 }else if(flowKind==7){
  push+=pull*.31+normal*energy*.071;
  fine=.27*delta;zoom=.31;radiance=.89;spread=.045;
 }else if(flowKind==8){
  float eddy=exp(-r*r*2.2);
  spin=(.54+pitch*.68)*eddy;push+=swirl*eddy*.41;
  push+=normal*.062*sin(r*21.-t*8.+seed);zoom=.27;radiance=.38;
 }else{
  // Both lenses advance. Use the same axis across the boundary, with
  // extra refraction for smoke, fibres and leaf or particle passages.
  zoom=.54+.25*pitch;spin=.16*(pitch-.5);
  if(flowMedium==1)push+=adv*.095;
  if(flowMedium==2||flowMedium==3)push+=axis*drift.y*.086;
  if(flowMedium==4)push+=normal*dot(adv,axis)*.084;
  spread=.077;radiance=.47;
 }
 // The second movement follows the registration field rather than a mask.
 // All six branches reuse the same texture samples, including the echoes.
 float front=0.,detail=0.,afterglow=0.;
 if(scored){
  int gesture=int(abs(flowPhrase.x));
  float hand=sign(flowPhrase.x),power=flowPhrase.y,motif=flowPhrase.z;
  float strength=(.43+.64*power)*(flowKind==9?.64:1.);
  float stage=hand*(t*2.-1.),phase=motif*6.2831853+stage*1.7;
  vec2 relay=vec2(dot(pull,axis),dot(pull,side));
  float depth=dot(adv,side)*.052+relay.y*.11+delta*.069;
  float x=v.x+.09*relay.x,y=v.y+depth;
  float edge=clamp(length(pull)*1.7+abs(delta),0.,1.);
  detail=.3+.65*power;
  if(gesture==1){
   // Travelling refractive ridges. Light clusters bend and tighten the folds.
   float line=sin(15.*y+2.4*sin(6.*x+phase)+phase*1.3);
   float caustic=line*line;caustic*=caustic;
   front=line*.62+caustic*.46;
   push+=strength*(side*line*(.056+.108*edge)+axis*.062*caustic+pull*.29);
   colour=max(colour,.24+.35*power);
   spread+=.032*strength;afterglow=caustic*.52;
  }else if(gesture==2){
   // A trunk splits into finer currents as the incoming surface emerges.
   float branch=abs(y+.12*sin(x*4.2+phase))-.12-.094*sin(phase+x*3.1);
   float fork=abs(branch)-.053-.03*drift.x;
   float roots=exp(-abs(fork)*(25.+31.*t));
   front=roots*1.32-.42+drift.x*.24;
   push+=strength*(axis*hand*(.23*front+.088*adv.y)+side*(.21*branch*adv.x+.058*drift.y));
   spin+=strength*.19*front;afterglow=roots*.71;
  }else if(gesture==3){
   // Counter-rotating lenses orbit the two sides of the subject.
   vec2 pivot=turn(axis,stage*.52)*(.14+.19*motif);
   vec2 u=q-pivot+pull*.045,vv=q+pivot-pull*.045;
   vec2 lobes=exp(-vec2(dot(u,u),dot(vv,vv))*(6.+5.*pitch));
   vec2 swirlPair=vec2(-u.y,u.x)*lobes.x-vec2(-vv.y,vv.x)*lobes.y;
   push+=strength*(hand*swirlPair*1.63+pull*.091);
   spin+=strength*hand*(lobes.x-lobes.y)*.49;
   front=lobes.x-lobes.y+.3*dot(adv,normal);zoom+=strength*.18;
  }else if(gesture==4){
   // A pleated sheet picks up fine light from the departing bank.
   float thread=y*31.+4.*sin(4.5*x+phase)+drift.y*1.42;
   float ribbon=sin(thread+1.3*sin(thread*.52+phase));
   front=ribbon*.66+adv.x*.3;
   push+=strength*(axis*(.13*front+.069*drift.y)+side*(.087*sin(thread*.47)+.08*relay.y));
   colour=max(colour,.21);afterglow=.34*ribbon*ribbon;
  }else if(gesture==5){
   // Stretch bright trails through a receding, off-centre wake.
   float arc=length(vec2(x,y*1.34)-vec2(.13*stage,.035*adv.y));
   front=sin(arc*(13.+9.*motif)-t*6.+dot(adv,side))*.78;
   push+=strength*(normal*(front*.08+edge*.075)+swirl*.38*hand/(1.+r*r*5.));
   spread+=strength*.095;zoom+=strength*.27;afterglow=.65*edge;
  }else{
   // Fold along the contrast saddle; preserve the creases in both images.
   float crease=y+.19*sin(4.1*x-phase)+.061*drift.x;
   float falloff=exp(-10.*abs(crease));
   front=clamp(crease*7.,-1.,1.)*(.44+.56*energy);
   spin+=strength*hand*.44*front;
   push+=strength*(side*crease*falloff*2.7+axis*hand*.15*falloff+pull*.21);
   afterglow=falloff*.53;
  }
 }
 float amp=drive*(1.+.29*low+.17*hit);
 vec2 travel=clamp(dose*1.7,0.,1.)*(flowCenters.zw-flowCenters.xy)*metric;
 vec2 w=turn(q,-spin*amp);
 vec2 bend=amp*push;
 vec2 aUv=p+(w-q*(1.+amp*zoom*t)-bend*t-travel*t)/(metric*(1.+amp*zoom*t));
 vec2 bUv=p+(w-q*(1.-.41*amp*zoom*(1.-t))+bend*(1.-t)+travel*(1.-t))/metric;
 // Feather the outermost pixels without edge stretching.
 vec2 border=smoothstep(vec2(0),vec2(.118),min(p,1.-p));
 float interior=.3+.7*min(border.x,border.y);
 aUv=mix(p,aUv,interior);bUv=mix(p,bUv,interior);
 aUv=1.-abs(1.-abs(aUv));bUv=1.-abs(1.-abs(bUv));
 vec4 a=flowReverse==1?getToColor(aUv):getFromColor(aUv);
 vec4 b=flowReverse==1?getFromColor(bUv):getToColor(bUv);
 vec3 A=a.rgb*a.a,B=b.rgb*b.a;
 vec2 offset=(push+normal*.42)*amp*(spread+.014*high)/metric;
 vec3 echoA=outgoing(aUv+offset*t),echoB=incoming(bUv-offset*(1.-t));
 vec3 ghost=mix(echoA,echoB,t);
 if(colour>0.){
  A=mix(A,vec3(echoA.r,A.g,outgoing(aUv-offset*t).b),colour*gate);
  B=mix(B,vec3(echoB.r,B.g,incoming(bUv+offset*(1.-t)).b),colour*gate);
 }
 float local=luma(B)-luma(A);
 float bias=delta*.34+local*.39+fine;
 // Resolve high-frequency structure before the low-frequency light bed.
 // Transfer positive detail (filaments, glints) earlier, without a dark cut
 // between two subjects occupying different areas of the frame.
 if(scored){
  float structure=clamp(local-delta,-1.,1.);
  bias+=detail*(.245*front+.19*structure);
 }
 float m=clamp(t+drive*bias,0.,1.);
 if(scored)m=mix(m,t,.31+.19*(1.-flowPhrase.y));
 float bridge=4.*m*(1.-m);
 vec3 sum=sqrt(max(vec3(0.),mix(A*A,B*B,m)));
 // Additive spectral tails keep energy in moving point clouds.
 float haze=drive*bridge*radiance*(.72+.35*high+.5*hit);
 vec3 tails=haze*(ghost*.43+min(A,B)*.63+abs(ghost-sum)*.35);
 if(scored){
  // Conserve saturated colours at the crest. Only real light can seed a
  // streak, so black stays black even at maximum force.
  tails+=drive*bridge*afterglow*detail*(ghost*.53+sum*.27);
  tails*=clamp(1.-sum*.92,vec3(.08),vec3(1.));
 }
 sum+=tails;
 float alpha=mix(a.a,b.a,m);
 return vec4(sum/max(alpha,.001),alpha);
}`;

