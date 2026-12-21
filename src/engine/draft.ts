import {trial} from './fork-store.js'
import {lookup} from './crosscheck.js'
import {Library} from './store.js'
export function draft(root:string,book:string,request:any){
 const {op,id,rev,title,text,expected}=request??{}
 if(!['trialRead','trialSave','trialDelete','recall','verify','list','open','save','history','version','alternate','queue'].includes(op))return [400,{}] as const
 if(op!=='list'&&(typeof id!=='string'||!/^[-a-f0-9]{36}$/i.test(id)||expected!==book))return [409,{}] as const
 if((op==='save'||op==='alternate')&&(!Number.isSafeInteger(rev)||rev<0||typeof title!=='string'||!title.trim()||title.length>120||typeof text!=='string'||text.length>100000||!text.trim()||/[\0\uD800-\uDFFF]/u.test(text+title)))return [400,{}] as const
 if((op==='save'||op==='alternate')&&request.volume!==undefined&&(typeof request.volume!=='string'||request.volume.length>60||/[\0\r\n]/.test(request.volume)||!Number.isSafeInteger(request.position)||request.position<0||request.position>999999))return [400,{}] as const
 if((op==='save'||op==='alternate')&&request.label!==undefined&&(typeof request.label!=='string'||request.label.length>80))return [400,{}] as const
 const l=new Library(root)
 try{return l.tx(()=>{
 const db=l.db,work=db.prepare('SELECT title FROM books WHERE id=?').get(book)
 if(!work)return [404,{}] as const
 if(op.startsWith('trial'))return trial(db,book,request)
 if(op==='recall')return lookup(l,book,request,id)
 if(op==='verify'){
 const clips=request.clips,rows=[]
 if(!Array.isArray(clips)||!clips.length||clips.length>3)return [400,{}] as const
 for(const c of clips){if(!c||typeof c.draft!=='string'||c.draft===id||!Number.isSafeInteger(c.start)||c.start<0||typeof c.quote!=='string'||!c.quote.trim()||c.quote.length>240||/[\uD800-\uDFFF]/u.test(c.quote))return [400,{}] as const
 const d=db.prepare('SELECT rev,text FROM chapter_drafts WHERE book=? AND id=?').get(book,c.draft)
 if(!d||d.rev!==c.rev||String(d.text).slice(c.start,c.start+c.quote.length)!==c.quote)return [409,{}] as const
 rows.push({编号:rows.length+1,版本:c.rev,原话:c.quote})}
 return [200,{rows}] as const}
 if(op==='list')return [200,{book,title:work.title,items:db.prepare('SELECT d.id,title,rev,at,volume,position FROM chapter_drafts d LEFT JOIN draft_layout USING(id) WHERE book=? ORDER BY d.rowid').all(book)}] as const
 if(op==='open'){
 const row=db.prepare('SELECT d.id,title,text,rev,at,volume,position FROM chapter_drafts d LEFT JOIN draft_layout USING(id) WHERE book=? AND id=?').get(book,id)
 return row?[200,row] as const:[404,{}] as const
 }
 if(op==='queue'){
  const cur=db.prepare('SELECT rev,title FROM chapter_drafts WHERE book=? AND id=?').get(book,id) as any
  if(!cur)return [404,{}] as const
  const where=`FROM history WHERE object=? AND action IN ('draft:save','draft:alternate') AND json_extract(value,'$.book')=?`
  const rows=db.prepare(`SELECT seq,at,action,json_extract(value,'$.rev') rev,json_extract(value,'$.label') label,json_extract(value,'$.title') title ${where} ORDER BY seq DESC`).all(id,book) as any[]
  return [200,{current:{rev:cur.rev,title:cur.title},items:rows.map(r=>({seq:r.seq,at:r.at,kind:r.action==='draft:alternate'?'alternate':'saved',rev:r.rev,label:r.label,title:r.title,current:r.action==='draft:save'&&r.rev===cur.rev}))}] as const
 }
 if(op==='history'||op==='version'){
  if(!db.prepare('SELECT 1 FROM chapter_drafts WHERE book=? AND id=?').get(book,id))return [404,{}] as const
  const where=`FROM history WHERE object=? AND action IN ('draft:save','draft:alternate') AND json_extract(value,'$.book')=?`
  if(op==='history')return [200,{items:db.prepare(`SELECT seq,at,action,json_extract(value,'$.rev') rev,json_extract(value,'$.label') label,json_extract(value,'$.title') title ${where} ORDER BY seq DESC`).all(id,book)}] as const
  if(!Number.isSafeInteger(request.seq))return [400,{}] as const
  const row=db.prepare(`SELECT value ${where} AND seq=?`).get(id,book,request.seq)
  return row?[200,JSON.parse(String(row.value))] as const:[404,{}] as const
 }
 if(op==='alternate'){
  if(!db.prepare('SELECT 1 FROM chapter_drafts WHERE id=? AND book=? AND rev=?').get(id,book,rev))return [409,{}] as const
  l.log(id,'draft:alternate',JSON.stringify({book,title,text,rev,label:request.label?.trim()||'备用写法'}))
  return [200,{alternate:true}] as const
 }
 const args=[title.trim(),text,book,id]
 const result=rev===0?db.prepare('INSERT INTO chapter_drafts(title,text,book,id) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING').run(...args):db.prepare('UPDATE chapter_drafts SET title=?,text=?,rev=rev+1,at=CURRENT_TIMESTAMP WHERE book=? AND id=? AND rev=?').run(...args,rev)
 if(!result.changes)return [409,{}] as const
 if(request.volume!==undefined)db.prepare('INSERT OR REPLACE INTO draft_layout VALUES(?,?,?)').run(id,request.volume.trim(),request.position)
 const layout=db.prepare('SELECT volume,position FROM draft_layout WHERE id=?').get(id)
 l.log(id,'draft:save',JSON.stringify({book,label:request.label?.trim()||'',...layout,title:title.trim(),text,rev:rev+1}))
 l.mirrorDraft(book,id,title.trim(),String((layout as any)?.volume||''),Number((layout as any)?.position||0),text)
 return [200,{id,rev:rev+1}] as const
 })}finally{l.close()}
}
