// Private initial selection. Never copied to the public site or to a client bundle.
const initial=[];
export async function syncLikes(db,owner,updates){
 if(!Array.isArray(updates)||updates.length>64||updates.some(e=>!e||!/^[-a-zA-Z0-9_.]{1,120}$/.test(e.id)||typeof e.id!=='string'||typeof e.saved!=='boolean'||!Number.isSafeInteger(e.stamp)||e.stamp<1||e.stamp>Date.now()+300000||typeof e.op!=='string'||!/^[a-z0-9-]{1,50}$/i.test(e.op)))throw Object.assign(Error('Scelta non valida.'),{status:400});
 const jobs=[];
 const read=db.prepare('SELECT id,saved,stamp,op FROM moodboard_likes WHERE owner=? ORDER BY id').bind(owner);
 const current=await read.all();
 if(!current.results.length){
  // Single-owner Site. One atomic seed, never seed another account after a change of audience.
  jobs.push(db.prepare('INSERT OR IGNORE INTO moodboard_likes(owner,id,saved,stamp,op) SELECT ?,value,1,1,? FROM json_each(?) WHERE NOT EXISTS(SELECT 1 FROM moodboard_likes)').bind(owner,'initial',JSON.stringify(initial)));
 }
 for(const change of updates){
  jobs.push(db.prepare(`INSERT INTO moodboard_likes(owner,id,saved,stamp,op) VALUES(?,?,?,?,?)
   ON CONFLICT(owner,id) DO UPDATE SET saved=excluded.saved,stamp=excluded.stamp,op=excluded.op
   WHERE (excluded.stamp,excluded.op) > (moodboard_likes.stamp,moodboard_likes.op)`).bind(owner,change.id,+change.saved,change.stamp,change.op));
 }
 return {rows:jobs.length?(await db.batch([...jobs,read])).at(-1).results:current.results};
}
