// 题材路由：「够了」的阈值是题材的函数（DESIGN §2.1 第四定则）。
// 落地为路由参数（必答项/必白项/期待主轴/崩坏模式/开局倾向/教学示例索引），不是题材包。
export type GenreRoute = {
  genre: string
  /** 必答项：金手指卡这些维必须有「已确认」，否则压力测试记阻塞。 */
  mustKnow: number[]
  /** 必白项：这些维应当留在「刻意留白」栏；过早写死给出提醒。 */
  mustBlank: number[]
  /** 期待主轴：brief/期待台账的默认长线方向。 */
  axis: string
  /** 崩坏模式：审查与结账单重点盯的几种崩。 */
  decay: string[]
  /** 开局结构倾向：novel_open compare 的排序权重（危机/脑洞/反差/慢热/悬疑）。 */
  opening: string[]
  /** 教学示例索引：六种开头·十八停笔点中优先看的路径。 */
  examples: string
}

export const GOLDEN_DIMS = [
  '来源', '能力', '代价', '失效', '成长', '依赖', '克制', '反噬', '知情', '呈现', '边界', '危机',
] as const

const ROUTES: Record<string, GenreRoute> = {
  悬疑: {
    genre: '悬疑', mustKnow: [2, 3, 9, 11], mustBlank: [4], axis: '谜底与线索分布',
    decay: ['逻辑崩', '人设崩'], opening: ['悬疑', '危机', '反差', '慢热', '脑洞'],
    examples: '悬疑：开局给谜面不给谜底；线索先于结论；视角人物知道的≠读者知道的。',
  },
  升级流: {
    genre: '升级流', mustKnow: [1, 2, 3, 5], mustBlank: [4, 5], axis: '金手指代价与境界骨架',
    decay: ['战力崩', '数字崩'], opening: ['脑洞', '危机', '反差', '慢热', '悬疑'],
    examples: '升级流：第一章亮能力与代价；境界只定眼前两级，上限留白。',
  },
  言情: {
    genre: '言情', mustKnow: [0, 8, 11], mustBlank: [4], axis: '人设张力与雷点',
    decay: ['人设崩', '逻辑崩'], opening: ['反差', '危机', '慢热', '脑洞', '悬疑'],
    examples: '言情：开局先立两个人设张力；心动要有事件承载，不靠旁白宣告。',
  },
  都市: {
    genre: '都市', mustKnow: [0, 2, 11], mustBlank: [1, 4], axis: '现实处境与考据素材',
    decay: ['逻辑崩', '数字崩'], opening: ['危机', '反差', '慢热', '脑洞', '悬疑'],
    examples: '都市：开局给现实处境（钱/工作/关系）；世界观能不写就不写。',
  },
  默认: {
    genre: '默认', mustKnow: [2, 11], mustBlank: [4], axis: '一次有后果的选择',
    decay: ['逻辑崩', '人设崩'], opening: ['危机', '脑洞', '反差', '慢热', '悬疑'],
    examples: '通用：开局解「人物现在必须做什么」；一次选择带后果，最小单位。',
  },
}

/** 按题材取路由（未配置的题材回落默认——路由参数可增补，不做题材包）。 */
export function route(genre?: string): GenreRoute {
  return (genre && ROUTES[genre]) || ROUTES['默认']!
}
