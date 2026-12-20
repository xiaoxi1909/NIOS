/**
 * 提示词模板：大纲 / 细纲 / 正文 / 润色 / 质检 / 人物 / 设定。
 * 全部为纯函数，便于测试与迭代。
 * @module dsh-plugin-nios/prompts
 */

import type { ChapterOutline, CharacterSheet, NovelOutline, NovelProject, SettingEntry } from './types.ts'
import { flattenChapters } from './store.ts'
import { truncate } from './utils.ts'

/** 一对提示词：system + user。 */
export interface PromptPair {
  system: string
  user: string
}

const OUTLINE_SYSTEM = [
  '你是一位资深网络小说责编兼大纲策划，精通商业网文的节奏设计、爽点布局与长线伏笔。',
  '你的任务是根据作品设定，设计一份可执行的长篇连载大纲。',
].join('\n')

/**
 * 全书大纲生成提示词。
 * @param project - 项目设定。
 * @param opts.volumeCount - 期望卷数（可选）。
 * @param opts.chaptersPerVolume - 每卷章数（可选）。
 * @param opts.instruction - 用户补充要求（可选）。
 */
export function outlinePrompt(
  project: NovelProject,
  opts: { volumeCount?: number; chaptersPerVolume?: number; instruction?: string } = {},
): PromptPair {
  const total = project.targetChapters
  const volumeHint = opts.volumeCount !== undefined
    ? `分 ${opts.volumeCount} 卷`
    : `按剧情阶段自然分卷（每卷约 ${opts.chaptersPerVolume ?? Math.max(20, Math.round(total / 4))} 章）`
  const user = [
    `书名：《${project.title}》`,
    `一句话梗概：${project.premise}`,
    `题材：${project.genre}`,
    `文风：${project.style}`,
    `视角：${project.pov}`,
    `目标篇幅：${total} 章，每章约 ${project.chapterWords} 字`,
    '',
    `请设计全书大纲：${volumeHint}，合计恰好 ${total} 章，章号从 1 到 ${total} 连续编号。`,
    '要求：',
    '1. 全书主线：核心冲突、主角成长线、终极目标。',
    '2. 每卷有独立的阶段性目标与卷末高潮；卷与卷之间层层递进。',
    '3. 每章给出：章节标题、一句话剧情、2-5 个情节节点（beat，标注爽点/转折/伏笔）、出场人物。',
    '4. 节奏符合网文规律：开篇三章内立住人设与核心金手指，每隔数章一个小高潮，卷末一个大高潮。',
    '5. 严格输出 JSON（可以放在 ```json 围栏里），不要输出任何其他文字，结构如下：',
    '{"synopsis": "全书主线", "volumes": [{"title": "卷名", "summary": "本卷目标与卷末高潮", "chapters": [{"title": "章节标题", "summary": "一句话剧情", "beats": ["情节节点"], "cast": ["出场人物"]}]}]}',
    opts.instruction !== undefined && opts.instruction.trim().length > 0 ? `\n补充要求：${opts.instruction}` : '',
  ].join('\n').trimEnd()
  return { system: OUTLINE_SYSTEM, user }
}

/** 本章在大纲中的定位描述。 */
function chapterOutlineBlock(chapter: ChapterOutline): string {
  return [
    `标题：${chapter.title}`,
    `剧情：${chapter.summary}`,
    `情节节点：${chapter.beats.map(beat => `[${beat}]`).join(' ')}`,
    `出场人物：${chapter.cast.join('、')}`,
  ].join('\n')
}

/** 人物小传的紧凑渲染（写作/质检上下文用）。 */
function characterBlock(sheet: CharacterSheet): string {
  const relations = sheet.relationships.map(r => `${r.name}（${r.relation}）`).join('、')
  return [
    `- ${sheet.name}${sheet.aliases.length > 0 ? `（别名：${sheet.aliases.join('、')}）` : ''}【${sheet.role}】`,
    `  定位：${sheet.summary}`,
    `  性格：${sheet.personality}`,
    sheet.background.length > 0 ? `  背景：${sheet.background}` : '',
    sheet.abilities.length > 0 ? `  能力：${sheet.abilities.join('、')}` : '',
    relations.length > 0 ? `  关系：${relations}` : '',
    sheet.arc.length > 0 ? `  弧光：${sheet.arc}` : '',
  ].filter(line => line !== '').join('\n')
}

/** 设定条目的紧凑渲染。 */
function settingBlock(entry: SettingEntry): string {
  return `- 【${entry.kind}】${entry.title}：${truncate(entry.content, 600)}`
}

/** 按出场名单挑选相关人物（主角/反派始终在列）。 */
export function pickCast(
  sheets: readonly CharacterSheet[],
  cast: readonly string[],
): CharacterSheet[] {
  const named = new Set(cast.map(name => name.trim()))
  return sheets.filter(sheet =>
    named.has(sheet.name)
    || sheet.aliases.some(alias => named.has(alias))
    || sheet.role === 'protagonist'
    || sheet.role === 'antagonist')
}

/** 上一章承接块。 */
function previousBlock(prev: { summary: string; tail: string } | undefined): string {
  if (prev === undefined) return '（本章是全书第一章，注意开篇代入感）'
  return [
    '上一章剧情：',
    prev.summary,
    '',
    '上一章结尾原文（承接用，不要复述）：',
    prev.tail,
  ].join('\n')
}

/** 细纲生成提示词。 */
export function planPrompt(
  project: NovelProject,
  outline: NovelOutline,
  chapterNumber: number,
  prev: { summary: string; tail: string } | undefined,
  instruction?: string,
): PromptPair {
  const chapter = flattenChapters(outline).find(item => item.number === chapterNumber)
  const system = [
    '你是一位网文细纲策划，擅长把章节大纲展开成可直接动笔的场景序列。',
  ].join('\n')
  const user = [
    `《${project.title}》${project.genre}，文风：${project.style}`,
    `全书主线：${truncate(outline.synopsis, 800)}`,
    '',
    `本章（第${chapterNumber}章）大纲：`,
    chapterOutlineBlock(chapter ?? {
      number: chapterNumber, title: '（大纲缺失，按主线合理推演）', summary: '（自拟）', beats: [], cast: [],
    }),
    '',
    previousBlock(prev),
    '',
    `请输出第${chapterNumber}章的细纲（纯文本，不要 JSON，不要正文）：`,
    '1. 场景序列：每个场景给出地点、在场人物、冲突/事件、本场目标、情绪变化。',
    '2. 信息投放：本章要交代的设定、要回收或埋设的伏笔。',
    '3. 章末钩子：结尾如何断章（悬念/反转/新目标）。',
    `4. 篇幅规划：全章约 ${project.chapterWords} 字，标注各场景大致字数占比。`,
    instruction !== undefined && instruction.trim().length > 0 ? `\n补充要求：${instruction}` : '',
  ].join('\n')
  return { system, user }
}

/** 正文生成提示词（全流程上下文注入）。 */
export function writePrompt(
  project: NovelProject,
  outline: NovelOutline,
  chapterNumber: number,
  plan: string | undefined,
  cast: readonly CharacterSheet[],
  settings: readonly SettingEntry[],
  prev: { summary: string; tail: string } | undefined,
  instruction: string | undefined,
  wordTarget: number,
  maxPromptChars: number,
): PromptPair {
  const chapter = flattenChapters(outline).find(item => item.number === chapterNumber)
  const system = [
    `你是一位日更万字的顶级网络小说作者，擅长${project.genre}，文风要求：${project.style}，叙述视角：${project.pov}。`,
    '你写出来的每一章都能让读者追读欲拉满：短段落、强代入、对话推动、章末留钩子。',
  ].join('\n')
  const user = [
    `【作品】《${project.title}》｜${project.genre}`,
    `【梗概】${project.premise}`,
    `【全书主线】${truncate(outline.synopsis, 1200)}`,
    '',
    `【本章大纲】第${chapterNumber}章`,
    chapterOutlineBlock(chapter ?? {
      number: chapterNumber, title: '（大纲缺失）', summary: '（自拟）', beats: [], cast: [],
    }),
    ...(plan !== undefined ? ['', `【本章细纲】`, plan] : []),
    '',
    `【人物小传】\n${cast.map(characterBlock).join('\n')}`,
    ...(settings.length > 0 ? ['', `【世界观设定】\n${settings.map(settingBlock).join('\n')}`] : []),
    '',
    `【上文承接】\n${previousBlock(prev)}`,
    '',
    '【写作要求】',
    project.style.length > 0 ? `- 文风：${project.style}` : '- 文风：网络小说主流风格',
    `- 篇幅：约 ${wordTarget} 字（上下浮动 15% 以内）`,
    '- 严格遵循本章大纲与细纲；忠于人物小传的性格、能力与说话方式，保持设定一致。',
    '- 承接上一章结尾继续推进，不要复述前情；对话自然口语化，符合人物身份。',
    '- 场景描写服务于冲突与情绪，避免静态说明书式描写。',
    '- 章末必须留钩子。',
    '- 第一行输出「# 第N章 章节标题」（标题用大纲中的标题），然后直接是正文；不要任何解释、后记或创作谈。',
    ...(instruction !== undefined && instruction.trim().length > 0 ? [`- 本章特别指示：${instruction}`] : []),
  ].join('\n').trimEnd()
  return { system, user: truncate(user, maxPromptChars) }
}

/** 润色/改写提示词。 */
export function revisePrompt(
  project: NovelProject,
  chapterNumber: number,
  chapterText: string,
  instruction: string,
  maxPromptChars: number,
): PromptPair {
  const system = [
    `你是一位严苛而高效的网文润色编辑，熟悉${project.genre}题材的读者偏好。`,
  ].join('\n')
  const user = [
    `请按修改意见润色/改写《${project.title}》第${chapterNumber}章。`,
    '',
    '【修改意见】',
    instruction,
    '',
    '【原文】',
    chapterText,
    '',
    '【要求】',
    '- 输出修改后的完整章节正文（不要只输出改动片段）。',
    '- 第一行保持「# 第N章 章节标题」格式；没有意见涉及标题时不要改标题。',
    '- 不要输出任何解释、改动说明或后记。',
  ].join('\n')
  return { system, user: truncate(user, maxPromptChars) }
}

/** 质检报告提示词。 */
export function reviewPrompt(
  project: NovelProject,
  outline: NovelOutline,
  chapterNumber: number,
  chapterText: string,
  cast: readonly CharacterSheet[],
  settings: readonly SettingEntry[],
  maxPromptChars: number,
): PromptPair {
  const chapter = flattenChapters(outline).find(item => item.number === chapterNumber)
  const system = [
    '你是一位严格的网文质检编辑，专门挑刺：设定崩坏、人设漂移、节奏塌陷、语病与重复用词都逃不过你的眼睛。',
  ].join('\n')
  const user = [
    `请审查《${project.title}》第${chapterNumber}章（${project.genre}，文风：${project.style}）。`,
    '',
    '【本章大纲】',
    chapterOutlineBlock(chapter ?? {
      number: chapterNumber, title: '（大纲缺失）', summary: '（无）', beats: [], cast: [],
    }),
    cast.length > 0 ? `\n【人物小传】\n${cast.map(characterBlock).join('\n')}` : '',
    settings.length > 0 ? `\n【世界观设定】\n${settings.map(settingBlock).join('\n')}` : '',
    '',
    '【正文】',
    chapterText,
    '',
    '【审查维度】',
    '1. 设定一致性：人物性格、能力、世界观是否与小传/设定冲突；有无战力崩坏。',
    '2. 大纲偏差：是否完成本章大纲的剧情目标，有无遗漏或越权剧透。',
    '3. 节奏与爽点：冲突密度、爽点是否落地、是否有水字数段落。',
    '4. 文笔：重复用词、语病、镜头感、对话自然度。',
    '5. 章末钩子：是否有效。',
    '',
    '【输出格式】',
    '总评（2-3 句）',
    '问题列表（每条：严重度 高/中/低｜位置｜问题｜修改建议）',
    '优点（值得保留的亮点，1-3 条）',
  ].join('\n').trimEnd()
  return { system, user: truncate(user, maxPromptChars) }
}

/** 人物小传生成提示词（输出 JSON）。 */
export function characterPrompt(project: NovelProject, brief: string): PromptPair {
  const system = [
    `你是${project.genre}题材的人物设定师，设计的人物立体、有网文记忆点。`,
  ].join('\n')
  const user = [
    `作品：《${project.title}》｜${project.genre}｜${project.pov}`,
    `梗概：${project.premise}`,
    '',
    '【人物梗概】',
    brief,
    '',
    '请创建一份人物小传，严格输出 JSON（可放在 ```json 围栏里），不要输出其他文字：',
    '{"name": "姓名", "aliases": ["别名"], "role": "protagonist|antagonist|supporting", "summary": "一句话定位", "personality": "性格", "background": "背景经历", "abilities": ["能力"], "relationships": [{"name": "对象", "relation": "关系"}], "arc": "人物弧光"}',
  ].join('\n')
  return { system, user }
}

/** 世界观设定生成提示词（输出 JSON）。 */
export function settingPrompt(project: NovelProject, brief: string): PromptPair {
  const system = [
    `你是${project.genre}题材的世界观架构师，设定自洽、有层次、便于埋伏笔。`,
  ].join('\n')
  const user = [
    `作品：《${project.title}》｜${project.genre}`,
    `梗概：${project.premise}`,
    '',
    '【设定梗概】',
    brief,
    '',
    '请创建一条世界观设定条目，严格输出 JSON（可放在 ```json 围栏里），不要输出其他文字：',
    '{"kind": "location|faction|system|item|event|rule|other", "title": "条目名", "content": "设定正文（300字以内，条理清晰）"}',
  ].join('\n')
  return { system, user }
}
