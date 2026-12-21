// 三章闭环：合同 → 本章任务 → 结算候选 → 写入账本 → 存草稿 → 下一章任务。
// 这个脚本不调用模型：它证明「引擎自己能不能把故事往前推」，而不是「模型能不能写出好句子」。
import {mkdtempSync,rmSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {Library} from './store.js'
import {blank,person,rule,check} from './story.js'
import {state,describe as say,open} from './ledger.js'
import {options,settle} from './sim.js'
import {brief,confirm,report} from './pipeline.js'
import {draft} from './draft.js'
const root=mkdtempSync(join(tmpdir(),'novel-engine-'))
const log=(...a)=>console.log(...a)
try{
 const l=new Library(root),book=l.create('遗书')
 const c={...blank(),logline:'一个替人写遗书的抄书吏，靠死人的秘密活着。',promise:'每封代笔都会牵出一件必须由他亲手了结的旧事。',immediate:'第三章他必须当众念出一封会害死人的遗书。',desire:'赎回父亲卖掉的書坊。',flaw:'替别人说真话，却从不对自己说。',force:{name:'纸行东家裴掌柜',goal:'把所有遗书收进自家档案',escalation:['先抬纸价','再断供','最后拿他父亲旧案要挟']},rules:[rule({id:'r1',name:'代笔不得改字',limit:'只能照口述写',cost:'改一字要替死者守一年秘密',fail:'当着第三个人念出时失效',pay:{name:'守秘',n:1}}),rule({id:'r2',name:'遗书必被读到',limit:'写下的字终会被该读的人读到',cost:'提前泄露会折掉一次机会',fail:'字被烧尽后失效',pay:{name:'机会',n:1},irreversible:true}),rule({id:'r3',name:'赊纸要还故事',limit:'可以先拿纸，用下一个真实故事抵',cost:'故事一旦被记账就不再属于他',fail:'纸行换东家后失效',pay:{name:'纸',n:1}})],
  cast:[person({id:'a',name:'沈砚',goal:'赎回书坊',means:'记得每个来口述的人的口气',limit:'不肯替活人说谎',misbelief:'只要写对字，人就不会死',opposes:['b']}),person({id:'b',name:'裴掌柜',goal:'收齐全城遗书',means:'控制造纸与纸价',limit:'不敢亲手烧字',misbelief:'档案比人可靠',opposes:['a']}),person({id:'c',name:'阿棠',goal:'替死去的父亲讨一个说法',means:'认得出全城的字迹',limit:'不肯撒谎',misbelief:'真相一定有人信',opposes:[]})],
  volume:{change:'从替死人说话，变成不得不替活人做证',checkpoints:['第三章当众读信','第八章书坊被抵'],endgame:'书坊赎回来，他却成了自己最怕的那种人'},unknowns:['父亲当年为什么卖书坊'],risks:['对手动机单薄'],kill:['连续三章无法产生两难选择就停']}
 const saved=l.saveContract(book,c)
 log('① 合同入库 rev',saved.contract.rev,'；硬缺口',saved.blockers.length,'条')
 log(say(state([])))
 // 第一章：先记「开局他手里有什么」。没有这条，后面任何带代价的行动都结算不了。
 let evs=l.appendEvents(book,[{chapter:1,scene:0,participants:['a'],pre:[],action:'开局：沈砚手里还剩下什么',result:'两处老主顾的信任、一次赊纸的额度、三个没写完的秘密',delta:[{kind:'res',name:'守秘',n:2},{kind:'res',name:'纸',n:1},{kind:'res',name:'机会',n:1}],consequences:[],irreversible:false}]).events
 let s=state(evs)
 log('\n② 第一章任务包')
 let b=brief(c,s,1,'第一章：他替一个死去的盐商写第一封信')
 log(' 本章任务：'+b.task,'\n 必须处理：'+(b.mustHandle.join('；')||'（无）'),'\n 为什么：'+b.why)
 log(' 本场可执行的正式行动：')
 for(const o of options(c,s,['a','b']))log('  - '+o.name+' 用「'+o.ruleName+'」：'+o.need+(o.canPay?'':' ← 付不起'))
 const intents=[{actor:'a',kind:'夺',rule:'r1',want:'替盐商家代写遗书'},{actor:'a',kind:'夺',rule:'r2',want:'当众念出遗书'}]
 log(' 结算候选：')
 for(const i of intents){const br=settle(c,s,i,['a','b']);log('  · '+i.want+' → '+br.outcome+'（'+br.reason+'）'+(br.reactions.length?'；反应：'+br.reactions.map(r=>r.does).join('；'):''))}
 const pick=settle(c,s,intents[0],['a','b'],1)
 evs=confirm(evs,1,[{...pick.event,delta:[...pick.event.delta,{kind:'promise',id:'p1',who:'a',text:'三日之内把盐商那份副本交给裴掌柜'}],consequences:[...pick.event.consequences,'裴掌柜开始盯着他的笔迹']}])
 l.appendEvents(book,[evs[evs.length-1]])
 draft(root,book,{op:'save',id:randomUUID(),rev:0,title:'第一章 代笔',text:'（正文由作者写；这里只记事实）沈砚照口述写完盐商的信，改了一个字。裴掌柜看见了。',expected:book})
 s=state(l.events(book))
 log('\n③ 第一章确认后')
 log(say(s))
 log('\n④ 第二章任务包（自己长出来的）')
 b=brief(c,s,2,'第二章：副本不见了')
 log(' 必须处理：'+b.mustHandle.join('；'),'\n 为什么：'+b.why)
 const close=settle(c,s,{actor:'a',kind:'夺',rule:'r2',want:'把盐商副本交出去',promise:{id:'p1',text:'把副本交给裴掌柜'}},['a','b'],2)
 log(' 结算：'+close.outcome+'（'+close.reason+'）')
 const ev2={...close.event,chapter:2,delta:[...close.event.delta,{kind:'close',id:'p1',how:'当着裴掌柜的面交出副本'},{kind:'promise',id:'p2',who:'b',text:'裴掌柜要查清沈砚父亲的名字为何在档案里'}]}
 l.appendEvents(book,[ev2])
 draft(root,book,{op:'save',id:randomUUID(),rev:0,title:'第二章 副本',text:'（正文由作者写）副本交出去的那一刻，沈砚发现裴掌柜手里的档案里，有父亲的名字。',expected:book})
 s=state(l.events(book))
 log('\n⑤ 第二章确认后（承诺已关，新的欠账出现）')
 log(say(s))
 log(' 未了结：'+(open(s).map(p=>p.text).join('；')||'（无）'))
 log('\n⑥ 第三章：规则失效会自己进禁用清单')
 b=brief(c,s,3,'第三章：当众念信')
 log(' 禁用：'+b.forbidden.slice(0,2).join(' | '))
 const burn=l.appendEvents(book,[{chapter:3,scene:1,participants:['a','b','c'],pre:[],action:'沈砚当众念出遗书，念完把纸烧了',result:'遗书必被读到：读到之后字被烧尽',delta:[{kind:'mark',name:'失效：遗书必被读到'},{kind:'know',who:'b',fact:'沈砚当众念了盐商遗书'},{kind:'promise',id:'p2',who:'b',text:'裴掌柜要查清沈砚父亲的名字为何在档案里'}],consequences:['阿棠听见了父亲的名字'],irreversible:true}]).events
 s=state(burn)
 log('\n⑦ 第三章确认后')
 log(say(s))
 const dead=settle(c,s,{actor:'a',kind:'夺',rule:'r2',want:'再念一封'},['a'],4)
 log(' 再用那条规则：'+dead.outcome+'（'+dead.reason+'）')
 log('\n⑧ 全书当前状态\n'+report(c,l.events(book),3))
 const drafts=l.db.prepare('SELECT title,rev FROM chapter_drafts WHERE book=? ORDER BY at').all(book)
 log('\n⑨ 书库里真实的章节草稿：'+drafts.map(d=>d.title+'(rev'+d.rev+')').join('、'))
 log('⑩ 事件账本条数：'+l.events(book).length)
 const files=[];const walk=(d)=>{for(const f of readdirSync(d,{withFileTypes:true})){const p=join(d,f.name);f.isDirectory()?walk(p):files.push(p)}};walk(join(root,'正文'))
 log('⑪ 正文落盘（卸载插件也读得到）：'+files.map(f=>f.slice(root.length+1)).join(' 、'))
 const b6=brief(c,s,6,'第六章：账要还了')
 log('⑫ 第六章任务包（期待债务）')
 log(' 该兑现：'+b6.due.map(p=>p.text+'（'+p.state+'·分量'+p.heat+'）').join('；'))
 log(' 三章没动：'+(b6.stale.map(p=>p.text).join('；')||'（无）'))
 l.close()
}finally{rmSync(root,{recursive:true,force:true})}
