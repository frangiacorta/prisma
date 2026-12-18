// Bake all instances after projection on the host. Store vertex pigment in
// linear space. Materials are portable approximations, not the live GLSL.
export function growthGLB({data,mesh,roots,indices,count,beads,grains}){
 const n=mesh.vertices.length/8,faces=mesh.indices.length,motes=mesh.dust.length;
 const chunks=[],views=[],accessors=[],primitives=[];let size=0;
 function add(array,type,items,extra={}){
  const view=views.push({buffer:0,byteOffset:size,byteLength:array.byteLength})-1;
  chunks.push(array);size+=array.byteLength;
  return accessors.push({bufferView:view,componentType:array instanceof Float32Array?5126:5125,count:items,type,...extra})-1;
 }
 const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x),pos=new Float32Array(n*roots*3),rgb=new Float32Array(pos.length);
 for(let i=0;i<n*roots;i++)for(let j=0;j<3;j++){
  const x=data[i*7+j];
  if(!Number.isFinite(x))throw Error('Coordinate non valide');
  pos[i*3+j]=x;min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);
  rgb[i*3+j]=Math.min(1,Math.max(0,data[i*7+3+j]));
 }
 const attributes={POSITION:add(pos,'VEC3',n*roots,{min,max}),COLOR_0:add(rgb,'VEC3',n*roots)};
 function part(start,length,stride){
  const a=new Uint32Array(length*roots);let l=0;
  for(let root=0;root<roots;root++)outer:for(let j=start;j<start+length;j+=stride){
   for(let k=0;k<stride;k++)if(data[(root*n+indices[j+k])*7+6]<.01)continue outer;
   for(let k=0;k<stride;k++)a[l++]=root*n+indices[j+k];
  }
  if(l)primitives.push({attributes,mode:stride===3?4:0,material:0,indices:add(a.subarray(0,l),'SCALAR',l)});
 }
 if(grains<1)part(0,faces,3);
 part(faces,Math.min(motes,count),1);
 if(grains>0)part(faces+motes,Math.min(beads,count),1);
 if(!primitives.length)throw Error('Nessuna crescita visibile da esportare.');
 const scene={asset:{version:'2.0',generator:'Prisma'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives}],
 materials:[{doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.72}}],buffers:[{byteLength:size}],bufferViews:views,accessors};
 const str=JSON.stringify(scene),json=new TextEncoder().encode(str.padEnd(Math.ceil(str.length/4)*4));
 return new Blob([new Uint32Array([0x46546c67,2,28+json.length+size,json.length,0x4e4f534a]),json,new Uint32Array([size,0x004e4942]),...chunks],{type:'model/gltf-binary'});
}