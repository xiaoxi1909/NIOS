// 五问底稿：漏斗最后的闸门，不是漏斗本身（DESIGN §2.1）。
// 必须做什么 / 能选什么 / 哪里变了 / 为何再看 / 故意不决定——每问自带「为什么问 + 好答案长什么样」。
export type FiveDraft = {
  must: string // 必须做什么：人物现在必须做什么
  choices: string // 能选什么：有哪几条真选项（各有代价）
  changed: string // 哪里变了：开局改变了什么（处境/关系/信息）
  hook: string // 为何再看：读者为什么要接着看
  deliberate: string // 故意不决定：留什么白（写进留白，不许装作想好了）
}

export type FiveReport = { items: { key: keyof FiveDraft; q: string; answer: string; why: string; good: string; ok: boolean }[]; blockers: string[] }

const QUESTIONS: { key: keyof FiveDraft; q: string; why: string; good: string }[] = [
  {
    key: 'must', q: '必须做什么？',
    why: '为什么问：开局解「人物现在必须做什么」。没有「必须」，人物就没有理由动，故事没有第一推力。',
    good: '好答案长什么样：一句话、现在时、有截止压力——「第三章他必须当众念出一封会害死人的遗书」。',
  },
  {
    key: 'choices', q: '能选什么？',
    why: '为什么问：故事的最小单位是一次有后果的选择。没有真选项，主角只是被剧情拖着走。',
    good: '好答案长什么样：至少两条路，各有代价，选哪条都改变点什么——不是「照做/不照做」的假选择。',
  },
  {
    key: 'changed', q: '哪里变了？',
    why: '为什么问：开局是一道「变化」的门槛。没变化的日常不是开局，是背景介绍。',
    good: '好答案长什么样：处境/关系/信息至少一样被打破——「他第一次要替活人说谎」。',
  },
  {
    key: 'hook', q: '为何再看？',
    why: '为什么问：读者合上第一章的理由和打开第二章的理由，是同一个问题的两面。',
    good: '好答案长什么样：一个未兑现的承诺或一个没答案的问题——钩子是期待，不是悬念标题党（期待≠伏笔）。',
  },
  {
    key: 'deliberate', q: '故意不决定什么？',
    why: '为什么问：留白是设计不是遗漏。把「还没想好的」诚实地写进留白，后面的章节才有自由度。',
    good: '好答案长什么样：明确列 1-3 项「我故意不定」——「金手指上限、父亲卖书坊的真相」。',
  },
]

/** 判五问底稿：空答即阻塞；每问带教学注。 */
export function fiveCheck(draft: Partial<FiveDraft>): FiveReport {
  const items = QUESTIONS.map((Q) => {
    const answer = typeof draft[Q.key] === 'string' ? (draft[Q.key] as string).trim() : ''
    return { key: Q.key, q: Q.q, answer, why: Q.why, good: Q.good, ok: answer.length > 0 }
  })
  const blockers = items.filter((i) => !i.ok).map((i) => `五问未答：${i.q}`)
  return { items, blockers }
}
