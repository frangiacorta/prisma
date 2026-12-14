// A material can be sampled directly at a visible surface hit. No detached
// cloud, screen-space mask or extra draw. Also used for the corolla hit.
export function hostedGrainSettings(s){
 const large=Math.min(1,(s.pLargeCount||0)/Math.max(1,s.pCount||0));
 return [[s.pSizeVar??.6,s.pSizeSpread||0,s.pSizeBias||0,s.pSoftness??.6],
  [s.pColorScatter??.06,s.pLumaVar??.25,large,s.pSizeRatio??4]];
}

export const hostedGrainGLSL=`
uniform vec4 uHostSize,uHostDye;
vec3 hostHash(vec3 cell){
 vec3 p=fract(cell*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
float hostRadius(vec3 h,float base){
 float spread=(2.*pow(max(.00001,h.y),exp2(6.*uHostSize.z))-1.)*uHostSize.y;
 float size=mix(1.,.15+h.x*1.7,uHostSize.x)*exp2(spread);
 if(h.z<uHostDye.z)size*=uHostDye.w;
 return min(1.45,base*sqrt(max(.001,size)));
}
vec3 hostTint(vec3 h){
 vec3 k=fract(h.zxy*vec3(19.73,37.57,43.13));
 // Remove the common luminance component of the tint. The two
 // controls remain independent even on an achromatic material.
 return max(vec3(0.),(1.+1.48*uHostDye.x*(k-dot(k,vec3(.2126,.7152,.0722))))*
  (1.+(fract(h.x*79.17)-.5)*1.74*uHostDye.y));
}
// Interleaved sites break up the rows on a flat or very thin support.
// The coverage tends towards the occupied fraction below one pixel.
float hostRelief(vec3 at,float base,float footprint,float amount,inout vec3 light,out vec3 q,out float edge){
 vec3 a=floor(at),b=floor(at+.5);
 vec3 ha=hostHash(a),hb=hostHash(b+vec3(17.5,23.5,31.5));
 vec3 qa=at-a-.5-(ha-.5)*.37,qb=at-b-(hb-.5)*.37;
 float ra=hostRadius(ha,base),rb=hostRadius(hb,base);
 float da=length(qa),db=length(qb);
 bool first=da-ra<db-rb;
 vec3 seed=first?ha:hb;
 q=first?qa:qb;
 float radius=first?ra:rb,d=first?da:db;
 float detail=1.-smoothstep(.35,1.15,footprint);
 float aa=clamp(.42*footprint+.065*uHostSize.w,.022,.34);
 edge=clamp(d/max(.0001,radius),0.,1.);
 float cover=1.-smoothstep(radius-aa,radius+aa,d);
 float area=clamp(7.65*base*base*base*(1.+.36*uHostSize.x*uHostSize.x),.025,1.);
 float relief=.56+.62*sqrt(max(0.,1.-edge*edge))+.21*dot(q,vec3(-1,1,.4));
 light*=mix(vec3(1.),relief*hostTint(seed),amount*detail);
 return mix(1.,mix(area,cover,detail),amount);
}
`;

// The site coordinates follow strand length, not camera position or time.
// Integrate the unresolved intervals at low magnification to avoid shimmer.
export const strandSitesGLSL=hostedGrainGLSL+`
uniform vec3 uStrandSites;
float yarnSites(float t,float seed,inout vec3 dye){
 if(uStrandSites.x<=0.)return 1.;
 float along=t*uStrandSites.y+seed*17.;
 vec3 h=hostHash(vec3(floor(along),seed*71.,13.515));
 float radius=min(.67,hostRadius(h,uStrandSites.z));
 float d=abs(fract(along)-.5-(h.x-.5)*.24);
 float footprint=fwidth(along);
 float aa=clamp(.035+.07*uHostSize.w+.36*footprint,.025,.32);
 float detail=1.-smoothstep(.38,1.42,footprint);
 float coverage=mix(min(.98,2.*uStrandSites.z),1.-smoothstep(radius-aa,radius+aa,d),detail);
 float relief=.62+.65*sqrt(max(0.,1.-pow(min(1.,d/max(.001,radius)),2.)));
 dye*=mix(vec3(1.),hostTint(h)*relief,uStrandSites.x*detail);
 return mix(1.,coverage,uStrandSites.x);
}
`;
export function strandSites(s,write){
 const [sizes,dyes]=hostedGrainSettings(s);
 write('uHostSize',...sizes);write('uHostDye',...dyes);
 write('uStrandSites',s.pCount>0?s.sceneGrains??0:0,Math.sqrt(Math.max(0,s.pCount||0))*.19,
  Math.min(.72,.263*Math.pow(Math.max(.001,s.pSize??1.1)/1.1,.39)));
}
