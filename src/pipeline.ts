/**
 * 创作流水线：建项目 / 人物 / 设定 / 大纲 / 细纲 / 正文 / 润色 / 质检 / 进度 / 导出。
 * 工具与斜杠命令共用这里的函数，每一步都是独立的确认点。
 * @module dsh-plugin-nios/pipeline
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-working-directory'

import type { Config } from './config.ts'
import { NovelError } from './errors.ts'
import type { GenerateTextInput } from './llm.ts'
import { generateText, resolveRoute } from './llm.ts'
import {
  characterPrompt, outlinePrompt, pickCast, planPrompt, reviewPrompt, revisePrompt, settingPrompt, writePrompt,
} from './prompts.ts'
import {
  createProject as createProjectStore, exportNovel, flattenChapters, loadChapterIndex, loadOutline,
  listCharacters, listSettings, novelRoot, novelStatus, planPath, previousChapterContext, readChapter, readPlan,
  resolveProject, saveCharacter, saveOutline, saveSetting, writeChapter as writeChapterStore, writePlan, writeReview,
} from './store.ts'
import type { ChapterOutline, CharacterSheet, NovelOutline, SettingEntry, VolumeOutline } from './types.ts'
import { assertPositiveInt, extractJson, slugify, truncate } from './utils.ts'

/** 解析小说库根目录（绝对路径）。 */
export function resolveRoot(ctx: Context, config: Config, agent: Agent | undefined): string {
  const cwd = agent === undefined ? process.cwd() : ctx.workingDirectory.get(agent.session)
  return novelRoot(cwd, config.rootDir)
}

/** 生成调用共享的会话标识。 */
function sessionIdOf(agent: Agent | undefined): Pick<GenerateTextInput, 'sessionId'> {
  return agent === undefined ? {} : { sessionId: agent.session.id }
}

/** 从模型输出解析章节正文：第一行 `# 第N章 标题` 或 `# 标题` 可选。 */
export function parseChapterOutput(text: string, fallbackTitle: string): { title: string; body: string } {
  const trimmed = text.trim()
  const heading = /^#\s*(?:第\d+章\s*)?(.+?)\s*$/mu.exec(trimmed)
  if (heading === null) return { title: fallbackTitle, body: trimmed }
  const title = (heading[1] ?? fallbackTitle).trim() || fallbackTitle
  const after = trimmed.slice(heading.index + heading[0].length).trim()
  return { title, body: after }
}

/** 一句话摘要（写入章节索引）。 */
function summaryOf(chapter: ChapterOutline | undefined, body: string): string {
  if (chapter !== undefined && chapter.summary.trim().length > 0) return chapter.summary.trim()
  return truncate(body.replace(/\s+/gu, ' '), 80)
}

/* ────────────────────────────── 建项目 ────────────────────────────── */

export interface CreateProjectArgs {
  title: string
  premise: string
  genre?: string
  style?: string
  pov?: string
  targetChapters?: number
  chapterWords?: number
}

export interface CreateProjectResult {
  project: string
  title: string
  path: string
  message: string
}

/** 建立新书项目骨架（不调用 LLM）。 */
export async function createProject(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  args: CreateProjectArgs,
): Promise<CreateProjectResult> {
  assertPositiveInt(args.targetChapters, 'targetChapters')
  assertPositiveInt(args.chapterWords, 'chapterWords')
  const root = resolveRoot(ctx, config, agent)
  const { project, dir } = await createProjectStore(root, {
    title: args.title.trim(),
    premise: args.premise.trim(),
    genre: args.genre?.trim() || '通用',
    style: args.style?.trim() || '网络小说主流风格',
    pov: args.pov?.trim() || '第三人称',
    targetChapters: args.targetChapters ?? 300,
    chapterWords: args.chapterWords ?? 3000,
  })
  return {
    project: project.id,
    title: project.title,
    path: dir,
    message: `已创建项目《${project.title}》（id: ${project.id}）。下一步：novel_outline 生成大纲，或先用 novel_character / novel_setting 补充设定。`,
  }
}

/* ────────────────────────────── 人物/设定 ────────────────────────────── */

export interface AddCharacterArgs {
  project: string
  /** 人物名（直录模式必填）。 */
  name?: string
  /** 人物梗概（生成模式输入，LLM 产出完整小传）。 */
  brief?: string
  /** 以下为直录模式字段：提供任一即视为直录（须同时给 name）。 */
  role?: string
  summary?: string
  personality?: string
  background?: string
  aliases?: string[]
  abilities?: string[]
  /** 「名称：关系」条目，如「叶凡：宿敌」。 */
  relationships?: string[]
  arc?: string
}

export interface AddCharacterResult {
  project: string
  character: string
  id: string
  path: string
  generated: boolean
  message: string
}

/** 解析「名称：关系」条目。 */
function parseRelationships(items: readonly string[] | undefined): { name: string; relation: string }[] {
  return (items ?? []).map(item => {
    const [name, relation] = item.split(/[：:]/u, 2)
    return { name: (name ?? item).trim(), relation: (relation ?? '相关').trim() }
  })
}

/**
 * 创建/更新人物小传：
 * - 直录模式（提供 name 与任一内容字段）直接落盘；
 * - 生成模式（brief 或仅 name）调用 LLM 生成小传后落盘。
 */
export async function addCharacter(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  signal: AbortSignal,
  args: AddCharacterArgs,
): Promise<AddCharacterResult> {
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), args.project)
  const now = new Date()
  const direct = args.role !== undefined || args.summary !== undefined || args.personality !== undefined
    || args.background !== undefined || args.arc !== undefined
    || (args.aliases?.length ?? 0) > 0 || (args.abilities?.length ?? 0) > 0 || (args.relationships?.length ?? 0) > 0
  let sheet: CharacterSheet
  let generated = false
  if (direct) {
    const name = (args.name ?? '').trim()
    if (name.length === 0) throw new NovelError('直录模式需要提供 name', 'INVALID_STATE')
    sheet = {
      id: slugify(name),
      name,
      aliases: args.aliases ?? [],
      role: args.role?.trim() || 'supporting',
      summary: args.summary?.trim() ?? '',
      personality: args.personality?.trim() ?? '',
      background: args.background?.trim() ?? '',
      abilities: args.abilities ?? [],
      relationships: parseRelationships(args.relationships),
      arc: args.arc?.trim() ?? '',
      updatedAt: now.toISOString(),
    }
  } else {
    const brief = args.brief?.trim() ?? ''
    if (brief.length === 0 && (args.name?.trim() ?? '').length === 0) {
      throw new NovelError('需要提供 brief（梗概）或直录字段（name + role/personality/...）', 'INVALID_STATE')
    }
    const prompt = characterPrompt(project, brief.length > 0 ? brief : `人物：${args.name ?? ''}`)
    const raw = await generateText(ctx, {
      route: resolveRoute(config, agent),
      system: prompt.system,
      prompt: prompt.user,
      maxTokens: config.sheetMaxTokens,
      temperature: config.temperature,
      signal,
      ...sessionIdOf(agent),
    })
    const parsed = extractJson(raw) as Partial<CharacterSheet>
    if (typeof parsed.name !== 'string' || parsed.name.trim().length === 0) {
      throw new NovelError('人物生成结果缺少 name 字段', 'GENERATION_FAILED')
    }
    sheet = {
      id: slugify(parsed.name),
      name: parsed.name.trim(),
      aliases: Array.isArray(parsed.aliases) ? parsed.aliases.map(String) : [],
      role: typeof parsed.role === 'string' ? parsed.role : 'supporting',
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      personality: typeof parsed.personality === 'string' ? parsed.personality : '',
      background: typeof parsed.background === 'string' ? parsed.background : '',
      abilities: Array.isArray(parsed.abilities) ? parsed.abilities.map(String) : [],
      relationships: Array.isArray(parsed.relationships)
        ? parsed.relationships.map(r => ({ name: String(r?.name ?? ''), relation: String(r?.relation ?? '') }))
        : [],
      arc: typeof parsed.arc === 'string' ? parsed.arc : '',
      updatedAt: now.toISOString(),
    }
    generated = true
  }
  const path = await saveCharacter(dir, sheet, now)
  return {
    project: project.id,
    character: sheet.name,
    id: sheet.id,
    path,
    generated,
    message: generated
      ? `已生成人物小传《${sheet.name}》→ ${path}`
      : `已保存人物小传《${sheet.name}》→ ${path}`,
  }
}

export interface AddSettingArgs {
  project: string
  title?: string
  brief?: string
  kind?: string
  content?: string
}

export interface AddSettingResult {
  project: string
  entry: string
  id: string
  path: string
  generated: boolean
  message: string
}

/**
 * 创建/更新世界观设定条目：
 * - 给 `content` 直接落盘；只给 `brief` 则调用 LLM 生成。
 */
export async function addSetting(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  signal: AbortSignal,
  args: AddSettingArgs,
): Promise<AddSettingResult> {
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), args.project)
  const now = new Date()
  let entry: SettingEntry
  let generated = false
  if (args.content !== undefined && args.content.trim().length > 0) {
    const title = (args.title ?? '').trim() || slugify(args.brief ?? '设定')
    entry = {
      id: slugify(title),
      kind: args.kind?.trim() || 'other',
      title,
      content: args.content.trim(),
      updatedAt: now.toISOString(),
    }
  } else {
    const brief = args.brief?.trim() ?? ''
    if (brief.length === 0) throw new NovelError('需要提供 brief（梗概）或完整 content', 'INVALID_STATE')
    const prompt = settingPrompt(project, brief)
    const raw = await generateText(ctx, {
      route: resolveRoute(config, agent),
      system: prompt.system,
      prompt: prompt.user,
      maxTokens: config.sheetMaxTokens,
      temperature: config.temperature,
      signal,
      ...sessionIdOf(agent),
    })
    const parsed = extractJson(raw) as Partial<SettingEntry>
    if (typeof parsed.title !== 'string' || parsed.title.trim().length === 0) {
      throw new NovelError('设定生成结果缺少 title 字段', 'GENERATION_FAILED')
    }
    entry = {
      id: slugify(parsed.title),
      kind: typeof parsed.kind === 'string' ? parsed.kind : 'other',
      title: parsed.title.trim(),
      content: typeof parsed.content === 'string' ? parsed.content : '',
      updatedAt: now.toISOString(),
    }
    generated = true
  }
  const path = await saveSetting(dir, entry, now)
  return {
    project: project.id,
    entry: entry.title,
    id: entry.id,
    path,
    generated,
    message: `已保存设定【${entry.kind}】${entry.title} → ${path}`,
  }
}

/* ────────────────────────────── 大纲 ────────────────────────────── */

export interface GenerateOutlineArgs {
  project: string
  instruction?: string
  volumeCount?: number
  chaptersPerVolume?: number
  /** 已有大纲时是否覆盖。 */
  regen?: boolean
}

export interface GenerateOutlineResult {
  project: string
  synopsis: string
  volumes: number
  chapters: number
  path: string
  message: string
}

/** 校验并规整大纲 JSON（连续编号、补齐字段）。 */
export function normalizeOutline(raw: unknown): NovelOutline {
  const data = raw as Partial<NovelOutline>
  if (typeof data?.synopsis !== 'string' || !Array.isArray(data.volumes) || data.volumes.length === 0) {
    throw new NovelError('大纲 JSON 结构不完整（需要 synopsis 与非空 volumes）', 'OUTLINE_PARSE_FAILED')
  }
  let counter = 1
  const volumes: VolumeOutline[] = data.volumes.map((volume, volumeIndex) => {
    const chapters: ChapterOutline[] = (Array.isArray(volume?.chapters) ? volume.chapters : []).map(chapter => ({
      number: counter++,
      title: typeof chapter?.title === 'string' ? chapter.title.trim() : `第${counter - 1}章`,
      summary: typeof chapter?.summary === 'string' ? chapter.summary.trim() : '',
      beats: Array.isArray(chapter?.beats) ? chapter.beats.map(String) : [],
      cast: Array.isArray(chapter?.cast) ? chapter.cast.map(String) : [],
    }))
    return {
      number: volumeIndex + 1,
      title: typeof volume?.title === 'string' ? volume.title.trim() : `第${volumeIndex + 1}卷`,
      summary: typeof volume?.summary === 'string' ? volume.summary.trim() : '',
      chapters,
    }
  })
  const total = volumes.reduce((sum, volume) => sum + volume.chapters.length, 0)
  if (total === 0) throw new NovelError('大纲里没有任何章节', 'OUTLINE_PARSE_FAILED')
  return { synopsis: data.synopsis.trim(), volumes, updatedAt: '' }
}

/** 生成全书大纲（LLM）并落盘。 */
export async function generateOutline(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  signal: AbortSignal,
  args: GenerateOutlineArgs,
): Promise<GenerateOutlineResult> {
  assertPositiveInt(args.volumeCount, 'volumeCount')
  assertPositiveInt(args.chaptersPerVolume, 'chaptersPerVolume')
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), args.project)
  const existing = await loadOutline(dir)
  if (existing !== undefined && args.regen !== true) {
    throw new NovelError('该项目已有大纲；要重新生成请传 regen: true（旧大纲会被覆盖）', 'INVALID_STATE')
  }
  const prompt = outlinePrompt(project, {
    ...(args.instruction === undefined ? {} : { instruction: args.instruction }),
    ...(args.volumeCount === undefined ? {} : { volumeCount: args.volumeCount }),
    ...(args.chaptersPerVolume === undefined ? {} : { chaptersPerVolume: args.chaptersPerVolume }),
  })
  const raw = await generateText(ctx, {
    route: resolveRoute(config, agent),
    system: prompt.system,
    prompt: prompt.user,
    maxTokens: config.outlineMaxTokens,
    temperature: config.temperature,
    signal,
    ...sessionIdOf(agent),
  })
  const outline = normalizeOutline(extractJson(raw))
  await saveOutline(dir, outline, project)
  const chapters = flattenChapters(outline).length
  return {
    project: project.id,
    synopsis: truncate(outline.synopsis, 200),
    volumes: outline.volumes.length,
    chapters,
    path: `${dir}/outline.json`,
    message: `大纲已生成：${outline.volumes.length} 卷 / ${chapters} 章 → ${dir}/outline.json 与 outline.md。下一步：novel_plan_chapter 或 novel_write_chapter 开始连载。`,
  }
}

/* ────────────────────────────── 细纲 ────────────────────────────── */

export interface PlanChapterArgs {
  project: string
  chapter?: number
  instruction?: string
}

export interface PlanChapterResult {
  project: string
  chapter: number
  title: string
  path: string
  message: string
}

/** 确定目标章号：显式指定 > 大纲内第一个未起草章节。 */
async function resolveChapterNumber(dir: string, outline: NovelOutline, requested: number | undefined): Promise<number> {
  const chapters = flattenChapters(outline)
  if (requested !== undefined) {
    assertPositiveInt(requested, 'chapter')
    if (!chapters.some(item => item.number === requested)) {
      throw new NovelError(`大纲里没有第${requested}章（共 ${chapters.length} 章）`, 'CHAPTER_NOT_FOUND')
    }
    return requested
  }
  const records = await loadChapterIndex(dir)
  const drafted = new Set(records.map(item => item.number))
  const next = chapters.find(item => !drafted.has(item.number))
  if (next === undefined) {
    throw new NovelError(
      `大纲内的 ${chapters.length} 章已全部起草。要调整后续剧情请先用 novel_outline（regen）扩展大纲，或手工编辑 outline.json 后继续。`,
      'INVALID_STATE',
    )
  }
  return next.number
}

/** 生成某一章的细纲（LLM）并落盘。 */
export async function planChapter(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  signal: AbortSignal,
  args: PlanChapterArgs,
): Promise<PlanChapterResult> {
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), args.project)
  const outline = await loadOutline(dir)
  if (outline === undefined) {
    throw new NovelError('该项目还没有大纲，先用 novel_outline 生成', 'OUTLINE_NOT_FOUND')
  }
  const number = await resolveChapterNumber(dir, outline, args.chapter)
  const chapters = flattenChapters(outline)
  const chapter = chapters.find(item => item.number === number)
  const prev = await previousChapterContext(dir, number)
  const prompt = planPrompt(project, outline, number, prev, args.instruction)
  const raw = await generateText(ctx, {
    route: resolveRoute(config, agent),
    system: prompt.system,
    prompt: prompt.user,
    maxTokens: config.planMaxTokens,
    temperature: config.temperature,
    signal,
    ...sessionIdOf(agent),
  })
  const path = await writePlan(dir, number, raw)
  return {
    project: project.id,
    chapter: number,
    title: chapter?.title ?? `第${number}章`,
    path,
    message: `第${number}章细纲已生成 → ${path}。确认后用 novel_write_chapter 写正文。`,
  }
}

/* ────────────────────────────── 正文 ────────────────────────────── */

/**
 * 细纲缺失时自动生成（斜杠命令一键路径用）。
 * @returns 章号、标题、细纲路径，以及本次是否新生成。
 */
export async function ensurePlan(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  signal: AbortSignal,
  projectRef: string,
  chapter?: number,
): Promise<{ project: string; chapter: number; title: string; path: string; generated: boolean }> {
  const { dir } = await resolveProject(resolveRoot(ctx, config, agent), projectRef)
  const outline = await loadOutline(dir)
  if (outline === undefined) {
    throw new NovelError('该项目还没有大纲，先用 novel_outline 生成', 'OUTLINE_NOT_FOUND')
  }
  const number = await resolveChapterNumber(dir, outline, chapter)
  const existing = await readPlan(dir, number)
  const title = flattenChapters(outline).find(item => item.number === number)?.title ?? `第${number}章`
  if (existing !== undefined) {
    return { project: projectRef, chapter: number, title, path: planPath(dir, number), generated: false }
  }
  const planned = await planChapter(ctx, config, agent, signal, { project: projectRef, chapter: number })
  return { ...planned, generated: true }
}

export interface WriteChapterArgs {
  project: string
  chapter?: number
  instruction?: string
  wordTarget?: number
  /** 允许覆盖已起草章节。 */
  overwrite?: boolean
}

export interface WriteChapterResult {
  project: string
  chapter: number
  title: string
  wordCount: number
  path: string
  excerpt: string
  message: string
}

/** 生成章节正文（LLM）并落盘。 */
export async function writeChapter(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  signal: AbortSignal,
  args: WriteChapterArgs,
): Promise<WriteChapterResult> {
  assertPositiveInt(args.wordTarget, 'wordTarget')
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), args.project)
  const outline = await loadOutline(dir)
  if (outline === undefined) {
    throw new NovelError('该项目还没有大纲，先用 novel_outline 生成', 'OUTLINE_NOT_FOUND')
  }
  const number = await resolveChapterNumber(dir, outline, args.chapter)
  const chapters = flattenChapters(outline)
  const chapter = chapters.find(item => item.number === number)
  const records = await loadChapterIndex(dir)
  if (records.some(item => item.number === number) && args.overwrite !== true) {
    throw new NovelError(`第${number}章已有正文；要重写请传 overwrite: true`, 'CHAPTER_EXISTS')
  }
  const plan = await readPlan(dir, number)
  const allCast = await listCharacters(dir)
  const cast = pickCast(allCast, chapter?.cast ?? [])
  const settings = await listSettings(dir)
  const prev = await previousChapterContext(dir, number)
  const wordTarget = args.wordTarget ?? project.chapterWords
  const prompt = writePrompt(
    project, outline, number, plan, cast, settings, prev, args.instruction, wordTarget, config.maxPromptChars,
  )
  const raw = await generateText(ctx, {
    route: resolveRoute(config, agent),
    system: prompt.system,
    prompt: prompt.user,
    maxTokens: config.chapterMaxTokens,
    temperature: config.temperature,
    signal,
    ...sessionIdOf(agent),
  })
  const parsed = parseChapterOutput(raw, chapter?.title ?? `第${number}章`)
  const saved = await writeChapterStore(
    dir, number, parsed.title, parsed.body, summaryOf(chapter, parsed.body), 'draft',
  )
  return {
    project: project.id,
    chapter: number,
    title: parsed.title,
    wordCount: saved.wordCount,
    path: saved.path,
    excerpt: truncate(parsed.body, 300),
    message: `第${number}章《${parsed.title}》已写好（${saved.wordCount} 字）→ ${saved.path}。可用 novel_review 质检，或 novel_revise 润色。`,
  }
}

/* ────────────────────────────── 润色 ────────────────────────────── */

export interface ReviseChapterArgs {
  project: string
  chapter?: number
  instruction: string
}

export interface ReviseChapterResult {
  project: string
  chapter: number
  wordCount: number
  path: string
  message: string
}

/** 按修改意见润色/改写章节（LLM）并落盘为 polished。 */
export async function reviseChapter(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  signal: AbortSignal,
  args: ReviseChapterArgs,
): Promise<ReviseChapterResult> {
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), args.project)
  const records = await loadChapterIndex(dir)
  const latest = records.length === 0 ? undefined : Math.max(...records.map(item => item.number))
  const number = args.chapter ?? latest
  if (number === undefined) throw new NovelError('还没有任何章节可以润色', 'CHAPTER_NOT_FOUND')
  assertPositiveInt(number, 'chapter')
  const text = await readChapter(dir, number)
  const prompt = revisePrompt(project, number, text, args.instruction, config.maxPromptChars)
  const raw = await generateText(ctx, {
    route: resolveRoute(config, agent),
    system: prompt.system,
    prompt: prompt.user,
    maxTokens: config.reviseMaxTokens,
    temperature: Math.max(0.3, config.temperature - 0.3),
    signal,
    ...sessionIdOf(agent),
  })
  const fallbackTitle = records.find(item => item.number === number)?.title ?? `第${number}章`
  const parsed = parseChapterOutput(raw, fallbackTitle)
  const saved = await writeChapterStore(
    dir, number, parsed.title, parsed.body,
    records.find(item => item.number === number)?.summary ?? summaryOf(undefined, parsed.body),
    'polished',
  )
  return {
    project: project.id,
    chapter: number,
    wordCount: saved.wordCount,
    path: saved.path,
    message: `第${number}章已润色（${saved.wordCount} 字）→ ${saved.path}`,
  }
}

/* ────────────────────────────── 质检 ────────────────────────────── */

export interface ReviewChapterArgs {
  project: string
  chapter?: number
}

export interface ReviewChapterResult {
  project: string
  chapter: number
  path: string
  report: string
  message: string
}

/** 质检某一章（LLM）并保存报告。 */
export async function reviewChapter(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  signal: AbortSignal,
  args: ReviewChapterArgs,
): Promise<ReviewChapterResult> {
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), args.project)
  const records = await loadChapterIndex(dir)
  const latest = records.length === 0 ? undefined : Math.max(...records.map(item => item.number))
  const number = args.chapter ?? latest
  if (number === undefined) throw new NovelError('还没有任何章节可以质检', 'CHAPTER_NOT_FOUND')
  assertPositiveInt(number, 'chapter')
  const outline = await loadOutline(dir)
  const empty: NovelOutline = outline ?? { synopsis: '', volumes: [], updatedAt: '' }
  const chapter = flattenChapters(empty).find(item => item.number === number)
  const allCast = await listCharacters(dir)
  const cast = pickCast(allCast, chapter?.cast ?? [])
  const settings = await listSettings(dir)
  const text = await readChapter(dir, number)
  const prompt = reviewPrompt(project, empty, number, text, cast, settings, config.maxPromptChars)
  const report = await generateText(ctx, {
    route: resolveRoute(config, agent),
    system: prompt.system,
    prompt: prompt.user,
    maxTokens: config.reviewMaxTokens,
    temperature: 0.3,
    signal,
    ...sessionIdOf(agent),
  })
  const path = await writeReview(dir, number, report)
  return {
    project: project.id,
    chapter: number,
    path,
    report: truncate(report, 1500),
    message: `第${number}章质检报告 → ${path}`,
  }
}

/* ────────────────────────────── 进度/导出 ────────────────────────────── */

export interface StatusResult {
  project: string
  title: string
  chapters: number
  words: number
  outlinedChapters: number
  draftedChapters: number
  polishedChapters: number
  characters: number
  settings: number
  nextStep: string
  message: string
}

/** 进度报告（不调用 LLM）。 */
export async function statusReport(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  projectRef: string,
): Promise<StatusResult> {
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), projectRef)
  const status = await novelStatus(dir)
  const lines = [
    `《${status.project.title}》（${status.project.genre}）进度：`,
    `大纲章节 ${status.outlinedChapters} · 已起草 ${status.draftedChapters} · 已润色 ${status.polishedChapters}`,
    `正文 ${status.chapters.length} 章 / ${status.totalWords} 字（目标 ${status.project.targetChapters} 章 × 约 ${status.project.chapterWords} 字）`,
    `人物 ${status.characterCount} · 设定 ${status.settingCount}`,
    `下一步：${status.nextStep}`,
    ...status.chapters.slice(-10).map(item => `  第${item.number}章 ${item.title}（${item.wordCount} 字，${item.status}）`),
  ]
  return {
    project: project.id,
    title: status.project.title,
    chapters: status.chapters.length,
    words: status.totalWords,
    outlinedChapters: status.outlinedChapters,
    draftedChapters: status.draftedChapters,
    polishedChapters: status.polishedChapters,
    characters: status.characterCount,
    settings: status.settingCount,
    nextStep: status.nextStep,
    message: lines.join('\n'),
  }
}

export interface ExportResult {
  project: string
  format: string
  path: string
  chapters: number
  words: number
  message: string
}

/** 合并导出全稿（不调用 LLM）。 */
export async function exportProject(
  ctx: Context,
  config: Config,
  agent: Agent | undefined,
  projectRef: string,
  format: 'txt' | 'md',
): Promise<ExportResult> {
  const { project, dir } = await resolveProject(resolveRoot(ctx, config, agent), projectRef)
  const result = await exportNovel(dir, format)
  return {
    project: project.id,
    format,
    path: result.path,
    chapters: result.chapters,
    words: result.words,
    message: `已导出 ${result.chapters} 章 / ${result.words} 字 → ${result.path}`,
  }
}
