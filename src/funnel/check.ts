// 就绪灯：漏斗五阶段的汇总闸门（DESIGN §2.1 阶段⑤）。
// 阻塞问题 = 0 才亮灯；两半区唯一通道 = 就绪灯 + 作者开书确认。
// 三场戏推演（成功/失败/重复，代价会变）用引擎 sim 算，不用模型嘴判。
import type { Contract } from '../engine/story.js'
import { check as contractCheck } from '../engine/story.js'
import { event, state as fold } from '../engine/ledger.js'
import { settle } from '../engine/sim.js'
import { Library } from '../engine/store.js'
import type { GoldenCard } from './stress.js'
import { stress } from './stress.js'
import type { FiveDraft } from './five.js'
import { fiveCheck } from './five.js'
import { route } from './genre.js'

export type Blocker = { source: string; item: string; why: string; fix: string }
export type SceneTrial = { scene: '成功' | '失败' | '重复'; result: string; costChanged: boolean }
export type ReadyReport = {
  ready: boolean
  blockers: Blocker[]
  warnings: string[]
  scenes: SceneTrial[]
  teaching: string[]
}

const seed = (c: Contract, pay: number) =>
  [event({ chapter: 1, scene: 0, participants: [], pre: [], action: '推演开局资源', result: '', delta: c.rules.flatMap((r) => (r.pay ? [{ kind: 'res' as const, name: r.pay.name, n: r.pay.n + pay }] : [])), consequences: [], irreversible: false })]

const intentOf = (c: Contract) => ({
  actor: c.cast[0]?.id ?? 'a',
  kind: '夺' as const,
  rule: c.rules[0]?.id ?? 'r1',
  want: c.immediate || c.logline || '开局选择',
})

/** 三场戏推演：成功（付代价成立）/ 失败（不成立）/ 重复（原样连用，代价要变——第三次内必须出变化）。 */
export function threeScenes(c: Contract): { scenes: SceneTrial[]; problems: string[] } {
  const problems: string[] = []
  if (!c.cast.length) problems.push('合同里没有人物——三场戏推演不了')
  if (!c.rules.length) problems.push('合同里没有规则——没有规则就没有代价，推演只会说废话')
  if (problems.length) return { scenes: [], problems }
  const intent = intentOf(c)
  const present = [intent.actor, ...c.cast.map((p) => p.id)]
  const s2 = settle(c, fold([]), intent, present)
  const evs = seed(c, 1)
  const runs: ReturnType<typeof settle>[] = []
  for (let i = 0; i < 3; i++) {
    const r = settle(c, fold(evs), intent, present)
    runs.push(r)
    if (r.event) evs.push(r.event)
  }
  const s1 = runs[0]!
  const last = runs[2]!
  const costChanged = last.outcome !== s1.outcome || JSON.stringify(last.delta) !== JSON.stringify(s1.delta)
  const scenes: SceneTrial[] = [
    { scene: '成功', result: s1.outcome, costChanged: s1.delta.some((d) => d.kind === 'res') },
    { scene: '失败', result: s2.outcome, costChanged: false },
    { scene: '重复', result: last.outcome + '（连用第三次）', costChanged },
  ]
  if (s1.outcome === '不成立') problems.push('成功场推不出「付出代价后成立」——规则代价或开局资源不合理')
  if (s2.outcome !== '不成立') problems.push('失败场没有失败——失败路径不存在，选择就没有风险')
  if (!costChanged) problems.push('重复场代价没变——同一招可以原样再用（机制层重复 R4）；给规则加代价、失效条件或对手应手')
  return { scenes, problems }
}

/** 卖点诊断：一句话卖点 + 差异化空间（新选择）+ 脑洞移除测试的提问。 */
export function sellPointCheck(sellPoint?: string, choiceCount?: number): { ok: boolean; problems: string[]; teaching: string[] } {
  const problems: string[] = []
  const sp = (sellPoint ?? '').trim()
  if (!sp) problems.push('没有一句话卖点——书要先能被一句话说清')
  if ((choiceCount ?? 0) < 2) problems.push('机制卡的新选择不足两条——差异化空间没立起来')
  return {
    ok: problems.length === 0,
    problems,
    teaching: ['卖点诊断看两样：一句话说得清吗？拿掉核心脑洞，人物选择变吗（不变⇒脑洞还没进剧情）？'],
  }
}

/** 就绪灯汇总：合同 + 压力测试 + 五问 + 三场戏 + 卖点，阻塞=0 才亮。 */
export function readiness(input: {
  contract: Contract
  card?: GoldenCard
  five?: Partial<FiveDraft>
  sellPoint?: string
  book?: string
  root?: string
}): ReadyReport {
  const blockers: Blocker[] = []
  const warnings: string[] = []
  const teaching: string[] = []

  for (const b of contractCheck(input.contract).blockers) {
    blockers.push({ source: '合同', item: b, why: '合同硬缺口——没有它，任务包和账本都没有依据', fix: 'novel_story contract.save 补齐后重查' })
  }

  if (!input.card) {
    blockers.push({ source: '金手指卡', item: '压力测试未做', why: '当前剧情必需却未知的项没人查过', fix: '先做金手指卡（12 维），再跑 novel_stress' })
  } else {
    const s = stress(input.card)
    for (const it of s.items) {
      if (it.verdict === 'block') blockers.push({ source: '压力测试', item: it.q, why: it.note, fix: it.good })
      else if (it.verdict === 'warn') warnings.push(`${it.q}：${it.note}`)
    }
    teaching.push(...s.items.slice(0, 2).map((i) => i.why))
  }

  if (!input.five) {
    blockers.push({ source: '五问', item: '五问底稿未做', why: '五问是漏斗最后的闸门', fix: 'novel_open op=five 逐问答完（故意不决定的写进留白）' })
  } else {
    const f = fiveCheck(input.five)
    for (const b of f.blockers) blockers.push({ source: '五问', item: b, why: '闸门未过', fix: '按「为什么问+好答案」补齐该项' })
  }

  const { scenes, problems } = threeScenes(input.contract)
  for (const p of problems) blockers.push({ source: '三场戏', item: p, why: '三场戏推演不过——开局选择没有风险或没有升级', fix: '调规则代价/失效条件后重推' })
  teaching.push(
    '三场戏在验什么：成功场验「代价是真的」（成立必须付出）；失败场验「选择有风险」（不成立也有后果）；重复场验「机制不白嫖」（原样连用三次，第三次必须出变化）。',
    `本次推演：${scenes.map((s) => s.scene + '→' + s.result).join('；')}`,
  )

  const sp = sellPointCheck(input.sellPoint, input.card?.dims.filter((d) => d.known.trim()).length)
  for (const p of sp.problems) blockers.push({ source: '卖点', item: p, why: '包装层未过', fix: '补一句话卖点或深化机制新选择' })
  teaching.push(...sp.teaching)

  if (input.root && input.book) {
    const lib = new Library(input.root)
    try {
      const n = ['fact', 'plan', 'candidate'].reduce((acc, k) => acc + lib.list(input.book!, k).length, 0)
      if (n > 1) warnings.push(`本书已绑定 ${n} 张机制卡——「一张卡，不许写第二张」：留一张能打的，其余是设定陷阱`)
    } finally {
      lib.close()
    }
  }

  const r = route(input.card?.genre)
  warnings.push(`题材路由（${r.genre}）审查重点盯：${r.decay.join('、')}；期待主轴：${r.axis}`)
  return { ready: blockers.length === 0, blockers, warnings, scenes, teaching }
}
