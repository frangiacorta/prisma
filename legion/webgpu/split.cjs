const fs=require('fs');
const folder='../rec231/';
const file=fs.readdirSync(folder).find(f=>/^reticolo-giunzioni-2-\d+\.frag$/.test(f));
const src=fs.readFileSync(folder+file,'utf8');
if(!src.includes('WEAVE_HIT_TAG')||!src.includes('float tissueField('))throw Error('Hit pass not found');
let defs=[],slots={},idx=0;
let code=src.replace('#version 300 es','').replace(/layout\(location=\d+\) out vec4 (\w+);/g,'vec4 $1;')
 .replace(/\}else if\(uHitContinue>\.5\).*\n/,'}\n').replace(/texelFetch\(uHitResume(\d),pixel,0\)/g,'records[idx*4u+$1u]')
 .replace(/\buniform (?:highp )?(\w+) ([^;]+);/g,(_,type,list)=>{
 if(type.includes('sampler'))return 'layout(set=1,binding='+ ++idx +') '+_;
 for(const part of list.split(',')){
 let [,key,n]=part.trim().match(/^(\w+)(?:\[(\d+)\])?$/);if(slots[key])continue;
 let dim=Number(type.slice(-1))||1;
 slots[key]={offset:defs.length,n:Number(n)||1,type,dim};
 for(let i=0;i<(Number(n)||1);i++)defs.push(key);
 }
 return '';
});
let macros=[];
for(let [name,s] of Object.entries(slots)){
 if(!code.includes(name))continue;
 if(s.n>1){let re=new RegExp('\\b'+name+'\\[([^\\]]+)\\]','g');code=code.replace(re,(_,i)=>'inputWords['+s.offset+'+int('+i+')].'+'xyzw'.slice(0,s.dim))}
 else macros.push('#define '+name+' ('+s.type+'(inputWords['+s.offset+'].'+'xyzw'.slice(0,s.dim)+'))');
}
code=code.replace('void main(){hitLinkOnly=vec4(0.);','void main(){uint id=gl_GlobalInvocationID.x;if(id>=prev[3])return;uint idx=uHitContinue>1.5?prev[4u+id]:id;vec4 fragPos=vec4(vec2(idx%uint(uResolution.x),idx/uint(uResolution.x))+.5,0.,1.);if(any(greaterThanEqual(fragPos.xy,uResolution)))return;')
.replaceAll('gl_FragCoord','fragPos').replace('fragColor=hits[0];hitLayer1=hits[1];hitLayer2=hits[2];hitLayer3=hits[3];','if(hits[3].w<-1000000.){uint place=atomicAdd(next[3],1u);next[4u+place]=idx;if(place%64u==0u)atomicAdd(next[0],1u);}uint pix=idx;for(int j=0;j<4;j++)records[pix*4+uint(j)]=hits[j];');
const head='#version 450\nlayout(local_size_x=64,local_size_y=1) in;\nlayout(set=0,binding=0,std140) uniform Scene {vec4 inputWords['+defs.length+'];};\nlayout(set=0,binding=1,std430) buffer Hits {vec4 records[];};layout(set=0,binding=2,std430) readonly buffer Prior {uint prev[];};layout(set=0,binding=3,std430) buffer Next {uint next[];};\n'+macros.join('\n')+'\n';
fs.writeFileSync('hit.comp',head+code);fs.writeFileSync('slots.json',JSON.stringify({slots,count:defs.length}));
let glslang=require('@webgpu/glslang')();let spv=glslang.compileGLSL(head+code,'compute');fs.writeFileSync('hit.spv',spv);
