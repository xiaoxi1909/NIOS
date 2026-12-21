// 卷纲七问（大纲设计自检，DESIGN §2.3 方法论即产品）。
// 一卷的设计答不全七问=这卷会散。逐问检查，每问带「为什么问+好答案长什么样」；只列清单与建议，卷纲是作者的设计。
export type VolumeInput = {
  volume: string
  change: string
  mainAdvance: string
  closeThreads: string
  openThreads: string
  climax: string
  hooks: string
  withhold: string
}
export type VolumeCheck = {
  ready: boolean
  blockers: { item: string; why: string; fix: string }[]
  warns: { item: string; why: string; fix: string }[]
  teaching: string[]
}

const QUESTIONS: { key: keyof VolumeInput; ask: string; why: string; good: string; hard: boolean }[] = [
  { key: 'change', ask: '这卷的卷末变化是什么？', why: '没有卷末变化的卷是流水账——读者读完一卷，世界或人物必须已经不同。', good: '一句话写清「读完这卷，什么变了」：如「沈砚从替人写信变成自己查案」。', hard: true },
  { key: 'mainAdvance', ask: '主线推进到哪一步？', why: '主线是读者追下去的脊椎；一卷不推主线，追读就断。', good: '写主线的「阶段目标」而非终局：如「查到卖坊经手人是谁」。', hard: true },
  { key: 'closeThreads', ask: '这卷收哪条线？', why: '只放线不收线=越写越散；每卷至少收一条，读者才有兑现的爽感。', good: '写线名+收法：如「收『裴掌柜的敌意』线——当面摊牌一次」。', hard: true },
  { key: 'openThreads', ask: '这卷开哪条新线？', why: '不开新线的卷没有下文钩子；开太多会断线。', good: '一条为主：新线要挂在主线或人物上，不凭空开。', hard: false },
  { key: 'climax', ask: '卷末高潮谁和谁撞？', why: '卷末爆发是网文的呼吸点；没有对撞的卷末留不住人。', good: '写清对撞双方+各自押上的代价：如「沈砚×裴掌柜：押上书坊地契 vs 押上档案」。', hard: true },
  { key: 'hooks', ask: '爽点/钩子分布在哪几章？', why: '爽点裸奔=读者读着读着没劲；钩子只堆卷末=中间全弃。', good: '列出章号+爽点类型（打脸/升级/揭秘/捡漏），间距大致均匀。', hard: true },
  { key: 'withhold', ask: '故意不揭什么？', why: '一卷把牌全翻完，下卷没牌；留白是给连载的矿。', good: '写一条本卷看得见但不揭的：如「父亲为何卖坊只给一半答案」。', hard: false },
]

export function volumeCheck(raw: Partial<VolumeInput>): VolumeCheck {
  const blockers: VolumeCheck['blockers'] = []
  const warns: VolumeCheck['warns'] = []
  const teaching: string[] = []
  for (const q of QUESTIONS) {
    const v = String(raw[q.key] ?? '').trim()
    teaching.push(q.ask + ' —— ' + q.why + ' 好答案长这样：' + q.good)
    if (!v) (q.hard ? blockers : warns).push({ item: q.ask, why: q.why, fix: q.good })
    else if (q.key === 'closeThreads' && v.length < 4) warns.push({ item: q.ask, why: '收线写得太虚，等于没收', fix: q.good })
  }
  const name = String(raw.volume ?? '').trim()
  if (!name) warns.push({ item: '这卷叫什么？', why: '卷名是节奏的锚点', fix: '起个带变化暗示的卷名' })
  return {
    ready: blockers.length === 0,
    blockers,
    warns,
    teaching,
  }
}
