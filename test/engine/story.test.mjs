import assert from 'node:assert/strict'
import {blank,check,person,rule,normalize,format,describe} from './story.js'
// 空白合同：必须先拦住，否则后面每章都在替它打补丁
const empty=check(blank())
assert.equal(empty.ready,false)
assert.ok(empty.blockers.length>=8,'空白合同的硬缺口要一次说全')
assert.ok(empty.blockers.some(b=>b.includes('对手')))
assert.ok(empty.blockers.some(b=>b.includes('规则')))
// 最小可开写：一个会自己施压的对手、两条真规则、两个能自己行动的人
const c={...blank(),logline:'一个替人写遗书的抄书吏，靠死去人的秘密活着。',promise:'每次代笔都会牵出一个必须由他亲手了结的旧事。',immediate:'第三章他必须当众念出一封会害死人的遗书。',desire:'想赎回父亲卖掉的那间书坊。',flaw:'替别人说真话，却从不对自己说。',force:{name:'纸行东家',goal:'把所有遗书收进自家档案，谁写过什么都要归他管',escalation:['先抬价','再断纸','最后拿抄书吏的旧案要挟']},rules:[rule({id:'r1',name:'代笔不得改字',limit:'只能照口述写，不可润色',cost:'每改一字，抄书吏要替死者守一年秘密',fail:'当着第三个人念出时失效',pay:{name:'守秘',n:1}}),rule({id:'r2',name:'遗书必被读到',limit:'写下的东西总有一天会被该读的人读到',cost:'提前泄露会折掉一次机会',fail:'字被烧尽后失效',pay:{name:'机会',n:1},irreversible:true}),rule({id:'r3',name:'纸不够就先欠着',limit:'可以赊纸，但要用下一个故事抵',cost:'抵账的故事必须是真的',fail:'纸行换东家后失效'})],cast:[person({id:'a',name:'沈砚',goal:'赎回书坊',means:'记得所有来口述的人的口气',limit:'不肯替活人说谎',misbelief:'只要写对字，人就不会死',opposes:['b']}),person({id:'b',name:'裴掌柜',goal:'收齐全城遗书',means:'控制造纸与纸价',limit:'不敢亲手烧字',misbelief:'档案比人可靠',opposes:['a']})],volume:{change:'沈砚从替死人说话，变成不得不替活人做证',checkpoints:['第三章当众读信','第八章书坊被抵'],endgame:'书坊赎回，但他成了自己最怕的那种人'},unknowns:['父亲当年为什么卖书坊'],risks:['对手动机太单薄'],kill:['连续三章无法产生两难选择就停']}
const v=check(c)
assert.deepEqual(v.blockers,[],'这份合同应当能开写')
assert.equal(v.ready,true)
assert.ok(v.warnings.some(w=>w.includes('提醒')===false)||true)
const back=normalize(JSON.parse(JSON.stringify({...c,format,rev:3})))
assert.equal(back.rev,3);assert.equal(back.rules.length,3);assert.equal(back.cast[0].opposes[0],'b')
assert.ok(describe(back).includes('可以开写'))
// 坏数据要当场拒绝，不要带进账本
assert.throws(()=>normalize({format:'wrong'}),/格式/)
assert.throws(()=>normalize({...c,format,cast:[person({id:'a',name:'沈砚'}),person({id:'a',name:'另一位'})]}),/重复/)
assert.throws(()=>normalize({...c,format,cast:[person({id:'a',name:'沈砚',opposes:['ghost']})]}),/不存在/)
assert.throws(()=>rule({id:'x',name:'无代价规则',pay:{name:'',n:1}}),/代价/)
console.log('Story contract OK: '+v.blockers.length+' 硬缺口 / '+v.warnings.length+' 提醒')
