import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=new URL('../',import.meta.url),origin='http://localhost:8378/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:950},serviceWorkers:'block'});
 const errors=[],messages=[];let peer,binary=0;
 page.on('pageerror',err=>errors.push(err.message));
 await page.route(origin+'**',route=>{
  const asset=new URL(route.request().url()).pathname.slice(1)||'index.html';
  return route.fulfill({path:fileURLToPath(new URL(asset,root))}).catch(()=>route.fulfill({status:404}));
 });
 await page.routeWebSocket('ws://127.0.0.1:9988/**',socket=>{
  peer=socket;
  socket.onMessage(data=>{
   if(typeof data!=='string'){assert.equal(data.readUInt16BE(),0xffd8);binary++;return;}
   const m=JSON.parse(data);
   if(m.type==='hello'){assert.equal(m.token,'test-local');socket.send(JSON.stringify({type:'ready',protocol:'prisma-td/1',frames:true}));}
   else messages.push(m);
  });
 });
 await page.goto(origin);
 await page.waitForFunction(()=>window.prismaReady,null,{timeout:90000});
 await page.locator('#td-open').click();
 const dialog=page.locator('#td-dialog');
 await dialog.locator('[name=pairing]').fill('test-local');
 await dialog.locator('[data-connect]').click();
 const until=async fn=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,100));}throw Error('Missing desktop event');};
 await until(()=>messages.some(m=>m.type==='snapshot'));
 let snapshot=messages.find(m=>m.type==='snapshot');
 assert.ok(Object.keys(snapshot.values).length>600);
 assert.ok(snapshot.schema['palette.0.r']);assert.ok(snapshot.schema['lights.0.power']);
 const send=(type,context,payload)=>peer.send(JSON.stringify({type,context,...payload}));
 send('set','obsolete',{values:{deform:.71}});
 send('set',snapshot.context,{values:{scale:.83,'palette.0.r':12,'palette.0.g':34,'palette.0.b':56,'lights.0.power':2.1}});
 await until(()=>messages.some(m=>m.type==='set'&&m.values.scale===.83&&m.values['palette.0.r']===12));
 await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('prisma-current-v2'))?.state;return s?.palette[0]==='#0c2238'&&s.scale===.83&&s.lights[0].power===2.1;});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('prisma-current-v2')).state.deform),snapshot.values.deform);
 send('transport',snapshot.context,{playing:false,phase:.42});
 await until(()=>messages.some(m=>m.type==='transport'&&Math.abs(m.phase-.42)<.00001));
 await dialog.locator('[name=picture]').check();
 await until(()=>binary>0);
 await dialog.locator('[name=picture]').uncheck();
 await dialog.locator('form button').click();
 await page.locator('#playground-open').click();
 await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks?.B,null,{timeout:120000});
 await until(()=>messages.filter(m=>m.type==='snapshot').length>=2);
 await page.locator('.pg-menu>summary').click();
 await page.locator('.pg-menu-items').getByRole('button',{name:'TouchDesigner'}).click();
 await dialog.locator('[name=deck]').selectOption('B');
 await until(()=>messages.filter(m=>m.type==='snapshot').length>=3);
 snapshot=messages.filter(m=>m.type==='snapshot').at(-1);
 send('set',snapshot.context,{values:{roughness:.43}});
 await page.waitForFunction(()=>window.prismaPlayground.engine.decks.B.state.roughness===.43);
 send('transport',snapshot.context,{phase:.25,playing:false});
 await page.waitForFunction(()=>{const b=window.prismaPlayground.engine.decks.B;return !b.playing&&Math.abs(b.phase-Math.PI/2)<.000001;});
 await dialog.locator('[data-connect]').click();
 assert.deepEqual(errors,[]);
 console.log('Studio and deck B: handshake, scoped changes, RGB, light, transport, JPEG and disconnect passed.');
} finally {await browser.close();}
