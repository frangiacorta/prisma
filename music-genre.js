// Only an explicit genre tag is evidence. File name, lyrics, artist and title
// are deliberately ignored. No calls to music catalogues.
const tags=[
 ['metalcore',/\b(metal ?core|death ?core|djent)\b/],
 ['hardtek',/\b(hard ?tek|free ?tekno|tribe ?tekno|hard ?techno|tekno)\b/],
 ['jungle',/\b(jungle|drum (?:and |n )?bass|dnb|d b|d and b|liquid funk)\b/],
 ['techno',/\btechno\b/],['house',/\bhouse\b/],
 ['metal',/\bmetal\b/],['trap',/\btrap\b/],['rap',/\b(hip ?hop|rap|boom bap)\b/],
 ['bossa',/\bbossa(?: nova)?\b/],['samba',/\b(samba|pagode)\b/],
 ['baile',/\b(baile funk|funk (?:brasil|brasileiro|carioca)|brazilian funk)\b/],
 ['orchestral',/\b(sinfon\w*|symphon\w*|orchestr\w*|filarmonic\w*)\b/],
 ['classical',/\b(classic[ao]|classical|classique|klassik|baroque|chamber music)\b/],
 ['ambient',/\bambient\b/]
];
const numeric={7:'hip hop',9:'metal',15:'rap',18:'techno',26:'ambient',32:'classical',35:'house',63:'jungle',103:'opera',137:'heavy metal',147:'synthpop'};
export function genreTag(name){
 let s=String(name||'').slice(0,200).normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'');
 const num=s.match(/^\(?(\d{1,3})\)?$/);
 if(num)s=numeric[num[1]]||'';
 s=s.replace(/[^a-z0-9]+/g,' ').trim();
 return tags.find(([,re])=>re.test(s))?.[0]||null;
}
const decoder=new TextDecoder();
function id3(data){
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
 const version=data[3];
 if(![2,3,4].includes(version))return;
 function size(p){
  let n=0;for(let i=p;i<p+4;i++)n=n*128+data[i];
  return n;
 }
 const stop=Math.min(data.length,size(6)+10);
 let i=10;
 if(data[5]&64)i+=version===4?size(i):4+view.getUint32(i);
 while(i+10<stop&&data[i]){
  const id=decoder.decode(data.subarray(i,i+(version===2?3:4)));
  const len=version===2?view.getUint32(i+2)&0xffffff:version===4?size(i+4):view.getUint32(i+4);
  i+=version===2?6:10;
  if(!len||i+len>stop)break;
  if(id==='TCON'||id==='TCO'){
   const encoding=['latin1','utf-16le','utf-16be','utf-8'][data[i]];
   if(!encoding)return;
   const be=data[i]===1&&data[i+1]===254&&data[i+2]===255;
   return genreTag(new TextDecoder(be?'utf-16be':encoding).decode(data.subarray(i+1,i+Math.min(len,512))).replaceAll('\0','').trim());
  }
  i+=len;
 }
}
export async function fileGenre(file){
 if(!file?.slice)return null;
 try{
  const header=new Uint8Array(await file.slice(0,131072).arrayBuffer());
  const magic=decoder.decode(header.subarray(0,4));
  if(magic.startsWith('ID3')){
   const tag=id3(header);if(tag)return tag;
  }
  if(magic==='fLaC'||magic==='OggS'){
   const text=decoder.decode(header);
   const name=text.match(/(?:^|[^a-z])GENRE=([^\x00-\x1f\ufffd]{1,90})/i)?.[1];
   if(name)return genreTag(name);
  }
  if(file.size>=128){
   const tail=new Uint8Array(await file.slice(-128).arrayBuffer());
   if(decoder.decode(tail.subarray(0,3))==='TAG')return genreTag(tail[127]);
  }
 }catch{} // Malformed or untagged files still use the audio model.
 return null;
}
