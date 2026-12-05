import assert from 'node:assert/strict';
import {desktopChannels, channelValue, editChannel, mountTouchDesigner} from '../touchdesigner-link.js';

// Interleave a rig edit with UI reordering and with the next animation frame,
// which may run before the browser sends its next 100 ms catalog snapshot.
const controls = new Map();
function control(name) {
 if (!controls.has(name)) controls.set(name, {value:'', parentElement:{}});
 return controls.get(name);
}
globalThis.document = {getElementById:name=>name==='td-dialog'?{querySelector:control}:control(name)};
globalThis.window = {addEventListener(){}};
let timerTick, nextFrame, socket;
globalThis.setInterval = fn=>{timerTick=fn; return 1;};
globalThis.requestAnimationFrame = fn=>{nextFrame=fn; return 1;};
globalThis.cancelAnimationFrame = ()=>{};
globalThis.WebSocket = class {
 static OPEN=1;
 readyState=1;
 bufferedAmount=0;
 sent=[];
 constructor(){socket=this;}
 send(value){this.sent.push(JSON.parse(value));}
 close(){}
};
const first={id:17,x:0}, second={id:33,x:1}, s={lights:[first,second]};
const host={
 view:()=>({state:s,revision:0,phase:0,playing:false}),
 edit:(_,edits)=>{for(const [channel,value] of edits) editChannel(s,channel,value);}
};
const c=desktopChannels(s).get('lights.1.id');
assert.equal(channelValue(s,c),33);
assert.equal(editChannel(s,c,17),false);
mountTouchDesigner(host);
control('[name=pairing]').value='test-local';
control('[data-connect]').onclick();
socket.onopen();
const receive=m=>socket.onmessage({data:JSON.stringify(m)});
receive({type:'ready',protocol:'prisma-td/1',frames:false});
const snapshot=()=>socket.sent.filter(m=>m.type==='snapshot').at(-1);
let context=snapshot().context;
assert.equal(snapshot().values['lights.1.id'],33);
assert.equal(snapshot().schema['lights.1.id'].readOnly,true);
const set=(key,value)=>receive({type:'set',context,values:{[key]:value}});
set('lights.1.x',3);
s.lights.reverse();
nextFrame();
assert.deepEqual([first.x,second.x],[0,1]);
set('lights.1.x',4);  // old topology between receive and next snapshot
timerTick();
context=snapshot().context;
assert.equal(snapshot().values['lights.0.id'],33);
set('lights.0.x',2.5);
nextFrame();
assert.deepEqual([first.x,second.x],[0,2.5]);
set('lights.0.x',-3);
s.lights.shift();
nextFrame();
assert.equal(first.x,0);
timerTick();
assert.equal(snapshot().values['lights.0.id'],17);
assert.equal(snapshot().values['lights.1.id'],undefined);
console.log('Read-only light IDs, reordered and removed lamps, stale frames and successful retargeting passed.');
