// 四个装配器官（D6）：世界观 / 人物生长轨迹 / 按章上下文装配 / 涌现火花。
// 全部是读装配（合同+账本 → 视图），不写入、不造新真值——世界观是账本的活状态，生长是事件背书的轨迹，
// 上下文是按章主动装配，涌现是状态推出的下一撞（给选择不给答案）。
import type { Contract, Thread } from './story.js'
import type { Event } from './ledger.js'
import { state as fold, open } from './ledger.js'

/** 世界观装配：规则边界 + 资源现状 + 标记 + 人物认知 + 刻意留白。 */
export function world(c: Contract, events: Event[]) {
  const s = fold(events)
  return {
    rules: c.rules.map((r) => ({ id: r.id, name: r.name, limit: r.limit, cost: r.cost, fail: r.fail, pay: r.pay ?? null, irreversible: !!r.irreversible })),
    force: c.force,
    resources: s.resources,
    marks: s.marks,
    knowledge: s.knowledge,
    unknowns: c.unknowns,
    kill: c.kill,
    note: '世界观=活的运转状态（规则有代价与失效，资源有存量，人物有认知边界）；unknowns/kill 是刻意留白与底牌，不是待补全的设定表。',
  }
}

export type GrowthTick = { chapter: number; kind: 'rel' | 'know' | 'promise' | 'close'; detail: string }
export type PersonView = {
  id: string; name: string; goal: string; means: string; limit: string; misbelief: string; opposes: string[]
  rel: Record<string, number>; knows: string[]; growth: GrowthTick[]
}

/** 人物生长轨迹：误区（弧线种子）+ 关系/认知/承诺的时间线——每一步都有事件背书。 */
export function cast(c: Contract, events: Event[]) {
  const s = fold(events)
  const views: PersonView[] = c.cast.map((p) => {
    const growth: GrowthTick[] = []
    const mine = (who: string | undefined) => who === p.id || who === p.name
    for (const e of events) {
      for (const d of e.delta || []) {
        if (d.kind === 'rel' && (mine(d.a) || mine(d.b))) growth.push({ chapter: e.chapter, kind: 'rel', detail: `${d.a}↔${d.b} ${d.n > 0 ? '+' : ''}${d.n}（事件：${e.action}）` })
        if (d.kind === 'know' && mine(d.who)) growth.push({ chapter: e.chapter, kind: 'know', detail: `得知「${d.fact}」（事件：${e.action}）` })
        if (d.kind === 'promise' && mine(d.who)) growth.push({ chapter: e.chapter, kind: 'promise', detail: `开始惦记「${d.text}」（分量 ${d.heat ?? 3}）` })
        if (d.kind === 'close') {
          const ev = s.promises.find((q) => q.id === d.id)
          if (mine(ev?.who)) growth.push({ chapter: e.chapter, kind: 'close', detail: `兑现「${ev!.text}」（${d.how}）` })
        }
      }
    }
    return {
      id: p.id, name: p.name, goal: p.goal, means: p.means, limit: p.limit, misbelief: p.misbelief, opposes: p.opposes,
      rel: Object.fromEntries(Object.entries(s.relations).filter(([k]) => k.includes(p.id)).map(([k, v]) => [k, v])),
      knows: s.knowledge[p.id] ?? [],
      growth,
    }
  })
  return {
    cast: views,
    note: '生长=轨迹不是标签：misbelief 是弧线种子（被事件挑战才叫生长）；growth 里每一步都挂着事件——没挂账的「成长」是人设崩的起点。',
  }
}

/** 按章上下文装配：写第 N 章时该看见什么——主动装配，不是全库检索。 */
export function chapterContext(c: Contract, events: Event[], facts: { body?: unknown }[], chapter: number) {
  if (!Number.isSafeInteger(chapter) || chapter < 1) throw Error('要装配第几章')
  const s = fold(events)
  const live = open(s)
  const due = [...live].sort((a, b) => b.heat - a.heat).slice(0, 5)
  return {
    chapter,
    constraints: {
      forbidden: c.rules.filter((r) => r.fail).map((r) => r.name + ' 的失效条件：' + r.fail).concat(c.unknowns.map((u) => '刻意留白：' + u)),
      ruleLimits: c.rules.map((r) => r.name + '：' + r.limit + '（代价 ' + r.cost + '）'),
    },
    cast: c.cast.map((p) => ({ id: p.id, name: p.name, goal: p.goal, limit: p.limit, misbelief: p.misbelief, knows: s.knowledge[p.id] ?? [] })),
    due,
    recentFacts: facts.slice(0, 10).map((f) => String(f.body ?? '')),
    note: '装配包是「这一章的视野」：约束（不能违反）+ 在场人物此刻所知（knows 不含传闻与猜测）+ 该兑现的期待 + 最近事实。查不到≠不存在——深度检索另走 novel_context。',
  }
}

export type Spark = { kind: string; tension: string; evidence: string; question: string }

export type PairView = {
  a: string; b: string
  relAB: number; relBA: number
  scenes: number; lastScene: number | null
  shared: { chapter: number; action: string }[]
  question: string
}

/** 关系账本（读装配）：每对同场过的人物——同场史 + 双向关系值 + 共同经历；九步定位是作者的判断，这里给事实。 */
export function bondsView(c: Contract, events: Event[]) {
  const s = fold(events)
  const nameOf = (id: string) => c.cast.find((p) => p.id === id || p.name === id)?.name ?? id
  const seen = new Map<string, PairView>()
  const key = (a: string, b: string) => [a, b].sort().join('↔')
  for (const e of events) {
    const ps = [...new Set(e.participants ?? [])]
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const k = key(ps[i]!, ps[j]!)
        const v = seen.get(k) ?? { a: nameOf(ps[i]!), b: nameOf(ps[j]!), relAB: 0, relBA: 0, scenes: 0, lastScene: null, shared: [], question: '' }
        v.scenes++; v.lastScene = e.chapter
        v.shared.push({ chapter: e.chapter, action: e.action })
        seen.set(k, v)
      }
    }
  }
  for (const v of seen.values()) {
    const idA = c.cast.find((p) => p.name === v.a)?.id ?? v.a
    const idB = c.cast.find((p) => p.name === v.b)?.id ?? v.b
    v.relAB = s.relations[idA + '→' + idB] ?? s.relations[v.a + '→' + v.b] ?? 0
    v.relBA = s.relations[idB + '→' + idA] ?? s.relations[v.b + '→' + v.a] ?? 0
    v.question = `用九步定位：${v.a} 与 ${v.b} 现在到哪一步（往来/请求/承诺/履行/已做/收到/拒绝/解除/重新理解）？下一场往哪推？`
  }
  return {
    pairs: [...seen.values()],
    note: '关系事实清单（同场史/双向关系值/共同经历）；九步定位是作者的判断——步序从事件长出，跳步的升温是撒糖。没同场过的人物对不列（合同 opposes 未兑现的看 novel_story sparks）。',
  }
}

export type ThreadView = {
  design: Thread
  promises: { text: string; heat: number; open: boolean; born: number; last: number }[]
  lastTick: number | null
  status: '活跃' | '冷却' | '已收' | '还没起针'
}

/** 线账本：主线/支线/暗线/感情线的设计 vs 推进对照——断线=线的针脚掉了，这里看每条线的针脚。 */
export function threadsView(c: Contract, events: Event[]) {
  const s = fold(events)
  const match = (t: Thread, text: string) => !!text && (text.includes(t.name) || t.name.includes(text) || (!!t.spine && text.includes(t.spine)))
  const views: ThreadView[] = c.threads.map((t) => {
    const ps = s.promises.filter((p) => match(t, p.text))
    let lastTick: number | null = null
    for (const e of events) {
      for (const d of e.delta || []) {
        if ((d.kind === 'promise' && match(t, d.text)) || (d.kind === 'close' && ps.some((p) => p.id === d.id))) lastTick = e.chapter
        if (d.kind === 'push' && ps.some((p) => p.id === d.id)) lastTick = e.chapter
      }
    }
    const anyOpen = ps.some((p) => !p.closed)
    const status: ThreadView['status'] = !ps.length ? '还没起针' : anyOpen ? (s.promises.some((p) => !p.closed && match(t, p.text) && p.last < (events.length ? Math.max(...events.map((e) => e.chapter)) : 0) - 2) ? '冷却' : '活跃') : '已收'
    return { design: t, promises: ps.map((p) => ({ text: p.text, heat: p.heat, open: !p.closed, born: p.born, last: p.last })), lastTick, status }
  })
  const claimed = new Set(views.flatMap((v) => v.promises.map((p) => p.text)))
  const orphans = s.promises.filter((p) => !claimed.has(p.text)).map((p) => ({ text: p.text, who: p.who, heat: p.heat, open: !p.closed }))
  return {
    threads: views,
    orphans,
    note: '线的编织看这里：设计（合同 threads）vs 推进（账本承诺）。「冷却」=三章没动的线（该收该放要决定）；「还没起针」=设计了没开写；orphans 是没归线的期待。机械归线按名字/脊柱词匹配——归错了改承诺措辞或线名即可。',
  }
}


/** 涌现火花：从状态推「现在谁和谁必然撞上」——候选清单，作者挑，不自动写剧情。 */
export function sparks(c: Contract, events: Event[]) {
  const s = fold(events)
  const out: Spark[] = []
  // ① 未清算的对立：opposes 声明过、但账本里两者从未同场
  for (const p of c.cast) {
    for (const o of p.opposes) {
      const other = c.cast.find((q) => q.id === o || q.name === o)
      if (!other || other.id === p.id) continue
      const together = events.some((e) => e.participants.includes(p.id) && e.participants.includes(other.id))
      if (!together) out.push({ kind: '对立未清算', tension: `${p.name} × ${other.name}`, evidence: `合同 opposes 声明，但账本里两人还没同场过（${p.goal} vs ${other.goal}）`, question: `什么事会逼他们第一次同场？各自的「不愿承担的代价」是谁先扛不住？` })
    }
  }
  // ② 资源见底：任何资源降到 0 或负
  for (const [name, n] of Object.entries(s.resources)) {
    if (n <= 0) out.push({ kind: '资源见底', tension: `「${name}」只剩 ${n}`, evidence: '账本资源存量', question: `谁最需要这点${name}？他会拿什么来换——还是抢？` })
  }
  // ③ 到期与腐化的承诺：stale（三章没动）最重的先推
  for (const p of s.promises.filter((q) => !q.closed).sort((a, b) => b.heat - a.heat)) {
    out.push({ kind: p.closed ? '已兑现' : '期待未结算', tension: `${p.who ? c.cast.find((q) => q.id === p.who)?.name ?? p.who + '：' : ''}${p.text}`, evidence: `分量 ${p.heat}，第 ${p.last} 章动过${events.filter((e) => e.delta.some((d) => d.kind === 'push' && d.id === p.id)).length ? '，被推过' : ''}`, question: '现在不兑现它，它会自己找上门吗？' })
  }
  // ④ 压力升级没用过：force.escalation 里账本从未出现的手段
  for (const step of c.force?.escalation ?? []) {
    const used = events.some((e) => e.action.includes(step) || e.result.includes(step) || e.consequences.some((x) => x.includes(step)))
    if (!used) out.push({ kind: '压力未升级', tension: `${c.force.name} 的手段「${step}」还没用`, evidence: '合同 escalation 未在事件文本出现（机械口径）', question: `什么情况会逼 ${c.force.name} 走到这一步？主角哪块软肋先露出来？` })
  }
  return {
    sparks: out.slice(0, 12),
    note: '涌现=账本状态+合同规则推出的必然摩擦，不是模型编情节。每条只是一个可能的下一撞（带依据和问题），挑哪个、怎么撞，是作者的决定——这就是「给选择不给答案」。',
  }
}
