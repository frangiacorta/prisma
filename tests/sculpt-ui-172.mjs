// Browser round trip. A quiet device-free test on the shipping UI.
import {chromium} from 'playwright';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {readPreset} from '../preset-files.js';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output']});
try{
 const p=await b.newPage({viewport:{width:1632,height:996},permissions:[]});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.setDefaultTimeout(45000);
 await p.addInitScript(()=>{
  for(const name of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[name]=async()=>{throw Error('capture blocked')};
 });
 await p.goto(process.env.PRISMA_URL||server.url);
 await p.waitForFunction(()=>window.prismaReady);
 const box=await p.locator('#art').boundingBox();
 const x=box.x+box.width*.5,y=box.y+box.height*.5;
 await p.mouse.move(x,y);await p.keyboard.down('Alt');await p.mouse.down();
 await p.mouse.move(x-43,y+13,{steps:6});await p.mouse.up();await p.keyboard.up('Alt');
 await p.waitForFunction(()=>document.querySelector('#prisma-spot')?.snapshot?.fieldShift>0);
 const hit=await p.evaluate(()=>{const s=document.querySelector('#prisma-spot').snapshot;return [s.fieldZ,s.fieldShift]});
 console.log({hit});assert(hit[0]>.7);
 
 const panel=p.locator('#prisma-spot');
 const errorPx=await panel.evaluate(async(e,{dx,dy})=>{
  const [{spatialDeformWorld,poseBasis},{forceToScreen}]=await Promise.all([import('./spatial-deformation.js'),import('./particle-forces.js')]);
  const s=e.snapshot,rect=document.querySelector('#art').getBoundingClientRect(),aspect=rect.width/rect.height;
  const local=[s.fieldX,s.fieldY,s.fieldZ];
  const world=poseBasis(s,false).map((col,i)=>[s.positionX,s.positionY,0][i]+s.scale*col.reduce((n,k,j)=>n+k*local[j],0));
  const start=forceToScreen({x:world[0],y:world[1],z:world[2],radius:0},aspect,s);
  const [x,y,z]=spatialDeformWorld(world,s);
  const end=forceToScreen({x,y,z,radius:0},aspect,s);
  return Math.hypot((end.x-start.x)*rect.width-dx,(end.y-start.y)*rect.height-dy);
 }, {dx:-43,dy:13});
 console.log({errorPx});assert(errorPx<1);
 const pin=async()=>{await panel.getByText('Fissa gesto',{exact:true}).click();await panel.waitFor({state:'detached'})};
 const drag=async offset=>{
  await p.mouse.move(x+offset,y);await p.keyboard.down('Alt');await p.mouse.down();
  await p.mouse.move(x+offset+19,y-22,{steps:6});await p.mouse.up();await p.keyboard.up('Alt');
  await p.waitForFunction(()=>document.querySelector('#prisma-spot')?.snapshot?.fieldShift>0);
  return panel.evaluate(e=>e.snapshot.fieldStrokes);
 };
 await pin();
 const one=await drag(48);
 assert.equal(one.length,1);assert.equal(one[0].fieldShift,hit[1]);
 await pin();
 const two=await drag(-48);
 assert.equal(two.length,2);assert.deepEqual(one[0],two[0]);assert.notEqual(two[1].fieldX,two[0].fieldX);
 await panel.locator('header button').click();
 await p.keyboard.press('Control+z');
 await p.mouse.move(x,y);await p.keyboard.down('Alt');await p.mouse.click(x,y);await p.keyboard.up('Alt');
 await panel.waitFor();
 const after=await panel.evaluate(e=>[e.snapshot.fieldStrokes.length,e.snapshot.fieldShift]);
 assert.deepEqual(after,[2,0]);
 await panel.getByText('Riapri ultimo',{exact:true}).click();await panel.waitFor({state:'detached'});
 await p.keyboard.down('Alt');await p.mouse.click(x,y);await p.keyboard.up('Alt');await panel.waitFor();
 const opened=await panel.evaluate(e=>[e.snapshot.fieldStrokes.length,e.snapshot.fieldShift]);
 assert.deepEqual(opened,[1,two[1].fieldShift]);assert.deepEqual(errors,[]);
 console.log({after,opened,errors});
}finally{await b.close();server?.server.close()}
