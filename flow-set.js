import {actAt} from './flow-recipe.js?v=700fff946b32';

const unit=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
// Two timescales separate a single transient from a sustained change in
// orchestration. The slow reference follows the track, not its mastering gain.
export class SetPhrasing{
 constructor(){this.clear();}
 clear(){
  this.active=false;this.epoch=null;this.fast=this.slow=this.edge=this.shimmer=this.silence=this.age=0;
  this.returned=false;this.dropAge=8;this.quiet=0;
 }
 listen(p,dt){
  if(!p?.active){
   this.silence+=dt;
   if(this.active&&this.silence>.62)this.clear();
   return;
  }
  if(this.epoch!==p.epoch){this.clear();this.epoch=p.epoch;}
  const level=.53*unit(p.density)+.25*unit(p.all)+.22*unit(p.low);
  if(!this.active){this.fast=this.slow=level;this.active=true;}
  this.age+=dt;this.dropAge+=dt;this.silence=0;
  this.fast+=(level-this.fast)*-Math.expm1(-dt/.48);
  this.slow+=(level-this.slow)*-Math.expm1(-dt/8.5);
  this.edge+=(Math.max(unit(p.accent),unit(p.snare),unit(p.kick)*.7)-this.edge)*-Math.expm1(-dt/.9);
  // A long rise in the upper register survives the automatic gain
  // control. Short isolated hats should only colour their own accents.
  const shine=.72*unit(p.high)+.28*unit(p.brightness);
  this.shimmer+=(shine-this.shimmer)*-Math.expm1(-dt/3.2);
  if(this.fast<this.slow*.72)this.quiet+=dt;
  else if(this.quiet>.55&&this.fast>this.slow*1.08&&this.dropAge>3){this.dropAge=0;this.quiet=0;}
  else this.quiet=Math.max(0,this.quiet-.36*dt);
  if(this.age>4&&p.drop>.56&&!this.returned&&this.dropAge>3.2)this.dropAge=0;
  this.returned=p.drop>.56;
 }
 get drive(){
  const presence=Math.min(1,this.fast*3);
  const energy=.12+.51*this.fast+.49*this.edge+.52*(this.shimmer-.21)*presence;
  return unit(energy+1.35*(this.fast-this.slow)+.38*Math.exp(-this.dropAge/1.3));
 }
 act(flow,journey){
  const a=actAt(flow);
  if(journey){
   a.energy=.52*a.energy+.48*journey.energy;
   a.accent=.44*a.accent+.56*journey.pose[2];
  }
  if(!this.active)return a;
  const weight=.52*Math.min(1,this.age/2.5);
  return {...a,energy:a.energy*(1-weight)+this.drive*weight,accent:(1-weight)*a.accent+weight*(2*this.drive-1)};
 }
 // Catch strong returns, but don't jump through several transitions on a
 // sustained drop. A missing beat grid must never leave the mix waiting.
 pace(f){return this.active?1+(1.15*this.drive-.55)*f.variety:1;}
 cue(progress,p,f,m){
  const hit=p&&(p.accent>.46||p.kick>.68||p.onset>.83);
  const drop=!!p?.active&&p.signal!==false&&this.dropAge<.20;
  if(!p?.active||p.signal===false||!this.active||!m)return {due:progress>=1||drop&&progress>.48,drop};
  // Give a changing track the first say, including a sudden break. An
  // unchanging sound can sustain one moving deck substantially longer.
  const change=m.event>.4||m.novelty>.55;
  const earliest=f.mood==='calm'?.48:.23;
  const settle=1.14+.68*(1-this.drive);
  // A repeated phrase can cue the fader before the downbeat. When the
  // forecast is weak the onset detector remains in charge.
  const anticipation=m.anticipation>.53&&m.releaseCue<.16&&progress>.57;
  const early=progress>earliest&&(drop||anticipation||change&&progress>.42);
  const late=progress>=1&&(hit&&this.drive>.6||change||progress>=settle);
  return {due:early||late,drop};
 }
 length(base,bpm,drop,f){
  const amount=unit(f.variety),rate=this.active?1+amount*(.47-.86*this.drive):1;
  const duration=base*(drop?.48:rate);
  if(!(bpm>0))return Math.max(.18,duration);
  const beat=60/bpm;
  // Half beats for fast breaks and two-beat lengths for slow dissolves.
  const grid=duration<beat*2?.5:duration>=beat*5?2:1;
  return Math.max(grid,Math.round(duration/beat/grid)*grid)*beat;
 }
}

