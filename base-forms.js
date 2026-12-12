// Convex supporting planes of regular solids, normalized to unit circumradius.
export const FIGURE_SCALE=[.22,4.5];
export const BASE_FORMS=['Sfera','Disco','Cubo','Tetraedro','Ottaedro','Icosaedro','Dodecaedro',
 'Cilindro','Cono','Piramide','Prisma triangolare','Prisma esagonale','Cubottaedro','Dodecaedro rombico'];
export const LAST_BASE_FORM=BASE_FORMS.length-1;
// Bits 17..19 of the shader key are immediately followed by the force flag.
// Extended shapes share the last group and specialise by a separate tag.
export const baseProgramKey=kind=>Math.min(7,Math.max(0,Math.round(kind||0)))*131072;

export const BASE_PLANES={"2":[[-1.0,0.0,0.0,0.57735026919],[-0.0,-1.0,-0.0,0.57735026919],[0.0,0.0,-1.0,0.57735026919],[-0.0,-0.0,1.0,0.57735026919],[0.0,1.0,0.0,0.57735026919],[1.0,-0.0,-0.0,0.57735026919]],"3":[[0.57735026919,0.57735026919,-0.57735026919,0.333333333333],[0.57735026919,-0.57735026919,0.57735026919,0.333333333333],[-0.57735026919,0.57735026919,0.57735026919,0.333333333333],[-0.57735026919,-0.57735026919,-0.57735026919,0.333333333333]],"4":[[-0.57735026919,-0.57735026919,-0.57735026919,0.57735026919],[-0.57735026919,-0.57735026919,0.57735026919,0.57735026919],[-0.57735026919,0.57735026919,-0.57735026919,0.57735026919],[-0.57735026919,0.57735026919,0.57735026919,0.57735026919],[0.57735026919,-0.57735026919,-0.57735026919,0.57735026919],[0.57735026919,-0.57735026919,0.57735026919,0.57735026919],[0.57735026919,0.57735026919,-0.57735026919,0.57735026919],[0.57735026919,0.57735026919,0.57735026919,0.57735026919]],"5":[[-0.57735026919,-0.57735026919,-0.57735026919,0.794654472292],[-0.0,-0.934172358963,-0.356822089773,0.794654472292],[-0.356822089773,0.0,-0.934172358963,0.794654472292],[0.356822089773,-0.0,-0.934172358963,0.794654472292],[0.57735026919,-0.57735026919,-0.57735026919,0.794654472292],[-0.934172358963,-0.356822089773,-0.0,0.794654472292],[-0.0,-0.934172358963,0.356822089773,0.794654472292],[-0.57735026919,-0.57735026919,0.57735026919,0.794654472292],[-0.57735026919,0.57735026919,-0.57735026919,0.794654472292],[-0.934172358963,0.356822089773,-0.0,0.794654472292],[0.57735026919,-0.57735026919,0.57735026919,0.794654472292],[-0.356822089773,-0.0,0.934172358963,0.794654472292],[0.356822089773,-0.0,0.934172358963,0.794654472292],[-0.0,0.934172358963,-0.356822089773,0.794654472292],[-0.57735026919,0.57735026919,0.57735026919,0.794654472292],[-0.0,0.934172358963,0.356822089773,0.794654472292],[0.57735026919,0.57735026919,-0.57735026919,0.794654472292],[0.934172358963,-0.356822089773,-0.0,0.794654472292],[0.934172358963,0.356822089773,-0.0,0.794654472292],[0.57735026919,0.57735026919,0.57735026919,0.794654472292]],"6":[[-0.525731112119,-0.850650808352,0.0,0.794654472292],[-0.850650808352,0.0,-0.525731112119,0.794654472292],[0.0,-0.525731112119,-0.850650808352,0.794654472292],[-0.850650808352,0.0,0.525731112119,0.794654472292],[-0.0,-0.525731112119,0.850650808352,0.794654472292],[-0.525731112119,0.850650808352,-0.0,0.794654472292],[0.0,0.525731112119,-0.850650808352,0.794654472292],[-0.0,0.525731112119,0.850650808352,0.794654472292],[0.525731112119,-0.850650808352,0.0,0.794654472292],[0.850650808352,-0.0,-0.525731112119,0.794654472292],[0.850650808352,-0.0,0.525731112119,0.794654472292],[0.525731112119,0.850650808352,-0.0,0.794654472292]]};

// Keep vertical solids inside the same unit bounds as the old primitives.
// Distances use unit normals. In particular, cap and side offsets differ:
// the particle projection must use the offset of EACH face.
const caps=[[0,1,0,.6],[0,-1,0,.6]];
const mirror=[-1,1];
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const plane=(x,y,z,offset)=>{
 const l=Math.hypot(x,y,z);
 return [x/l,y/l,z/l,offset/l];
};
const slope=1/Math.sqrt(8),a=Math.sqrt(3)/2;
Object.assign(BASE_PLANES,{
 9:[[0,-1,0,.6],...mirror.flatMap(k=>[plane(k,slope,0,slope),plane(0,slope,k,slope)])],
 10:[...caps,[-1,0,0,.4],[.5,0,a,.4],[.5,0,-a,.4]],
 11:[...caps,...mirror.flatMap(k=>[[k,0,0,.8*a],[k*.5,0,a,.8*a],[k*.5,0,-a,.8*a]])],
 12:[...axes.flatMap(axis=>mirror.map(k=>[...axis.map(n=>k*n),Math.SQRT1_2])),
  ...mirror.flatMap(x=>mirror.flatMap(y=>mirror.map(z=>plane(x,y,z,Math.SQRT2))))],
 13:mirror.flatMap(x=>mirror.flatMap(y=>[plane(x,y,0,1),plane(x,0,y,1),plane(0,x,y,1)]))
});
export function baseFormField(p,kind=0){
 const [x,y,z]=p;
 if(kind===1)return Math.max(Math.hypot(x,y)-1,Math.abs(z)-.12);
 if(kind===7)return Math.max(Math.hypot(x,z)-.8,Math.abs(y)-.6);
 if(kind===8)return Math.max((2*Math.hypot(x,z)+y-1)/Math.sqrt(5),-y-.6);
 const planes=BASE_PLANES[kind];
 if(!planes)return Math.hypot(x,y,z)-1;
 let d=-Infinity;
 for(const n of planes)d=Math.max(d,x*n[0]+y*n[1]+z*n[2]-n[3]);
 return d;
}
const planeBuffers=Object.fromEntries(Object.entries(BASE_PLANES).map(([k,p])=>[k,new Float32Array(p.flat())]));
export function baseFormUniforms(s,g,locations){
 g.uniform1f(locations.uBaseForm,s.baseForm||0);
 if(locations.uPrimitivePlaneCount!=null){
  const p=planeBuffers[s.baseForm];
  g.uniform1i(locations.uPrimitivePlaneCount,p?p.length/4:0);
  if(p)g.uniform4fv(locations.uPrimitivePlanes,p);
 }
}

const glNumber=x=>Number.isInteger(x)?x+'.':String(x);
const normal=n=>'vec3('+n.slice(0,3).map(glNumber).join(',')+')';
const groups=Object.entries(BASE_PLANES).map(([key,faces])=>{
 const kind=Number(key),fold=![3,9,10].includes(kind);
 const unique=new Map();
 for(const p of faces){
  const q=fold?p.map(Math.abs):p;
  unique.set(q.join(','),q);
 }
 return {kind,fold,planes:[...unique.values()]};
});
const eachPlane=fn=>groups.map(group=>{
 const {kind}=group;
 return '#if BASE_FORM_KIND < 0 || BASE_FORM_KIND == '+kind+'\n'+
  'if(uBaseForm<'+(kind+.5)+'){'+fn(group)+'}\n#endif';
}).join('\n');

// Support function of the polar polyhedron. Projecting a unit direction
// with this factor lands exactly on the same boundary as baseFormField.
export const BASE_FORM_RADIUS_GLSL=`
float baseFormRadialScale(vec3 n,float kind){
 if(kind<.5)return 1.;
 if(kind<1.5)return min(1./max(.0001,length(n.xy)),.12/max(.0001,abs(n.z)));
 if(abs(kind-7.)<.5)return min(.8/max(.0001,length(n.xz)),.6/max(.0001,abs(n.y)));
 if(abs(kind-8.)<.5)return 1./max(2.*length(n.xz)+n.y,-n.y/.6);
 ${groups.map(({kind,fold,planes})=>`if(kind<${kind+.5}){
  vec3 q=${fold?'abs(n)':'n'};float support=0.;
  ${planes.map(n=>'support=max(support,dot(q,'+normal(n.map(x=>x/n[3]))+'));').join('')}
  return 1./max(.0001,support);
 }`).join('\n')}
 return 1.;
}
`;

export const ROUND_BASE_FIELDS=`
 #if BASE_FORM_KIND < 0 || BASE_FORM_KIND == 1
 if(uBaseForm<1.5)return max(length(p.xy)-1.,abs(p.z)-.12);
 #endif
 #if BASE_FORM_KIND < 0 || BASE_FORM_KIND == 7
 if(abs(uBaseForm-7.)<.5)return max(length(p.xz)-.8,abs(p.y)-.6);
 #endif
 #if BASE_FORM_KIND < 0 || BASE_FORM_KIND == 8
 if(abs(uBaseForm-8.)<.5)return max((2.*length(p.xz)+p.y-1.)*.4472135955,-p.y-.6);
 #endif
`;
export const BASE_FORM_GLSL=`
#ifndef BASE_FORM_KIND
#define BASE_FORM_KIND -1
#endif
uniform float uBaseForm;
float baseFormField(vec3 p){
 if(uBaseForm<.5)return length(p)-1.;
 ${ROUND_BASE_FIELDS}
 ${eachPlane(({fold,planes})=>`vec3 q=${fold?'abs(p)':'p'};float d=-10000.;
  ${planes.map(n=>'d=max(d,dot(q,'+normal(n)+')-'+glNumber(n[3])+');').join('')}
  return d;`)}
 return length(p)-1.;
}
vec3 baseFormGradient(vec3 p){
 if(uBaseForm<.5)return p/max(length(p),.000001);
 #if BASE_FORM_KIND < 0 || BASE_FORM_KIND == 1
 if(uBaseForm<1.5)return abs(p.z)-.12>length(p.xy)-1.?vec3(0.,0.,sign(p.z)):vec3(p.xy/max(length(p.xy),.000001),0.);
 #endif
 #if BASE_FORM_KIND < 0 || BASE_FORM_KIND == 7
 if(abs(uBaseForm-7.)<.5)return abs(p.y)-.6>length(p.xz)-.8?vec3(0.,sign(p.y),0.):vec3(p.x,0.,p.z)/max(length(p.xz),.000001);
 #endif
 #if BASE_FORM_KIND < 0 || BASE_FORM_KIND == 8
 if(abs(uBaseForm-8.)<.5){
  float r=length(p.xz);
  if(-p.y-.6>(2.*r+p.y-1.)*.4472135955)return vec3(0.,-1.,0.);
  return r<.000001?vec3(0.,1.,0.):vec3(2.*p.x/r,1.,2.*p.z/r)*.4472135955;
 }
 #endif
 ${eachPlane(({fold,planes})=>`vec3 q=${fold?'abs(p)':'p'},n=vec3(0.);float d=-10000.,v;
  ${planes.map(n=>'v=dot(q,'+normal(n)+')-'+glNumber(n[3])+';if(v>d){d=v;n='+normal(n)+';}').join('')}
  return n${fold?'*sign(p)':''};`)}
 return p/max(length(p),.000001);
}`;
