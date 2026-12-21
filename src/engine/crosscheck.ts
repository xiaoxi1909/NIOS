import {Library} from './store.js'
import {validId} from './identity.js'
import {sources,verdicts,type Clip} from './continuity.js'
function text(v:unknown,max:number){return typeof v==='string'&&v.length<=max&&!/[\0\uD800-\uDFFF]/u.test(v)}
export function crosscheck(lib:Library,book:string,p:any):[number,unknown]{
 const db=lib.db
 if(process.env.NOVELOS_WEB_DRAFTS!=='1')return [403,{}]
 if(!validId(p.person)||!db.prepare('SELECT id FROM story_cast WHERE book=? AND id=?').get(book,p.person))return [404,{}]
 if(p.op==='findText')return lookup(lib,book,p)
 db.exec('CREATE TABLE IF NOT EXISTS cast_checks(book TEXT NOT NULL,person TEXT NOT NULL,id TEXT NOT NULL,rev INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(book,person,id),FOREIGN KEY(book,person) REFERENCES story_cast(book,id))')
 if(p.op==='checks'){
 const items=db.prepare('SELECT body FROM cast_checks WHERE book=? AND person=? ORDER BY rowid DESC').all(book,p.person).map(r=>JSON.parse(String(r.body)))
 const rev=db.prepare('SELECT rev FROM chapter_drafts WHERE book=? AND id=?');for(const x of items)for(const c of x.clips)c.current=rev.get(book,c.draft)?.rev??null
 return [200,{items}]}
 const x=p.check
 if(!validId(x?.id)||!Number.isSafeInteger(x.rev)||x.rev<0||!text(x.idea,300)||!x.idea.trim()||!text(x.alternative,600)||!Array.isArray(x.clips)||x.clips.length>12)return [400,{}]
 const old=db.prepare('SELECT rev FROM cast_checks WHERE book=? AND person=? AND id=?').get(book,p.person,x.id)
 if((old?.rev??0)!==x.rev)return [409,{}]
 const clips:Clip[]=[]
 for(const c of x.clips){
 if(!validId(c?.draft)||!Number.isSafeInteger(c.rev)||!Number.isSafeInteger(c.start)||c.start<0||!text(c.quote,240)||!c.quote.trim()||!text(c.reason,400)||typeof c.source!=='string'||!Object.hasOwn(sources,c.source)||typeof c.verdict!=='string'||!Object.hasOwn(verdicts,c.verdict)||c.verdict!=='unset'&&!c.reason.trim()||clips.some(v=>v.draft===c.draft&&v.start===c.start&&v.quote===c.quote))return [400,{}]
 const row=db.prepare('SELECT title,rev,substr(text,1) AS body FROM chapter_drafts WHERE book=? AND id=?').get(book,c.draft)
 if(!row||row.rev!==c.rev||String(row.body).slice(c.start,c.start+c.quote.length)!==c.quote)return [409,{}]
 clips.push({draft:c.draft,title:String(row.title),rev:c.rev,start:c.start,quote:c.quote,source:c.source,verdict:c.verdict,reason:c.reason})}
 const data={id:x.id,rev:x.rev+1,idea:x.idea.trim(),alternative:x.alternative,clips}
 db.prepare('INSERT INTO cast_checks VALUES(?,?,?,?,?) ON CONFLICT(book,person,id) DO UPDATE SET rev=excluded.rev,body=excluded.body').run(book,p.person,x.id,data.rev,JSON.stringify(data));lib.log(x.id,'cast:check',JSON.stringify({book,person:p.person,data}));return [200,data]
}

export function lookup(lib:Library,book:string,p:any,exclude=''):[number,any]{
 const db=lib.db
 if(!text(p.q,60)||!p.q.trim())return [400,{}]
 const q=p.q.trim(),hits:Clip[]=[]
 const query=db.prepare('SELECT id,title,rev,text FROM chapter_drafts WHERE book=? AND id<>? AND instr(text,?)>0 ORDER BY rowid')
 for(const row of query.iterate(book,exclude,q)){
 const body=String(row.text)
 for(let i=body.indexOf(q);i!==-1;i=body.indexOf(q,i+q.length)){
 if(hits.length===30)return [200,{hits,more:true}]
 let start=Math.max(0,i-80),end=Math.min(body.length,i+q.length+80)
 if(/[\uDC00-\uDFFF]/.test(body.charAt(start)))start--
 if(/[\uD800-\uDBFF]/.test(body.charAt(end-1)))end++
 hits.push({draft:String(row.id),title:String(row.title),rev:Number(row.rev),start,quote:body.slice(start,end),source:'unknown',verdict:'unset',reason:'',current:Number(row.rev)})
 if(end===body.length)break
 while(body.indexOf(q,i+q.length)!==-1&&body.indexOf(q,i+q.length)+q.length<=end)i=body.indexOf(q,i+q.length)
 }}return [200,{hits,more:false}]}
