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
 await p.click('#playground-open');
 await p.waitForFunction(()=>window.prismaPlayground?.engine?.decks.A&&window.prismaPlayground.engine.decks.B);
 await p.locator('#playground .pg-live-take:visible summary').first().click();
 const rec=p.locator('[data-record-set]:visible').first();
 await rec.click();
 await p.waitForFunction(()=>prismaPlayground.engine.performanceTake.session?.blocks.length>=2);
 const download=p.waitForEvent('download');await rec.click();
 const result=await download;assert.match(result.suggestedFilename(),/\.prisma$/i);
 const buffer=await readFile(await result.path());
 const open=p.waitForEvent('filechooser');
 await p.getByText('Apri A/B',{exact:true}).filter({visible:true}).first().click();
 await (await open).setFiles({name:'Test.prisma',mimeType:'application/octet-stream',buffer});
 const done=()=>p.waitForFunction(()=>document.querySelector('.prisma-review output')?.textContent.includes(' s ·'),null,{timeout:85000});
 await done();const seek=p.locator('.prisma-review').getByRole('slider',{name:'Fotogramma'});
 assert.equal(await p.locator('.prisma-review [data-smooth]').isChecked(),false);
 assert.equal(await p.locator('.prisma-review [data-rate]').inputValue(),'30');
 const last=Number(await seek.getAttribute('max'));assert(last>2);
 await seek.fill(String(last));await p.waitForFunction(()=>{const s=document.querySelector('.prisma-review output').textContent.split(' / ');return s[0]===s[1]?.split(' s')[0]});await done();
 const proj=p.waitForEvent('download');await p.click('.prisma-review [data-project]');
 const file=await proj,restored=readPreset(await readFile(await file.path(),'utf8'));
 assert(restored.state.playground.decks.A&&restored.state.playground.decks.B);
 await seek.fill('0');await p.waitForFunction(()=>document.querySelector('.prisma-review output').textContent.startsWith('0.00 / '));
 await p.click('.prisma-review [data-toggle]');
 await p.waitForFunction(()=>+document.querySelector('.prisma-review input[type=range]').value>1);
 await p.click('.prisma-review header button');
 assert.deepEqual(errors,[]);console.log({last,bytes:buffer.length,errors});
}finally{await b.close();server?.server.close()}
