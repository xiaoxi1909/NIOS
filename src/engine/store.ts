import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync,writeFileSync,existsSync,lstatSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {renameSync,rmSync,statSync} from 'node:fs'
import {dirname} from 'node:path'
import {normalize,check,type Contract} from './story.js'
import {event,append,state as fold,type Event} from './ledger.js'
const hash=(s:string)=>createHash('sha256').update(s).digest('hex')
export class Library {
 db:DatabaseSync;root:string
 constructor(root:string){
 this.root=resolve(root);mkdirSync(this.root,{recursive:true});this.db=new DatabaseSync(resolve(root,'library.sqlite'))
 this.db.exec(`PRAGMA busy_timeout=3000;PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY,title TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS samples(id TEXT PRIMARY KEY,source TEXT NOT NULL,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY, sample TEXT REFERENCES samples(id),rule TEXT,need TEXT,risk TEXT,state TEXT DEFAULT 'pending', UNIQUE(sample,rule));
 CREATE TABLE IF NOT EXISTS knowledge(id TEXT PRIMARY KEY,book TEXT REFERENCES books(id),asset TEXT REFERENCES assets(id),body TEXT,kind TEXT CHECK(kind IN ('candidate','plan','fact')),rev INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS chapter_drafts(id TEXT PRIMARY KEY,book TEXT NOT NULL REFERENCES books(id),title TEXT NOT NULL,text TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 1,at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS draft_layout(id TEXT PRIMARY KEY REFERENCES chapter_drafts(id) ON DELETE CASCADE,volume TEXT NOT NULL,position INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS draft_book ON chapter_drafts(book,at);
 CREATE TABLE IF NOT EXISTS draft_file(id TEXT PRIMARY KEY REFERENCES chapter_drafts(id) ON DELETE CASCADE,path TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS chapters(id TEXT PRIMARY KEY,book TEXT REFERENCES books(id),title TEXT,digest TEXT);
 CREATE TABLE IF NOT EXISTS rejected(id TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS history(seq INTEGER PRIMARY KEY,object TEXT,action TEXT,value TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS story_contract(book TEXT PRIMARY KEY REFERENCES books(id),body TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS story_event(id TEXT PRIMARY KEY,book TEXT NOT NULL REFERENCES books(id),seq INTEGER NOT NULL,body TEXT NOT NULL,at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE INDEX IF NOT EXISTS story_event_book ON story_event(book,seq);`)
 }
 tx<T>(fn:()=>T){this.db.exec('BEGIN IMMEDIATE');try{const x=fn();this.db.exec('COMMIT');return x}catch(e){this.db.exec('ROLLBACK');throw e}}
 log(id:string,action:string,value:string){this.db.prepare('INSERT INTO history(object,action,value) VALUES(?,?,?)').run(id,action,value)}
 create(title:string){if(!title.trim())throw Error('缺书名');const id=randomUUID();this.db.prepare('INSERT INTO books VALUES(?,?)').run(id,title);return id}
 ingest(data:any){if(!Array.isArray(data.assets))throw Error('需要研究中心导出的 assets JSON');return this.tx(()=>data.assets.map((a:any)=>{
 for(const k of ['name','text','rule'])if(typeof a[k]!=='string'||!a[k].trim())throw Error('来源、证据、机制不能为空');const sid=hash(JSON.stringify([a.name,a.text])),id=hash(JSON.stringify([sid,a.rule]));this.db.prepare('INSERT OR IGNORE INTO samples VALUES(?,?,?)').run(sid,a.name,a.text);this.db.prepare('INSERT OR IGNORE INTO assets(id,sample,rule,need,risk) VALUES(?,?,?,?,?)').run(id,sid,a.rule,a.need??'',a.risk??'');return id}))}
 approve(id:string){this.tx(()=>{if(!this.db.prepare("UPDATE assets SET state='active' WHERE id=? AND state='pending'").run(id).changes)throw Error('不是待审资产');this.log(id,'approve','active')})}
 search(q='',pending=false){return this.db.prepare('SELECT a.*,s.source FROM assets a JOIN samples s ON s.id=a.sample WHERE a.state=? AND instr(a.rule,?)>0 LIMIT 100').all(pending?'pending':'active',q)}
 propose(book:string,asset:string,body:string){if(!body.trim())throw Error('空候选');const id=randomUUID();this.tx(()=>{if(!this.db.prepare("INSERT INTO knowledge(id,book,asset,body,kind) SELECT ?,?,id,?,'candidate' FROM assets WHERE id=? AND state='active'").run(id,book,body,asset).changes)throw Error('需审核资产');this.log(id,'candidate',body)});return id}
 review(book:string,id:string,rev:number,action:'edit'|'plan'|'reject',body:string){
  if(!['edit','plan','reject'].includes(action)||!body.trim()||body.length>4000)throw Error('无效审核')
  return this.tx(()=>{
   const row=this.db.prepare(`UPDATE knowledge SET rev=rev+1,body=CASE WHEN ?='edit' THEN ? ELSE body END,kind=CASE WHEN ?='plan' THEN 'plan' ELSE kind END WHERE book=? AND id=? AND rev=? AND kind='candidate' AND id NOT IN (SELECT id FROM rejected) AND (?='edit' OR body=?) RETURNING body`).get(action,body,action,book,id,rev,action,body)
   if(!row)return false
   if(action==='reject')this.db.prepare('INSERT INTO rejected(id) VALUES(?)').run(id)
   this.log(id,'review:'+action,JSON.stringify({rev:rev+1,body:row.body}));return true
  })
 }
 promote(book:string,id:string,rev:number,kind:string){if(!['plan','fact'].includes(kind))throw Error('目标状态无效');this.tx(()=>{if(!this.db.prepare('UPDATE knowledge SET kind=?,rev=rev+1 WHERE book=? AND id=? AND rev=? AND kind=? AND id NOT IN (SELECT id FROM rejected)').run(kind,book,id,rev,kind==='plan'?'candidate':'plan').changes)throw Error('书籍、状态或版本不匹配');this.log(id,kind,String(rev+1))})}
 list(book:string,kind='fact'){return this.db.prepare('SELECT k.*,a.rule,s.source,s.body evidence FROM knowledge k JOIN assets a ON k.asset=a.id JOIN samples s ON s.id=a.sample WHERE k.book=? AND k.kind=? AND k.id NOT IN (SELECT id FROM rejected)').all(book,kind)}
 chapter(book:string,title:string,text:string){const id=randomUUID();this.tx(()=>{this.db.prepare('INSERT INTO chapters VALUES(?,?,?,?)').run(id,book,title,hash(text));writeFileSync(resolve(this.root,id+'.md'),text,{flag:'wx'});this.log(id,'snapshot',text)});return id}
 audit(book:string,accept=false){const run=()=>this.db.prepare('SELECT * FROM chapters WHERE book=?').all(book).map((c:any)=>{const path=resolve(this.root,c.id+'.md');if(!existsSync(path)||!lstatSync(path).isFile())return {...c,status:'missing'};const text=readFileSync(path,'utf8'),digest=hash(text),changed=digest!==c.digest;if(changed&&accept){this.log(String(c.id),'snapshot',text);this.db.prepare('UPDATE chapters SET digest=? WHERE id=?').run(digest,c.id)}return {id:c.id,title:c.title,status:changed?(accept?'accepted':'review'):'clean'}})
 return accept?this.tx(run):run()}
 // 故事合同与事件账本：这一层是「下一章从哪儿来」的唯一来源。
 contract(book:string){
  const r=this.db.prepare('SELECT body,rev FROM story_contract WHERE book=?').get(book) as any
  if(!r)return null
  return normalize({...JSON.parse(r.body),rev:r.rev}) as Contract
 }
 saveContract(book:string,obj:any){
  const c=normalize({...obj,rev:0});const v=check(c);const rev=(this.db.prepare('SELECT rev FROM story_contract WHERE book=?').get(book) as any)?.rev??0
  this.tx(()=>{this.db.prepare('INSERT INTO story_contract(book,body,rev) VALUES(?,?,?) ON CONFLICT(book) DO UPDATE SET body=excluded.body,rev=excluded.rev').run(book,JSON.stringify({...c,rev:rev+1}),rev+1);this.log(book,'contract:save',String(rev+1))})
  this.mirrorBook(book)
  return {contract:this.contract(book),blockers:v.blockers,warnings:v.warnings}
 }
 events(book:string):Event[]{return (this.db.prepare('SELECT body FROM story_event WHERE book=? ORDER BY seq').all(book) as any[]).map(r=>JSON.parse(r.body))}
 appendEvents(book:string,list:any[]){
  if(!Array.isArray(list)||!list.length)throw Error('没有要确认的事件')
  let out=this.events(book)
  this.tx(()=>{for(const raw of list){const e=event(raw);out=append(out,e);this.db.prepare('INSERT INTO story_event(id,book,seq,body) VALUES(?,?,?,?)').run(e.id,book,out.length,JSON.stringify(e));this.log(e.id,'event:append',book)}})
  this.mirrorBook(book)
  return {events:out,state:fold(out)}
 }
 // 正文落盘：库只做索引，正文必须有可脱离插件阅读的副本。
 mirrorDraft(book:string,id:string,title:string,volume:string,position:number,text:string){
  const clean=(v:string)=>v.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').trim().slice(0,60)||'未命名'
  const bt=(this.db.prepare('SELECT title FROM books WHERE id=?').get(book) as any)?.title||book
  const dir=[this.root,'正文',clean(bt)]
  if(volume&&volume.trim())dir.push(clean(volume))
  const name=String(Number.isSafeInteger(position)?position:0).padStart(4,'0')+'-'+clean(title)+'.md'
  const full=resolve(...dir,name)
  const prev=(this.db.prepare('SELECT path FROM draft_file WHERE id=?').get(id) as any)?.path
  mkdirSync(dirname(full),{recursive:true})
  writeFileSync(full+'.tmp',text)
  renameSync(full+'.tmp',full)
  this.db.prepare('INSERT INTO draft_file(id,path) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET path=excluded.path').run(id,full)
  const root=resolve(this.root,'正文')
  if(prev&&resolve(prev)!==full&&resolve(prev).startsWith(root+sep))try{rmSync(prev,{force:true})}catch{}
  return full
 }
 // 卸载可读：合同/账本/知识随时有纯文本镜像，删掉插件也能读完整个故事的状态。
 mirrorBook(book:string){
  const dir=resolve(this.root,'账本');mkdirSync(dir,{recursive:true})
  const facts=(kind:string)=>this.list(book,kind)
  const payload={book,title:(this.db.prepare('SELECT title FROM books WHERE id=?').get(book) as any)?.title||book,
   contract:this.contract(book),events:this.events(book),
   knowledge:{fact:facts('fact'),plan:facts('plan'),candidate:facts('candidate')}}
  writeFileSync(resolve(dir,book+'.json'),JSON.stringify(payload,null,1)+'\n')
  return resolve(dir,book+'.json')
 }
 // 库里有的正文，一个都不能只在库里：缺文件就按库重建。
 rebuildDrafts(book?:string){
  const rows=this.db.prepare('SELECT d.id,d.book,d.title,d.text,COALESCE(l.volume,\'\') volume,COALESCE(l.position,0) position FROM chapter_drafts d LEFT JOIN draft_layout l ON l.id=d.id'+(book?' WHERE d.book=?':'')).all(...(book?[book]:[])) as any[]
  let written=0
  for(const r of rows){const path=this.mirrorDraft(r.book,r.id,r.title,r.volume,r.position,r.text);void path;written++}
  return {written}
 }
 missingFiles(book?:string){
  const rows=this.db.prepare('SELECT f.path FROM draft_file f JOIN chapter_drafts d ON d.id=f.id'+(book?' WHERE d.book=?':'')).all(...(book?[book]:[])) as any[]
  return rows.filter(r=>{try{return !statSync(r.path).isFile()}catch{return true}}).map(r=>r.path)
 }
 close(){this.db.close()}
}
