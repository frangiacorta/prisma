export const FACTORY_MAP = 'performance';
export const FACTORY_NAME = 'Performance · tastiera e mouse';
const MAX_PROFILES = 24;
const MAX_BINDINGS = 400;
const keyCode = /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|BracketLeft|BracketRight|Comma|Period|Minus|Equal|Semicolon|Quote|Backslash|Slash|Backquote|Numpad[0-9])$/;
const pointerNames = {x:'Trascina X', y:'Trascina Y', wheel:'Rotella'};
const keyNames = {ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Space:'Spazio',BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Minus:'−',Equal:'=',Semicolon:';',Quote:"'",Slash:'/',Backslash:'\\',Backquote:'`'};
const deviceNames = {axis:'Asse', button:'Pulsante', cc:'MIDI CC', note:'MIDI nota'};
const safeName = name => typeof name === 'string' ? name.replace(/[\x00-\x1f<>]/g,'').trim().slice(0,60) : '';

export function normalizeBinding(input) {
 if (!input || typeof input !== 'object') return null;
 if (input.kind === 'key' && keyCode.test(input.code)) return {kind:'key',code:input.code};
 if (input.kind === 'pointer' && Object.hasOwn(pointerNames,input.control)) return {kind:'pointer',control:input.control};
 if (!Object.hasOwn(deviceNames,input.kind) || !Number.isInteger(input.index) || input.index < 0 || input.index >= 128) return null;
 const channel = Number.isFinite(input.channel) ? Math.min(15,Math.max(0,Math.floor(input.channel))) : 0;
 const device = typeof input.device === 'string' ? input.device.replace(/[\x00-\x1f<>]/g,'').slice(0,180) : '';
 return {kind:input.kind,index:input.index,channel,device};
}

export function bindingName(input) {
 if (!input) return 'Assegna';
 if (input.kind === 'key') return keyNames[input.code] || input.code.replace(/^Key|^Digit/,'').replace('Numpad','Num ');
 if (input.kind === 'pointer') return pointerNames[input.control];
 return deviceNames[input.kind]+' '+input.index;
}

export function normalizedBindings(raw) {
 const result = {};
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
 for (const [target,binding] of Object.entries(raw).slice(0,MAX_BINDINGS)) {
  if (!/^[\w.:-]{1,160}$/.test(target) || target.split(/[.:]/).some(key=>['constructor','prototype','__proto__','playground'].includes(key))) continue;
  const input = normalizeBinding(binding?.input);
  if (!input) continue;
  const mode = ['toggle','hold','step'].includes(binding.mode) ? binding.mode : 'toggle';
  const entry = {input,mode,invert:!!binding.invert,pickup:binding.pickup!==false};
  if (Array.isArray(binding.range) && binding.range.length===2 && binding.range.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6)) entry.range=[...binding.range];
  result[target]=entry;
 }
 return result;
}

// Names changed, but old project files, controller profiles and standalone
// mapping files all address the same controls. Convert sizes exactly once,
// against the addressed deck's grain diameter.
function legacyParameter(config,deck,path){
 if(path==='pVeilMorph'||path?.startsWith('motions.pVeilMorph.'))return {path:path.replace('pVeilMorph','veilAmount')};
 if(path==='pFilm')return {path:'thinFilm'};
 const light=/^light(2?)(Power|Size|Color)$/.exec(path);
 if(light)return {path:'lights.'+(light[1]?1:0)+'.'+light[2].toLowerCase()};
 if(path==='pLargeSize'||path==='pLinkNodeSize'){
  const base=Math.max(.08,config.decks?.[deck]?.state?.pSize||1.1);
  return {path:path==='pLargeSize'?'pSizeRatio':'pNodeRatio',base,range:[path==='pLargeSize'?.08:0,256]};
 }
}

export function migrateMacroRoute(config,route){
 const next=legacyParameter(config,route.deck,route.path);
 if(!next)return;
 route.path=next.path;
 if(next.base){route.min/=next.base;route.max/=next.base;}
}

// Unlike macro or hardware ranges, a modulation depth already represents
// a fraction of the full slider. Only its destination needs migration.
export function migrateModulationTarget(config,target){
 if(typeof target!=='string')return target;
 const match=/^param:([AB]):(.+)$/.exec(target);
 if(!match)return target;
 const next=legacyParameter(config,match[1],match[2]);
 return next?'param:'+match[1]+':'+next.path:target;
}

function projectBindings(config,raw){
 const result=normalizedBindings(raw);
 for(const [key,binding] of Object.entries(result)){
  const match=/^param:([AB]):(.+)$/.exec(key);
  if(!match)continue;
  const next=legacyParameter(config,match[1],match[2]);
  if(!next)continue;
  if(next.base)binding.range=(binding.range||next.range).map(x=>x/next.base);
  // An explicit modern assignment wins if a mixed-version file has both.
  result['param:'+match[1]+':'+next.path]??=binding;
  delete result[key];
 }
 return result;
}

const effectKeys = ['glitch','mosaic','rgb','feedback','glass','edge','glyph','warp','scan','palette'];
export function factoryBindings() {
 const bindings = {};
 const add = (target,input,mode='toggle') => {bindings[target]={input,mode,invert:false,pickup:false};};
 const key = (target,code,mode) => add(target,{kind:'key',code},mode);
 effectKeys.forEach((effect,i)=>key('fx.output.'+effect,'Digit'+((i+1)%10),'hold'));
 key('take.A','ArrowLeft'); key('take.B','ArrowRight');
 key('cut.A','KeyA'); key('cut.B','KeyD'); key('blackout','KeyB','hold');
 key('freeze','KeyZ','hold'); key('impact','KeyX'); key('flash','KeyC');
 key('lfo.1.enabled','KeyQ'); key('lfo.1.rate','KeyW','step'); key('lfo.1.depth','KeyE','step');
 key('lfo.2.enabled','KeyR'); key('lfo.2.rate','KeyT','step'); key('lfo.2.depth','KeyY','step');
 key('sequence','KeyS');
 ['J','K','L'].forEach((letter,i)=>key(`sequence.${i+1}.muted`,'Key'+letter));
 key('sequence.division','KeyU','step');key('sequence.depth','KeyI','step');
 key('flow.enabled','KeyF'); key('flow.steer','ArrowUp'); key('flow.next','KeyN'); key('flow.paused','KeyH'); key('flow.cameraMode','KeyG','step');
 key('flow.mood','KeyM','step'); key('flow.colors','KeyP','step'); key('flow.speed','KeyV','step');
 key('cue.generate','KeyO');key('cue.load','BracketRight');
 add('mix',{kind:'pointer',control:'x'}); add('macro:1',{kind:'pointer',control:'y'}); add('master',{kind:'pointer',control:'wheel'});
 return bindings;
}

function isPreviousFactory(map) {
 return Object.keys(map).length===3 && [['take.A','ArrowLeft','toggle'],['take.B','ArrowRight','toggle'],['blackout','KeyB','hold']]
  .every(([key,code,mode])=>map[key]?.input.code===code&&map[key].mode===mode&&!map[key].invert&&!map[key].pickup&&!map[key].range);
}

export function normalizeMapping(config,raw) {
 config.bindings=projectBindings(config,raw.bindings);
 const profiles = Array.isArray(raw.mappingProfiles) ? raw.mappingProfiles.slice(0,MAX_PROFILES) : [];
 const ids = new Set([FACTORY_MAP]);
 config.mappingProfiles=[];
 for(const profile of profiles) {
  if(!profile || !/^[a-zA-Z0-9_-]{1,64}$/.test(profile.id) || ids.has(profile.id) || !safeName(profile.name)) continue;
  ids.add(profile.id);
  config.mappingProfiles.push({id:profile.id,name:safeName(profile.name),bindings:projectBindings(config,profile.bindings)});
 }
 if(raw.mappingPreset==='' || (raw.mappingPreset && ids.has(raw.mappingPreset))) {
  config.mappingPreset=raw.mappingPreset;
  if(raw.mappingPreset===FACTORY_MAP){
   installRhythmShortcuts(config);
   const defaults=factoryBindings();
   for(const key of ['flow.steer','flow.cameraMode','cue.generate','cue.load']){
    const binding=defaults[key];
    if(!config.bindings[key]&&!Object.values(config.bindings).some(b=>b.input.code===binding.input.code))config.bindings[key]=binding;
   }
  }
  return;
 }
 if(raw.bindings===undefined || isPreviousFactory(config.bindings)) {
  config.mappingPreset=FACTORY_MAP;
  config.bindings=factoryBindings();
 } else {
  config.mappingPreset='';
  if(config.mappingProfiles.length<MAX_PROFILES)saveMappingAs(config,'Mappatura del progetto');
 }
}

export function installRhythmShortcuts(config){
 const defaults=factoryBindings();
 const occupied=new Set(Object.values(config.bindings).filter(b=>b.input.kind==='key').map(b=>b.input.code));
 let added=0;
 for(const [key,binding] of Object.entries(defaults)){
  if(!/^(?:lfo\.|sequence(?:\.|$))/.test(key)||config.bindings[key]||occupied.has(binding.input.code))continue;
  config.bindings[key]=binding;
  occupied.add(binding.input.code);
  added++;
 }
 return added;
}

export function mappingName(config) {
 return config.mappingProfiles.find(p=>p.id===config.mappingPreset)?.name || (config.mappingPreset===FACTORY_MAP?FACTORY_NAME:'Mappatura del progetto');
}

function uniqueName(config,requested,ignoreId) {
 const base = safeName(requested);
 if(!base) throw new Error('Dai un nome alla mappatura.');
 const names = new Set([FACTORY_NAME,...config.mappingProfiles.filter(p=>p.id!==ignoreId).map(p=>p.name)].map(n=>n.toLocaleLowerCase('it')));
 let name=base;
 for(let i=2;names.has(name.toLocaleLowerCase('it'));i++) name=base.slice(0,54)+' ('+i+')';
 return name;
}

export function saveMappingAs(config,name,bindings=config.bindings) {
 if(config.mappingProfiles.length>=MAX_PROFILES) throw new Error('Il progetto contiene già '+MAX_PROFILES+' mappature.');
 let index=1;
 while(config.mappingProfiles.some(p=>p.id==='map-'+index))index++;
 const saved={id:'map-'+index,name:uniqueName(config,name),bindings:projectBindings(config,bindings)};
 config.mappingProfiles.push(saved);
 config.mappingPreset=saved.id;
 config.bindings=structuredClone(saved.bindings);
 return saved;
}

export function selectMapping(config,id) {
 const bindings=id===FACTORY_MAP?factoryBindings():config.mappingProfiles.find(p=>p.id===id)?.bindings;
 if(!bindings)return false;
 config.mappingPreset=id;config.bindings=projectBindings(config,bindings);
 return true;
}

export function renameMapping(config,name){
 const current=config.mappingProfiles.find(p=>p.id===config.mappingPreset);
 if(!current)return null;
 current.name=uniqueName(config,name,current.id);
 return current;
}

export function unlistMapping(config){
 const i=config.mappingProfiles.findIndex(p=>p.id===config.mappingPreset);
 if(i<0)return false;
 config.mappingProfiles.splice(i,1);
 config.mappingPreset='';
 return true;
}

export function recordMappingEdit(config) {
 const profile=config.mappingProfiles.find(p=>p.id===config.mappingPreset);
 if(profile)profile.bindings=projectBindings(config,config.bindings);
 else if(config.mappingPreset===FACTORY_MAP&&config.mappingProfiles.length<MAX_PROFILES)saveMappingAs(config,'Personale');
 else config.mappingPreset='';
}

export function exportMapping(config) {
 return {prismaMapping:1,name:mappingName(config),bindings:projectBindings(config,config.bindings)};
}

export function importMapping(config,document) {
 if(document?.prismaMapping!==1 || !document.bindings || typeof document.bindings!=='object' || Array.isArray(document.bindings)) throw new Error('Scegli un file di mappatura .prisma-map.json.');
 const bindings=normalizedBindings(document.bindings);
 if(Object.keys(bindings).length!==Object.keys(document.bindings).length)throw new Error('Il file contiene assegnazioni non valide.');
 return saveMappingAs(config,safeName(document.name)||'Mappatura importata',bindings);
}
