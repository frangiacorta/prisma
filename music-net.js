// YAMNet by Google (Apache 2.0). See vendor/yamnet/NOTICE.txt.
// Run only in a dedicated worker. No network service or persistent history.
export async function makeMusicNet(binary,params){
 const {instance:{exports:e}}=await WebAssembly.instantiate(binary);
 const mem=e.memory.buffer,src=new Int8Array(params),view=new Float32Array(params);
 const input=new Float32Array(mem,e.input(),6144),output=new Float32Array(mem,e.output(),264);
 let read=0,write=e.model()/4;
 const weights=new Float32Array(mem);
 function layer(rows,n){
  weights.set(view.subarray(read/4,read/4+n),write);write+=n;
  const scale=read/4+n;read+=8*n;
  for(let i=0;i<rows;i++)for(let j=0;j<n;j++)weights[write++]=src[read++]*view[scale+j];
 }
 layer(9,32);
 let c=32;
 for(const n of [64,128,128,256,256,512,512,512,512,512,512,1024,1024]){
  layer(9,c);layer(c,n);c=n;
 }
 layer(1024,264);
 if(read!==src.length||e.run()!==write-e.model()/4)throw Error('Modello musicale non valido');
 return patch=>{
  if(patch.length!==input.length)throw Error('Dimensione spettro');
  input.set(patch);
  e.run();
  return output.map(x=>1/(1+Math.exp(-x)));
 };
}
