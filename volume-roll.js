// Inverse map of a finite vortex tube. Its axis meanders through the bank,
// leaving the base in place while the crest overturns. Material coordinates
// are normalized by the source bounds so grain clouds and solids share it.
export const volumeRollGLSL = `
vec3 rollVolumeDomain(vec3 p,float amount,float phase,float flow,float seed){
 float handed=sign(amount);
 float strength=abs(amount);
 float walk=clamp(flow,0.,1.);
 float theta=phase+seed*.17;
 float axial=p.z;
 vec2 centre=vec2(handed*(.30+.09*sin(2.6*axial+seed)),.26+.10*cos(2.2*axial+seed));
 centre+=walk*vec2(.085*sin(theta+axial),.085*cos(theta-axial));
 vec2 v=p.xy-centre;
 float distanceToAxis=dot(v,v);
 float influence=exp(-2.45*distanceToAxis-1.6*axial*axial);
 float boundary=1.-smoothstep(.75,1.,max(max(abs(p.x),abs(p.y)),abs(p.z)));
 float rotation=amount*influence*boundary*(4.4+.98*walk*sin(theta+1.6*axial));
 float c=cos(rotation),s=sin(rotation);
 vec2 uv=centre+mat2(c,s,-s,c)*v;
 // A rolling sheet rises on the back of the vortex, then falls down its
 // near side. Vary the lift along the tube so the lip separates into lobes.
 float shoulder=-.25+.12*sin(3.2*p.x+seed)+.10*walk*sin(theta);
 float back=exp(-19.*(axial-shoulder)*(axial-shoulder));
 float front=exp(-13.*(axial-.28)*(axial-.28));
 float inlet=.5+.5*cos(6.7*p.x+seed*.57+walk*.86*cos(theta));
 float lifting=(.29+.48*inlet)*back-.32*front;
 uv.y-=strength*boundary*lifting;
 // Axial slip folds the deep face over the lip and gives the profile
 // different silhouettes when viewed from the side or from underneath.
 float slip=strength*.20*influence*boundary;
 float z=p.z+slip*(sin(4.2*uv.x+2.7*uv.y+seed)+walk*.64*sin(theta-3.*uv.y));
 return vec3(uv,z);
}`;
