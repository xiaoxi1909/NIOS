// 场景行动四问（主动行动的写前自检，DESIGN §2.5 设计原语的工具投影）。
// 主动行动=有选项却做出选择、且选择有代价地改变了局面——四要件缺一不是主动。
// 逐问检查，每问带「为什么问+好答案长什么样」；只列清单与建议，行动设计是作者的事。
export type ActionInput = {
  want: string
  options: string
  choice: string
  cost: string
  change: string
}
export type ActionCheck = {
  ready: boolean
  blockers: { item: string; why: string; fix: string }[]
  warns: { item: string; why: string; fix: string }[]
  antiPatterns: string[]
  teaching: string[]
}

const QUESTIONS: { key: keyof ActionInput; ask: string; why: string; good: string; hard: boolean }[] = [
  { key: 'want', ask: '他此刻要什么？', why: '行为从处境压力出发——具体、眼前的目标；写远期理想的是大纲不是场景。', good: '一句话能指认的对象：「要在天黑前拿到那把钥匙」，不是「想变强」。', hard: true },
  { key: 'options', ask: '他有哪两条路？', why: '只有一条路的「行动」是作者摆布——选项存在，选择才存在，人物才活。', good: '写清两条真实可走的路：「按常规交差 / 借助那张残符冒险」。', hard: true },
  { key: 'choice', ask: '他选了哪条、愿意付什么？', why: '选择暴露人物（为什么选这条=底色/误区）；白嫖的选择不叫选择。', good: '选择+具体代价：「选残符——代价是被守门人盯上」。', hard: true },
  { key: 'change', ask: '局面变了什么？', why: '什么都没变的是过场；变化要进账本（delta+后果），读者才觉得这章有货。', good: '一句话写「之后什么不同了」+对谁有后果：「裴掌柜记住了他的字」。', hard: true },
]

export function actionCheck(raw: Partial<ActionInput>): ActionCheck {
  const blockers: ActionCheck['blockers'] = []
  const warns: ActionCheck['warns'] = []
  const teaching: string[] = []
  for (const q of QUESTIONS) {
    const v = String(raw[q.key] ?? '').trim()
    teaching.push(q.ask + ' —— ' + q.why + ' 好答案长这样：' + q.good)
    if (!v) (q.hard ? blockers : warns).push({ item: q.ask, why: q.why, fix: q.good })
  }
  const reveal = String(raw.choice ?? '')
  if (reveal.trim() && !/代价|付|牺牲|暴露|风险/.test(reveal)) warns.push({ item: '选择没写代价', why: '没代价的选择是白嫖（反例四型之一）', fix: '补上他愿意牺牲什么' })
  // 反例四型自照（教学）
  const antiPatterns = [
    '工具人：被情节推着走——check 一下 options 是不是真的有两条路',
    '白嫖：无代价英雄——choice 里代价写了吗',
    '空转：内心戏不出手——change 里有可见动作的后果吗',
    '过场：做了但没变——change 进账本了吗',
  ]
  return {
    ready: blockers.length === 0,
    blockers,
    warns,
    antiPatterns,
    teaching,
  }
}
