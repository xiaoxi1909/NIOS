// novel_story 工具的实现：一个入口，八个操作。只读写这本书的合同与账本。
import {Library} from './store.js'
import {check,describe as sayC} from './story.js'
import {state,describe as sayS,open} from './ledger.js'
import {brief,report,confirm} from './pipeline.js'
import {settle,options,describe as sayB} from './sim.js'
const nameOf=(c:any,id:string)=>c?.cast.find((p:any)=>p.id===id)?.name||id
export async function storyTool(root:string,book:string,op:string,data:string){
 const parse=()=>{try{return data?JSON.parse(data):{}}catch{throw Error('data 必须是 JSON')}}
 const l=new Library(root as string)
 try{
  const c=l.contract(book)
  if(op==='contract.get')return c?sayC(c):'这本书还没有故事合同。没有合同，账本和本章任务包都没有依据。'
  if(op==='contract.save'){
   const raw=parse();const saved=l.saveContract(book,{...raw,format:'novelos-contract-1'});const v=check(saved.contract!)
   return [sayC(saved.contract!),'入库 rev '+saved.contract!.rev,'硬缺口 '+v.blockers.length+' 条、提醒 '+v.warnings.length+' 条'].join('\n')
  }
  if(op==='state'){
   const s=state(l.events(book))
   const next=open(s).map(p=>nameOf(c,p.who)+'：'+p.text)
   return sayS(s)+'\n下一章必然要处理：'+(next.join('；')||'（还没有挂着的事，先给主角一件他会自己惦记的事）')
  }
  if(op==='brief'){
   if(!c)throw Error('先存故事合同')
   const {chapter,task}=parse();const b=brief(c,state(l.events(book)),Number(chapter),String(task||''))
   return ['第 '+b.chapter+' 章：'+b.task,'长期承诺：'+b.promise,b.payoff?'前三章必须给到的即时回报：'+b.payoff:'',
    b.mustHandle.length?'必须处理（上一章欠下的）：'+b.mustHandle.join('；'):'必须处理：'+b.why,
    '不能违反：'+(b.forbidden.join('；')||'（无）'),
    b.due.length?'该兑现的期待（按作者手填的分量排）：'+b.due.map(p=>p.text+'（'+p.state+'·分量'+p.heat+'）').join('；'):'',
    b.stale.length?'⚠ 已经 '+b.stale.length+' 条欠账超过三章没动：'+b.stale.map(p=>p.text).join('；'):'',
    b.blocked.length?'合同还开不了写：'+b.blocked.join(' '):''].filter(Boolean).join('\n')
  }
  if(op==='scene'){
   if(!c)throw Error('先存故事合同')
   const {present,intents}=parse();const s=state(l.events(book))
   if(!Array.isArray(intents)||!intents.length)
    return ['本场谁能做什么（先看这个再让人物动手）：'].concat(options(c,s,present||[]).map(o=>'· '+o.name+' 用「'+o.ruleName+'」：'+o.need+(o.canPay?'':'（付不起）')+(o.note?'；'+o.note:''))).join('\n')
   return intents.map((i:any)=>sayB(settle(c,s,i,present||[]))).join('\n---\n')
  }
  if(op==='event.append'){
   const list=parse();const incoming=Array.isArray(list)?list:[list]
   const chapter=(incoming[0] as any)?.chapter
   confirm(l.events(book),Number(chapter),incoming as any)// 唯一升格口的闸门：章号校验，一次结账一章
   const got=l.appendEvents(book,incoming)
   return ['已记入账本，共 '+got.events.length+' 条（未确认的候选不能进这里）',sayS(got.state)].join('\n')
  }
  if(op==='report'){if(!c)throw Error('先存故事合同');return report(c,l.events(book),Number(parse().chapter||0))}
  if(op==='outline'){
   if(!c)throw Error('先存故事合同')
   const ev=l.events(book),s=state(ev)
   const chapters=[...new Set(ev.map((e:any)=>e.chapter))].sort((a,b)=>a-b)
   return ['【全书底稿】'+(c.logline||'（未写）')+'｜承诺读者：'+(c.promise||'（未写）')+'｜卷变：'+(c.volume.change||'（未写）')+'→终局：'+(c.volume.endgame||'（未写）'),
    '【卷节点】'+(c.volume.checkpoints.join('；')||'（未设）'),
    '【章线】已结账：'+(chapters.map(n=>'第'+n+'章').join('、')||'（还没有）')+'；下一章该处理：'+(open(s).map(p=>nameOf(c,p.who)+'：'+p.text).join('；')||'（无挂着的期待）')].join('\n')
  }
  if(op==='threads'||op==='bonds'){if(!c)throw Error('先存故事合同');const m=await import('./assemble.js');const ev=l.events(book);return JSON.stringify(op==='threads'?m.threadsView(c,ev):m.bondsView(c,ev))}
  if(op==='world'||op==='cast'||op==='sparks'){
   if(!c)throw Error('先存故事合同')
   const ev=l.events(book)
   if(op==='world'){const {world}=await import('./assemble.js');return JSON.stringify(world(c,ev))}
   if(op==='cast'){const {cast}=await import('./assemble.js');return JSON.stringify(cast(c,ev))}
   const {sparks}=await import('./assemble.js');return JSON.stringify(sparks(c,ev))
  }
  throw Error('op 只能是 contract.get / contract.save / state / brief / scene / event.append / report / outline / threads / bonds / world / cast / sparks')
 }finally{l.close()}
}
