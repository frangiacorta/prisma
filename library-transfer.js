// Read via the authenticated bridge. No credentials in the archive and no write to Sites.
const ordered=rows=>[...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const likes=rows=>ordered(rows.map(({id,saved,stamp,op})=>({id,saved:!!saved,stamp,op})));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const index=async run=>{
  let rows=[],after='';
  do{
    const page=await run({action:'index',after});
    if(page.next && page.next<=after)throw Error('Paginazione incoerente.');
    rows.push(...page.rows);after=page.next;
  }while(after);
  return ordered(rows.map(({id,revision})=>({id,revision})));
};
export async function snapshot(request,progress=()=>{}){
  const {scope}=await request({action:'identity'});
  const run=cmd=>request({...cmd,scope}),list=await index(run);
  const readLikes=async()=>likes((await run({action:'moodboard',changes:[]})).rows);
  const choices=await readLikes(),records=[];
  for(const entry of list){
    const {record}=await run({action:'read',id:entry.id});
    if(!record || record.revision!==entry.revision || record.id!==entry.id || (record.item!==null&&(!record.item?.state||record.item.id!==record.id)))throw Error('Progetto cambiato durante la lettura. Riprova.');
    records.push({id:record.id,revision:record.revision,item:record.item});progress(records.length,list.length);
  }
  if(!same(list,await index(run)) || !same(choices,await readLikes()))throw Error('Libreria cambiata durante la lettura. Riprova.');
  return {prismaLibrary:1,scope,records,choices};
}
export function summary(data){
  const live=data.records.filter(r=>r.item).length;
  return live+' salvataggi · '+(data.records.length-live)+' eliminati · '+data.choices.filter(l=>l.saved).length+' preferiti';
}
export async function migrate(data,api,progress=()=>{},source){
  if(data?.prismaLibrary!==1 || !Array.isArray(data.records)||!Array.isArray(data.choices)||!data.records.length&&!data.choices.length)throw Error('Archivio non valido o vuoto.');
  const send=cmd=>api('/api/import',{...cmd,scope:data.scope});
  await send({action:'begin'});
  let n=0;
  for(const record of data.records){await send({action:'restore',record});progress(++n,data.records.length);}
  for(let i=0;i<data.choices.length;i+=64)await send({action:'likes',changes:data.choices.slice(i,i+64)});
  const copy=await snapshot(cmd=>api('/api/presets',cmd));
  if(!same(data,copy))throw Error('La copia non coincide. Sincronizzazione sospesa.');
  if(source&&!same(data,await snapshot(source)))throw Error('La sorgente è cambiata. Sincronizzazione sospesa.');
  await send({action:'finish',records:data.records.length,likes:data.choices.length});
  return copy;
}
