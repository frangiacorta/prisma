// Roll the current grain coordinates around their local X axis. Radius and
// material coordinates are retained, including the volume of filled sources.
export const grainSheetGLSL=`
uniform vec3 uGrainSheet;
#ifdef RETURN_FLOW_NORMAL
vec3 grainSheetTangent=vec3(0.);
float grainSheetLift=0.;
float grainSheetPacking=1.;
#endif
vec3 rollGrainSheet(vec3 point,vec4 seed,float phase,float mobility){
 float amount=uGrainSheet.x;
 if(amount<=0.)return point;
 float radius=length(point);
 if(radius<.00001)return point;
 vec3 dir=point/radius;
 float x=dir.x,bearing=length(dir.yz)>.00001?atan(dir.y,dir.z):0.;
 float time=clockAt(phase*uClock.x);
 vec2 drift=mobility*vec2(sin(time),cos(time)-1.);
 float key=(uMotionSeed-417.)*.013;
 float lane=x+.095*sin(2.*bearing+3.*x+key)+.045*sin(4.*bearing-2.*x);
 float ridges=32.*lane+1.3*sin(6.*lane+.3*drift.x);
 float comb=.021*sin(ridges)+.005*sin(4.*ridges+1.7*cos(2.*lane))
           +.002*sin(11.*ridges+3.*sin(bearing));
 float endFade=1.-x*x;
 float turn=uGrainSheet.y*TAU*(.56*x+.075*sin(3.*x+.45*drift.y));
 float arc=bearing/TAU+.5;
 float a=bearing*(1.+.79*uGrainSheet.y)+turn*.69+.57*drift.x+.25*drift.y*x+.20*sin(5.*bearing-3.*x+.45*drift.x);
 // A spiral cross section is open at its outer lip. Extra turns wrap
 // adjacent material into overlapping layers at different depths.
 float fold=a-1.6*x+.44*sin(3.*x+key)+.62*drift.y;
 float flank=.74+.17*cos(fold)+.15*sin(2.*fold-.64)+.052*sin(3.*fold+4.4*x);
 float spool=mix(1.,.51+.65*arc,smoothstep(0.,.9,uGrainSheet.y));
 float shell=spool*pow(max(0.,endFade),.42);
 float furrow=6.7*x-.75*sin(a+drift.x),trough=11.*x+1.35*sin(a-.55*drift.y);
 float ribs=.92+.19*cos(furrow)+.11*cos(trough);
 float ring=shell*flank*ribs;
 float bunch=.092*sin(12.*lane+.90*sin(4.5*lane+.5*drift.x))
            +.035*sin(5.*bearing+3.1*x+.51*drift.y);
 float ax=1.36*(x+endFade*(comb+bunch))+endFade*(.12*sin(fold)+.09*sin(2.*a+2.*x));
 float ay=.13*sin(3.2*x+.6*drift.y)+.08*cos(4.7*x-.9*drift.x);
 float az=.12*cos(3.8*x+key+.7*drift.x);
 vec3 rolled=vec3(ax,ay+ring*sin(a),az+ring*cos(a));
 // A sparse part of the sheet leaves its tangent plane in coherent plumes.
 // Within each plume, dust samples follow parallel curved fibres.
 float plume=.5+.5*cos(2.*bearing+1.7*x+1.45*sin(4.3*x+key)+.58*drift.x);
 float release=uGrainSheet.z*smoothstep(.70,.995,plume)*smoothstep(.48,1.,seed.w);
 float wake=release*(.65+.35*sin(4.*lane+key)*sin(4.*lane+key));
 wake+=.10*uGrainSheet.z*smoothstep(.72,1.,plume)*sin(13.*wake+3.*lane)*smoothstep(0.,.26,wake);
 rolled+=wake*vec3(.69*sin(2.*a+4.*x)+.44*x,
                   1.65*cos(a-.3)+.48*sin(6.*x+key),
                   -1.32*sin(a-.3)+.36*cos(4.*x));
 rolled.yz+=.44*wake*wake*vec2(sin(a),cos(a));
#ifdef RETURN_FLOW_NORMAL
 float slope=-.17*sin(fold)+.30*cos(2.*fold-.64)+.156*cos(3.*fold+4.4*x);
 vec2 across=vec2(sin(a),cos(a)),along=vec2(cos(a),-sin(a));
 float foldX=-1.6+1.32*cos(3.*x+key);
 float ribA=.1425*sin(furrow)*cos(a+drift.x)-.1485*sin(trough)*cos(a-.55*drift.y);
 float ringA=shell*(slope*ribs+flank*ribA);
 float ribX=-1.273*sin(furrow)-1.21*sin(trough);
 float shellX=-.84*x*spool*pow(max(.0001,endFade),-.58);
 float ringX=shellX*flank*ribs+shell*((slope*foldX+.2288*cos(3.*fold+4.4*x))*ribs+flank*ribX);
 vec3 alongX=vec3(1.36, .416*cos(3.2*x+.6*drift.y)-.376*sin(4.7*x-.9*drift.x),-.456*sin(3.8*x+key+.7*drift.x));
 alongX.yz+=ringX*across;
 vec3 alongA=vec3(endFade*(.12*cos(fold)+.18*cos(2.*a+2.*x)),ring*along+ringA*across);
 vec3 normal=cross(alongX,alongA);
 normal=length(normal)>.00001?normalize(normal):dir;
 // Fibre direction is a derivative along the curved cross section. Airborne
 // fibres turn along their release trajectory rather than the silhouette.
 vec3 strand=alongA;
 vec3 lifted=vec3(.69*sin(2.*a+4.*x)+.44*x,1.65*cos(a-.3)+.48*sin(6.*x+key),-1.32*sin(a-.3)+.36*cos(4.*x));
 vec3 tangent=mix(strand,lifted,smoothstep(.0,.30,wake));
 grainSheetTangent=tangent/max(.00001,length(tangent));
 grainSheetLift=wake*amount;
 // Neighbouring filaments pile up through a fold and separate as they peel
 // away. These broad density bands travel with the material into the plume.
 float gather=5.9*x+2.1*sin(a+1.8*x)+1.08*sin(2.*a-3.1*x+.35*drift.x);
 float bundle=.5+.5*cos(gather+.31*sin(3.*gather+a));
 float packing=.14+3.45*smoothstep(.08,.94,bundle);
 grainSheetPacking=mix(1.,mix(packing,1.,smoothstep(.09,.62,wake)),amount);
 vec3 blended=mix(returnFlowWeight>0.?returnFlowNormal:dir,normal,amount);
 returnFlowNormal=length(blended)>.00001?normalize(blended):normal;
 returnFlowWeight=mix(returnFlowWeight,1.-.85*wake,amount);
 returnFlowCompression=mix(returnFlowCompression,.36*(.5+.5*cos(ridges))*(1.-wake),amount);
#endif
 return mix(point,radius*rolled,amount);
}
`;
