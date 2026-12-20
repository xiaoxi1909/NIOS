import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { NovelError } from '../src/errors.ts'
import {
  createProject, exportNovel, flattenChapters, listProjects, loadOutline, loadProject, novelRoot, novelStatus,
  previousChapterContext, readChapter, readPlan, resolveProject, saveCharacter, saveOutline, saveSetting,
  writeChapter, writePlan,
} from '../src/store.ts'
import type { CharacterSheet, NovelOutline, SettingEntry } from '../src/types.ts'

const CREATE = {
  title: '凡人修仙传',
  premise: '山村少年偶入修仙界，凭坚韧与机缘一步步登顶。',
  genre: '玄幻',
  style: '沉稳扎实',
  pov: '第三人称',
  targetChapters: 10,
  chapterWords: 3000,
}

describe('store', () => {
  let base: string
  let root: string

  beforeEach(async () => {
    base = await mkdtemp(join(tmpdir(), 'nios-test-'))
    root = novelRoot(base, 'novels')
  })

  afterEach(async () => {
    await rm(base, { recursive: true, force: true })
  })

  it('创建项目并可按 id / 书名 / 片段定位', async () => {
    const { project, dir } = await createProject(root, CREATE)
    expect(project.id).toBe('凡人修仙传')
    expect(dir.endsWith('凡人修仙传')).toBe(true)

    const byId = await resolveProject(root, '凡人修仙传')
    expect(byId.project.title).toBe('凡人修仙传')
    const byFragment = await resolveProject(root, '凡人')
    expect(byFragment.project.id).toBe('凡人修仙传')
  })

  it('书名冲突时追加序号', async () => {
    const first = await createProject(root, CREATE)
    const second = await createProject(root, CREATE)
    expect(first.project.id).toBe('凡人修仙传')
    expect(second.project.id).toBe('凡人修仙传-2')
  })

  it('找不到项目时报错并列出已有项目', async () => {
    await createProject(root, CREATE)
    await expect(resolveProject(root, '不存在')).rejects.toThrowError(NovelError)
  })

  it('多个项目片段歧义时报错', async () => {
    await createProject(root, CREATE)
    await createProject(root, { ...CREATE, title: '凡人修仙录' })
    await expect(resolveProject(root, '凡人')).rejects.toThrowError(NovelError)
  })

  it('listProjects 按更新时间倒序', async () => {
    const a = await createProject(root, CREATE)
    await new Promise(resolve => setTimeout(resolve, 5))
    const b = await createProject(root, { ...CREATE, title: '诡秘之主' })
    const projects = await listProjects(root)
    expect(projects.map(p => p.id)).toEqual([b.project.id, a.project.id])
  })

  it('大纲保存后可读回，章节连续编号', async () => {
    const { project, dir } = await createProject(root, CREATE)
    const outline: NovelOutline = {
      synopsis: '少年成长线',
      volumes: [
        {
          number: 1,
          title: '初入仙途',
          summary: '起步',
          chapters: [
            { number: 1, title: '山村少年', summary: '出场', beats: ['获金手指'], cast: ['韩立'] },
            { number: 2, title: '七玄门', summary: '拜师', beats: [], cast: ['韩立'] },
          ],
        },
        {
          number: 2,
          title: '江湖风波',
          summary: '历练',
          chapters: [{ number: 9, title: '乱局', summary: '冲突', beats: [], cast: [] }],
        },
      ],
      updatedAt: '',
    }
    await saveOutline(dir, outline, project)
    const loaded = await loadOutline(dir)
    expect(loaded).toBeDefined()
    const flat = flattenChapters(loaded as NovelOutline)
    // flattenChapters 忠实保留存储的编号（规整发生在 pipeline.normalizeOutline）
    expect(flat.map(c => c.number)).toEqual([1, 2, 9])
    expect(flat[2]?.title).toBe('乱局')
  })

  it('章节写入、索引更新与上一章承接', async () => {
    const { dir } = await createProject(root, CREATE)
    const saved = await writeChapter(dir, 1, '山村少年', '韩立出生在青牛镇……（正文）', '韩立出场', 'draft')
    expect(saved.wordCount).toBeGreaterThan(0)

    const text = await readChapter(dir, 1)
    expect(text.startsWith('# 第1章 山村少年')).toBe(true)

    const prev = await previousChapterContext(dir, 2)
    expect(prev?.summary).toBe('韩立出场')
    expect(prev?.tail).toContain('青牛镇')

    const none = await previousChapterContext(dir, 1)
    expect(none).toBeUndefined()
  })

  it('未写的章节读取报 CHAPTER_NOT_FOUND', async () => {
    const { dir } = await createProject(root, CREATE)
    await expect(readChapter(dir, 7)).rejects.toThrowError(NovelError)
  })

  it('人物与设定落盘并计数', async () => {
    const { dir } = await createProject(root, CREATE)
    const sheet: CharacterSheet = {
      id: 'han-li',
      name: '韩立',
      aliases: ['韩老魔'],
      role: 'protagonist',
      summary: '谨慎坚毅的草根修士',
      personality: '隐忍、果断',
      background: '山村出身',
      abilities: ['掌天瓶'],
      relationships: [{ name: '墨大夫', relation: '师父' }],
      arc: '从凡人到真仙',
      updatedAt: '',
    }
    const entry: SettingEntry = {
      id: 'system',
      kind: 'system',
      title: '修仙境界',
      content: '炼气、筑基、结丹、元婴……',
      updatedAt: '',
    }
    await saveCharacter(dir, sheet)
    await saveSetting(dir, entry)
    const status = await novelStatus(dir)
    expect(status.characterCount).toBe(1)
    expect(status.settingCount).toBe(1)
  })

  it('进度统计与下一步建议', async () => {
    const { dir } = await createProject(root, CREATE)
    let status = await novelStatus(dir)
    expect(status.nextStep).toContain('novel_outline')

    const outline: NovelOutline = {
      synopsis: '主线',
      volumes: [{
        number: 1, title: '卷一', summary: 's',
        chapters: [{ number: 1, title: '章一', summary: 's', beats: [], cast: [] }],
      }],
      updatedAt: '',
    }
    const project = await loadProject(dir)
    await saveOutline(dir, outline, project)
    status = await novelStatus(dir)
    expect(status.outlinedChapters).toBe(1)
    expect(status.nextStep).toContain('novel_plan_chapter')
  })

  it('导出 txt 与 md', async () => {
    const { dir } = await createProject(root, CREATE)
    await writeChapter(dir, 1, '山村少年', '第一段正文。', '出场', 'draft')
    await writeChapter(dir, 2, '七玄门', '第二段正文。', '拜师', 'draft')

    const txt = await exportNovel(dir, 'txt')
    expect(txt.chapters).toBe(2)
    const { readFile } = await import('node:fs/promises')
    const text = await readFile(txt.path, 'utf8')
    expect(text).toContain('《凡人修仙传》')
    expect(text).toContain('第1章 山村少年')
    expect(text).toContain('第二段正文。')

    const md = await exportNovel(dir, 'md')
    expect(md.path.endsWith('.md')).toBe(true)
  })

  it('没有章节时导出报错', async () => {
    const { dir } = await createProject(root, CREATE)
    await expect(exportNovel(dir, 'txt')).rejects.toThrowError(NovelError)
  })

  it('细纲写入与读取', async () => {
    const { dir } = await createProject(root, CREATE)
    await writePlan(dir, 1, '场景一：青牛镇')
    expect(await readPlan(dir, 1)).toContain('青牛镇')
    expect(await readPlan(dir, 2)).toBeUndefined()
  })
})
