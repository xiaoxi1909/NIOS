import { describe, expect, it } from 'vitest'

import {
  characterPrompt, outlinePrompt, planPrompt, reviewPrompt, revisePrompt, settingPrompt, writePrompt,
} from '../src/prompts.ts'
import type { NovelOutline, NovelProject } from '../src/types.ts'

const project: NovelProject = {
  id: 'fan-ren',
  title: '凡人修仙传',
  premise: '山村少年偶入修仙界',
  genre: '玄幻',
  style: '沉稳扎实',
  pov: '第三人称',
  targetChapters: 10,
  chapterWords: 3000,
  createdAt: '',
  updatedAt: '',
}

const outline: NovelOutline = {
  synopsis: '少年成长线',
  volumes: [{
    number: 1,
    title: '初入仙途',
    summary: '起步卷',
    chapters: [{ number: 1, title: '山村少年', summary: '韩立出场', beats: ['获金手指'], cast: ['韩立'] }],
  }],
  updatedAt: '',
}

describe('prompts', () => {
  it('outlinePrompt 包含设定与 JSON 结构', () => {
    const prompt = outlinePrompt(project, { volumeCount: 2, instruction: '节奏快一点' })
    expect(prompt.user).toContain('凡人修仙传')
    expect(prompt.user).toContain('分 2 卷')
    expect(prompt.user).toContain('合计恰好 10 章')
    expect(prompt.user).toContain('节奏快一点')
    expect(prompt.user).toContain('"synopsis"')
  })

  it('planPrompt 包含大纲与承接块', () => {
    const prompt = planPrompt(project, outline, 1, { summary: '前情', tail: '结尾原文' }, '突出悬念')
    expect(prompt.user).toContain('山村少年')
    expect(prompt.user).toContain('前情')
    expect(prompt.user).toContain('章末钩子')
    expect(prompt.user).toContain('突出悬念')
  })

  it('writePrompt 注入细纲、人物、设定与写作要求', () => {
    const prompt = writePrompt(
      project,
      outline,
      1,
      '细纲内容',
      [{
        id: 'han-li', name: '韩立', aliases: [], role: 'protagonist', summary: '草根修士',
        personality: '隐忍', background: '山村', abilities: ['掌天瓶'], relationships: [],
        arc: '成仙', updatedAt: '',
      }],
      [{ id: 'sys', kind: 'system', title: '境界', content: '炼气筑基', updatedAt: '' }],
      undefined,
      '开篇要抓人',
      3000,
      60000,
    )
    expect(prompt.user).toContain('细纲内容')
    expect(prompt.user).toContain('韩立')
    expect(prompt.user).toContain('境界')
    expect(prompt.user).toContain('第一章')
    expect(prompt.user).toContain('开篇要抓人')
    expect(prompt.user).toContain('# 第N章')
    expect(prompt.user).toContain('本章是全书第一章')
  })

  it('revisePrompt 要求输出完整章节', () => {
    const prompt = revisePrompt(project, 3, '原文……', '压缩对话', 60000)
    expect(prompt.user).toContain('压缩对话')
    expect(prompt.user).toContain('原文……')
    expect(prompt.user).toContain('完整章节正文')
  })

  it('reviewPrompt 覆盖五个审查维度', () => {
    const prompt = reviewPrompt(project, outline, 1, '正文', [], [], 60000)
    for (const dim of ['设定一致性', '大纲偏差', '节奏与爽点', '文笔', '章末钩子']) {
      expect(prompt.user).toContain(dim)
    }
    expect(prompt.user).toContain('严重度')
  })

  it('characterPrompt 与 settingPrompt 输出 JSON 结构', () => {
    expect(characterPrompt(project, '主角').user).toContain('"relationships"')
    expect(settingPrompt(project, '力量体系').user).toContain('"kind"')
  })
})
