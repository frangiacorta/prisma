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
export const phraseGLSL=`float phraseShell(vec3 p){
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
 return length(vec2(r-ring,p.z))-max(.115,wall);
}`;
