// 章末钩子自检（D7：追读命脉，DESIGN §2.5/CRAFT #21）。
// 钩子是欠条：欠读者一个「下一章非给不可的东西」——不知道下一章给什么的钩子是骗局。
export const HOOK_TYPES = ['悬念', '危机', '反差', '甜头'] as const
export const BREAK_POINTS = ['回应前', '变化刚发生', '新信息露头'] as const

export type HookInput = {
  beat: string
  hookType: string
  breakAt: string
  nextPayoff: string
}
export type HookCheck = {
  ready: boolean
  blockers: { item: string; why: string; fix: string }[]
  teaching: string[]
}

const TEACHING = [
  '钩子四式——悬念钩（抛出未答的问题）：断在读者刚想知道答案时；危机钩（坏事将在下章发生）：断在压力最大处；反差钩（人物做了不像他会做的事）：断在读者刚起疑问时；甜头钩（好处将到未到）：断在好处露头一半时。',
  '断章三法——断在回应前（有人问了，不答）、断在变化刚发生（局面刚翻，不展开）、断在新信息露头（只露头，不揭底）。断在场戏中间是断烂，不是断章。',
  '钩子是欠条：写清下一章给什么（哪怕只给一半）——「断得狠」不等于「欠了不还」；连续三章不还钩子的欠条，读者就走了。',
  '爽点与钩子配比：钩子管「想读下一章」，爽点管「这章读得爽」——章末欠条+章内至少一个小兑现，追读才稳。',
]

export function hookCheck(raw: Partial<HookInput>): HookCheck {
  const blockers: HookCheck['blockers'] = []
  const beat = String(raw.beat ?? '').trim()
  const hookType = String(raw.hookType ?? '').trim()
  const breakAt = String(raw.breakAt ?? '').trim()
  const nextPayoff = String(raw.nextPayoff ?? '').trim()
  if (!beat) blockers.push({ item: '章末最后一拍写了什么？', why: '钩子必须落在具体的一拍上', fix: '写清最后一拍的动作或对白' })
  if (!(HOOK_TYPES as readonly string[]).includes(hookType)) blockers.push({ item: '钩子是哪一式？', why: '四式之外没有第五式——不知道自己用的哪式=没设计', fix: '选：悬念 / 危机 / 反差 / 甜头' })
  if (!(BREAK_POINTS as readonly string[]).includes(breakAt)) blockers.push({ item: '断在哪？', why: '断在场戏中间是断烂，不是断章', fix: '选：回应前 / 变化刚发生 / 新信息露头' })
  if (!nextPayoff) blockers.push({ item: '下一章给什么？', why: '钩子是欠条——不知道下一章给什么的钩子是骗局', fix: '写清下一章至少给一半的答案/兑现' })
  return { ready: blockers.length === 0, blockers, teaching: TEACHING }
}
