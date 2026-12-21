// 章末 review：检查清单+建议（DESIGN §2.3 机制3/机制6）。
// 四件套映到账本语义：明确改变=action+result 非空；后果收进账本=consequences 非空；
// 一个新问题=delta 里有 promise；本章解决的具体障碍=delta 里有 close（或 push 部分兑现）。
// 只列清单与建议，不自动定稿——终决定权在作者（CONSTITUTION 第 7 条）。
import {state,open} from './ledger.js'
import type {Event,Expect} from './ledger.js'
import type {Contract} from './story.js'
import {STALE} from './pipeline.js'

export type Review={
 chapter:number
 four:{missing:string[]}
 earlyReveals:string[]
 spending:{name:string;net:number}[]
 debts:{due:Expect[];stale:Expect[]}
 warnings:string[]
 suggestion:string
}

const hit=(a:string,b:string)=>a.includes(b)||b.includes(a)

export function review(c:Contract,events:Event[],chapter:number,raw:any):Review{
 if(!Number.isSafeInteger(chapter)||chapter<1)throw Error('要 review 的章号无效')
 // 审查对象：优先是待结账的候选事件（草稿→review→confirm 的次序）；不带候选则复查已入账的本章事件。
 const mine:Event[]=Array.isArray(raw?.events)&&raw.events.length?(raw.events as Event[]):events.filter(e=>e.chapter===chapter)
 const four:string[]=[]
 if(!mine.some(e=>e.action?.trim()&&e.result?.trim()))four.push('明确改变（事件要有 action 与 result）')
 if(!mine.some(e=>Array.isArray(e.consequences)&&e.consequences.length))four.push('后果收进账本（consequences 不能为空）')
 if(!mine.some(e=>(e.delta||[]).some(d=>d.kind==='promise')))four.push('一个新问题（delta 里要有 promise——有人开始惦记的事）')
 if(!mine.some(e=>(e.delta||[]).some(d=>d.kind==='close'||(d.kind==='push'&&d.state==='部分兑现'))))four.push('本章解决的具体障碍（delta 里要有 close 或 push 部分兑现）')

 const declared:string[]=Array.isArray(raw?.declaredReveals)?raw.declaredReveals.map(String):[]
 const early:string[]=[]
 for(const d of declared){
  for(const u of c.unknowns||[])if(hit(d,u))early.push('「'+d+'」撞上未知清单：'+u)
  for(const k of c.volume?.checkpoints||[])if(hit(d,k))early.push('「'+d+'」撞上卷节点：'+k)
  for(const k of c.kill||[])if(hit(d,k))early.push('⚠「'+d+'」撞上底牌（kill 清单）：'+k)
 }

 const nets=new Map<string,number>()
 for(const e of mine)for(const d of e.delta||[])if(d.kind==='res')nets.set(d.name,(nets.get(d.name)||0)+d.n)
 const spending=[...nets].map(([name,net])=>({name,net}))
 const warnings:string[]=[]
 for(const r of c.rules||[])if(r.pay&&nets.has(r.pay.name))warnings.push('规则「'+r.name+'」的代价资源 '+r.pay.name+' 本章有变动——核对是否按 '+r.pay.n+' 结算了')

 const s=state(events)
 const live=open(s)
 const stale=live.filter(p=>chapter-p.last>=STALE)
 const due=[...live].sort((a,b)=>b.heat-a.heat)

 const gaps=four.length+early.length
 const suggestion=gaps
  ? '先补四件套缺项（'+(four.join('；')||'无')+'）；早揭示处要么有意为之写明理由，要么剪掉。'
  : '四件套齐、无早揭示——可以走 confirm 结账，然后领下一章任务包。'

 return {chapter,four:{missing:four},earlyReveals:early,spending,debts:{due,stale},warnings,suggestion}
}

/** 荣誉室：这本书做到了什么——兑现记录+不可逆事件+标记。 */
export function honors(events:Event[]):{closed:Expect[];irreversible:Pick<Event,'chapter'|'action'|'result'>[];marks:string[]}{
 const s=state(events)
 return {
  closed:s.promises.filter(p=>p.closed).map(p=>({id:p.id,who:p.who,text:p.text,closed:p.closed,heat:p.heat,state:p.state,born:p.born,last:p.last})),
  irreversible:events.filter(e=>e.irreversible).map(e=>({chapter:e.chapter,action:e.action,result:e.result})),
  marks:s.marks,
 }
}
