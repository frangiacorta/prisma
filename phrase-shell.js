// These controls describe the analytic body. Live modulation and the density
// atlas share the same distance function, including after a take is imported.
export const SHELL_META={
 shellRing:['Apertura anulare',0,1,.001],shellFlute:['Scanalature',-1,1,.001],
 shellRoll:['Torsione del profilo',-1,1,.001],shellBend:['Curvatura del profilo',-1,1,.001],
 shellLobe:['Lobi larghi',0,1,.001],shellRatio:['Asse dei lobi',-1,1,.001],
 shellWave:['Ondulazione assiale',-1,1,.001],shellCurl:['Spirale del bordo',-1,1,.001],
 shellRays:['Raggi del profilo',-1,1,.001],shellPleat:['Pieghe del bordo',-1,1,.001],
 shellRibbon:['Lamina',0,1,.001],shellSweep:['Avvolgimento radiale',-1,1,.001]
};
export const shellKeys=Object.keys(SHELL_META);
export const shellVectors=s=>[s._musicShell||shellKeys.slice(0,4).map(k=>s[k]||0),s._flowProfile||shellKeys.slice(4,8).map(k=>s[k]||0),shellKeys.slice(8).map(k=>s[k]||0)];
export const phraseGLSL=`vec4 profileCoordinates(vec3 p){
 float ring=.694*uMusicShell.x,flute=uMusicShell.y,roll=uMusicShell.z,bend=uMusicShell.w;
 float r=length(p.xy);
 float spiral=1.72*uShellEdge.w*r;
 p.xy=rot((.86*roll+.42*uFlowProfile.w)*p.z+.34*bend+spiral)*p.xy;
 if(dot(uShellEdge.xyz,uShellEdge.xyz)>0.){
  vec2 n=p.xy/max(.000001,r);
  vec2 d2=vec2(n.x*n.x-n.y*n.y,2.*n.x*n.y);
  vec2 d3=vec2(dot(d2,vec2(n.x,-n.y)),dot(d2,n.yx));
  float d5=dot(d2,vec2(d3.x,-d3.y));
  // Radial stretch is identity at the pole. Solve R=r*(1+g*r)/(1+2*r)
  // before evaluating the original shell. This keeps the map one-to-one.
  float rays=uShellEdge.x;
  float g=2.+.87*(rays*(rays>0.?d5:d3.x)-.24*abs(rays));
  float m=1.-2.*r;
  float root=sqrt(m*m+4.*g*r);
  float q=m>0.?2.*r/(root+m):(root-m)/ (2.*g);
  p.xy=n*q;r=q;
 }

 vec2 z=p.xy*inversesqrt(dot(p.xy,p.xy)+.045);
 vec2 z2=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y),z3=vec2(dot(z2,vec2(z.x,-z.y)),dot(z2,z.yx));
 float lobes=mix(dot(z2,vec2(z3.x,-z3.y)),dot(z3,vec2(z3.x,-z3.y)),.5+.47*bend);
 // Change the cross section continuously from many flutes to broad
 // petals. The same field supplies intersection, normal and shadow rays.
 lobes=mix(lobes,mix(z2.x,z3.y,.5+.48*uFlowProfile.y),uFlowProfile.x);
 float crease=dot(z2,z3.yx);
 p.z=(p.z-.46*uShellEdge.y*crease)/(1.-.78*uShellEdge.z);
 p.z-=.16*uFlowProfile.z*z3.x;
 r*=1.+.118*uFlowProfile.y*z2.y+.075*uFlowProfile.w*z3.x;
 float wall=1.-.94*ring+.247*flute*lobes+.068*roll*z3.y;
 p.z-=.29*bend*z2.x+.116*flute*z3.y;
 vec2 dir=dot(p.xy,p.xy)>1.e-12?normalize(p.xy):vec2(1.,0.);
 return vec4(dir*(r-ring),p.z,max(.115,wall));
}
float phraseShell(vec3 p){
 vec4 q=profileCoordinates(p);
 return length(q.xyz)-q.w;
}`;
export function profileActive(s){
 return shellKeys.some(k=>s[k]||s.motions?.[k]?.enabled)||s._musicShell?.some(Boolean)||s._flowProfile?.some(Boolean)||false;
}
// CPU picking and light placement follow the same domain as the shader.
export function profilePoint(s,p){
 if(!profileActive(s))return p;
 const [[opening,flute,roll,bend],[lobe,ratio,wave,curl],[rays,pleat,ribbon,sweep]]=shellVectors(s);
 const radius=Math.hypot(p[0],p[1]);
 const a=(.86*roll+.42*curl)*p[2]+.34*bend+1.72*sweep*radius,c=Math.cos(a),v=Math.sin(a);
 const dx=(c*p[0]+v*p[1])/Math.max(1e-6,radius),dy=(c*p[1]-v*p[0])/Math.max(1e-6,radius);
 const x2=dx*dx-dy*dy,y2=2*dx*dy,x3=x2*dx-y2*dy,y3=x2*dy+y2*dx;
 const g=2+.87*(rays*(rays>0?x2*x3-y2*y3:x3)-.24*Math.abs(rays));
 const m=1-2*radius,root=Math.sqrt(m*m+4*g*radius);
 const r=m>0?2*radius/(root+m):(root-m)/(2*g);
 const k=r/Math.sqrt(r*r+.045),u=dx*k,h=dy*k;
 const xx=u*u-h*h,xy=2*u*h,xxx=xx*u-xy*h,xxy=xx*h+xy*u;
 const mix=(l,r,a)=>l+(r-l)*a;
 const lobes=mix(mix(xx*xxx-xy*xxy,xxx*xxx-xxy*xxy,.5+.47*bend),mix(xx,xxy,.5+.48*ratio),lobe);
 const ring=.694*opening,wall=Math.max(.115,1-.94*ring+.247*flute*lobes+.068*roll*xxy);
 const d=(r*(1+.118*ratio*xy+.075*curl*xxx)-ring)/wall;
 const z=(p[2]-.46*pleat*(xx*xxy+xy*xxx))/(1-.78*ribbon);
 return [r>1e-6?dx*d:d,r>1e-6?dy*d:0,(z-.16*wave*xxx-.29*bend*xx-.116*flute*xxy)/wall];
}
