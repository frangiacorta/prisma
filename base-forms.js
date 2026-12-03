// Convex supporting planes of regular solids, normalized to unit circumradius.
export const FIGURE_SCALE=[.22,4.5];
export const BASE_FORMS=['Sfera','Disco','Cubo','Tetraedro','Ottaedro','Icosaedro','Dodecaedro'];
export const BASE_PLANES={"2":[[-1.0,0.0,0.0,0.57735026919],[-0.0,-1.0,-0.0,0.57735026919],[0.0,0.0,-1.0,0.57735026919],[-0.0,-0.0,1.0,0.57735026919],[0.0,1.0,0.0,0.57735026919],[1.0,-0.0,-0.0,0.57735026919]],"3":[[0.57735026919,0.57735026919,-0.57735026919,0.333333333333],[0.57735026919,-0.57735026919,0.57735026919,0.333333333333],[-0.57735026919,0.57735026919,0.57735026919,0.333333333333],[-0.57735026919,-0.57735026919,-0.57735026919,0.333333333333]],"4":[[-0.57735026919,-0.57735026919,-0.57735026919,0.57735026919],[-0.57735026919,-0.57735026919,0.57735026919,0.57735026919],[-0.57735026919,0.57735026919,-0.57735026919,0.57735026919],[-0.57735026919,0.57735026919,0.57735026919,0.57735026919],[0.57735026919,-0.57735026919,-0.57735026919,0.57735026919],[0.57735026919,-0.57735026919,0.57735026919,0.57735026919],[0.57735026919,0.57735026919,-0.57735026919,0.57735026919],[0.57735026919,0.57735026919,0.57735026919,0.57735026919]],"5":[[-0.57735026919,-0.57735026919,-0.57735026919,0.794654472292],[-0.0,-0.934172358963,-0.356822089773,0.794654472292],[-0.356822089773,0.0,-0.934172358963,0.794654472292],[0.356822089773,-0.0,-0.934172358963,0.794654472292],[0.57735026919,-0.57735026919,-0.57735026919,0.794654472292],[-0.934172358963,-0.356822089773,-0.0,0.794654472292],[-0.0,-0.934172358963,0.356822089773,0.794654472292],[-0.57735026919,-0.57735026919,0.57735026919,0.794654472292],[-0.57735026919,0.57735026919,-0.57735026919,0.794654472292],[-0.934172358963,0.356822089773,-0.0,0.794654472292],[0.57735026919,-0.57735026919,0.57735026919,0.794654472292],[-0.356822089773,-0.0,0.934172358963,0.794654472292],[0.356822089773,-0.0,0.934172358963,0.794654472292],[-0.0,0.934172358963,-0.356822089773,0.794654472292],[-0.57735026919,0.57735026919,0.57735026919,0.794654472292],[-0.0,0.934172358963,0.356822089773,0.794654472292],[0.57735026919,0.57735026919,-0.57735026919,0.794654472292],[0.934172358963,-0.356822089773,-0.0,0.794654472292],[0.934172358963,0.356822089773,-0.0,0.794654472292],[0.57735026919,0.57735026919,0.57735026919,0.794654472292]],"6":[[-0.525731112119,-0.850650808352,0.0,0.794654472292],[-0.850650808352,0.0,-0.525731112119,0.794654472292],[0.0,-0.525731112119,-0.850650808352,0.794654472292],[-0.850650808352,0.0,0.525731112119,0.794654472292],[-0.0,-0.525731112119,0.850650808352,0.794654472292],[-0.525731112119,0.850650808352,-0.0,0.794654472292],[0.0,0.525731112119,-0.850650808352,0.794654472292],[-0.0,0.525731112119,0.850650808352,0.794654472292],[0.525731112119,-0.850650808352,0.0,0.794654472292],[0.850650808352,-0.0,-0.525731112119,0.794654472292],[0.850650808352,-0.0,0.525731112119,0.794654472292],[0.525731112119,0.850650808352,-0.0,0.794654472292]]};
export function baseFormField(p,kind=0){
 if(kind===1)return Math.max(Math.hypot(p[0],p[1])-1,Math.abs(p[2])-.12);
 const planes=BASE_PLANES[kind];return planes?Math.max(...planes.map(n=>p.reduce((d,v,i)=>d+v*n[i],-n[3]))):Math.hypot(...p)-1;
}
const planeBuffers=Object.fromEntries(Object.entries(BASE_PLANES).map(([k,p])=>[k,new Float32Array(p.flat())]));
export function baseFormUniforms(s,g,locations){g.uniform1f(locations.uBaseForm,s.baseForm||0);if(locations.uPrimitivePlaneCount!=null){const p=planeBuffers[s.baseForm];g.uniform1i(locations.uPrimitivePlaneCount,p?p.length/4:0);if(p)g.uniform4fv(locations.uPrimitivePlanes,p);}}
const glNumber=x=>Number.isInteger(x)?x+'.':String(x);
// Reflection symmetry reduces the 6/8/20/12 faces to 3/1/4/3 planes.
// No dynamic array traversal is nested inside a ray/interface loop.
const compactPlanes=kind=>kind===3?BASE_PLANES[kind]:[...new Map(BASE_PLANES[kind].map(p=>{const q=p.map(Math.abs);return [q.join(','),q];})).values()];
export const BASE_FORM_RADIUS_GLSL=`
float baseFormRadialScale(vec3 n,float kind){
 if(kind<.5)return 1.;
 if(kind<1.5)return min(1./max(.0001,length(n.xy)),.12/max(.0001,abs(n.z)));
 ${Object.keys(BASE_PLANES).map(k=>`if(kind<${Number(k)+.5}){
  vec3 q=${Number(k)===3?'n':'abs(n)'};float support=0.;
  ${compactPlanes(Number(k)).map(n=>`support=max(support,dot(q,vec3(${n.slice(0,3).map(glNumber).join(',')})));`).join('')}
  return ${glNumber(BASE_PLANES[k][0][3])}/max(.0001,support);
 }`).join('\n')}
 return 1.;
}
`;
export const BASE_FORM_GLSL=`
#ifndef BASE_FORM_KIND
#define BASE_FORM_KIND -1
#endif
uniform float uBaseForm;
float baseFormField(vec3 p){
 if(uBaseForm<.5)return length(p)-1.;
 #if BASE_FORM_KIND < 0 || BASE_FORM_KIND == 1
 if(uBaseForm<1.5)return max(length(p.xy)-1.,abs(p.z)-.12);
 #endif
 ${Object.keys(BASE_PLANES).map(k=>`#if BASE_FORM_KIND < 0 || BASE_FORM_KIND == ${k}\nif(uBaseForm<${Number(k)+.5}){vec3 q=${Number(k)===3?'p':'abs(p)'};float d=-10000.;${compactPlanes(Number(k)).map(n=>`d=max(d,dot(q,vec3(${n.slice(0,3).map(glNumber).join(',')}))-${glNumber(n[3])});`).join('')}return d;}\n#endif`).join('\n')}
 return length(p)-1.;
}
vec3 baseFormGradient(vec3 p){
 if(uBaseForm<.5)return p/max(length(p),.000001);
 #if BASE_FORM_KIND < 0 || BASE_FORM_KIND == 1
 if(uBaseForm<1.5)return abs(p.z)-.12>length(p.xy)-1.?vec3(0.,0.,sign(p.z)):vec3(p.xy/max(length(p.xy),.000001),0.);
 #endif
 ${Object.keys(BASE_PLANES).map(k=>`#if BASE_FORM_KIND < 0 || BASE_FORM_KIND == ${k}\nif(uBaseForm<${Number(k)+.5}){vec3 q=${Number(k)===3?'p':'abs(p)'},n=vec3(0.);float d=-10000.,v;${compactPlanes(Number(k)).map(n=>`v=dot(q,vec3(${n.slice(0,3).map(glNumber).join(',')}))-${glNumber(n[3])};if(v>d){d=v;n=vec3(${n.slice(0,3).map(glNumber).join(',')});}`).join('')}return n${Number(k)===3?'':'*sign(p)'};}\n#endif`).join('\n')}
 return p/max(length(p),.000001);
}`;
