// 章节流水线：状态 → 本章任务 → 结算 → 草稿 → 作者确认事件 → 新状态 → 下一章约束。
// 这里只做「必须处理什么」，不替作者写正文。
import type {Contract} from './story.js'
import {check} from './story.js'
import {type State,type Event,type Expect,open,describe as say,append,event,state as fold} from './ledger.js'
const who=(c:Contract,id:string)=>c.cast.find(p=>p.id===id)?.name||id
const line=(c:Contract,p:{who:string;text:string})=>p.who&&!p.text.startsWith(who(c,p.who))?who(c,p.who)+'：'+p.text:p.text
export type Brief={chapter:number;task:string;promise:string;payoff:string;mustHandle:string[];forbidden:string[];present:string[];why:string;blocked:string[];due:Expect[];stale:Expect[]};
export const STALE=3
export function brief(c:Contract,s:State,chapter:number,task:string):Brief{
 const v=check(c)
 const mustHandle=open(s).map(p=>line(c,p))
 const forbidden:string[]=c.rules.filter(r=>r.fail).map(r=>r.name+' 的失效条件：'+r.fail).concat(c.unknowns.map(u=>'作者刻意留白：'+u))
 const live=open(s)
 const due=[...live].sort((a,b)=>b.heat-a.heat||a.last-b.last).slice(0,3)
 const stale=live.filter(p=>chapter-p.last>=STALE)
 const why=mustHandle.length?('上一章留下了 '+mustHandle.length+' 件必须有人处理的事，本章不处理就是断线。'+(due.length?'分量最重的是「'+due[0]!.text+'」（分量 '+due[0]!.heat+'，第 '+due[0]!.last+' 章动过）。':'')):'账本里没有挂着的承诺——先给主角一个他会自己惦记的事，否则本章只能靠新设定推进。'
 return {chapter,task:task.trim(),promise:c.promise,payoff:chapter<=3?c.immediate:'',mustHandle,forbidden,present:c.cast.filter(p=>p.goal).map(p=>p.id),why,blocked:v.blockers,due,stale}
}
export function nextFor(s:State,c?:Contract){return open(s).map(p=>c?line(c,p):(p.who?p.who+'：':'')+p.text)}
// 作者确认「这一章真的发生了这些」才写账本；没确认的候选不许进状态。
export function confirm(events:Event[],chapter:number,incoming:Event[]){
 if(!incoming.length)throw Error('没有要确认的事件')
 let out=events
 for(const e of incoming){if(e.chapter!==chapter)throw Error('事件章节与确认的章不一致');out=append(out,event(e))}
 return out
}
export function report(c:Contract,events:Event[],chapter:number){
 const s=fold(events),live=open(s)
 const stale=live.filter(p=>chapter-p.last>=STALE)
 return [say(s),'下一章必然要处理：'+(nextFor(s,c).join('；')||'（还没有挂着的事，先制造一件）'),
  stale.length?'已经 '+STALE+' 章以上没动静的欠账：'+stale.map(p=>p.text).join('；'):'没有长期不动的欠账。',
  '合同自检：'+(check(c).blockers.length?check(c).blockers.length+' 条硬缺口':'可以开写')].join('\n')
}
