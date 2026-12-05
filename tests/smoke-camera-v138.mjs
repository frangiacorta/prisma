import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const candidates=['../','../'].map(s=>fileURLToPath(new URL(s,import.meta.url)));
const source=process.env.PRISMA_STUDIO_ROOT||candidates.find(dir=>existsSync(path.join(dir,'renderer.js')));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),host='http://localhost:8416/';
 await page.route(host+'**',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  return file?route.fulfill({path:path.join(source,file)}):route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
 });
 await page.goto(host);
 const results=await page.evaluate(async()=>{
  const [{Renderer},{newCreation,normalizeCreation},{newLight},{volumeCameraGLSL}]=await Promise.all(
   ['./renderer.js','./creative-model.js','./studio-model.js','./volume-camera.js'].map(u=>import(u)));
  const width=180,height=144,options={preview:true,quality:'fit',cooperative:false};
  const lamp={...newLight(1),visible:false,type:'orb',color:'#ff6d17',x:.18,y:.04,z:-.24,power:4,range:1.75};
  const base={...newCreation(),seed:1973,pVolumeContinuity:1,pVolumePorosity:.62,pVolumeGrain:.43,
   pVolumeFilaments:.58,pVolumeSmoke:.48,pVolumeShadow:.85,pVolumeDensity:1.25,pSignal:0,finishEnabled:false,
   pTrailOpacity:0,pTrailCount:0,pOpacity:0,background:'#000000',background2:'#000000',environmentPower:.08,
   palette:['#d4ceca'],emission:0,scattering:.58,absorption:.24,lights:[lamp],scale:1.23};
  function average(frame){
   let total=0;for(let i=0;i<frame.length;i+=4)total+=frame[i];
   return total/(width*height);
  }
  function difference(a,b){
   let total=0;for(let i=0;i<a.length;i+=4)total+=Math.abs(a[i]-b[i]);
   return total/(width*height);
  }
  const reports=[];
  // Forward-project and trace rays in GLSL in portrait and landscape. A
  // mixed body's grain layer must converge to the body's physical camera.
  const probe=document.createElement('canvas');probe.width=10;probe.height=2;
  const gpu=probe.getContext('webgl2');
  function shader(type,src){
   const result=gpu.createShader(type);gpu.shaderSource(result,'#version 300 es\nprecision highp float;\n'+src);gpu.compileShader(result);
   if(!gpu.getShaderParameter(result,gpu.COMPILE_STATUS))throw Error(gpu.getShaderInfoLog(result));
   return result;
  }
  const vertex=shader(gpu.VERTEX_SHADER,'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}');
  const fragment=shader(gpu.FRAGMENT_SHADER,volumeCameraGLSL+`
   out vec4 result;
   void main(){
    vec2 size=gl_FragCoord.y<1.?vec2(180.,144.):vec2(120.,200.);
    vec2 screen=vec2(.73,-.56);float t=.12*floor(gl_FragCoord.x);
    vec3 origin,ray,other,axis;volumeCameraRay(screen,size,-1.,t,origin,ray);
    volumeCameraRay(screen,size,t==0.?0.:1.,t,other,axis);
    vec3 object=origin+ray*1.65;
    vec4 clip=volumeCameraProject(object,size,-1.,t);
    bool match=length(clip.xy/clip.w-screen)<.00001;
    if(t==0.||t>=.42)match=match&&distance(origin,other)<.00001&&distance(ray,axis)<.00001;
    if(t>=.42){vec4 body=volumeCameraProject(object,size,1.,t);match=match&&distance(clip,body)<.00001;}
    result=vec4(match?1.:0.,0.,0.,1.);
   }`);
  const program=gpu.createProgram();gpu.attachShader(program,vertex);gpu.attachShader(program,fragment);gpu.linkProgram(program);
  if(!gpu.getProgramParameter(program,gpu.LINK_STATUS))throw Error(gpu.getProgramInfoLog(program));
  gpu.useProgram(program);gpu.drawArrays(gpu.TRIANGLES,0,3);
  const probes=new Uint8Array(80);gpu.readPixels(0,0,10,2,gpu.RGBA,gpu.UNSIGNED_BYTE,probes);
  if(probes.some((v,i)=>i%4===0&&v<255))throw Error('Cloud and body cameras diverge inside the volume');
  gpu.deleteProgram(program);gpu.deleteShader(vertex);gpu.deleteShader(fragment);
  gpu.getExtension('WEBGL_lose_context')?.loseContext();
  for(const [name,settings] of [['Corpo',{pVolumeSource:1,grainSource:'body',sceneGrains:0,pCount:0}],
   ['Granelli',{pVolumeSource:2,grainSource:'cloud',sceneGrains:1,engine:'particles',pCount:9500}]]){
   const renderer=new Renderer(document.createElement('canvas')),gl=renderer.gl;
   async function render(travel,lights=base.lights,other={}){
    const state=normalizeCreation({...base,...settings,...other,pVolumeDolly:travel,lights});
    if(state.pVolumeDolly!==travel)throw Error('Camera not restored in project: '+travel);
    if(!await renderer.prepareAsync(state,.63,options)||!renderer.draw(state,.63,width,height,options)||
      !await renderer.waitForGpu(options)||gl.getError())throw Error('Could not render '+name);
    const bytes=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    return bytes;
   }
   try{
    const before=await render(0),start=await render(.005),edge=await render(.8),inside=await render(1);
    const unlit=await render(1,[]),outside=await render(2),repeat=await render(0);
    const mixed={pVolumeContinuity:.48,pOpacity:.78,pCount:9600,pSize:2.4};
    const mixedBefore=await render(0,base.lights,mixed),mixedBeyond=await render(2,base.lights,mixed);
    const boundaries=[];
    if(name==='Granelli'){
     const hybrid={...mixed,pVolumeSource:1};
     await render(.86,base.lights,hybrid);
     const particle=renderer.impl,point=particle.points.program;
     if(gl.getUniform(point,gl.getUniformLocation(point,'uVolumeCameraProjection'))!==-1||
       gl.getUniform(particle.medium.march.program,gl.getUniformLocation(particle.medium.march.program,'uOrthographic'))!==1)
      throw Error('Free grains and body source did not select the converging cameras');
     if(average(await render(2,base.lights,hybrid))>.1)throw Error('Mixed body or grains visible after crossing');
    }
    if(name==='Corpo'){
     // Known sphere and optical axis. Test the entry AND the back surface
     // seen from inside, using exactly the depth texture consumed by smoke.
     const fixture={...mixed,scale:1,volume:1,positionX:.35,pCount:0,pFill:1,pVolumeTurbulence:0,
      pVolumeGrain:0,pVolumeFilaments:0,pVolumePorosity:0,pVolumeSmoke:0,pVolumeDensity:1};
     for(const travel of [.54,.79,.92]){
      await render(travel,base.lights,fixture);
      const medium=renderer.impl.medium.image;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,renderer.bodyComposite.framebuffer);
      gl.readBuffer(gl.COLOR_ATTACHMENT1);
      const depths=new Uint8Array(width*height*4);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,depths);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,medium.fbo);gl.readBuffer(gl.COLOR_ATTACHMENT0);
      const floating=!!renderer.impl.float;
      const fog=floating?new Float32Array(width*height*4):new Uint8Array(width*height*4);
      gl.readPixels(0,0,width,height,gl.RGBA,floating?gl.FLOAT:gl.UNSIGNED_BYTE,fog);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
      if(gl.getError()||medium.w!==width||medium.h!==height)throw Error('Failed to sample shared depth/volume');
      const eye=4.42*(1-travel);
      let worst=0,checked=0,wrongSide=0,visibleFog=0,edgeHits=0;
      for(let y=2;y<height;y+=4)for(let x=2;x<width;x+=4){
       const dx=((x+.5)*2-width)/(height*2.6),dy=((y+.5)*2-height)/(height*2.6);
       const a=1+dx*dx+dy*dy,b=-.35*dx-eye,c=eye*eye+.35*.35-1,disc=b*b-a*c;
       const i=(y*width+x)*4,solid=depths[i+2]>100,alpha=fog[i+3]/(floating?1:255);
       if(Math.abs(disc)<.035)continue; // grazing quadrature spans a finite voxel
       const entry=disc<0?-1:(-b-Math.sqrt(disc))/a,exit=disc<0?-1:(-b+Math.sqrt(disc))/a;
       const t=entry>0?entry:exit;
       if(t<=0){if(solid||alpha>.12)wrongSide++;continue;}
       if(!solid){wrongSide++;continue;}
       checked++;if(alpha>.05)visibleFog++;
       const measured=16.-32*(depths[i]/255+depths[i+1]/65025);
       worst=Math.max(worst,Math.abs(measured-(eye-t)));
       if(travel===.54&&Math.abs(disc)<.5)edgeHits++;
      }
      boundaries.push({travel,worst,checked,wrongSide,fogSupport:visibleFog/checked,edgeHits});
     }
    }
    reports.push({name,outerLight:average(before),edgeLight:average(edge),innerLight:average(inside),
     innerWithoutLamp:average(unlit),beyond:average(outside),rewind:difference(before,repeat),
     mixedOuter:average(mixedBefore),mixedBeyond:average(mixedBeyond),boundaries,
     initialChange:difference(before,start),travelChange:difference(before,edge),entryChange:difference(edge,inside)});
   }finally{renderer.dispose();}
  }
  return reports;
 });
 console.log(JSON.stringify(results,null,2));
 for(const r of results){
  assert(r.initialChange<2,r.name+' jump at start');
  assert(r.travelChange>2&&r.entryChange>1,r.name+' no parallax/movement at entry');
  assert(r.innerLight>r.innerWithoutLamp+3,r.name+' no internal light');
  assert(r.beyond<.1,r.name+' matter behind the eye remains visible');
  assert(r.mixedOuter>2&&r.mixedBeyond<.1,r.name+' solid or grains remain behind the camera');
  assert.equal(r.rewind,0,r.name+' result depends on the camera history');
  for(const sample of r.boundaries){
   assert(sample.checked>40&&sample.wrongSide===0,JSON.stringify(sample));
   assert(sample.worst<.015&&sample.fogSupport>.90,JSON.stringify(sample));
   if(sample.travel===.54)assert(sample.edgeHits>0,'Missing front-edge samples');
  }
 }
}finally{await browser.close();}
