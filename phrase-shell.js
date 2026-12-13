// These controls describe the analytic body. Live modulation and the density
// atlas share the same distance function, including after a take is imported.
export const SHELL_META={
 shellRing:['Apertura anulare',0,1,.001],shellFlute:['Scanalature',-1,1,.001],
 shellRoll:['Torsione del profilo',-1,1,.001],shellBend:['Curvatura del profilo',-1,1,.001],
 shellLobe:['Lobi larghi',0,1,.001],shellRatio:['Asse dei lobi',-1,1,.001],
 shellWave:['Ondulazione assiale',-1,1,.001],shellCurl:['Spirale del bordo',-1,1,.001]
};
export const shellKeys=Object.keys(SHELL_META);
export const shellVectors=s=>[s._musicShell||shellKeys.slice(0,4).map(k=>s[k]||0),s._flowProfile||shellKeys.slice(4).map(k=>s[k]||0)];
export const phraseGLSL=`vec4 profileCoordinates(vec3 p){
 float ring=.694*uMusicShell.x,flute=uMusicShell.y,roll=uMusicShell.z,bend=uMusicShell.w;
 p.xy=rot((.86*roll+.42*uFlowProfile.w)*p.z+.34*bend)*p.xy;
 float r=length(p.xy);
 vec2 z=p.xy*inversesqrt(dot(p.xy,p.xy)+.045);
 vec2 z2=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y),z3=vec2(dot(z2,vec2(z.x,-z.y)),dot(z2,z.yx));
 float lobes=mix(dot(z2,vec2(z3.x,-z3.y)),dot(z3,vec2(z3.x,-z3.y)),.5+.47*bend);
 // Change the cross section continuously from many flutes to broad
 // petals. The same field supplies intersection, normal and shadow rays.
 lobes=mix(lobes,mix(z2.x,z3.y,.5+.48*uFlowProfile.y),uFlowProfile.x);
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
 const [[opening,flute,roll,bend],[lobe,ratio,wave,curl]]=shellVectors(s);
 const a=(.86*roll+.42*curl)*p[2]+.34*bend,c=Math.cos(a),v=Math.sin(a);
 const r=Math.hypot(p[0],p[1]),m=1/Math.sqrt(r*r+.045);
 const x=c*p[0]+v*p[1],y=c*p[1]-v*p[0],u=x*m,h=y*m;
 const xx=u*u-h*h,xy=2*u*h,xxx=xx*u-xy*h,xxy=xx*h+xy*u;
 const mix=(l,r,a)=>l+(r-l)*a;
 const lobes=mix(mix(xx*xxx-xy*xxy,xxx*xxx-xxy*xxy,.5+.47*bend),mix(xx,xxy,.5+.48*ratio),lobe);
 const ring=.694*opening,wall=Math.max(.115,1-.94*ring+.247*flute*lobes+.068*roll*xxy);
 const d=(r*(1+.118*ratio*xy+.075*curl*xxx)-ring)/wall;
 return [r>1e-6?x*d/r:d,r>1e-6?y*d/r:0,(p[2]-.16*wave*xxx-.29*bend*xx-.116*flute*xxy)/wall];
}
