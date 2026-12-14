// Observe the composited output, after all live changes. The tiny probe never
// blocks for a pixel, never persists frame data and never uses a capture device.
const width=48,height=27;
const unit=v=>Math.min(1,Math.max(0,v));
export function inspectImage(rgba){
 const light=new Float32Array(width*height),signature=new Float32Array(24);
 let mean=0,power=0,sat=0,hot=0;
 const n=light.length;
 for(let i=0;i<n;i++){
  const r=rgba[i*4]/255,g=rgba[i*4+1]/255,b=rgba[i*4+2]/255;
  const l=.26*r+.62*g+.12*b;
  light[i]=l;mean+=l;power+=l*l;sat+=Math.max(r,g,b)-Math.min(r,g,b);
  if(l>.966)hot++;
 }
 mean/=n;
 let area=0,edge=0,rim=0,x=0,y=0,lit=0,litX=0;
 const bg=(light[0]+light[width-1]+light[n-width]+light[n-1])/4;
 for(let i=0;i<n;i++){
  const u=i%width,v=Math.floor(i/width),a=light[i];
  const d=unit((Math.abs(a-bg)-.026)*6.5);
  area+=d;x+=u*d;y+=v*d;lit+=a*d;litX+=a*d*u;
  if(u===0||u===width-1||v===0||v===height-1)rim+=d;
  if(u&&v)edge+=Math.abs(a-light[i-1])+Math.abs(a-light[i-width]);
  signature[Math.floor(u*6/width)+6*Math.floor(v*4/height)]+=d*24/n;
 }
 // Describe the frame independently of exposure. Keep a spatial
 // silhouette, a circular hue histogram and a contour direction histogram.
 const hues=new Float32Array(12),edges=new Float32Array(8);
 let texture=0,hueWeight=0,edgeWeight=0;
 for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
  const k=j*width+i,dx=light[k+1]-light[k-1],dy=light[k+width]-light[k-width];
  const grad=Math.hypot(dx,dy);
  edges[Math.floor((Math.atan2(dy,dx)/Math.PI+1)*8)%8]+=grad;
  edgeWeight+=grad;
  texture+=Math.abs(light[k]-.25*(light[k+1]+light[k-1]+light[k-width]+light[k+width]));
  const r=rgba[k*4],g=rgba[k*4+1],b=rgba[k*4+2];
  const w=(Math.max(r,g,b)-Math.min(r,g,b))/255;
  if(w<.025)continue;
  const h=12+6*Math.atan2(1.732*(g-b),2*r-g-b)/Math.PI;
  const a=Math.floor(h);
  hues[a%12]+=w*(1+a-h);hues[(a+1)%12]+=w*(h-a);hueWeight+=w;
 }
 for(let i=0;i<8;i++)edges[i]/=edgeWeight+.001;
 let entropy=0;
 for(let i=0;i<12;i++){
  hues[i]/=hueWeight+.001;
  if(hues[i])entropy-=hues[i]*Math.log(hues[i])/Math.log(12);
 }
 const contrast=Math.sqrt(Math.max(0,power/n-mean*mean));
 const balance=Math.hypot(x/Math.max(1,area)/width-.5,y/Math.max(1,area)/height-.5);
 const detail=edge/n,fill=area/n;
 const clarity=unit(contrast*4)*unit(detail*24);
 const score=unit(.5*clarity+.3*unit(fill*6)+.2*unit(sat/n*9)-.3*balance-.4*hot/n-.6*Math.max(0,detail-.25));
 // Direction of illumination *within* the silhouette. Off-centre
 // framing alone is not a request to move a light or recenter the subject.
 const bias=area>n*.018&&lit>1?Math.max(-1,Math.min(1,10*(litX/lit-x/area)/width)):0;
 return {bias,mean,contrast,detail,fill,balance,edges,hues,entropy,texture:texture/n,saturation:sat/n,clipped:hot/n,rim:rim/146,score,signature};
}
// Same continuous channels as JourneyMusic. A nonzero sign requests a
// specific direction; zero sends a gesture away from the current pose.
const moves={
 fill:[[11,1],[6,-.65]],shade:[[11,-1],[6,-.8]],
 soften:[[4,-.9],[3,-.6]],outline:[[0,0],[9,0]],curve:[[2,0],[1,0]],
 tilt:[[7,0],[5,0]],pigment:[[8,0],[12,0]],relight:[[6,0],[11,0]]
};
const choices={
 dark:['fill','relight','curve'],hot:['shade','soften','tilt'],
 dense:['soften','outline','tilt'],flat:['relight','curve','pigment'],
 repeated:['outline','curve','tilt','pigment','relight']
};
export class ArtDirection{
 learned=new Map();lastMove='';trial=null;
 // Compare the next observations on this deck. Do not give credit for a
 // cut, a long pause, or a flash from the other deck.
 composition(cycle){
  if(this.cycle===cycle)return;
  this.cycle=cycle;this.trial=null;this.history.length=0;
  this.crowding=this.dwell=this.recall=0;
 }
 intervention(f){
  const q=this.history.at(-1);
  if(!q)return [];
  const issue=q.clipped>.19?'hot':this.level>0?'dark':this.clarify?'dense':q.contrast<.14?'flat':'repeated';
  const usable=([index])=>{
   const channel=index===11?'lightDepth':index===6?'finishDepth':index===7?'turnDepth':index===8||index===12?'colorDepth':'shapeDepth';
   return (channel!=='colorDepth'||f.colors!=='current')&&(f.mode!=='single'||f[channel]!==0);
  };
  let best=-Infinity,action;
  for(const [rank,key] of choices[issue].entries()){
   const plan=moves[key].filter(usable);
   if(!plan.length)continue;
   const score=(this.learned.get(issue+'/'+key)||0)-rank*.075-(this.lastMove===key?.55:0)+plan.length*.06;
   if(score>best){best=score;action={key,plan};}
  }
  if(!action)return [];
  this.lastMove=action.key;
  this.trial={key:issue+'/'+action.key,time:this.lastTurn,q,issue};
  return action.plan;
 }
 assess(q,t,delta){
  const a=this.trial;
  if(!a||t-a.time<2.3)return;
  this.trial=null;
  if(t-a.time>6)return;
  const before=a.q;
  const improvement=a.issue==='hot'?before.clipped-q.clipped:
   a.issue==='dark'?q.contrast-before.contrast+.3*(q.mean-before.mean):
   a.issue==='dense'?before.texture-q.texture:a.issue==='flat'?q.contrast-before.contrast:delta-.045;
  const reward=2*(q.score-before.score)+3*improvement-.16;
  this.learned.set(a.key,.52*(this.learned.get(a.key)||0)+.48*Math.max(-1,Math.min(1,reward)));
 }

 archive=[];history=[];crowding=0;clarify=0;recall=0;dwell=0;lastTurn=-8;rate=1;level=0;reads=0;
 accept(pixels,t){
  const q=inspectImage(pixels),recent=this.history;
  const distance=other=>q.signature.reduce((n,x,i)=>n+Math.abs(x-other.signature[i]),0)/24+.45*Math.abs(q.saturation-other.saturation);
  const old=recent.at(-1),delta=old?distance(old):1;
  this.dwell=delta<.021?this.dwell+1:0;
  const repeats=recent.length>9&&recent.slice(0,-6).some(p=>distance(p)<.026);
  const losing=recent.length>=3&&recent.slice(-3).every(p=>p.score<.23);
  const clipped=q.clipped>.19,dim=q.mean<.052&&q.contrast<.145;
  const diff=(a,b)=>a.reduce((v,n,i)=>v+Math.abs(n-b[i]),0);
  // Keep distinct earlier compositions even when a new one is held for a
  // long time. No frame pixels or history from another performance survive.
  const archive=this.archive;
  const similarity=other=>diff(other.signature,q.signature)/24+
    .13*diff(other.edges,q.edges)+.11*diff(other.hues,q.hues)+.8*Math.abs(other.texture-q.texture);
  if(this.trial)this.assess(q,t,similarity(this.trial.q));
  const known=archive.some(a=>t-a.time>42&&similarity(a)<.053);
  this.recall=known?this.recall+1:Math.max(0,this.recall-1);
  if(!archive.some(a=>similarity(a)<.048)){
   archive.push({...q,time:t});
   if(archive.length>240)archive.shift();
  }
  const mud=q.entropy>.76&&q.texture>.055||q.detail>.23&&q.texture>.11;
  this.crowding=mud?this.crowding+1:0;
  this.clarify=this.crowding>1?.78:0;
  const tired=this.dwell>=4||repeats&&this.dwell>1||this.recall>1||this.crowding>=3;
  const steer=t-this.lastTurn>7&&(tired||losing&&q.score<.21);
  const linger=q.score>.61&&!tired&&!steer;
  this.rate=linger?.76:steer?1.12:1;
  this.level=clipped?-.48:dim?.42:0;
  // Only react to persistent imbalance; ignore a flash or a passing object.
  const bias=recent.length>=2?(q.bias+recent.at(-1).bias+recent.at(-2).bias)/3:0;
  this.fillSide=clipped||Math.abs(bias)<.16?0:-bias;
  this.relief=clipped?-.65:dim?.73:q.fill>.18&&q.contrast<.14?.46:0;
  this.label=this.crowding>1?'Riduco il rumore':steer&&this.recall>1?'Cambio composizione':steer?'Nuova direzione':linger?'Dettagli in evidenza':dim?'Apro le ombre':clipped?'Riduco le alte luci':'In osservazione';
  if(steer){this.lastTurn=t;this.dwell=0;this.recall=0;}
  this.reads++;recent.push(q);if(recent.length>36)recent.shift();
  return steer;
 }
}
export class FlowProbe{
 constructor(g){
  this.g=g;this.next=0;
  this.pixels=new Uint8Array(width*height*4);
  const fb=this.fb=g.createFramebuffer(),color=this.color=g.createRenderbuffer();
  g.bindRenderbuffer(g.RENDERBUFFER,color);g.renderbufferStorage(g.RENDERBUFFER,g.RGBA8,width,height);
  g.bindFramebuffer(g.DRAW_FRAMEBUFFER,fb);g.framebufferRenderbuffer(g.DRAW_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.RENDERBUFFER,color);
  g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null);g.bindRenderbuffer(g.RENDERBUFFER,null);
  this.buffer=g.createBuffer();
  g.bindBuffer(g.PIXEL_PACK_BUFFER,this.buffer);g.bufferData(g.PIXEL_PACK_BUFFER,this.pixels.byteLength,g.STREAM_READ);g.bindBuffer(g.PIXEL_PACK_BUFFER,null);
 }
 poll(t,watch,cycle=0){
  const g=this.g;
  if(!watch){this.owner=null;return false;}
  if(this.sync){
   const ready=g.clientWaitSync(this.sync,0,0);
   if(ready===g.TIMEOUT_EXPIRED)return false;
   g.deleteSync(this.sync);this.sync=null;
   if(ready===g.WAIT_FAILED||this.owner!==watch||cycle!==this.cycle)return false;
   g.bindBuffer(g.PIXEL_PACK_BUFFER,this.buffer);g.getBufferSubData(g.PIXEL_PACK_BUFFER,0,this.pixels);
   g.bindBuffer(g.PIXEL_PACK_BUFFER,null);
   watch.composition(cycle);
   return watch.accept(this.pixels,t);
  }
  if(t<this.next||g.isContextLost())return false;
  // Take enough readings to check the correction before a short hold
  // ends. A waiting fence or a busy mixer still suppresses new requests.
  const settling=watch.cycle!==cycle||watch.history.length<4||watch.trial;
  this.cycle=cycle;this.owner=watch;this.next=t+(settling?.61:1.23);
  g.bindFramebuffer(g.READ_FRAMEBUFFER,null);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.fb);
  g.blitFramebuffer(0,0,g.drawingBufferWidth,g.drawingBufferHeight,0,0,width,height,g.COLOR_BUFFER_BIT,g.LINEAR);
  g.bindFramebuffer(g.FRAMEBUFFER,this.fb);g.bindBuffer(g.PIXEL_PACK_BUFFER,this.buffer);
  g.readPixels(0,0,width,height,g.RGBA,g.UNSIGNED_BYTE,0);
  g.bindBuffer(g.PIXEL_PACK_BUFFER,null);g.bindFramebuffer(g.FRAMEBUFFER,null);
  this.sync=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);return false;
 }
 dispose(){
  const g=this.g;if(this.sync)g.deleteSync(this.sync);g.deleteBuffer(this.buffer);g.deleteFramebuffer(this.fb);g.deleteRenderbuffer(this.color);
 }
}
