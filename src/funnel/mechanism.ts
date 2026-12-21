// 机制卡：脑洞实验室的产出物（DESIGN §2.1 阶段②）。
// 规则+例外→新选择→收益→残余问题；生产力检验=能持续产生新选择，而非消灭问题。
// 脑洞移除测试（移除核心脑洞后人物选择变不变）在这里以提问方式内嵌——教学即产品。
import { Library } from '../engine/store.js'

export type Mechanism = {
  name: string
  rule: string // 规则
  exception: string // 例外
  choices: string[] // 新选择（至少两条，各带后果）
  gain: string // 收益
  residue: string // 残余问题（不许为空：好机制永远留着没解决的事）
  sellPoint: string // 一句话卖点
  evidence?: { source: string; text: string } // 证据绑定：从哪段样本提炼（可选，导入式拆书用）
}

export type Verdict = { ok: boolean; problems: string[]; teaching: string[] }

const TEACH = {
  why: '为什么问这个：机制不是设定清单，是「能反复产生新选择的规则+例外」。检验它，就是检验这本书有没有续航。',
  good: '好答案长什么样：规则一句话说清边界；例外制造意外；两个以上新选择各有收益和残余问题——比如「代笔不得改字（规则），当众念出时失效（例外）→ 可以替死者兑现承诺/可以借死人反将一军（新选择），各要付代价（收益），但都留下把柄（残余问题）」。',
  removal: '脑洞移除测试：把核心脑洞拿掉，人物的选择还一样吗？一样⇒脑洞还没进入剧情，别急着往下走。',
}

/** 机制生产力检验：结构完整 + 能持续产生新选择（≥2 条且带后果）。 */
export function productivity(m: Partial<Mechanism>): Verdict {
  const problems: string[] = []
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  if (!text(m.name)) problems.push('机制卡要有名字')
  if (!text(m.rule)) problems.push('规则不能为空——一句话说清边界')
  if (!text(m.exception)) problems.push('例外不能为空——没有例外的规则不会产生新选择')
  const choices = Array.isArray(m.choices) ? m.choices.map(text).filter(Boolean) : []
  if (choices.length < 2) problems.push('至少要有两条新选择（规则+例外要能反复产生选择，而非消灭问题）')
  if (!text(m.gain)) problems.push('收益不能为空——选择要有甜头')
  if (!text(m.residue)) problems.push('残余问题不能为空——好机制永远留着没解决的事')
  if (!text(m.sellPoint)) problems.push('一句话卖点不能为空')
  return { ok: problems.length === 0, problems, teaching: [TEACH.why, TEACH.good, TEACH.removal] }
}

/** 换一个条件（变量游戏）：替换规则的一个前提，看能不能长出新选择。教学动作。 */
export function vary(m: Partial<Mechanism>, condition: string): { prompt: string; teaching: string[] } {
  return {
    prompt: `把「${textOf(m.rule, '规则')}」的前提换成「${condition}」，重新回答：现在主角多了哪条新选择？收益和残余问题各是什么？变了的部分才值得写进卡。`,
    teaching: ['「换一个条件」教的是最小创作单位：一次有后果的选择。条件一换，选择、收益、残余问题要跟着换，不然机制是死的。'],
  }
}

/** 组合两张机制卡：输出结构化提问（组合是创作判断，工具只搭架子并检查引用）。 */
export function combine(a: Partial<Mechanism>, b: Partial<Mechanism>): { prompt: string; teaching: string[] } {
  return {
    prompt: `组合「${textOf(a.name, '甲')}」与「${textOf(b.name, '乙')}」：两套规则相遇时，哪条例外会被触发？由此长出的新选择（至少两条）各要付什么？两卡各自的残余问题有没有变成对方的养料？`,
    teaching: ['组合不是拼贴：要找到两套规则在同一场景里的碰撞点，碰撞出的新选择才算组合产物。'],
  }
}

/** 登记机制卡进书库（证据绑定 samples + 机制资产 assets），并立即置为已审核（作者本人登记=作者拍板）。 */
export function register(root: string, m: Mechanism): { id: string; verdict: Verdict } {
  const verdict = productivity(m)
  if (!verdict.ok) throw Error('机制卡未达登记线：' + verdict.problems.join('；'))
  const lib = new Library(root)
  try {
    const [id] = lib.ingest({
      assets: [{
        name: m.name.trim(),
        text: (m.evidence?.text ?? `${m.sellPoint}｜样本：${m.evidence?.source ?? '作者脑洞'}`).slice(0, 2000),
        rule: `${m.rule}｜例外：${m.exception}｜新选择：${m.choices.join(' / ')}｜收益：${m.gain}`,
        need: m.gain,
        risk: m.residue,
      }],
    })
    lib.approve(id)
    return { id, verdict }
  } finally {
    lib.close()
  }
}

function textOf(v: string | undefined, fallback: string): string {
  const t = typeof v === 'string' ? v.trim() : ''
  return t || fallback
}
