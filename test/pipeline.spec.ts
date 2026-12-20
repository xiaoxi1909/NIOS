import { describe, expect, it } from 'vitest'

import { NovelError } from '../src/errors.ts'
import { normalizeOutline, parseChapterOutput } from '../src/pipeline.ts'
import { pickCast } from '../src/prompts.ts'
import type { CharacterSheet } from '../src/types.ts'

describe('parseChapterOutput', () => {
  it('解析「# 第N章 标题」抬头', () => {
    const parsed = parseChapterOutput('# 第12章 山村少年\n\n韩立站在山门前。', '回退标题')
    expect(parsed.title).toBe('山村少年')
    expect(parsed.body).toBe('韩立站在山门前。')
  })

  it('解析纯「# 标题」抬头', () => {
    const parsed = parseChapterOutput('# 山村少年\n正文', '回退标题')
    expect(parsed.title).toBe('山村少年')
    expect(parsed.body).toBe('正文')
  })

  it('没有抬头时用回退标题', () => {
    const parsed = parseChapterOutput('直接就是正文。', '回退标题')
    expect(parsed.title).toBe('回退标题')
    expect(parsed.body).toBe('直接就是正文。')
  })
})

describe('normalizeOutline', () => {
  it('全书章节连续编号并补齐字段', () => {
    const outline = normalizeOutline({
      synopsis: '主线剧情',
      volumes: [
        {
          title: '卷一',
          summary: 's1',
          chapters: [{ title: '章一', summary: 'a', beats: ['b1'], cast: ['韩立'] }, { title: '章二' }],
        },
        { title: '卷二', chapters: [{ title: '章三', summary: 'c' }] },
      ],
    })
    expect(outline.synopsis).toBe('主线剧情')
    const flat = outline.volumes.flatMap(v => v.chapters)
    expect(flat.map(c => c.number)).toEqual([1, 2, 3])
    expect(flat[1]?.summary).toBe('')
    expect(flat[1]?.beats).toEqual([])
    expect(outline.volumes[0]?.number).toBe(1)
  })

  it('结构不完整时抛 OUTLINE_PARSE_FAILED', () => {
    expect(() => normalizeOutline({ synopsis: 'x', volumes: [] })).toThrowError(NovelError)
    expect(() => normalizeOutline({ volumes: [{}] })).toThrowError(NovelError)
  })
})

describe('pickCast', () => {
  const sheet = (name: string, role: string, aliases: string[] = []): CharacterSheet => ({
    id: name, name, aliases, role, summary: '', personality: '', background: '',
    abilities: [], relationships: [], arc: '', updatedAt: '',
  })

  it('挑选出场人物，并始终带上主角与反派', () => {
    const cast = pickCast(
      [sheet('韩立', 'protagonist'), sheet('墨大夫', 'supporting'), sheet('反派甲', 'antagonist'), sheet('路人', 'supporting')],
      ['墨大夫'],
    )
    expect(cast.map(c => c.name).sort()).toEqual(['反派甲', '墨大夫', '韩立'].sort())
  })

  it('别名匹配', () => {
    const cast = pickCast([sheet('韩立', 'protagonist', ['韩老魔'])], ['韩老魔'])
    expect(cast.map(c => c.name)).toContain('韩立')
  })
})
