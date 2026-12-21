// novel_confirm 的实现：唯一升格口。事件确认走章号闸门（一次结账一章），知识升格走 candidate→plan→fact 阶梯。
// 作者没点头，模型不许调这里；拒绝≠删除（留痕在 rejected）。
import {Library} from './store.js'
import {confirm as gate} from './pipeline.js'
import type {Event} from './ledger.js'

export function confirmEvents(root:string,book:string,raw:any){
 const chapter=raw?.chapter
 if(!Number.isSafeInteger(chapter)||chapter<1)throw Error('要确认的章号无效')
 const events=raw?.events
 if(!Array.isArray(events)||!events.length)throw Error('没有要确认的事件')
 const l=new Library(root)
 try{
  gate(l.events(book),chapter,events as Event[])// 章号校验 + 前提校验，不过闸不落账
  const got=l.appendEvents(book,events)
  return {confirmed:got.events.length,chapter,message:'已确认入账（第 '+chapter+' 章，共 '+got.events.length+' 条）。未确认的候选仍在账外。'}
 }finally{l.close()}
}

export function confirmKnowledge(root:string,book:string,raw:any){
 const {id,rev,action,to,body}=raw??{}
 if(typeof id!=='string'||!id.trim())throw Error('缺少候选 id')
 if(!Number.isSafeInteger(rev)||rev<1)throw Error('缺少当前 rev')
 const l=new Library(root)
 try{
  if(to!==undefined){
   if(to!=='plan'&&to!=='fact')throw Error('to 只能是 plan 或 fact')
   l.promote(book,id,rev,to)
   l.mirrorBook(book)
   return {id,kind:to,message:'已升格为 '+to+'（升格阶梯不允许跳级）。'}
  }
  if(action==='edit'||action==='reject'||action==='plan'){
   const text=typeof body==='string'?body.trim():''
   if(!text)throw Error('edit/reject/plan 都要写明理由或改后的正文')
   const ok=l.review(book,id,rev,action,text)
   if(!ok)throw Error('书籍、状态或版本不匹配（可能已被审过）')
   l.mirrorBook(book)
   return {id,action,message:action==='reject'?'已拒绝（留痕，不删除）。':'已处理。'}
  }
  throw Error('要给出 to（plan|fact）或 action（edit|reject|plan）')
 }finally{l.close()}
}
