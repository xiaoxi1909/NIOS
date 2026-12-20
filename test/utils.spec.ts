import { describe, expect, it } from 'vitest'

import { NovelError } from '../src/errors.ts'
import {
  assertPositiveInt, chapterFileName, countWords, extractJson, slugify, truncate,
} from '../src/utils.ts'

describe('slugify', () => {
  it('保留中文字符', () => {
    expect(slugify('凡人修仙传')).toBe('凡人修仙传')
  })

  it('折叠英文与符号为短横线', () => {
    expect(slugify('My Novel: Book 1!')).toBe('my-novel-book-1')
  })

  it('空输入回退为 book', () => {
    expect(slugify('！！！')).toBe('book')
    expect(slugify('')).toBe('book')
  })

  it('去掉首尾短横线', () => {
    expect(slugify('  诡秘之主  ')).toBe('诡秘之主')
  })
})

describe('countWords', () => {
  it('按网文口径统计非空白字符', () => {
    expect(countWords('我 在 修仙')).toBe(4)
    expect(countWords('hello world')).toBe(10)
    expect(countWords('')).toBe(0)
  })
})

describe('chapterFileName', () => {
  it('四位补零', () => {
    expect(chapterFileName(1)).toBe('0001.md')
    expect(chapterFileName(42)).toBe('0042.md')
    expect(chapterFileName(1234)).toBe('1234.md')
  })
})

describe('truncate', () => {
  it('不超预算原样返回', () => {
    expect(truncate('abc', 5)).toBe('abc')
  })

  it('超长截断并加省略号', () => {
    expect(truncate('abcdef', 3)).toBe('ab…')
    expect(truncate('abcdef', 3).length).toBe(3)
  })
})

describe('extractJson', () => {
  it('解析 json 围栏内容', () => {
    expect(extractJson('前置说明\n```json\n{"a": 1}\n```\n后记')).toEqual({ a: 1 })
  })

  it('解析无围栏的裸 JSON', () => {
    expect(extractJson('结果如下 {"a": [1, 2], "b": {"c": 3}} 以上')).toEqual({ a: [1, 2], b: { c: 3 } })
  })

  it('容忍尾逗号', () => {
    expect(extractJson('```json\n{"a": 1,}\n```')).toEqual({ a: 1 })
  })

  it('解析 JSON 数组', () => {
    expect(extractJson('[1, 2, 3]')).toEqual([1, 2, 3])
  })

  it('字符串里的括号不干扰扫描', () => {
    expect(extractJson('{"s": "括号}也不怕", "n": 2}')).toEqual({ s: '括号}也不怕', n: 2 })
  })

  it('找不到 JSON 时抛 NovelError', () => {
    expect(() => extractJson('完全不是 JSON')).toThrowError(NovelError)
    try {
      extractJson('完全不是 JSON')
    } catch (error) {
      expect((error as NovelError).code).toBe('OUTLINE_PARSE_FAILED')
    }
  })
})

describe('assertPositiveInt', () => {
  it('允许 undefined', () => {
    expect(() => assertPositiveInt(undefined, 'x')).not.toThrow()
  })

  it('拒绝零与负数与小数', () => {
    expect(() => assertPositiveInt(0, 'x')).toThrowError(NovelError)
    expect(() => assertPositiveInt(-1, 'x')).toThrowError(NovelError)
    expect(() => assertPositiveInt(1.5, 'x')).toThrowError(NovelError)
    expect(() => assertPositiveInt(3, 'x')).not.toThrow()
  })
})
