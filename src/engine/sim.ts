// 场景结算：模型可以提议「谁想做什么」，但能不能成立、要付什么、谁会记仇，由这里算。
// 每一步都是可复算的：同样的合同、同样的账本、同样的意图，结果只有一种。
import type {Contract} from './story.js'
import {type State,type Delta,type Event,type Pre,event,open} from './ledger.js'
export type Kind='夺'|'换'|'说'|'藏'|'阻'
export type Intent={actor:string;kind:Kind;rule:string;want:string;target?:string;fact?:string;promise?:{id:string;text:string;heat?:number};push?:{id:string;state:'强化'|'阻碍'|'部分兑现'}}
export type Reaction={actor:string;does:string;delta:Delta[]}
export type Branch={intent:Intent;outcome:'成立'|'付出代价后成立'|'不成立';reason:string;delta:Delta[];reactions:Reaction[];event?:Event}
export type Option={actor:string;name:string;rule:string;ruleName:string;kind:Kind;canPay:boolean;need:string;note:string}
const person=(c:Contract,id:string)=>c.cast.find(p=>p.id===id)
export function options(c:Contract,s:State,present:string[]):Option[]{
 const out:Option[]=[]
 for(const id of present){const p=person(c,id);if(!p)continue
  for(const r of c.rules){
   const need=r.pay?r.pay.name+'×'+r.pay.n:'不用付资源'
   const have=r.pay?(s.resources[r.pay.name]??0):0
   const dead=s.marks.includes('失效：'+r.name)
   out.push({actor:id,name:p.name,rule:r.id,ruleName:r.name,kind:'夺',canPay:!r.pay||have>=r.pay.n,need,note:dead?'这条规则在本场已经失效（'+(r.fail||'见失效条件')+'）':(r.limit?'边界：'+r.limit:'')})
  }}
 return out
}
function fail(i:Intent,reason:string):Branch{return {intent:i,outcome:'不成立',reason,delta:[],reactions:[]}}
export function settle(c:Contract,s:State,i:Intent,present:string[]=[],chapter=s.chapter+1):Branch{
 const actor=person(c,i.actor)
 if(!actor)return fail(i,'账本里没有这个人，不能凭空让他行动。')
 const rule=c.rules.find(r=>r.id===i.rule)
 if(!rule)return fail(i,'引用的规则不存在：这次行动没有依据，不能结算。')
 if(!i.want.trim())return fail(i,'没写他具体做了什么，结算不了。')
 if(s.marks.includes('失效：'+rule.name))return fail(i,'规则「'+rule.name+'」在本场已失效：'+(rule.fail||'见失效条件'))
 const delta:Delta[]=[]
 if(rule.pay){const have=s.resources[rule.pay.name]??0
  if(have<rule.pay.n)return fail(i,'付不起代价：要用「'+rule.pay.name+'」×'+rule.pay.n+'，现在只有 '+have+'。')
  delta.push({kind:'res',name:rule.pay.name,n:-rule.pay.n})}
 if(i.kind==='说'){const fact=(i.fact||'').trim()
  if(!fact)return fail(i,'「说」要有具体内容。')
  if(!(s.knowledge[i.actor]??[]).some(f=>f.includes(fact)))return fail(i,actor.name+' 还不知道「'+fact+'」，说出来就是作者替他知道了。')}
 if(i.kind==='阻'){const t=i.target&&person(c,i.target)
  if(!t)return fail(i,'要拦谁？目标人物不在合同里。')
  if(present.length&&!present.includes(t.id))return fail(i,t.name+' 不在这一场，拦不住。')}
 delta.push({kind:'mark',name:'小节：'+i.want.slice(0,40)})
 if(i.promise?.id&&i.promise.text)delta.push({kind:'promise',id:i.promise.id,who:i.actor,text:i.promise.text,...(i.promise.heat===undefined?{}:{heat:i.promise.heat})})
 if(i.push?.id){const p=s.promises.find(p=>p.id===i.push!.id)
  if(!p)return fail(i,'要推进的期待「'+i.push.id+'」不在账本里。')
  if(p.closed)return fail(i,'「'+p.text+'」已经兑现，不能再推。')
  delta.push({kind:'push',id:i.push.id,state:i.push.state})}
 const reactions:Reaction[]=[]
 for(const p of c.cast){
  if(p.id===actor.id||!p.opposes.includes(actor.id))continue
  if(present.length&&!present.includes(p.id))continue
  reactions.push({actor:p.id,does:p.name+'把这事记在'+actor.name+'头上，接下来会按「'+p.goal+'」行动',delta:[{kind:'know',who:p.id,fact:actor.name+i.want},{kind:'rel',a:p.id,b:actor.id,n:-1}]})
 }
 const pre:Pre[]=rule.pay?[{kind:'res',name:rule.pay.name,n:rule.pay.n}]:[]
 const ev=event({chapter,scene:1,participants:[actor.id,...(i.target?[i.target]:[]),...reactions.map(r=>r.actor)],pre,action:actor.name+i.want,result:rule.name+'：'+actor.name+i.want,delta:[...delta,...reactions.flatMap(r=>r.delta)],consequences:reactions.map(r=>r.does),irreversible:!!rule.irreversible})
 return {intent:i,outcome:rule.pay?'付出代价后成立':'成立',reason:rule.pay?'付出「'+rule.pay.name+'」×'+rule.pay.n+'，代价已经从账本扣除。':'没有资源代价，但改变已经发生。',delta,reactions,event:ev}
}
export function scene(c:Contract,s:State,goal:{task:string;present:string[];intents:Intent[]}){
 const branches=goal.intents.map(i=>settle(c,s,i,goal.present))
 const ok=branches.filter(b=>b.outcome!=='不成立')
 const gaps:string[]=[]
 const due=open(s).filter(p=>p.who&&goal.present.includes(p.who))
 for(const p of due)if(!ok.some(b=>b.delta.some(d=>d.kind==='promise'&&d.id===p.id)))gaps.push('这场答应过「'+p.text+'」，但没有任何一条候选把它了结。')
 return {branches,gaps,ok:ok.length}
}
export function describe(b:Branch){
 const head=b.outcome==='不成立'?'不成立':'可写入账本'
 const lines=[head+'：'+b.intent.want,'理由：'+b.reason]
 if(b.reactions.length)lines.push('反应：'+b.reactions.map(r=>r.does).join('；'))
 return lines.join('\n')
}
