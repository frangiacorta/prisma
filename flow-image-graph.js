import {createImageNode} from './image-graph.js?v=bef24080a737';

// Generate the branches together so the image treatment follows the material.
// The seed channels are independent of shape, camera, palette and timeline.
export function composeFlowImageGraph(s,study,flow,random){
 const {variety,intensity,mood}=flow;
 if(variety<.36||random(501)>.18+.53*variety)return;
 const nodes=[];
 function add(id,op,inputs,params){
  const n=createImageNode(op,id,inputs);Object.assign(n.params,params);nodes.push(n);return n;
 }
 const soft=study.medium==='cloud'||mood==='atmosphere'||mood==='calm';
 const gain=.22+.78*intensity;
 let base='scene';
 if(random(502)<variety){
  const map=add('map','noise',[],{scale:(soft?1.3:3)+random(503)*(soft?3:8),cycles:1+Math.floor(random(504)*2),seed:Math.floor(random(505)*9999)});
  const displacement=add('field','displace',['scene',map.id],{
   amountX:(random(506)-.5)*96*gain,amountY:(random(507)-.5)*112*gain,neutral:.48+.04*random(508)
  });
  if(variety>.66)displacement.drivers.amountY={source:'sceneGrains',depth:18*gain};
  base=displacement.id;
 }
 let branch;
 if(soft||random(509)>.45){
  branch=add('lights','level',[base],{exposure:-.15-random(510),gamma:.39+.38*random(511)}).id;
 }else{
  branch=add('line','edge',[base],{strength:.45+1.9*random(512)}).id;
 }
 if(soft||random(513)<.68)branch=add('bleed','blur',[branch],{radius:(soft?12:2)+random(514)*(soft?38:14)}).id;
 // Move just the secondary exposure. The main subject keeps its framing.
 if(variety>.54&&random(519)<.46){
  const layer=add('echo','transform',[branch],{x:(random(520)-.5)*22*gain,
   y:(random(521)-.5)*16*gain,angle:(random(522)-.5)*6*gain,zoom:1.02+random(523)*.09,border:'mirror'});
  layer.tracks.zoom={enabled:true,mode:'wave',amplitude:.015+.035*gain,cycles:1,phase:Math.round(360*random(524))};
  branch=layer.id;
 }
 if(variety>.6&&random(525)<.5){
  const radial=soft||random(526)<.45;
  const window=add('window','ramp',[],{shape:radial?'radial':'linear',centerX:.34+.32*random(527),
   centerY:.34+.32*random(528),width:.62+.46*random(529),angle:Math.round(360*random(530)-180)});
  branch=add('local','matte',[branch,window.id],{channel:'luma',low:radial ? .92 : .15,high:radial ? .18 : .85,mix:1}).id;
 }
 const mix=add('combine','composite',[base,branch],{
  mode:soft?'screen':random(515)<.6?'screen':'add',mix:(.16+.42*random(516))*gain
 });
 mix.tracks.mix={enabled:true,mode:'wave',amplitude:.08*gain,cycles:1+Math.floor(random(517)*2),phase:Math.round(360*random(518))};
 s.imageGraph={enabled:true,after:'finish',nodes,output:mix.id};
}
