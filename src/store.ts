/**
 * 小说库持久化：`<工作目录>/<rootDir>/<项目id>/` 下的 JSON 与 Markdown。
 * @module dsh-plugin-nios/store
 */

import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

import type {
  ChapterOutline, ChapterRecord, CharacterSheet, NovelOutline, NovelProject, NovelStatus,
  SettingEntry,
} from './types.ts'
import { NovelError } from './errors.ts'
import { chapterFileName, countWords, dateStamp, slugify, truncate } from './utils.ts'

/** 创建项目需要的输入。 */
export interface CreateProjectInput {
  title: string
  premise: string
  genre: string
  style: string
  pov: string
  targetChapters: number
  chapterWords: number
}

/** 小说库根目录（绝对路径）。 */
export function novelRoot(baseDir: string, rootDir: string): string {
  return join(baseDir, rootDir)
}

/** 项目目录路径。 */
export function projectDir(root: string, id: string): string {
  return join(root, id)
}

/** 读取一个 JSON 文件，不存在时返回 undefined。 */
async function readJson<T>(path: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/** 原子写入 JSON（先写临时文件再改名）。 */
async function writeJson(path: string, value: unknown): Promise<void> {
  const tmp = `${path}.tmp`
  await writeFile(tmp, `${JSON.stringify(value, undefined, 2)}\n`, 'utf8')
  await rename(tmp, path)
}

/** 写入文本文件（自动建目录）。 */
async function writeText(path: string, text: string): Promise<void> {
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, text, 'utf8')
}

/** 列出库内全部项目（按更新时间倒序）。 */
export async function listProjects(root: string): Promise<NovelProject[]> {
  if (!existsSync(root)) return []
  const names = await readdir(root, { withFileTypes: true })
  const projects: NovelProject[] = []
  for (const entry of names) {
    if (!entry.isDirectory()) continue
    const project = await readJson<NovelProject>(join(root, entry.name, 'project.json'))
    if (project !== undefined) projects.push(project)
  }
  projects.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
  return projects
}

/**
 * 创建新书项目：建目录骨架并写入 `project.json`。
 * @returns 项目元数据与其目录绝对路径。
 */
export async function createProject(
  root: string,
  input: CreateProjectInput,
  now: Date = new Date(),
): Promise<{ project: NovelProject; dir: string }> {
  let id = slugify(input.title)
  for (let suffix = 2; existsSync(projectDir(root, id)); suffix += 1) {
    id = `${slugify(input.title)}-${suffix}`
  }
  const dir = projectDir(root, id)
  const project: NovelProject = {
    id,
    title: input.title,
    premise: input.premise,
    genre: input.genre,
    style: input.style,
    pov: input.pov,
    targetChapters: input.targetChapters,
    chapterWords: input.chapterWords,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
  for (const sub of ['', 'characters', 'settings', 'chapters', 'plans', 'reviews', 'exports']) {
    await mkdir(join(dir, sub), { recursive: true })
  }
  await writeJson(join(dir, 'project.json'), project)
  return { project, dir }
}

/**
 * 按引用定位项目：精确 id → 精确书名 → 书名片段。
 * @throws {@link NovelError} `NOVEL_NOT_FOUND` 找不到或歧义时。
 */
export async function resolveProject(root: string, ref: string): Promise<{ project: NovelProject; dir: string }> {
  const needle = ref.trim()
  const projects = await listProjects(root)
  const byId = projects.find(p => p.id === needle)
  const byTitle = projects.find(p => p.title === needle)
  const byFragment = projects.filter(p => p.title.includes(needle) || p.id.includes(needle))
  const match = byId ?? byTitle ?? (byFragment.length === 1 ? byFragment[0] : undefined)
  if (match === undefined) {
    const known = projects.map(p => `${p.id}（${p.title}）`).join('、')
    const hint = byFragment.length > 1 ? `「${needle}」匹配到多个项目` : `找不到项目「${needle}」`
    throw new NovelError(
      `${hint}。现有项目：${known.length > 0 ? known : '（无）'}。先用 novel_create 创建，或用精确 id 引用。`,
      'NOVEL_NOT_FOUND',
    )
  }
  return { project: match, dir: projectDir(root, match.id) }
}

/** 读取项目元数据。 */
export async function loadProject(dir: string): Promise<NovelProject> {
  const project = await readJson<NovelProject>(join(dir, 'project.json'))
  if (project === undefined) throw new NovelError(`项目文件缺失：${dir}`, 'NOVEL_NOT_FOUND')
  return project
}

/** 更新项目元数据（刷新 updatedAt）。 */
export async function saveProject(dir: string, project: NovelProject, now: Date = new Date()): Promise<void> {
  await writeJson(join(dir, 'project.json'), { ...project, updatedAt: now.toISOString() })
}

/** 读取大纲，未生成时返回 undefined。 */
export async function loadOutline(dir: string): Promise<NovelOutline | undefined> {
  return readJson<NovelOutline>(join(dir, 'outline.json'))
}

/** 大纲按卷平铺后的全书章节列表（连续编号）。 */
export function flattenChapters(outline: NovelOutline): ChapterOutline[] {
  return outline.volumes.flatMap(volume => volume.chapters)
}

/** 大纲 → 人类可读 Markdown。 */
export function outlineToMarkdown(outline: NovelOutline, project: NovelProject): string {
  const lines: string[] = [
    `# 《${project.title}》大纲`,
    '',
    `> 题材：${project.genre}　文风：${project.style}　视角：${project.pov}`,
    `> 目标：${project.targetChapters} 章 × 约 ${project.chapterWords} 字`,
    '',
    '## 全书主线',
    '',
    outline.synopsis,
    '',
  ]
  for (const volume of outline.volumes) {
    lines.push(`## 第${volume.number}卷 ${volume.title}`, '', volume.summary, '')
    for (const chapter of volume.chapters) {
      lines.push(`### 第${chapter.number}章 ${chapter.title}`, '', chapter.summary, '')
      if (chapter.beats.length > 0) {
        lines.push(...chapter.beats.map(beat => `- ${beat}`), '')
      }
      if (chapter.cast.length > 0) {
        lines.push(`出场：${chapter.cast.join('、')}`, '')
      }
    }
  }
  return lines.join('\n')
}

/** 保存大纲（JSON + Markdown 同步落盘）。 */
export async function saveOutline(
  dir: string,
  outline: NovelOutline,
  project: NovelProject,
  now: Date = new Date(),
): Promise<void> {
  const stamped: NovelOutline = { ...outline, updatedAt: now.toISOString() }
  await writeJson(join(dir, 'outline.json'), stamped)
  await writeText(join(dir, 'outline.md'), `${outlineToMarkdown(stamped, project)}\n`)
}

/** 全部人物小传。 */
export async function listCharacters(dir: string): Promise<CharacterSheet[]> {
  const base = join(dir, 'characters')
  if (!existsSync(base)) return []
  const files = (await readdir(base)).filter(name => name.endsWith('.json')).sort()
  const sheets: CharacterSheet[] = []
  for (const file of files) {
    const sheet = await readJson<CharacterSheet>(join(base, file))
    if (sheet !== undefined) sheets.push(sheet)
  }
  return sheets
}

/** 保存人物小传，返回文件绝对路径。 */
export async function saveCharacter(
  dir: string,
  sheet: CharacterSheet,
  now: Date = new Date(),
): Promise<string> {
  const path = join(dir, 'characters', `${sheet.id}.json`)
  await writeJson(path, { ...sheet, updatedAt: now.toISOString() })
  return path
}

/** 全部世界观设定条目。 */
export async function listSettings(dir: string): Promise<SettingEntry[]> {
  const base = join(dir, 'settings')
  if (!existsSync(base)) return []
  const files = (await readdir(base)).filter(name => name.endsWith('.json')).sort()
  const entries: SettingEntry[] = []
  for (const file of files) {
    const entry = await readJson<SettingEntry>(join(base, file))
    if (entry !== undefined) entries.push(entry)
  }
  return entries
}

/** 保存世界观设定条目，返回文件绝对路径。 */
export async function saveSetting(
  dir: string,
  entry: SettingEntry,
  now: Date = new Date(),
): Promise<string> {
  const path = join(dir, 'settings', `${entry.id}.json`)
  await writeJson(path, { ...entry, updatedAt: now.toISOString() })
  return path
}

/** 章节索引（不存在时为空表）。 */
export async function loadChapterIndex(dir: string): Promise<ChapterRecord[]> {
  return (await readJson<ChapterRecord[]>(join(dir, 'chapters', 'index.json'))) ?? []
}

/** 写入章节索引。 */
async function saveChapterIndex(dir: string, records: ChapterRecord[]): Promise<void> {
  await writeJson(join(dir, 'chapters', 'index.json'), records)
}

/** 章节正文的绝对路径。 */
export function chapterPath(dir: string, number: number): string {
  return join(dir, 'chapters', chapterFileName(number))
}

/** 细纲的绝对路径。 */
export function planPath(dir: string, number: number): string {
  return join(dir, 'plans', chapterFileName(number))
}

/** 质检报告的绝对路径。 */
export function reviewPath(dir: string, number: number): string {
  return join(dir, 'reviews', chapterFileName(number))
}

/** 读取章节正文；未写过时抛 {@link NovelError} `CHAPTER_NOT_FOUND`。 */
export async function readChapter(dir: string, number: number): Promise<string> {
  try {
    return await readFile(chapterPath(dir, number), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new NovelError(`第${number}章还没有正文，先用 novel_write_chapter 生成`, 'CHAPTER_NOT_FOUND')
    }
    throw error
  }
}

/** 读取章节细纲（可选）。 */
export async function readPlan(dir: string, number: number): Promise<string | undefined> {
  try {
    return await readFile(planPath(dir, number), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/** 保存章节细纲。 */
export async function writePlan(dir: string, number: number, text: string): Promise<string> {
  const path = planPath(dir, number)
  await writeText(path, text.trimEnd() + '\n')
  return path
}

/** 保存质检报告。 */
export async function writeReview(dir: string, number: number, text: string): Promise<string> {
  const path = reviewPath(dir, number)
  await writeText(path, text.trimEnd() + '\n')
  return path
}

/**
 * 写入（或覆盖）章节正文并更新索引。
 * @param summary - 章末后写入索引的一句话摘要。
 * @param status - draft / polished。
 * @returns 文件绝对路径与字数。
 */
export async function writeChapter(
  dir: string,
  number: number,
  title: string,
  body: string,
  summary: string,
  status: string,
  now: Date = new Date(),
): Promise<{ path: string; wordCount: number }> {
  const path = chapterPath(dir, number)
  await writeText(path, `# 第${number}章 ${title}\n\n${body.trim()}\n`)
  const records = await loadChapterIndex(dir)
  const record: ChapterRecord = {
    number,
    title,
    wordCount: countWords(body),
    status,
    summary,
    file: `chapters/${chapterFileName(number)}`,
    updatedAt: now.toISOString(),
  }
  const next = records.filter(item => item.number !== number)
  next.push(record)
  next.sort((a, b) => a.number - b.number)
  await saveChapterIndex(dir, next)
  return { path, wordCount: record.wordCount }
}

/** 上一章承接信息：章节摘要 + 结尾片段。 */
export async function previousChapterContext(
  dir: string,
  number: number,
  tailChars = 1200,
): Promise<{ summary: string; tail: string } | undefined> {
  if (number <= 1) return undefined
  const records = await loadChapterIndex(dir)
  const record = records.find(item => item.number === number - 1)
  if (record === undefined) return undefined
  const text = await readChapter(dir, number - 1)
  return {
    summary: record.summary.length > 0 ? record.summary : `（无摘要，参见结尾片段）第${number - 1}章《${record.title}》`,
    tail: truncate(text.trim(), tailChars),
  }
}

/** 进度报告所需信息汇总。 */
export async function novelStatus(dir: string): Promise<NovelStatus> {
  const project = await loadProject(dir)
  const outline = await loadOutline(dir)
  const chapters = await loadChapterIndex(dir)
  const characters = await listCharacters(dir)
  const settings = await listSettings(dir)
  const drafted = chapters.filter(item => item.status !== 'outlined')
  const polished = chapters.filter(item => item.status === 'polished')
  const outlinedChapters = outline === undefined ? 0 : flattenChapters(outline).length
  const nextNumber = chapters.length === 0 ? 1 : Math.max(...chapters.map(item => item.number)) + 1
  const nextStep = outline === undefined
    ? '先用 novel_outline 生成全书大纲'
    : nextNumber > project.targetChapters
      ? '全书章节已完成，可用 novel_export 导出'
      : `用 novel_plan_chapter / novel_write_chapter 继续第${nextNumber}章`
  return {
    project,
    outlinedChapters,
    draftedChapters: drafted.length,
    polishedChapters: polished.length,
    totalWords: chapters.reduce((sum, item) => sum + item.wordCount, 0),
    chapters,
    characterCount: characters.length,
    settingCount: settings.length,
    nextStep,
  }
}

/**
 * 合并导出全稿。
 * @param format - `txt`（纯文本）或 `md`（Markdown）。
 * @returns 导出文件绝对路径。
 */
export async function exportNovel(
  dir: string,
  format: 'txt' | 'md',
  now: Date = new Date(),
): Promise<{ path: string; chapters: number; words: number }> {
  const project = await loadProject(dir)
  const records = await loadChapterIndex(dir)
  if (records.length === 0) throw new NovelError('还没有任何章节正文，先用 novel_write_chapter 生成', 'INVALID_STATE')
  const parts: string[] = [`《${project.title}》`, '', project.premise, '']
  for (const record of records) {
    const body = await readChapter(dir, record.number)
    if (format === 'md') {
      parts.push(body.trim(), '')
    } else {
      parts.push(`第${record.number}章 ${record.title}`, '', body.replace(/^# .*$/mu, '').trim(), '')
    }
  }
  const words = records.reduce((sum, item) => sum + item.wordCount, 0)
  const fileName = `${project.id}-${dateStamp(now)}.${format}`
  const path = join(dir, 'exports', fileName)
  await writeText(path, `${parts.join('\n').trim()}\n`)
  return { path, chapters: records.length, words }
}

/** 删除整个项目目录（未使用，为完整性保留）。 */
export async function removeProject(root: string, id: string): Promise<void> {
  await rm(projectDir(root, id), { recursive: true, force: true })
}
