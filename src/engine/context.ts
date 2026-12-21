import {DatabaseSync} from 'node:sqlite'
import {resolve} from 'node:path'
export function context(root:string,book:string,topic:string){
 const q=topic.trim();if(!q||q.length>80)throw Error('请给出 1–80 字主题')
 const db=new DatabaseSync(resolve(root,'library.sqlite'),{readOnly:true})
 try{
  db.exec('BEGIN');const row=db.prepare('SELECT title FROM books WHERE id=?').get(book);if(!row)throw Error('作品不存在')
  function select(kind:string){
   const rows=db.prepare(`SELECT id,rev,substr(body,1,400) AS body,length(body)>400 AS truncated FROM knowledge WHERE book=? AND kind=? AND instr(body,?)>0 AND id NOT IN (SELECT id FROM rejected) ORDER BY rowid DESC LIMIT 9`).all(book,kind,q)
   return {items:rows.slice(0,8),more:rows.length>8}
  }
  return {title:row.title,topic:q,facts:select('fact'),futureOnly:select('plan'),scope:'字面匹配，不代表全书；计划尚未发生，角色未必知情。'}
 }finally{db.close()}
}
