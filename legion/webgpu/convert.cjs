const fs=require('fs');
// Three equivalent translations of the same captured network phase.
const mode=process.argv[2]||'direct';
if(!['direct','buffer','fixed'].includes(mode))throw Error('direct | buffer | fixed');
const folder='../rec231/';
const file=fs.readdirSync(folder).find(f=>/^reticolo-giunzioni-2-\d+\.frag$/.test(f));
const src=fs.readFileSync(folder+file,'utf8');
if(!src.includes('WEAVE_HIT_TAG')||!src.includes('float tissueField('))throw Error('Hit pass not found');
let defs=[],slots={},idx=0;
let code=src.replace('#version 300 es','').replace(/layout\(location=\d+\) out vec4 (\w+);/g,'vec4 $1;')
 .replace(/ if\(uHitContinue>1.5\)\{[\s\S]+?\n vec3 samplePoint/,'\n vec3 samplePoint')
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
 if(mode==='fixed'&&['uTissueSlingLoad','uTissueLateral','uTissueCottonWeight','uVolumeDolly','uBaseForm'].includes(name)){
  // This specialization is correct only when all three input poses agree.
  for(let f=0;f<3;f++)if(+JSON.parse(fs.readFileSync(folder+'state'+f+'.frag'))[name]!==0)throw Error('Active '+name);
  macros.push('#define '+name+' (0.0)');continue;
 }
 if(s.n>1){let re=new RegExp('\\b'+name+'\\[([^\\]]+)\\]','g');code=code.replace(re,(_,i)=>'inputWords['+s.offset+'+int('+i+')].'+'xyzw'.slice(0,s.dim))}
 else macros.push('#define '+name+' ('+s.type+'(inputWords['+s.offset+'].'+'xyzw'.slice(0,s.dim)+'))');
}
code=code.replace('void main(){hitLinkOnly=vec4(0.);','void main(){vec4 fragPos=vec4(vec2(gl_GlobalInvocationID.xy)+.5,0.,1.);if(any(greaterThanEqual(fragPos.xy,uResolution)))return;')
.replaceAll('gl_FragCoord','fragPos').replace('fragColor=hits[0];hitLayer1=hits[1];hitLayer2=hits[2];hitLayer3=hits[3];','uint pix=gl_GlobalInvocationID.y*uint(uResolution.x)+gl_GlobalInvocationID.x;for(int j=0;j<4;j++)records[pix*4+uint(j)]=hits[j];');
let head='#version 450\nlayout(local_size_x=8,local_size_y=8) in;\nlayout(set=0,binding=0,std140) uniform Scene {vec4 inputWords['+defs.length+'];};\nlayout(set=0,binding=1,std430) buffer Hits {vec4 records[];};\n'+macros.join('\n')+'\n';
if(mode!=='direct')head=head.replace('std140) uniform Scene','std430) readonly buffer Scene');
fs.writeFileSync('hit.comp',head+code);fs.writeFileSync('slots.json',JSON.stringify({slots,count:defs.length,mode}));
let glslang=require('@webgpu/glslang')();let spv=glslang.compileGLSL(head+code,'compute');fs.writeFileSync('hit.spv',spv);
