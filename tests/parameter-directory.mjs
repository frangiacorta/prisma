// Check addresses, not rendered images. Run from either source or Pages build.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {REFERENCE_PRESETS} from '../reference-presets.js';
import {readPreset} from '../preset-files.js';
import {CATEGORIES,CONTROL_SETS,controlLocation,LEGACY_KEYS} from '../parameter-directory.js';
import {META,preset} from '../model.js';
import {routeTarget} from '../parameter-routing.js';
import {parameterCatalog,writeParameter,readParameter} from '../playground-model.js';
import {orderedControls,pageStarts} from '../parameter-browser.js';
import {normalizeAudio,audioTargetGroups} from '../audio-model.js';

const root=new URL('../',import.meta.url);
const params=Object.keys(META).filter(k=>!LEGACY_KEYS.has(k));
const all=CONTROL_SETS.flatMap(set=>set.keys);
assert.deepEqual(new Set(CONTROL_SETS.map(set=>set.group)),new Set(Object.keys(CATEGORIES)));
assert.equal(all.length,new Set(all).size);
assert.deepEqual(all.filter(k=>Object.hasOwn(META,k)).sort(),[...params].sort());
const base=preset(0);
const catalog=parameterCatalog(base);
const allPaths=new Set(catalog.map(p=>p.path));
for(const key of LEGACY_KEYS)assert.ok(!allPaths.has(key),key);
assert.equal(catalog.length,allPaths.size);
const ordered=orderedControls(catalog);
const pages=pageStarts(ordered);
assert.equal(pages[0],0);
for(const [i,start] of pages.entries()){
 const size=(pages[i+1]??ordered.length)-start;
 assert.ok(size>=1&&size<=36);
}
for(const [query,key] of [['volume','volume'],['pFilm','thinFilm'],['iridescenza ampiezza','iridScale']]){
 assert.ok(orderedControls(catalog,query).some(p=>p.path===key),query);
}
const audio=Object.values(audioTargetGroups()).flat();
assert.equal(audio.length,new Set(audio).size);
assert.ok(!audio.includes('pVeilMorph'));
assert.equal(normalizeAudio({mappings:[{band:'all',target:'pVeilMorph',amount:.3}]}).mappings[0].target,'veilAmount');
const toggle=catalog.find(p=>p.path==='thinShellMode');
for(const next of [true,false]){
 assert.ok(writeParameter(base,toggle,next));
 assert.equal(readParameter(base,toggle.path),next);
 assert.equal(base.thinShell,Number(next));
}
let writes=0,checked=0;
for(const {file} of REFERENCE_PRESETS){
 const {state}=readPreset(await readFile(new URL(file,root),'utf8'));
 const list=parameterCatalog(state),live=new Map(list.map(p=>[p.path,p]));
 assert.equal(live.size,list.length,file);
 for(const key of params){
  const entry=live.get(key);
  assert.ok(entry,file+' '+key);
  const family=controlLocation(key);
  assert.equal(entry.group,family.group,key);
  assert.equal(entry.section,family.section,key);
  const target=routeTarget(key);
  if(target){
   assert.equal(entry.group,target.group,key);
   assert.equal(entry.section,target.section,key);
   assert.equal(entry.name,target.name,key);
  }
  const old=readParameter(state,key);
  const value=entry.choices?.find(c=>c.value!==old)?.value??(old===entry.max?entry.min:entry.max);
  assert.ok(writeParameter(state,entry,value,0),file+' '+key);
  assert.equal(readParameter(state,key),value,file+' '+key);
  writes++;
 }
 checked++;
}
console.log(params.length,'controls,',CONTROL_SETS.length,'families,',checked,'presets,',writes,'live writes and reads');
