import type {DatabaseSync} from 'node:sqlite'
export type Origin={text:string;part:string;version:number}
export type Trial={base:Origin;drafts:string[];mix:string}
function valid(s:unknown,n:number):s is string{return typeof s==='string'&&s.length<=n&&!/[\0\uD800-\uDFFF]/u.test(s)}
// Called inside the chapter transaction. A tombstone keeps pre-delete tabs stale.
export function trial(db:DatabaseSync,book:string,p:any):readonly [number,unknown]{
 const {id,op,serial}=p
 const chapter=db.prepare('SELECT rev,text FROM chapter_drafts WHERE book=? AND id=?').get(book,id)
 if(!chapter)return [409,{}]
 db.exec('CREATE TABLE IF NOT EXISTS chapter_trials(book TEXT NOT NULL,id TEXT NOT NULL,serial INTEGER NOT NULL,body TEXT,PRIMARY KEY(book,id))')
 const row=db.prepare('SELECT serial,body FROM chapter_trials WHERE book=? AND id=?').get(book,id)
 const last=row?.serial??0,old=row?.body?JSON.parse(String(row.body)):null
 if(op==='trialRead')return [200,{serial:last,trial:old,current:chapter.rev}]
 if(serial!==last||p.current!==chapter.rev)return [409,{}]
 let body=null
 if(op==='trialSave'){
 const {base,drafts,mix}=p.trial??{}
 if(!valid(base?.text,100000)||!valid(base.part,6000)||!base.part.trim()||!base.text.includes(base.part)||!Array.isArray(drafts)||drafts.length!==3||!drafts.every(s=>valid(s,2000))||!valid(mix,4000))return [400,{}]
 const {version,text,part}=base
 const same=old&&old.base.version===version&&old.base.text===text&&old.base.part===part
 if(!same&&version!==chapter.rev)return [409,{}]
 body=JSON.stringify({base:{version,text,part},drafts,mix,working:same?old.working:text!==chapter.text})
 }else if(op!=='trialDelete'||!old)return [409,{}]
 db.prepare('INSERT INTO chapter_trials VALUES(?,?,?,?) ON CONFLICT(book,id) DO UPDATE SET serial=excluded.serial,body=excluded.body').run(book,id,serial+1,body)
 return [200,{serial:serial+1,trial:body?JSON.parse(body):null,current:chapter.rev}]
}
