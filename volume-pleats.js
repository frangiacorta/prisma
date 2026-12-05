// A warped stack of density sheets in material space. Sampling this field
// along the light ray makes the dark gaps cast shadows on the layers behind.
export const pleatCoordinatesGLSL=`
mat2 pleatTurn(float angle){
 float c=cos(angle),s=sin(angle);
 return mat2(c,s,-s,c);
}
vec3 pleatCoordinates(vec3 q,float phase,float time,float advection,float turbulence){
 q.yz=pleatTurn(.61+q.x*(1.18+1.24*turbulence)+.50*sin(q.x*1.6+phase)
                 +advection*.75*sin(time))*q.yz;
 vec2 centre=vec2(.10+.11*sin(q.z*2.+phase),.15*cos(q.z*1.8+phase));
 vec2 delta=q.xy-centre;
 float twist=(2.7+2.7*turbulence)*exp(-dot(delta,delta)*2.1);
 q.xy=centre+pleatTurn(twist+.46*q.z+advection*.33*cos(time))*delta;
 return q;
}
float pleatLevel(vec3 q,float phase){
 return q.y+.19*sin(2.4*q.x+.71*q.z+phase)+.28*sin(2.7*q.z+.62*q.x);
}
`;
export const volumePleatsGLSL=pleatCoordinatesGLSL+`
vec4 volumePleats(vec3 p,vec3 bend,float sourceDistance,float occupancy){
 float phase=uFogSeed*.37,turbulence=uFogPattern.x,grit=uSmokeMaterial.y;
 float frequency=uSmokeMaterial.z*(.81+.044*uFogPattern.z);
 vec3 q=pleatCoordinates(mix(p,bend,.21)*frequency,phase,uSmokeAngle,uSmokeMaterial.w,turbulence);
 float coarse=snoise(q*vec3(1.7,.87,1.1)+phase);
 float level=pleatLevel(q,phase)+.16*turbulence*coarse;
 float spacing=.59;
 float sheet=level-spacing*floor(level/spacing+.5);
 float voxel=max(.006,frequency*1.3*(uFogMax.x-uFogMin.x)/uFogAtlas.x);
 float breadth=.037+.022*coarse+.044*(1.-uSmokeMaterial.x);
 float core=exp(-abs(sheet)/(breadth+voxel*.48));
 float neck=.13+.87*smoothstep(-.49,.42,coarse+.26*sin(2.8*q.x-q.z));
 float taper=exp(-2.75*level*level);
 float fine=snoise(vec3(q.x*1.25,q.z*9.1,level*24.)+phase);
 float warp=snoise(vec3(q.x*1.4,q.z*7.3,level*4.4)+phase);
 float ridge=.5+.5*cos(sheet*89.+warp*3.1+.61*fine);
 float filament=mix(1.,.23+.82*ridge+.50*(.5+.5*fine),grit);
 float edge=1.-smoothstep(-.22,.034,sourceDistance+.14*coarse);
 float matte=core*neck*taper*filament;
 float hollow=1.-uFogCut.x*(1.-smoothstep(.12,1.,length(p)/max(.06,uFogCut.y)));
 float density=matte*edge*cloudFillSupport(sourceDistance)*occupancy*hollow;
 return vec4(clamp(density,0.,1.),clamp(.5+sheet*1.85,0.,1.),
             clamp(.5+.18*warp,0.,1.),edge*core*.10*occupancy);
}
`;
