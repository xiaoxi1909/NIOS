/**
 * 纯函数工具：slug、字数统计、JSON 抽取等。
 * @module dsh-plugin-nios/utils
 */

import { NovelError } from './errors.ts'

/**
 * 把标题转成目录 slug：保留中日韩字符与字母数字，其余折叠为 `-`。
 * @param title - 书名或条目标题。
 * @returns 非空 slug（极端情况下回退为 `book`）。
 */
export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return slug.length > 0 ? slug : 'book'
}

/** 中文网文字数口径：去掉全部空白后的字符数。 */
export function countWords(text: string): number {
  return text.replace(/\s+/gu, '').length
}

/** 章号 → 文件名序号（四位补零）。 */
export function chapterFileName(number: number): string {
  return `${String(number).padStart(4, '0')}.md`
}

/** 简单的 ISO 日期（仅用于文件名）。 */
export function dateStamp(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/**
 * 从模型输出中抽取第一个合法 JSON 对象/数组。
 * 优先取 ```json 围栏内容，其次取裸文本中第一个平衡的花括号块；
 * 容忍尾逗号等轻微格式问题。
 * @param text - 模型原始输出。
 * @returns 解析出的 JSON 值。
 * @throws {@link NovelError} `OUTLINE_PARSE_FAILED` 找不到合法 JSON 时。
 */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/iu.exec(text)
  const candidates: string[] = []
  if (fenced?.[1] !== undefined) candidates.push(fenced[1])
  candidates.push(text)
  for (const candidate of candidates) {
    const start = candidate.search(/[{[]/u)
    if (start === -1) continue
    const sliced = candidate.slice(start)
    for (const end of balancedEnds(sliced)) {
      const parsed = tryParse(sliced.slice(0, end))
      if (parsed !== undefined) return parsed
    }
  }
  throw new NovelError('模型输出中找不到合法 JSON，请重试或调整 instruction', 'OUTLINE_PARSE_FAILED')
}

/** 从起点开始所有平衡收尾位置（由近及远），最多回溯 64 个候选。 */
function* balancedEnds(text: string): Generator<number> {
  const open = text[0]
  const close = open === '{' ? '}' : ']'
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] as string
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === open) depth += 1
    else if (ch === close) {
      depth -= 1
      if (depth === 0) yield i + 1
    }
  }
}

/** 容错解析：先严格解析，再剥掉尾逗号重试。 */
function tryParse(raw: string): unknown | undefined {
  try {
    return JSON.parse(raw)
  } catch {
    try {
      return JSON.parse(raw.replace(/,\s*([}\]])/gu, '$1'))
    } catch {
      return undefined
    }
  }
}

/**
 * 在指定字符预算内截断文本（保留头部），超长时追加省略标记。
 * @param text - 原文。
 * @param maxChars - 字符预算（≥省略标记长度）。
 */
export function truncate(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  return `${text.slice(0, Math.max(0, maxChars - 1))}…`
}

/** 校验正整数（工具层无法用 schema 表达的跨字段约束）。 */
export function assertPositiveInt(value: number | undefined, label: string): void {
  if (value !== undefined && (!Number.isInteger(value) || value < 1)) {
    throw new NovelError(`${label} 必须是正整数，收到 ${String(value)}`, 'INVALID_STATE')
  }
}
