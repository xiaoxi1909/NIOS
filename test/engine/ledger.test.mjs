import assert from 'node:assert/strict'
import {event,append,state,open,preCheck,describe} from './ledger.js'
const e1=event({chapter:1,scene:1,participants:['a'],pre:[],action:'沈砚代写第一封遗书',result:'照口述写完',delta:[{kind:'res',name:'守秘',n:2},{kind:'res',name:'机会',n:1},{kind:'promise',id:'p1',who:'b',text:'裴掌柜要看这批遗书'}],consequences:['纸行记下了笔迹'],irreversible:false})
let evs=append([],e1)
const s=state(evs)
assert.equal(s.resources['守秘'],2);assert.equal(open(s).length,1);assert.equal(s.count,1)
assert.equal(s.chapter,1)
// 同一条不许记两遍
assert.throws(()=>append(evs,e1),/已经在账本里/)
// 前提不成立就拒绝：账本不接受「本来不成立」的事
assert.throws(()=>append(evs,event({chapter:1,scene:2,participants:['a'],pre:[{kind:'res',name:'守秘',n:5}],action:'一次烧掉五年的秘密',result:'',delta:[]})),/资源不够/)
assert.throws(()=>append(evs,event({chapter:1,scene:2,participants:['a'],pre:[{kind:'mark',name:'没发生过的事'}],action:'凭不存在的前提行动',result:'',delta:[]})),/前提没发生/)
assert.throws(()=>append(evs,event({chapter:1,scene:2,participants:['b'],pre:[{kind:'know',who:'b',fact:'书坊的旧账'}],action:'裴掌柜提起旧账',result:'',delta:[]})),/信息不够/)
const v=preCheck(s,[{kind:'res',name:'守秘',n:2},{kind:'know',who:'a',fact:'王家的名字'}])
assert.equal(v.ok,false);assert.equal(v.reasons.length,1,'只有他不知道那条要报错')
// 关承诺要有关着的，且关了就不再出现在「必须处理」里
const e2=event({chapter:2,scene:1,participants:['a','b'],pre:[],action:'沈砚把遗书交给裴掌柜',result:'承诺兑现',delta:[{kind:'close',id:'p1',how:'当众交出'}],consequences:['裴掌柜知道了他会改字']})
evs=append(evs,e2)
assert.equal(open(state(evs)).length,0)
assert.throws(()=>append(evs,event({chapter:2,scene:2,participants:[],pre:[],action:'再关一次',result:'',delta:[{kind:'close',id:'p1',how:'重复'}]})),/没有开着/)
// 关系是可累加的
const e3=event({chapter:2,scene:2,participants:['b','a'],pre:[],action:'裴掌柜扣下纸',result:'',delta:[{kind:'rel',a:'b',b:'a',n:-1}]})
assert.equal(state(append(evs,e3)).relations['b→a'],-1)
assert.ok(describe(state(evs)).includes('账本：2 件事'))
console.log('Ledger OK: 前提拒绝 + 承诺开关 + 关系累加')
