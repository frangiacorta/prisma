import assert from 'node:assert/strict';
import {newCreation,hasMotion,normalizeCreation} from '../creative-model.js';
import {FLOW_WARP_DEFAULTS,FLOW_WARP_META,FLOW_WARP_TRACKS} from '../flow-warp-model.js';
import {parameterUnits} from '../parameter-units.js';
import {parameterCatalog} from '../playground-model.js';
import {routeCatalog} from '../parameter-routing.js';
import {sceneEffects} from '../inspector-shelf.js';
import {simplifyMotion} from '../inspector-state.js';
import {controlCondition,conditionActivation} from '../control-help.js';
import {usesFixedCadence,loopStatus} from '../animation-clock.js';
import {presetDocument,readPreset} from '../preset-files.js';

const state=newCreation();
assert.equal(hasMotion(state),false);
for(const [k,v] of Object.entries(FLOW_WARP_DEFAULTS))assert.equal(state[k],v);
assert.deepEqual(conditionActivation(state,'flowWarpDetail'),{flowWarpAmount:.55});
assert.equal(parameterUnits('flowWarpAmount',FLOW_WARP_META.flowWarpAmount).toFraction(0),.5);
for(const [parameter,unit] of Object.entries({flowWarpAmount:'%',flowWarpScale:'×',flowWarpDetail:'%',flowWarpCycles:'cicli'})){
 assert.equal(parameterUnits(parameter,FLOW_WARP_META[parameter]).unit,unit);
 assert.equal(parameterCatalog(state).find(row=>row.path===parameter)?.group,'motion');
 assert.equal(routeCatalog(state).find(row=>row.path===parameter)?.group,'motion');
}
Object.assign(state,{flowWarpAmount:-.8,flowWarpScale:1.75,flowWarpDetail:.69,flowWarpCycles:3});
assert.equal(hasMotion(state),true);
assert.equal(usesFixedCadence(state),true);
assert.equal(loopStatus({...state,duration:6,motionPeriod:12,flowWarpCycles:2}).closed,true);
assert.equal(loopStatus({...state,duration:6,motionPeriod:12,flowWarpCycles:1}).closed,false);
assert.equal(controlCondition(state,'flowWarpScale'),'');
assert.equal(sceneEffects(state).some(row=>row.key==='flowWarpAmount'),true);
const stored=readPreset(JSON.stringify(presetDocument({name:'Pieghe',state,ratio:1,phase:0}))).state;
for(const k of Object.keys(FLOW_WARP_DEFAULTS))assert.equal(stored[k],state[k]);
assert.equal(normalizeCreation({...state,flowWarpCycles:1.6}).flowWarpCycles,2);
for(const k of Object.keys(FLOW_WARP_TRACKS))assert.equal(stored.motions[k].enabled,false);
stored.motions.flowWarpAmount={...stored.motions.flowWarpAmount,enabled:true,mode:'points',points:[{time:0,offset:0},{time:.5,offset:.3},{time:1,offset:0}]};
assert.equal(readPreset(presetDocument({name:'Pieghe',state:stored})).state.motions.flowWarpAmount.enabled,true);
simplifyMotion(state,0);
assert.equal(state.flowWarpCycles,0);
assert.equal(state.flowWarpAmount,-.8);
assert.equal(hasMotion(state),false);
assert.equal(usesFixedCadence(state),false);
console.log('Campo di flusso: intervalli, unità, controlli attivi, clock, automazione, macro e preset verificati.');

if(process.argv.includes('--ui')||process.argv.includes('--playground')){
 const {chromium}=await import('playwright');
 const {startRegiaServer}=await import('../pc/server.mjs');
 const {server,url}=await startRegiaServer(0);
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const entry of process.argv.includes('--ui')?['solid','particles']:[]){
   const page=await browser.newPage({viewport:{width:1440,height:940}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.goto(url+'?engine='+entry,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
    await page.locator('#tabs [data-tab="motion"]').click();
    const section=page.locator('#controls details').filter({has:page.locator(':scope > summary',{hasText:'Campo di flusso'})});
    await section.locator(':scope > summary').click();
    const controls=section.locator('input[data-param]');
    assert.deepEqual(await controls.evaluateAll(items=>items.map(el=>el.dataset.param)),Object.keys(FLOW_WARP_META));
    const number=section.locator('[data-number="flowWarpAmount"]');
    await number.fill('-72');
    await number.press('Enter');
    assert.equal(await section.locator('[data-param="flowWarpAmount"]').getAttribute('aria-valuenow'),'-72');
    assert.equal(await section.locator('[data-help-key="flowWarpAmount"]').count(),1);
    for(const k of Object.keys(FLOW_WARP_TRACKS)){
     assert.equal(await section.locator('[data-animate-path="motions.'+k+'"]').count(),1);
     assert.equal(await page.locator('#add-animation option[value="motions.'+k+'"]').count(),1);
    }
    await section.locator('[data-animate-path="motions.flowWarpAmount"]').click();
    await page.locator('[data-path-check="motions.flowWarpAmount.enabled"]:visible').first().waitFor();
    assert.deepEqual(errors,[]);
    console.log('Chrome '+entry+': quattro controlli, campo numerico, aiuto e apertura della traccia verificati.');
   }finally{await page.close();}
  }
  if(process.argv.includes('--playground')){
   const page=await browser.newPage({viewport:{width:1440,height:940}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.prismaReady,null,{timeout:60000});
    await page.locator('#playground-open').click();
    await page.waitForFunction(()=>window.prismaPlayground?.engine?.decks.B,null,{timeout:120000});
    await page.evaluate(()=>{
     for(const id of ['A','B'])prismaPlayground.externalTransport(id,0,false);
    });
    await page.locator('#pg-tab-macros').click();
    const macro=page.locator('.pg-macro').first();
    await macro.getByRole('button',{name:/configura/}).click();
    const dialog=page.locator('.pg-dialog[open]');
    while(await dialog.locator('.pg-route').count())await dialog.getByRole('button',{name:'Rimuovi',exact:true}).first().click();
    for(const key of Object.keys(FLOW_WARP_TRACKS)){
     await dialog.getByRole('button',{name:'Aggiungi parametro',exact:true}).click();
     await dialog.locator('.pg-route').last().getByLabel('Parametro',{exact:true}).selectOption(key);
    }
    await dialog.getByRole('button',{name:'Chiudi',exact:true}).click();
    const fader=macro.locator('[data-control="macro:0"]');
    async function setFader(percent){
     if(percent===100)await fader.press('End');
     else{const value=macro.locator('input[type="number"]');await value.fill(String(percent));await value.press('Enter');}
     await page.waitForFunction(percent=>{
      const {decks}=prismaPlayground.engine;
      return Math.abs(decks.A.state.flowWarpAmount-(2*percent/100-1))<.0001&&!decks.A.dirty&&!decks.A.submitted&&decks.A.drawRevision===decks.A.revision;
     },percent,{timeout:120000});
     return page.evaluate(()=>{
      const {decks}=prismaPlayground.getSnapshot();
      const probe=document.createElement('canvas');probe.width=112;probe.height=64;
      const context=probe.getContext('2d',{willReadFrequently:true});
      context.drawImage(prismaPlayground.engine.decks.A.canvas,0,0,112,64);
      return {a:decks.A.state.flowWarpAmount,b:decks.B.state.flowWarpAmount,scale:decks.A.state.flowWarpScale,detail:decks.A.state.flowWarpDetail,frame:[...context.getImageData(0,0,112,64).data]};
     });
    }
    const neutral=await setFader(50),strong=await setFader(100);
    assert.equal(neutral.a,0);assert.equal(neutral.b,0);
    assert.deepEqual([strong.a,strong.scale,strong.detail,strong.b],[1,3,1,0]);
    let changed=0;
    for(let i=0;i<strong.frame.length;i+=4)if([0,1,2].some(c=>Math.abs(strong.frame[i+c]-neutral.frame[i+c])>5))changed++;
    assert(changed>25,'Il movimento del fader deve cambiare i pixel del deck in pausa.');
    assert.deepEqual(errors,[]);
    console.log('Macro 1, deck A in pausa: valori e pixel della deformazione aggiornati, deck B fermo.',{changed,pixels:112*64});
   }finally{await page.close();}
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
