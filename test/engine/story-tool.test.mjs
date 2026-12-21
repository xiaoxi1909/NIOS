import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Library} from './store.js'
import {storyTool} from './story-tool.js'
import {blank,person,rule} from './story.js'
const root=mkdtempSync(join(tmpdir(),'novel-tool-'))
const c={...blank(),logline:'抄书吏',promise:'每封遗书牵出旧事',immediate:'第三章当众读信',desire:'赎回书坊',flaw:'不对自己说真话',force:{name:'纸行',goal:'收齐遗书',escalation:['抬价','断纸']},rules:[rule({id:'r1',name:'代笔不得改字',limit:'只能照写',cost:'守一年秘密',fail:'当众念出失效',pay:{name:'守秘',n:1}}),rule({id:'r2',name:'遗书必被读到',limit:'终会被读到',cost:'折一次机会',fail:'烧尽后失效',pay:{name:'机会',n:1}})],cast:[person({id:'a',name:'沈砚',goal:'赎回书坊',means:'记得口气',limit:'不替活人说谎',misbelief:'写对字人就不会死',opposes:['b']}),person({id:'b',name:'裴掌柜',goal:'收齐遗书',means:'控纸价',limit:'不敢烧字',misbelief:'档案比人可靠',opposes:['a']})],volume:{change:'转向',checkpoints:['第三章读信'],endgame:'赎回'},unknowns:['父亲为何卖书坊'],risks:['对手单薄'],kill:['三章无两难就停']}
try{
 const l=new Library(root),book=l.create('遗书');l.close()
 // 没有合同就说清楚，不假装能开写
 assert.ok((await storyTool(root,book,'contract.get','')).includes('还没有故事合同'))
 const saved=await storyTool(root,book,'contract.save',JSON.stringify(c))
 assert.ok(saved.includes('入库 rev 1'),saved)
 // 账本空的时候，任务包要坦白「没有欠账」
 const b1=await storyTool(root,book,'brief',JSON.stringify({chapter:1,task:'第一章'}))
 assert.ok(b1.includes('必须处理')&&b1.includes('没有挂着'))
 // 先看本场谁能做什么，再结算
 const list=await storyTool(root,book,'scene',JSON.stringify({present:['a','b']}))
 assert.ok(list.includes('付不起'),'账本没资源时必须写付不起')
 const seed={chapter:1,scene:0,participants:['a'],pre:[],action:'开局',result:'',delta:[{kind:'res',name:'守秘',n:1},{kind:'promise',id:'p1',who:'a',text:'三日内交出副本'}],consequences:[],irreversible:false}
 assert.ok((await storyTool(root,book,'event.append',JSON.stringify([seed]))).includes('已记入账本'))
 const sim=await storyTool(root,book,'scene',JSON.stringify({present:['a','b'],intents:[{actor:'a',kind:'夺',rule:'r1',want:'代写遗书'}]}))
 assert.ok(sim.includes('可写入账本'),sim)
 assert.ok(sim.includes('已经 从账本扣除'.replace(' ','')),sim)
 assert.ok(sim.includes('裴掌柜'),'对手反应要出现在候选里')
 const b2=await storyTool(root,book,'brief',JSON.stringify({chapter:2,task:'第二章'}))
 assert.ok(b2.includes('沈砚：三日内交出副本'),'上一章的承诺必须进下一章任务包')
 // 前提不成立的事件被拒绝，且错误信息是人话
 await assert.rejects(()=>storyTool(root,book,'event.append',JSON.stringify([{chapter:2,scene:1,participants:[],pre:[{kind:'res',name:'守秘',n:9}],action:'凭空',result:'',delta:[]}])),/资源不够/)
 assert.ok((await storyTool(root,book,'report',JSON.stringify({chapter:2}))).includes('下一章必然要处理'))
 await assert.rejects(()=>storyTool(root,book,'nope',''),/op 只能是/)
}finally{rmSync(root,{recursive:true,force:true})}
console.log('Story tool OK: 合同/任务包/结算/账本/报告 都能从工具走通')
