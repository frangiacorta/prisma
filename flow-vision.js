import {preferenceCost} from './flow-preferences.js?v=4b73ff7e7dbb';
// Observe the composited output, after all live changes. The tiny probe never
// requests asynchronous reads, never persists frame data or uses a capture device.
const width=48,height=27;
const unit=v=>Math.min(1,Math.max(0,v));
// Measure geometry in the composited frame even when its hue or key light
// changes. Weight by distance from the local background, with a robust
// white point for dim or saturated subjects. Leave full-frame shots alone.
// A background may itself be a colour ramp. Accept a plane only if
// all four edges support it, never infer a silhouette from just two tones.
function backgroundPlane(pixels,corners){
 const n=width*height;
 const fit=[0,1,2].map(c=>{
  const [a,b,d,e]=corners.map(i=>pixels[i+c]);
  return [a,(b-a)/(width-1),(d-a)/(height-1),Math.abs(b+d-e-a)];
 });
 if(fit.some(v=>v[3]>15)||fit.every(v=>Math.abs(v[1])+Math.abs(v[2])<.17))return null;
 let misses=0;
 for(let i=0;i<n;i++){
  const u=i%width,v=Math.floor(i/width);
  if(u&&v&&v<height-1&&u<width-1)continue;
  if(fit.some(([a,b,d],c)=>Math.abs(pixels[4*i+c]-(a+b*u+d*v))>10)&&++misses>8)return null;
 }
 return fit;
}
function contour(pixels){
 const n=width*height,mask=new Float32Array(n),levels=new Uint16Array(256);
 const corners=[0,4*(width-1),4*(n-width),4*(n-1)];
 const plane=backgroundPlane(pixels,corners);
 const bg=[0,1,2].map(c=>{
  const a=corners.map(i=>pixels[i+c]).sort((a,b)=>a-b);
  return (a[1]+a[2])/2;
 });
 for(let i=0;i<n;i++){
  if(plane)for(let c=0;c<3;c++){
   const [a,b,z]=plane[c];bg[c]=a+b*(i%width)+z*Math.floor(i/width);
  }
  const d=Math.min(255,Math.round(Math.max(Math.abs(pixels[4*i]-bg[0]),Math.abs(pixels[4*i+1]-bg[1]),Math.abs(pixels[4*i+2]-bg[2]))));
  levels[d]++;mask[i]=d;
 }
 let top=255,sum=0;
 while(top>0&&(sum+=levels[top])<n*.022)top--;
 if(top<28)return null;
 let mass=0,x=0,y=0,rim=0;
 const threshold=Math.max(9,top*.095);
 for(let i=0;i<n;i++){
  const u=i%width,v=Math.floor(i/width),a=mask[i]=unit((mask[i]-threshold)/(.18*top));
  mass+=a;x+=a*u;y+=a*v;
  if(u===0||u===width-1||v===0||v===height-1)rim+=a;
 }
 if(mass<n*.024||mass>n*.65||rim>12)return null;
 x/=mass;y/=mass;
 let xx=0,yy=0,xy=0;
 const columns=new Float32Array(width),rows=new Float32Array(height);
 for(let i=0;i<n;i++){
  const u=i%width-x,v=Math.floor(i/width)-y,a=mask[i];
  xx+=a*u*u;yy+=a*v*v;xy+=a*u*v;
  columns[i%width]+=a;rows[Math.floor(i/width)]+=a;
 }
 const r=Math.sqrt((xx+yy)/mass),rings=new Float32Array(9);
 const stretch=Math.hypot(xx-yy,2*xy)/(xx+yy);
 // Distribution of filled area about the centre. Independent of rotation
 // and translation. A hollow ring and a dense disc must stay distinct.
 for(let i=0;i<n;i++){
  const j=Math.min(8,4*Math.hypot(i%width-x,Math.floor(i/width)-y)/r),a=Math.floor(j);
  rings[a]+=mask[i]*(1+a-j)/mass;
  if(a<8)rings[a+1]+=mask[i]*(j-a)/mass;
 }
 // Trim isolated sparks rather than chasing each bright pixel at the edges.
 const extent=axis=>{
  let low=0,high=axis.length-1,tail=.004*mass;
  while(low<high&&axis[low]<=tail)tail-=axis[low++];
  tail=.004*mass;
  while(high>low&&axis[high]<=tail)tail-=axis[high--];
  return [(low+high+1)/axis.length-1,(high-low+1)/axis.length];
 };
 const [ox,sx]=extent(columns),[oy,sy]=extent(rows);
 return {r,rings,stretch,ox,sx,oy,sy,cx:(x+.5)/width-.5,cy:(y+.5)/height-.5,fill:mass/(2*Math.PI*r*r)};
}
export function contourDistance(a,b){
 if(!a||!b)return Infinity;
 const rings=a.rings.reduce((d,x,i)=>d+Math.abs(x-b.rings[i]),0);
 return .48*rings+.4*Math.abs(a.stretch-b.stretch)+.42*Math.abs(a.fill-b.fill)+.22*Math.abs(Math.log(a.r/b.r));
}
export function motifDistance(a,b){
 if(!a||!b)return Infinity;
 if(!a.detailMap&&!b.detailMap)return contourDistance(a,b);
 if(!a.detailMap||!b.detailMap)return Infinity;
 const l1=(x,y)=>x.reduce((s,v,i)=>s+Math.abs(v-y[i]),0);
 return .39*l1(a.detailMap,b.detailMap)+.37*l1(a.edges,b.edges)+.35*Math.abs(a.grain-b.grain);
}
export function inspectImage(rgba){
 const light=new Float32Array(width*height),signature=new Float32Array(24);
 let mean=0,power=0,sat=0,hot=0;
 const levels=new Uint16Array(256);
 const n=light.length;
 for(let i=0;i<n;i++){
  const r=rgba[i*4]/255,g=rgba[i*4+1]/255,b=rgba[i*4+2]/255;
  const l=.26*r+.62*g+.12*b;
  light[i]=l;mean+=l;power+=l*l;sat+=Math.max(r,g,b)-Math.min(r,g,b);
  if(l>.966)hot++;
  // Include the dominant channel. Saturated blue and red neon should
  // retain detail even when the average luminance is very low.
  levels[Math.round(255*(.48*l+.52*Math.max(r,g,b)))]++;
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
 // Where the subject leaves the frame, keep track of the distribution
 // of detail. Unlike a contour this descriptor has no presumed inside.
 const detailMap=new Float32Array(24);
 let texture=0,hueWeight=0,edgeWeight=0;
 for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
  const k=j*width+i,dx=light[k+1]-light[k-1],dy=light[k+width]-light[k-width];
  const grad=Math.hypot(dx,dy);
  edges[Math.floor((Math.atan2(dy,dx)/Math.PI+1)*8)%8]+=grad;
  edgeWeight+=grad;
  detailMap[Math.floor(i*6/width)+6*Math.floor(j*4/height)]+=grad;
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
 let ceiling=255,total=0;
 while(ceiling>0&&(total+=levels[ceiling])<n*.012)ceiling--;
 const shape=contour(rgba);
 let field=null;
 if(!shape&&contrast>.035&&edgeWeight>n*.029&&hot<n*.42){
  for(let i=0;i<24;i++)detailMap[i]/=edgeWeight;
  field={detailMap,edges,grain:unit(texture/(edgeWeight+.001))};
 }
 return {field,contour:shape,background:bg,ceiling:ceiling/255,bias,mean,contrast,detail,fill,balance,edges,hues,entropy,texture:texture/n,saturation:sat/n,clipped:hot/n,rim:rim/146,score,signature};
}
// Same continuous channels as JourneyMusic. A nonzero sign requests a
// specific direction; zero sends a gesture away from the current pose.
const moves={
 fill:[[11,1],[6,-.65]],shade:[[11,-1],[6,-.8]],
 soften:[[4,-.9],[3,-.6]],outline:[[0,0],[9,0]],curve:[[2,0],[1,0]],
 unfold:[[0,1],[9,0],[1,.68]],pleat:[[3,0],[2,0],[4,0]],contract:[[0,-1],[1,-.8],[5,0]],
 tilt:[[7,0],[5,0]],pigment:[[8,0],[12,0]],relight:[[6,0],[11,0]]
};
const choices={
 dark:['fill','relight','curve'],hot:['shade','soften','tilt'],
 dense:['soften','outline','tilt'],flat:['relight','curve','pigment'],
 silhouette:['unfold','pleat','contract'],
 repeated:['outline','curve','tilt','pigment','relight']
};
export class ArtDirection{
 // Meter each live deck independently. A cue behind a dark shot must
 // never inherit the outgoing gain. Targets are relative to the actual
 // filtered EV, so a held frame cannot wind the controller up.
 meters=new WeakMap();
 meter(deck,seconds,enabled){
  if(!deck)return 0;
  const m=this.meters.get(deck);
  if(!m)return 0;
  if(!enabled)m.target=0;
  m.ev+=(m.target-m.ev)*-Math.expm1(-seconds/(m.target<m.ev?.68:1.04));
  return m.ev;
 }
 expose(deck){
  const q=this.history.at(-1),prev=this.history.at(-2);
  if(!prev||!deck)return;
  const s=deck.state;
  if(s&&(s.controlLocks?.includes('exposure')||s.motions?.exposure?.enabled||s.finishEnabled===false||s.finishTone===false||s.finishCompare)){
   this.meters.delete(deck);return;
  }
  const m=this.meters.get(deck)||{ev:0,target:0};
  this.meters.set(deck,m);
  // Compare only after the ramp has moved. Measure the response of
  // the material in stops instead of assuming a linear output curve.
  const test=m.test;
  if(test&&test.cycle!==this.cycle)m.test=null;
  else if(test&&(m.ev-test.ev>.46||this.reads-test.start>3)){
   m.test=null;
   const shift=m.ev-test.ev;
   if(shift>.32&&q.ceiling>.01&&q.clipped<.04){
    const slope=Math.log2(q.ceiling/test.ceiling)/shift;
    if(slope>.12&&slope<2.8){
     const key='meter/response';
     const base=this.learned.get(key)??.76;
     this.learned.set(key,.65*base+.35*Math.max(.47,Math.min(1.48,slope)));
    }
   }
  }
  const a=Math.max(q.ceiling,prev.ceiling);
  const b=Math.min(q.ceiling,prev.ceiling);
  // Avoid chasing flashes, deliberate silhouettes or black frames.
  const ceiling=Math.max(.035,a);
  if(a<.37&&a>.01&&Math.min(q.contrast,prev.contrast)>.004&&Math.max(q.mean,prev.mean)<.16){
   const response=this.learned.get('meter/response')??.76;
   m.target=Math.min(2.65,m.ev+Math.min(1.39,Math.log2(.43/ceiling)/response));
   if(!m.test&&m.target-m.ev>.45)m.test={start:this.reads,cycle:this.cycle,ceiling,ev:m.ev};
  }else if(Math.min(q.clipped,prev.clipped)>.08&&Math.max(q.background,prev.background)<.94){
   m.target=Math.max(-2.2,m.ev-.82);
  }else if(m.ev>0&&b>.64){
   m.target=Math.max(0,m.ev-1.42*Math.log2(b/.6));
  }else if(m.ev<0&&a<.84){
   m.target=Math.min(0,m.ev+.4);
  }
 }
 learned=new Map();lastMove='';trial=null;
 // Compare the next observations on this deck. Do not give credit for a
 // cut, a long pause, or a flash from the other deck.
 composition(cycle){
  if(this.cycle===cycle)return;
  this.cycle=cycle;this.trial=null;this.history.length=0;
  this.crowding=this.dwell=this.recall=this.echoes=0;
  this.anchor=null;this.lastContour=null;this.stuck=false;
 }
 intervention(f){
  const q=this.history.at(-1);
  if(!q)return [];
  const issue=q.clipped>.19?'hot':this.level>0?'dark':this.clarify?'dense':this.stuck?'silhouette':q.contrast<.14?'flat':'repeated';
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
  const shift=motifDistance(before.contour||before.field,q.contour||q.field);
  // A crop crossing the frame border can change the descriptor type.
  // Never score two incomparable samples as a perfect intervention.
  if(a.issue==='silhouette'&&!Number.isFinite(shift))return;
  const improvement=a.issue==='hot'?before.clipped-q.clipped:
   a.issue==='dark'?q.contrast-before.contrast+.3*(q.mean-before.mean):
   a.issue==='silhouette'?Math.min(.5,shift)-.11:
   a.issue==='dense'?before.texture-q.texture:a.issue==='flat'?q.contrast-before.contrast:delta-.045;
  const reward=2*(q.score-before.score)+3*improvement-.16;
  this.learned.set(a.key,.52*(this.learned.get(a.key)||0)+.48*Math.max(-1,Math.min(1,reward)));
 }

 // Remember what actually reached the screen, including warm variations.
 // Use the last few viewings of a recipe, not its name, to predict
 // whether it would bring back a silhouette we just left.
 motifs=[];echoes=0;
 note(recipe){
  const q=this.history.at(-1),shape=q?.contour||q?.field;
  if(!shape){this.lastContour=null;this.anchor=null;this.echoes=0;this.stuck=false;return;}
  if(!this.anchor||motifDistance(this.anchor.shape,shape)>.105)this.anchor={shape,t:q.t};
  this.lastContour=shape;
  const previous=this.motifs.at(-1);
  const known=this.motifs.some(p=>p.cycle!==this.cycle&&q.t-p.t<100&&motifDistance(p.shape,shape)<.096);
  this.echoes=known?this.echoes+1:0;
  // Compare radial mass independently of zoom, rotation and hue. A large
  // smooth disc moving through the frame is still the same simple disc.
  const comparable=this.history.filter(item=>item.contour&&q.t-item.t<=7);
  const plain=q.contour&&q.contour.fill>.88&&q.contour.stretch<.21&&q.texture<.023;
  const unchanged=q.contour&&comparable.length>=4&&q.t-comparable[0].t>3.1&&comparable.every(({contour:r})=>
   Math.abs(r.stretch-shape.stretch)<.095&&Math.abs(r.fill-shape.fill)<.081&&
   r.rings.reduce((n,x,i)=>n+Math.abs(x-shape.rings[i]),0)<.16);
  this.stuck=this.echoes>=3||q.t-this.anchor.t>=4.2||!!(unchanged&&(plain||q.t-comparable[0].t>5.4));
  const item={shape,t:q.t,cycle:this.cycle,recipe};
  if(previous&&previous.cycle===this.cycle&&q.t-previous.t<2.6)this.motifs[this.motifs.length-1]={...item,t:previous.t};
  else this.motifs.push(item);
  if(this.motifs.length>80)this.motifs.shift();
 }
 penalty(recipe){
  const vote=preferenceCost(this.votes,recipe);
  if(!recipe||!this.motifs.length||!this.lastContour)return vote;
  const current=this.motifs.at(-1);
  let cost=0,weight=0;
  for(let i=this.motifs.length-2;i>=0;i--){
   const p=this.motifs[i],r=p.recipe,age=current.t-p.t;
   if(age>100)break;
   if(!r||p.cycle===current.cycle||r.topology!==recipe.topology||r.medium!==recipe.medium)continue;
   const matching=(r.distance===recipe.distance?1:.45)*
    (recipe.contour&&r.contour&&recipe.contour!==r.contour?.16:1);
   const w=Math.exp(-age/46)*matching;
   cost+=w*unit(1-motifDistance(current.shape,p.shape)/.26);
   weight+=w;
  }
  return vote+2.8*cost/(.55+weight);
 }
 archive=[];history=[];crowding=0;clarify=0;recall=0;dwell=0;lastTurn=-8;rate=1;level=0;reads=0;
 accept(pixels,t,recipe){
  const q=inspectImage(pixels),recent=this.history;
  const gap=t-(recent.at(-1)?.t??t);
  if(gap>3.1||gap<0){
   // A paused or overloaded mixer supplies no evidence of a static shot.
   this.anchor=this.trial=null;this.echoes=this.dwell=this.recall=this.crowding=0;
   recent.length=0;
  }
  const distance=other=>q.signature.reduce((n,x,i)=>n+Math.abs(x-other.signature[i]),0)/24+.45*Math.abs(q.saturation-other.saturation);
  const old=recent.at(-1),delta=old?distance(old):1;
  this.dwell=delta<.021?this.dwell+1:0;
  const repeats=recent.length>9&&recent.slice(0,-6).some(p=>distance(p)<.026);
  const losing=recent.length>=3&&recent.slice(-3).every(p=>p.score<.23);
  const clipped=q.clipped>.19&&q.background<.94,dim=q.mean<.052&&q.contrast<.145&&q.ceiling<.45;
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
  q.t=t;
  this.reads++;recent.push(q);if(recent.length>36)recent.shift();
  this.note(recipe);
  const tired=this.stuck||this.dwell>=4||repeats&&this.dwell>1||this.recall>1||this.crowding>=3;
  const steer=t-this.lastTurn>7&&(tired||losing&&q.score<.21);
  const linger=q.score>.61&&!tired&&!steer;
  this.rate=linger?.76:steer?1.12:1;
  this.level=clipped?-.48:dim?.42:0;
  // Only react to persistent imbalance; ignore a flash or a passing object.
  const bias=recent.length>=3?(q.bias+recent.at(-2).bias+recent.at(-3).bias)/3:0;
  this.fillSide=clipped||Math.abs(bias)<.16?0:-bias;
  this.relief=clipped?-.65:dim?.73:q.fill>.18&&q.contrast<.14?.46:0;
  this.label=steer&&this.stuck&&!this.level&&!this.clarify?(q.contour?'Vario la sagoma':'Vario la trama'):this.crowding>1?'Riduco il rumore':steer&&this.recall>1?'Cambio composizione':steer?'Nuova direzione':linger?'Dettagli in evidenza':dim?'Apro le ombre':clipped?'Riduco le alte luci':'In osservazione';
  if(steer){this.lastTurn=t;this.dwell=0;this.recall=0;}
  if(steer)this.anchor=null;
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
 poll(t,watch,cycle=0,recipe){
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
   return watch.accept(this.pixels,t,recipe);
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
