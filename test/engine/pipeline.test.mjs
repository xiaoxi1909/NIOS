import assert from 'node:assert/strict'
import {blank,person,rule} from './story.js'
import {event,state} from './ledger.js'
import {brief,nextFor,confirm,report} from './pipeline.js'
const thin={...blank(),rules:[rule({id:'r1',name:'唯一规则',limit:'',cost:'',fail:''})]}
// 合同没写完就先说清楚缺什么，而不是照样发任务
const b0=brief(thin,state([]),1,'写第一章')
assert.ok(b0.blocked.length>0,'残缺合同必须暴露')
assert.ok(b0.why.includes('账本里没有挂着的承诺'))
const c={...blank(),logline:'抄书吏',promise:'每封遗书牵出旧事',immediate:'第三章当众读信',desire:'赎回书坊',flaw:'不对自己说真话',force:{name:'纸行',goal:'收齐遗书',escalation:['抬价','断纸']},rules:[rule({id:'r1',name:'代笔不得改字',limit:'只能照写',cost:'守一年秘密',fail:'当众念出失效',pay:{name:'守秘',n:1}}),rule({id:'r2',name:'遗书必被读到',limit:'终会被读到',cost:'折一次机会',fail:'烧尽后失效',pay:{name:'机会',n:1}})],cast:[person({id:'a',name:'沈砚',goal:'赎回书坊',means:'记得口气',limit:'不替活人说谎',misbelief:'写对字人就不会死',opposes:['b']}),person({id:'b',name:'裴掌柜',goal:'收齐遗书',means:'控纸价',limit:'不敢烧字',misbelief:'档案比人可靠',opposes:['a']})],volume:{change:'从替死人说话到替活人做证',checkpoints:['第三章读信'],endgame:'赎回书坊'},unknowns:['父亲为何卖书坊'],risks:['对手单薄'],kill:['三章无两难就停']}
const s0=state([])
const b1=brief(c,s0,1,'第一章：他替死人写第一封信')
assert.equal(b1.promise,c.promise,'本章必须带上长期承诺')
assert.equal(b1.payoff,c.immediate,'前三章要带即时回报')
assert.ok(b1.forbidden.some(f=>f.includes('失效条件')),'禁用清单要来自规则，不是临时想')
let evs=confirm([],1,[event({chapter:1,scene:1,participants:['a','b'],pre:[],action:'沈砚替王家代写遗书',result:'照写',delta:[{kind:'res',name:'守秘',n:2},{kind:'promise',id:'p1',who:'a',text:'三日内交出王家那份副本'}],consequences:['裴掌柜开始盯着他'],irreversible:false})])
assert.equal(evs.length,1)
// 下一章：任务必须处理上一章留下的事
const s1=state(evs)
const b2=brief(c,s1,2,'第二章：副本不见了')
assert.ok(b2.mustHandle.some(m=>m.includes('副本')),'上一章留下的承诺必须进下一章')
assert.ok(b2.why.includes('必须有人处理'))
assert.equal(nextFor(s1).length,1)
// 章号对不上就不许写账本（防止把候选当既成事实）
assert.throws(()=>confirm(evs,2,[event({chapter:1,scene:1,participants:[],pre:[],action:'x',result:'',delta:[]})]),/章不一致/)
assert.throws(()=>confirm(evs,2,[]),/没有要确认的事件/)
// 报告要能一句话说清现在到哪了
const rep=report(c,evs,2)
assert.ok(rep.includes('下一章必然要处理')&&rep.includes('副本'))
console.log('Pipeline OK: 任务包带承诺、带禁用、带上一章欠账')

// 期待债务：分量由作者手填，程序只负责排序、提醒和兑现
import {heat} from './ledger.js'
assert.equal(heat(9),5,'分量上限是 5，不让人手滑填 99');assert.equal(heat(0),1);assert.equal(heat(undefined),3)
const mk=(delta,chapter)=>event({chapter,scene:1,participants:['a'],pre:[],action:'第'+chapter+'章发生的事',result:'',delta,consequences:[],irreversible:false})
let ex=[]
ex=confirm(ex,1,[mk([{kind:'promise',id:'e1',who:'a',text:'三年后的宗门大比',heat:5},{kind:'promise',id:'e2',who:'a',text:'戒指的来历',heat:2}],1)])
const b4=brief(c,state(ex),4,'第四章')
assert.equal(b4.due[0].text,'三年后的宗门大比','分量最高的排第一')
assert.equal(b4.stale.length,2,'第 4 章时两条都过了三章没动')
assert.ok(b4.why.includes('分量最重'))
// 推一把：状态从「建立」变「强化」，最近动过的章更新，就不再算陈旧
ex=confirm(ex,3,[mk([{kind:'push',id:'e1',state:'强化'}],3)])
const s3=state(ex)
assert.equal(s3.promises.find(p=>p.id==='e1').state,'强化')
assert.equal(s3.promises.find(p=>p.id==='e1').last,3)
const b5=brief(c,s3,5,'第五章')
assert.deepEqual(b5.stale.map(p=>p.id),['e2'],'只有真的没动的才提醒')
// 兑现后从「该兑现」和「陈旧」里消失
ex=confirm(ex,4,[mk([{kind:'close',id:'e2',how:'在雨夜说出戒指是谁的'}],4)])
const s4=state(ex)
assert.equal(s4.promises.find(p=>p.id==='e2').state,'已兑现')
assert.equal(brief(c,s4,6,'第六章').due.length,1)
assert.deepEqual(brief(c,s4,6,'第六章').stale.map(p=>p.id),['e1'],'第 6 章时宗门大比（第 3 章动过）已过三章，要提醒；兑现过的戒指不再提醒')
assert.ok(report(c,ex,6).includes('没动静的欠账'))
console.log('Expectation debt OK: 分量手填 / 排序 / 三章没动就点名 / 兑现后退出')
