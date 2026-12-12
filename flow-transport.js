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
 vec2 light=flowReverse==1?f.ab:f.ba;
 vec2 pull=(f.rg*2.-1.)*(flowReverse==1?-1.:1.);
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
 float m=clamp(t+drive*bias,0.,1.);
 float bridge=4.*m*(1.-m);
 vec3 sum=sqrt(max(vec3(0.),mix(A*A,B*B,m)));
 // Additive spectral tails keep energy in moving point clouds.
 float haze=drive*bridge*radiance*(.72+.35*high+.5*hit);
 sum+=haze*(ghost*.43+min(A,B)*.63+abs(ghost-sum)*.35);
 float alpha=mix(a.a,b.a,m);
 return vec4(sum/max(alpha,.001),alpha);
}`;

