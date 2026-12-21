// 影响分析（D4）：改一条规则 → 列出受影响的已定决定（事件/承诺/章节）。
// 机械口径：按资源名（规则 pay.name）与规则名做引用扫描——前提/代价引用资源=必须复核，文本提及规则名=建议复核。
// 不做语义级关联（语义层在欠账台账）；只报告与最小改法建议，不替作者改任何决定。
import type { Contract, Rule } from './story.js'
import type { Event } from './ledger.js'
import { state } from './ledger.js'

export type RuleChange = { ruleId: string; field: string; old: string; new: string }
export type Hit = {
  kind: 'event' | 'promise'
  chapter: number
  ref: string
  why: string
  level: '必' | '宜'
  fix: string
}
export type ImpactReport = {
  changes: RuleChange[]
  hits: Hit[]
  chapters: number[]
  suggestion: string
  note: string
}

const show = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v ?? ''))
const diffField = (ruleId: string, field: string, oldV: unknown, newV: unknown, out: RuleChange[]) => {
  if (show(oldV) !== show(newV)) out.push({ ruleId, field, old: show(oldV), new: show(newV) })
}

/** 两条规则的字段差异（新值未给的字段视为不改）。 */
export function diffRule(oldR: Rule, newR: Partial<Rule>): RuleChange[] {
  const out: RuleChange[] = []
  const id = String(newR.id ?? oldR.id)
  for (const f of ['name', 'limit', 'cost', 'fail'] as const) {
    if (newR[f] !== undefined) diffField(id, f, oldR[f], newR[f], out)
  }
  if (newR.pay !== undefined) {
    diffField(id, 'pay.name', oldR.pay?.name ?? '（无）', newR.pay?.name ?? '（无）', out)
    diffField(id, 'pay.n', oldR.pay?.n ?? '（无）', newR.pay?.n ?? '（无）', out)
  }
  if (newR.irreversible !== undefined) diffField(id, 'irreversible', !!oldR.irreversible, !!newR.irreversible, out)
  return out
}

export function impact(c: Contract, events: Event[], change: { rule?: Partial<Rule>; contract?: Contract }): ImpactReport {
  const changes: RuleChange[] = []
  if (change.rule) {
    const oldR = c.rules.find((r) => r.id === change.rule!.id)
    if (!oldR) throw Error('要改的规则不在当前合同里：' + change.rule.id)
    changes.push(...diffRule(oldR, change.rule))
  } else if (change.contract) {
    for (const nr of change.contract.rules) {
      const oldR = c.rules.find((r) => r.id === nr.id)
      if (oldR) changes.push(...diffRule(oldR, nr))
      else changes.push({ ruleId: nr.id, field: '（新增规则）', old: '（无）', new: nr.name })
    }
    for (const oldR of c.rules) {
      if (!change.contract.rules.some((r) => r.id === oldR.id)) {
        changes.push({ ruleId: oldR.id, field: '（删除规则）', old: oldR.name, new: '（无）' })
      }
    }
  } else throw Error('要给出 rule（单条改动）或 contract（整份新合同）')
  if (!changes.length) return { changes, hits: [], chapters: [], suggestion: '与当前合同没有差异，账本无需回头。', note: NOTE }

  // 受影响面的匹配口径：旧新规则的资源名（pay.name）与规则名
  const touchedIds = new Set(changes.map((ch) => ch.ruleId))
  const touched = c.rules.filter((r) => touchedIds.has(r.id))
  const resNames = new Set<string>()
  const ruleNames = new Set<string>()
  for (const r of touched) {
    ruleNames.add(r.name)
    if (r.pay?.name) resNames.add(r.pay.name)
  }
  for (const ch of changes) {
    if (ch.field === 'pay.name') { if (ch.old !== '（无）') resNames.add(ch.old); if (ch.new !== '（无）') resNames.add(ch.new) }
  }

  const hits: Hit[] = []
  for (const e of events) {
    const resPre = (e.pre || []).some((p) => p.kind === 'res' && resNames.has(p.name))
    const resDelta = (e.delta || []).some((d) => d.kind === 'res' && resNames.has(d.name))
    const named = [...ruleNames].some((n) => n && (e.action.includes(n) || e.result.includes(n)))
    if (resPre) hits.push({ kind: 'event', chapter: e.chapter, ref: `事件「${e.action}」的前提资源`, why: '事件前提用到被改规则的资源——规则的代价/边界变了，这条前提要重算', level: '必', fix: '核对 pre 数量在新规则下是否仍成立；不成立则该事件要作为矛盾记入 review' })
    else if (resDelta) hits.push({ kind: 'event', chapter: e.chapter, ref: `事件「${e.action}」的资源变化`, why: '事件的资源收支按旧规则结算——新代价下这笔账要重算', level: '必', fix: '重算该事件 delta 的资源数，或在下一章用事件显式补账（账本不改历史）' })
    else if (named) hits.push({ kind: 'event', chapter: e.chapter, ref: `事件「${e.action}」`, why: '事件过程写到了这条规则——限制/失效条件可能翻转这场戏', level: '宜', fix: '回读这场戏的选择是否仍被规则允许' })
    for (const d of e.delta || []) {
      if (d.kind === 'promise' && [...ruleNames].some((n) => n && d.text.includes(n))) {
        hits.push({ kind: 'promise', chapter: e.chapter, ref: `承诺「${d.text}」`, why: '承诺的内容靠这条规则兑现——改规则后兑现路径可能断', level: '宜', fix: '确认这条期待的兑现方式在新规则下还走得通' })
      }
    }
  }
  for (const p of state(events).promises) {
    if ([...ruleNames].some((n) => n && p.text.includes(n)) && !hits.some((h) => h.kind === 'promise' && h.ref.includes(p.text))) {
      hits.push({ kind: 'promise', chapter: p.born, ref: `承诺「${p.text}」（${p.closed ? '已兑现' : '开着·分量' + p.heat}）`, why: '承诺内容提到这条规则', level: p.closed ? '宜' : '必', fix: p.closed ? '回读兑现章在新规则下是否仍成立' : '这条期待还开着——兑现方式要按新规则改' })
    }
  }

  const chapters = [...new Set(hits.map((h) => h.chapter))].sort((a, b) => a - b)
  const must = hits.filter((h) => h.level === '必')
  const suggestion = must.length
    ? `先复核 ${must.length} 条必须项（${chapters.join('、')} 章）；账本不改历史——矛盾在 review 里作为卡点记，用新事件显式补账。`
    : hits.length
      ? `${hits.length} 条建议复核；没有前提级冲击，作者扫一眼即可。`
      : '账本里没有引用这条规则的决定——放心改。'
  return { changes, hits, chapters, suggestion, note: NOTE }
}

const NOTE = '机械口径：按资源名与规则名的引用扫描，语义级关联须作者自察（语义层在欠账台账）。'
