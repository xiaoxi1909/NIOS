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
  console.log('Funnel e2e OK: 模糊脑洞 → 就绪灯 + 开局线 onboarding → 第一章任务（含反面用例）')
} finally {
  plugin.dispose()
}
