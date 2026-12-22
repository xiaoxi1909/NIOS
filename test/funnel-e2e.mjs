/**
 * D2a · 开书前漏斗验收（funnel-e2e）
 *
 * 两部分：
 *   1. 单元：机制卡生产力 / 压力测试六问 / 五问底稿 / 三场戏推演；
 *   2. 端到端：「模糊脑洞 → 就绪灯」——经真实工具链
 *      novel_asset register → novel_stress → novel_story contract.save → novel_open five → novel_check → ready。
 * 反面用例：跳过金手指与五问就查灯，必须不亮且给出教学注。
 * 用法：node test/funnel-e2e.mjs（先 npm run build）
 */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import { execEnv, loadPlugin } from './helpers.mjs'

// ---------- 单元 ----------
const { productivity, vary, combine } = await import('../lib/funnel/mechanism.js')
const { stress, blankCard } = await import('../lib/funnel/stress.js')
const { fiveCheck } = await import('../lib/funnel/five.js')
const { threeScenes, sellPointCheck } = await import('../lib/funnel/check.js')

const goodCard = {
  name: '代笔的耳朵',
  rule: '代笔不得改字',
  exception: '当众念出时失效',
  choices: ['替死者兑现承诺', '借死人反将一军'],
  gain: '拿到死者的秘密',
  residue: '每个秘密都欠一条人命的债',
  sellPoint: '一个靠死人秘密活着的抄书吏',
  evidence: { source: '样本甲', text: '原文证据段' },
}
assert.equal(productivity(goodCard).ok, true)
assert.equal(productivity({ ...goodCard, residue: '' }).ok, false, '残余问题为空要拦')
assert.ok(vary(goodCard, '代笔可以改字但折寿').prompt.includes('新选择'))
assert.ok(combine(goodCard, { name: '纸行垄断' }).prompt.includes('碰撞') || combine(goodCard, { name: '纸行垄断' }).prompt.includes('组合'))

// 压力测试：必答项（代价/危机）缺失即阻塞；填齐六问全过
const blank = blankCard('代笔的耳朵', '默认', '第三章当众读信会害死人')
const s0 = stress(blank)
assert.ok(s0.blocks >= 2, '代价/危机必答项缺失必须阻塞，实际 ' + s0.blocks)
const filled = blankCard('代笔的耳朵', '默认', '第三章当众读信会害死人')
const put = (dim, known, blankText = '') => {
  const d = filled.dims.find((x) => x.dim === dim)
  d.known = known
  d.blank = blankText
}
put('能力', '记得每个来口述的人的口气')
put('代价', '改一字要替死者守一年秘密')
put('失效', '当着第三个人念出时失效')
put('克制', '裴掌柜控纸价能断他的纸')
put('知情', '裴掌柜知道他会改字')
put('危机', '第三章当众读信会害死人')
put('成长', '', '能力上限刻意不定')
const s1 = stress(filled)
assert.equal(s1.blocks, 0, JSON.stringify(s1.items.filter((i) => i.verdict === 'block'), null, 1))

// 五问：缺一即阻塞
assert.equal(fiveCheck({ must: 'a', choices: 'b', changed: 'c', hook: 'd' }).blockers.length, 1, '故意不决定也要答')
assert.equal(fiveCheck({ must: 'a', choices: 'b', changed: 'c', hook: 'd', deliberate: 'e' }).blockers.length, 0)

// 三场戏：成功/失败/重复，代价要变（用引擎 sim 算）
const contract = {
  format: 'novelos-contract-1', logline: '一个替人写遗书的抄书吏', promise: '每封遗书牵出旧事',
  immediate: '第三章当众读信', desire: '赎回书坊', flaw: '不对自己说真话',
  force: { name: '裴掌柜', goal: '收齐遗书', escalation: ['抬价', '断纸'] },
  rules: [
    { id: 'r1', name: '代笔不得改字', limit: '只能照写', cost: '守一年秘密', fail: '当众念出失效', pay: { name: '守秘', n: 1 } },
    { id: 'r2', name: '遗书必被读到', limit: '终会被读到', cost: '折一次机会', fail: '烧尽后失效', pay: { name: '机会', n: 1 } },
  ],
  cast: [
    { id: 'a', name: '沈砚', goal: '赎回书坊', means: '记得口气', limit: '不替活人说谎', misbelief: '写对字人就不会死', opposes: ['b'] },
    { id: 'b', name: '裴掌柜', goal: '收齐遗书', means: '控纸价', limit: '不敢烧字', misbelief: '档案比人可靠', opposes: ['a'] },
  ],
  volume: { change: '转向', checkpoints: ['第三章读信'], endgame: '赎回' }, unknowns: ['父亲为何卖书坊'], risks: ['对手动机单薄'], kill: ['连续三章无法产生两难选择就停'],
}
const tri = threeScenes(contract)
assert.equal(tri.problems.length, 0, tri.problems.join('；'))
assert.equal(tri.scenes.length, 3)
assert.equal(tri.scenes[0].result, '付出代价后成立', '成功场要付代价成立')
assert.equal(tri.scenes[1].result, '不成立', '失败场要真失败')
assert.equal(tri.scenes[2].costChanged, true, '重复场代价要变')
assert.equal(threeScenes({ ...contract, rules: [] }).problems.length > 0, true, '无规则推演要报缺')
assert.equal(sellPointCheck('一句话卖点', 2).ok, true)
console.log('Funnel units OK: 生产力/六问/五问/三场戏')

// ---------- 端到端：模糊脑洞 → 就绪灯（走真实工具链） ----------
const plugin = await loadPlugin()
try {
  const tool = (name) => {
    const t = plugin.tools.find((x) => x.name === name)
    assert.ok(t, '缺工具 ' + name)
    return t
  }
  // ① 脑洞进实验室：登记机制卡（作者脑洞直接登记，不强制样本）
  const reg = JSON.parse(await tool('novel_asset').execute({
    op: 'register',
    data: JSON.stringify({ card: goodCard }),
  }, execEnv()))
  assert.ok(reg.id && reg.verdict.ok, JSON.stringify(reg))

  // ② 金手指压力测试
  const sr = JSON.parse(await tool('novel_stress').execute({ data: JSON.stringify(filled) }, execEnv()))
  assert.equal(sr.blocks, 0, JSON.stringify(sr.items.filter((i) => i.verdict === 'block')))

  // 建书 + ④ 合同起草
  const created = JSON.parse(await tool('novel_create').execute({ title: '遗书' }, execEnv()))
  process.env.NOVELOS_BOOK = created.book
  const saved = await tool('novel_story').execute({ op: 'contract.save', data: JSON.stringify(contract) }, execEnv())
  assert.ok(saved.includes('入库 rev 1'), saved)

  // ⑤ 五问底稿 → 就绪灯
  const fr = JSON.parse(await tool('novel_open').execute({
    op: 'five',
    data: JSON.stringify({
      must: '第三章他必须当众念出一封会害死人的遗书',
      choices: '念（害人）/瞒（毁约）/改字（担代价）',
      changed: '他第一次要替活人做证',
      hook: '父亲的名字为何在档案里',
      deliberate: '父亲卖书坊的真相故意不定',
    }),
  }, execEnv()))
  assert.equal(fr.blockers.length, 0, JSON.stringify(fr.blockers))

  const ready = JSON.parse(await tool('novel_check').execute({
    data: JSON.stringify({ card: filled, five: { must: 'x', choices: 'x', changed: 'x', hook: 'x', deliberate: 'x' }, sellPoint: '替死人说真话的抄书吏' }),
  }, execEnv()))
  assert.equal(ready.ready, true, JSON.stringify(ready.blockers, null, 1))
  assert.equal(ready.scenes.length, 3)

  // 反面用例：什么都不做就查灯——不亮，且每条阻塞带教学
  const created2 = JSON.parse(await tool('novel_create').execute({ title: '空书' }, execEnv()))
  process.env.NOVELOS_BOOK = created2.book
  await tool('novel_story').execute({ op: 'contract.save', data: JSON.stringify(contract) }, execEnv())
  const dark = JSON.parse(await tool('novel_check').execute({ data: '{}' }, execEnv()))
  assert.equal(dark.ready, false, '跳过金手指与五问必须不亮灯')
  assert.ok(dark.blockers.length >= 2 && dark.teaching.length > 0, JSON.stringify(dark.blockers))

  // D2b 开局线：六种开头十八停笔点 onboarding
  const { OPENINGS, listOpenings, walkthrough } = await import('../lib/funnel/openings.js')
  assert.equal(OPENINGS.length, 6, '六种开头')
  for (const d of OPENINGS) {
    assert.equal(d.stops.length, 3, d.name + ' 三个停笔点')
    for (const s of d.stops) {
      assert.ok(s.mechanism && s.order && s.question, d.name + ' 停笔点缺机制/信息顺序/读者问题标注')
    }
  }
  const sus = listOpenings('悬疑')
  assert.equal(sus.preference[0], '悬疑', '悬疑题材的结构倾向打头')
  assert.ok(sus.demos.length === 6 && sus.examples.length > 0)
  const demo = walkthrough('半张符')
  assert.ok(demo && demo.stops[0].mechanism.includes('承诺'), '走读带教学标注')
  assert.ok(demo.swap.includes('换'), '每个开头带「换一个条件」变量游戏入口')

  // 新手链（D2b 出口的工程代理）：onboarding 走读 → 五问 → 就绪灯 → 第一章任务到手
  const onb = JSON.parse(await tool('novel_open').execute({ op: 'onboarding', data: JSON.stringify({ genre: '默认' }) }, execEnv()))
  assert.equal(onb.demos.length, 6)
  const stops = JSON.parse(await tool('novel_open').execute({ op: 'stops', data: JSON.stringify({ name: onb.demos[0].name }) }, execEnv()))
  assert.equal(stops.stops.length, 3)
  const cmp = JSON.parse(await tool('novel_open').execute({ op: 'compare', data: JSON.stringify({ who: '沈砚', goal: '赎回书坊', action: '代写遗书', cost: '守秘', genre: '默认' }) }, execEnv()))
  assert.ok(cmp.candidates && cmp.demos.length === 6)
  const ready2 = JSON.parse(await tool('novel_check').execute({
    data: JSON.stringify({ card: filled, five: { must: 'x', choices: 'x', changed: 'x', hook: 'x', deliberate: 'x' }, sellPoint: '替死人说真话的抄书吏' }),
  }, execEnv()))
  assert.equal(ready2.ready, true)
  const brief1 = await tool('novel_story').execute({ op: 'brief', data: JSON.stringify({ chapter: 1, task: '第一章：他替一个死去的盐商写第一封信' }) }, execEnv())
  assert.ok(brief1.includes('第一章') && brief1.includes('盐商'), '第一章任务包到手：' + brief1.slice(0, 60))
  // ---------- D3 一章循环（走真实工具面）：草稿 → review → confirm → 下一章准备 ----------
  const created3 = JSON.parse(await tool('novel_create').execute({ title: '连载' }, execEnv()))
  process.env.NOVELOS_BOOK = created3.book
  await tool('novel_story').execute({ op: 'contract.save', data: JSON.stringify(contract) }, execEnv())

  // 草稿两态：正文是草稿，事实才进账
  const { randomUUID } = await import('node:crypto')
  const draftId = randomUUID()
  const dsave = JSON.parse(await tool('novel_draft').execute({ op: 'save', data: JSON.stringify({ id: draftId, rev: 0, title: '第一章 代笔', text: '沈砚照口述写完盐商的信，改了一个字。裴掌柜看见了。' }) }, execEnv()))
  assert.equal(dsave.id, draftId, '草稿已存')
  assert.equal(dsave.rev, 1)
  const dopen = JSON.parse(await tool('novel_draft').execute({ op: 'open', data: JSON.stringify({ id: draftId }) }, execEnv()))
  assert.ok(dopen.title.includes('第一章') && dopen.text.includes('沈砚'), '草稿可读回（正文两态：草稿在库，事实才进账）')

  // review：审待结账的候选事件（四件套/早揭示/开销/欠账）
  const e1 = { chapter: 1, scene: 1, participants: ['沈砚'], pre: [], action: '替盐商写完第一封信', result: '信写成了，裴掌柜记下他的字', delta: [{ kind: 'res', name: '守秘', n: 2 }, { kind: 'promise', id: 'p1', who: '沈砚', text: '查清父亲为何卖书坊', heat: 3 }], consequences: ['裴掌柜盯上了他'], irreversible: false }
  const e2 = { chapter: 1, scene: 2, participants: ['沈砚', '裴掌柜'], pre: [], action: '试探裴掌柜', result: '问出书坊换过一次契', delta: [{ kind: 'push', id: 'p1', state: '部分兑现', heat: 3 }], consequences: ['裴掌柜起了疑心'], irreversible: false }
  const rv = JSON.parse(await tool('novel_validate').execute({ op: 'review', data: JSON.stringify({ chapter: 1, events: [e1, e2], declaredReveals: [] }) }, execEnv()))
  assert.deepEqual(rv.four.missing, [], '四件套齐应无缺项：' + JSON.stringify(rv.four))
  assert.ok(rv.debts && rv.suggestion, 'review 带欠账与建议')

  // 反面①：四件套缺项必须被点名
  const rvBad = JSON.parse(await tool('novel_validate').execute({ op: 'review', data: JSON.stringify({ chapter: 1, events: [{ chapter: 1, scene: 1, participants: [], pre: [], action: '发呆', result: '', delta: [], consequences: [], irreversible: false }] }) }, execEnv()))
  assert.ok(rvBad.four.missing.length >= 3, '缺后果/新问题/障碍解决都要点名：' + JSON.stringify(rvBad.four))

  // 反面②：早揭示撞未知清单必须警告
  const rvEarly = JSON.parse(await tool('novel_validate').execute({ op: 'review', data: JSON.stringify({ chapter: 1, events: [e1, e2], declaredReveals: ['父亲为何卖书坊'] }) }, execEnv()))
  assert.ok(rvEarly.earlyReveals.length > 0, '早揭示须点名')

  // confirm：作者点头后唯一入账口（章号闸门）
  const conf = JSON.parse(await tool('novel_confirm').execute({ data: JSON.stringify({ chapter: 1, events: [e1, e2] }) }, execEnv()))
  assert.ok(String(conf.message).includes('已确认入账'), JSON.stringify(conf))

  // 结账单 + 期待台账 + 下一章准备
  const rep = await tool('novel_story').execute({ op: 'report', data: JSON.stringify({ chapter: 2 }) }, execEnv())
  assert.ok(rep.includes('下一章必然要处理') && rep.includes('查清父亲为何卖书坊'), rep)
  const st = await tool('novel_story').execute({ op: 'state', data: '' }, execEnv())
  assert.ok(st.includes('查清父亲为何卖书坊'), st)
  const outline = await tool('novel_story').execute({ op: 'outline', data: '' }, execEnv())
  assert.ok(outline.includes('【全书底稿】') && outline.includes('【卷节点】') && outline.includes('【章线】'), 'outline 三层化视图')
  const brief2 = await tool('novel_story').execute({ op: 'brief', data: JSON.stringify({ chapter: 2, task: '第二章：顺着换契查下去' }) }, execEnv())
  assert.ok(brief2.includes('第二章') && brief2.includes('查清父亲为何卖书坊'), '下一章任务包带着该兑现的期待')

  // 第二章兑一条 → 荣誉室有记录
  const e3 = { chapter: 2, scene: 1, participants: ['沈砚'], pre: [], action: '查到换契的中人', result: '中人指认了卖坊的经手人', delta: [{ kind: 'close', id: 'p1', how: '查到经手人' }], consequences: ['新的对手浮出'], irreversible: false }
  await tool('novel_confirm').execute({ data: JSON.stringify({ chapter: 2, events: [e3] }) }, execEnv())
  const hon = JSON.parse(await tool('novel_book_facts').execute({ op: 'honors' }, execEnv()))
  assert.ok(hon.closed.length === 1 && hon.closed[0].id === 'p1', '荣誉室记下兑现：' + JSON.stringify(hon.closed))
  // ---------- D4 影响分析 + rev 候选队列 ----------
  // 正例：改 r1 的代价资源数量 → 用守秘结算的事件必须复核
  const imp1 = JSON.parse(await tool('novel_validate').execute({ op: 'impact', data: JSON.stringify({ rule: { id: 'r1', pay: { name: '守秘', n: 3 } } }) }, execEnv()))
  assert.ok(imp1.changes.some((c) => c.field === 'pay.n'), JSON.stringify(imp1.changes))
  assert.ok(imp1.hits.some((h) => h.level === '必' && h.chapter === 1), '守秘结算的事件必须复核：' + JSON.stringify(imp1.hits))
  assert.ok(imp1.chapters.includes(1) && imp1.note.includes('机械口径'))
  // 反例：改一条账本没引用的规则 → 放心改
  const imp2 = JSON.parse(await tool('novel_validate').execute({ op: 'impact', data: JSON.stringify({ rule: { id: 'r2', fail: '烧尽后彻底失效' } }) }, execEnv()))
  assert.equal(imp2.hits.length, 0, JSON.stringify(imp2.hits))
  assert.ok(imp2.suggestion.includes('放心改'))
  // 反面：不给 rule/contract 必须拒
  await assert.rejects(() => tool('novel_validate').execute({ op: 'impact', data: '{}' }, execEnv()), /rule|contract/)
  // rev 候选队列：再存一版 + 一条备用写法 → queue 列候选
  const saved2 = JSON.parse(await tool('novel_draft').execute({ op: 'save', data: JSON.stringify({ id: draftId, rev: 1, title: '第一章 代笔', text: '沈砚改了两个字，裴掌柜没说什么。' }) }, execEnv()))
  assert.equal(saved2.rev, 2)
  await tool('novel_draft').execute({ op: 'alternate', data: JSON.stringify({ id: draftId, rev: 2, title: '第一章 代笔', text: '另一版开头。', label: '冷开场' }) }, execEnv())
  const queue = JSON.parse(await tool('novel_draft').execute({ op: 'queue', data: JSON.stringify({ id: draftId }) }, execEnv()))
  assert.equal(queue.current.rev, 2)
  assert.ok(queue.items.some((i) => i.kind === 'alternate' && i.label === '冷开场'), JSON.stringify(queue.items))
  assert.ok(queue.items.some((i) => i.current), '当前版本有标记')
  // ---------- D6 四器官：世界观 / 人物生长轨迹 / 按章上下文装配 / 涌现火花 ----------
  const wld = JSON.parse(await tool('novel_story').execute({ op: 'world', data: '' }, execEnv()))
  assert.equal(wld.rules.length, 2, '世界观含两条规则')
  assert.ok(wld.rules[0].pay && typeof wld.resources === 'object' && wld.note.includes('活的运转'), JSON.stringify(wld).slice(0, 120))
  const castV = JSON.parse(await tool('novel_story').execute({ op: 'cast', data: '' }, execEnv()))
  assert.equal(castV.cast.length, 2)
  const shen = castV.cast.find((p) => p.id === 'a')
  assert.ok(shen.misbelief.length > 0 && shen.growth.some((g) => g.kind === 'promise') && shen.growth.some((g) => g.kind === 'close'), '生长轨迹=事件背书：' + JSON.stringify(shen.growth))
  const sp = JSON.parse(await tool('novel_story').execute({ op: 'sparks', data: '' }, execEnv()))
  assert.ok(sp.sparks.length >= 1 && sp.sparks.some((x) => x.kind === '压力未升级'), JSON.stringify(sp.sparks))
  assert.ok(sp.note.includes('给选择不给答案'))
  const ctxPack = JSON.parse(await tool('novel_context').execute({ op: 'chapter', chapter: '2' }, execEnv()))
  assert.equal(ctxPack.chapter, 2)
  assert.ok(ctxPack.constraints.ruleLimits.length === 2 && ctxPack.cast.length === 2 && ctxPack.note.includes('视野'), JSON.stringify(ctxPack).slice(0, 120))
  await assert.rejects(() => tool('novel_context').execute({ op: 'chapter' }, execEnv()), /第几章/)
  await assert.rejects(() => tool('novel_context').execute({ op: 'nope', topic: 'x' }, execEnv()), /chapter/)
  // ---------- D6 续：线账本（主线/支线）+ 卷纲七问 ----------
  // 合同带线设计 → threads 视图对照推进
  const contractWithThreads = { ...contract, threads: [{ id: 't1', kind: '主线', name: '赎回书坊', spine: '查清父亲为何卖书坊', hook: '父亲卖坊之谜' }] }
  process.env.NOVELOS_BOOK = created3.book // 回到「连载」书：p1 在它的账本里
  await tool('novel_story').execute({ op: 'contract.save', data: JSON.stringify(contractWithThreads) }, execEnv())
  const tv = JSON.parse(await tool('novel_story').execute({ op: 'threads', data: '' }, execEnv()))
  assert.equal(tv.threads.length, 1)
  assert.equal(tv.threads[0].design.kind, '主线')
  assert.ok(tv.threads[0].promises.some((p) => p.text.includes('父亲')), 'p1 按脊柱词归线：' + JSON.stringify(tv.threads[0]))
  assert.ok(['活跃', '冷却', '已收', '还没起针'].includes(tv.threads[0].status))
  // 卷纲七问：缺卷末变化必须拦
  const vBad = JSON.parse(await tool('novel_open').execute({ op: 'volume', data: JSON.stringify({ volume: '卷一', change: '', mainAdvance: '查到经手人', closeThreads: '收裴掌柜敌意线', openThreads: '', climax: '沈砚×裴掌柜押地契', hooks: '3 打脸/7 揭秘/12 升级', withhold: '父亲卖坊只给一半答案' }) }, execEnv()))
  assert.equal(vBad.ready, false)
  assert.ok(vBad.blockers.some((b) => b.item.includes('卷末变化')), JSON.stringify(vBad.blockers))
  const vGood = JSON.parse(await tool('novel_open').execute({ op: 'volume', data: JSON.stringify({ volume: '卷一', change: '沈砚从替人写信变成自己查案', mainAdvance: '查到卖坊经手人', closeThreads: '收『裴掌柜的敌意』线——当面摊牌一次', openThreads: '开『父亲的手稿』暗线', climax: '沈砚×裴掌柜：押上书坊地契 vs 押上档案', hooks: '3 打脸/7 揭秘/12 升级', withhold: '父亲为何卖坊只给一半答案' }) }, execEnv()))
  assert.equal(vGood.ready, true, JSON.stringify(vGood.blockers))
  assert.ok(vGood.teaching.length === 7, '七问带教学')
  // ---------- D7：行动四问（设计原语投影）+ 章末钩子自检 ----------
  const actBad = JSON.parse(await tool('novel_open').execute({ op: 'action', data: JSON.stringify({ want: '拿到钥匙', options: '', choice: '抢', cost: '', change: '' }) }, execEnv()))
  assert.equal(actBad.ready, false)
  assert.ok(actBad.blockers.some((b) => b.item.includes('两条路')) && actBad.blockers.some((b) => b.item.includes('局面变了')) && actBad.antiPatterns.length === 4, JSON.stringify(actBad.blockers))
  const actGood = JSON.parse(await tool('novel_open').execute({ op: 'action', data: JSON.stringify({ want: '天黑前拿到钥匙', options: '按常规交差 / 借残符冒险', choice: '选残符，代价是被守门人盯上', change: '裴掌柜记住他的字' }) }, execEnv()))
  assert.equal(actGood.ready, true, JSON.stringify(actGood.blockers))
  assert.ok(actGood.teaching.length === 4)
  const hookBad = JSON.parse(await tool('novel_open').execute({ op: 'hook', data: JSON.stringify({ beat: '他推开了门', hookType: '悬念', breakAt: '场戏中间', nextPayoff: '' }) }, execEnv()))
  assert.equal(hookBad.ready, false)
  assert.ok(hookBad.blockers.some((b) => b.fix.includes('回应前')) && hookBad.blockers.some((b) => b.why.includes('欠条')), JSON.stringify(hookBad.blockers))
  const hookGood = JSON.parse(await tool('novel_open').execute({ op: 'hook', data: JSON.stringify({ beat: '一把钥匙从门缝里推了出来', hookType: '悬念', breakAt: '回应前', nextPayoff: '下一章给钥匙是谁推的一半答案' }) }, execEnv()))
  assert.equal(hookGood.ready, true, JSON.stringify(hookGood.blockers))
  // ---------- D7 收口：关系九步 + 配角四档 + 关系账本视图 ----------
  const bondBad = JSON.parse(await tool('novel_open').execute({ op: 'bond', data: JSON.stringify({ from: '沈砚', to: '沈砚', step: '撒糖', basis: '', push: '' }) }, execEnv()))
  assert.equal(bondBad.ready, false)
  assert.ok(bondBad.blockers.some((b) => b.item.includes('同一个')) && bondBad.teaching.length === 4, JSON.stringify(bondBad.blockers))
  const bondGood = JSON.parse(await tool('novel_open').execute({ op: 'bond', data: JSON.stringify({ from: '沈砚', to: '裴掌柜', step: '提出请求', basis: '第二章沈砚试探换契之事', push: '推到作出承诺：裴掌柜答应替他查档' }) }, execEnv()))
  assert.equal(bondGood.ready, true, JSON.stringify(bondGood.blockers))
  const roleBad = JSON.parse(await tool('novel_open').execute({ op: 'role', data: JSON.stringify({ name: '老许', level: '打酱油', job: '', knows: '' }) }, execEnv()))
  assert.equal(roleBad.ready, false)
  assert.ok(roleBad.blockers.some((b) => b.why.includes('工具人')), JSON.stringify(roleBad.blockers))
  const roleGood = JSON.parse(await tool('novel_open').execute({ op: 'role', data: JSON.stringify({ name: '老许', level: '关键证人', job: '每晚替亡女抄一卷经', knows: '亲见粮仓封条被换过', guess: '疑心县令涉案' }) }, execEnv()))
  assert.equal(roleGood.ready, true, JSON.stringify(roleGood.blockers))
  // 关系账本视图（读装配）：「连载」书 e2 有沈砚×裴掌柜同场
  const bv = JSON.parse(await tool('novel_story').execute({ op: 'bonds', data: '' }, execEnv()))
  assert.ok(bv.pairs.length >= 1 && bv.pairs[0].scenes >= 1 && bv.pairs[0].question.includes('九步'), JSON.stringify(bv.pairs))
  assert.ok(bv.note.includes('撒糖'))
  console.log('Funnel e2e OK: 全链（漏斗/开局线/一章循环/影响分析/四器官/线账本/卷纲/行动/钩子/关系九步/配角四档，含反面用例）')
} finally {
  plugin.dispose()
}
