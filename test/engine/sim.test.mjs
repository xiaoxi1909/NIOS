import assert from 'node:assert/strict'
import {blank,person,rule} from './story.js'
import {state} from './ledger.js'
import {options,settle,scene,describe} from './sim.js'
const c={...blank(),logline:'抄书吏',promise:'每封遗书都牵出旧事',immediate:'第三章当众读信',desire:'赎回书坊',flaw:'不对自己说真话',force:{name:'纸行',goal:'收齐遗书',escalation:['抬价','断纸']},rules:[rule({id:'r1',name:'代笔不得改字',limit:'只能照写',cost:'守一年秘密',fail:'当众念出失效',pay:{name:'守秘',n:1}}),rule({id:'r2',name:'遗书必被读到',limit:'终会被读到',cost:'折一次机会',fail:'烧尽后失效',pay:{name:'机会',n:1},irreversible:true})],cast:[person({id:'a',name:'沈砚',goal:'赎回书坊',means:'记得别人的口气',limit:'不替活人说谎',misbelief:'写对字人就不会死',opposes:['b']}),person({id:'b',name:'裴掌柜',goal:'收齐遗书',means:'控纸价',limit:'不敢烧字',misbelief:'档案比人可靠',opposes:['a']}),person({id:'c',name:'阿棠',goal:'替父亲讨说法',means:'认得字迹',limit:'不肯撒谎',misbelief:'真相一定有人信',opposes:[]})]}
let evs=[]
const s0=state(evs)
// 开局：账本里没有资源，任何带代价的行动都结算不了——这就是「不能凭空开挂」
const broke=settle(c,s0,{actor:'a',kind:'夺',rule:'r1',want:'代写遗书'},['a','b'])
assert.equal(broke.outcome,'不成立');assert.ok(broke.reason.includes('付不起'))
// 资源到位后同一条意图就能成立，而且代价被真的扣掉
const paid=state([{id:'x',chapter:0,scene:0,participants:[],pre:[],action:'开局',result:'',delta:[{kind:'res',name:'守秘',n:2},{kind:'res',name:'机会',n:1}],consequences:[],irreversible:false}])
const ok=settle(c,paid,{actor:'a',kind:'夺',rule:'r1',want:'替王家代写遗书'},['a','b'])
assert.equal(ok.outcome,'付出代价后成立')
assert.equal(ok.delta.find(d=>d.kind==='res').n,-1)
assert.ok(ok.event,'成立的分支必须能直接变成账本事件')
assert.equal(ok.event.pre[0].name,'守秘')
// 对手会自动反应：不是模型临时编，而是合同里写好的「他反对谁」
assert.equal(ok.reactions.length,1);assert.equal(ok.reactions[0].actor,'b')
assert.ok(ok.reactions[0].does.includes('裴掌柜'))
assert.ok(ok.event.delta.some(d=>d.kind==='know'&&d.who==='b'),'反应要落到认知变化上')
// 不知道的事不能说；不在场的人拦不住
const lie=settle(c,paid,{actor:'a',kind:'说',rule:'r1',want:'说出书坊旧账',fact:'书坊旧账'},['a'])
assert.equal(lie.outcome,'不成立');assert.ok(lie.reason.includes('还不知道'))
const far=settle(c,paid,{actor:'a',kind:'阻',rule:'r1',want:'拦住裴掌柜',target:'b'},['a'])
assert.equal(far.outcome,'不成立');assert.ok(far.reason.includes('不在这一场'))
// 不可逆的规则要标出来：这类事件写错就没法回滚，必须先让人看见
const irr=settle(c,paid,{actor:'a',kind:'藏',rule:'r2',want:'当众读信'},['a','b'])
assert.equal(irr.event.irreversible,true)
// 规则失效后不许再用
const dead=state([{id:'y',chapter:1,scene:1,participants:[],pre:[],action:'念出',result:'',delta:[{kind:'mark',name:'失效：代笔不得改字'},{kind:'res',name:'守秘',n:3}],consequences:[],irreversible:false}])
const gone=settle(c,dead,{actor:'a',kind:'夺',rule:'r1',want:'再写一封'},['a'])
assert.equal(gone.outcome,'不成立');assert.ok(gone.reason.includes('已失效'))
// 一场戏：本场谁能做什么要先列出来，缺什么要写清楚
const list=options(c,paid,['a','b'])
assert.ok(list.length===4,'两个人各两条规则')
assert.ok(list.every(o=>o.need))
// 答应过的事这场没人了结，要指出来，不能装作没发生
const owed=state([{id:'z',chapter:1,scene:1,participants:[],pre:[],action:'答应',result:'',delta:[{kind:'promise',id:'p9',who:'a',text:'替阿棠查字迹'},{kind:'res',name:'守秘',n:1}],consequences:[],irreversible:false}])
const sc=scene(c,owed,{task:'本场让沈砚发现代价',present:['a','b'],intents:[{actor:'a',kind:'夺',rule:'r1',want:'替王家代写'}]})
assert.equal(sc.ok,1);assert.equal(sc.gaps.length,1,'他答应过的事这场没人了结，要当面指出来')
const kept=scene(c,owed,{task:'',present:['a'],intents:[{actor:'a',kind:'夺',rule:'r1',want:'替阿棠查字迹',promise:{id:'p9',text:'替阿棠查字迹'}}]})
assert.equal(kept.gaps.length,0,'把承诺真的记进候选，缺口才消失')
const sc2=scene(c,owed,{task:'',present:['a'],intents:[]})
assert.equal(sc2.ok,0);assert.ok(describe(settle(c,paid,{actor:'a',kind:'夺',rule:'r1',want:'代写'},['a','b'])).includes('账本'))
console.log('Scene settlement OK: 代价/认知/反应/失效/缺口 都由程序算')
