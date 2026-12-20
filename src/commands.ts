/**
 * 斜杠命令注册：`/novel-status`、`/novel-write`、`/novel-export`。
 * 命令直接触发流水线，不经过对话模型，适合「一键出下一章」「随手看进度」。
 * @module dsh-plugin-nios/commands
 */

import type { Context } from '@deepseek-ai/cordis'
import type { CommandInvocation, CommandResult } from '@deepseek-ai/dsh-commands'

import type { Config } from './config.ts'
import { NovelError } from './errors.ts'
import { ensurePlan, exportProject, resolveRoot, statusReport, writeChapter } from './pipeline.ts'
import { listProjects } from './store.ts'

/** 期望失败 → 命令错误结果；其他错误继续抛出。 */
function failureOf(error: unknown, signal: AbortSignal): CommandResult | undefined {
  if (signal.aborted) return { kind: 'error', text: '命令已取消。' }
  if (error instanceof NovelError) return { kind: 'error', text: error.message }
  return undefined
}

/** 未指定项目时使用最近更新的项目。 */
async function defaultProjectRef(ctx: Context, config: Config, invocation: CommandInvocation): Promise<string> {
  const root = resolveRoot(ctx, config, invocation.agent)
  const projects = await listProjects(root)
  const first = projects[0]
  if (first === undefined) {
    throw new NovelError('小说库里还没有任何项目：请先在对话里用 novel_create 创建。', 'NOVEL_NOT_FOUND')
  }
  return first.id
}

/** 注册全部 novel 斜杠命令。 */
export function registerCommands(ctx: Context, config: Config): void {
  ctx.commands.register({
    name: 'novel-status',
    description: '查看小说创作进度（最近的项目，或指定项目）',
    input: { hint: '项目 id 或书名（可选）' },
    async handler(invocation): Promise<CommandResult> {
      try {
        const ref = invocation.rawInput.trim().length > 0
          ? invocation.rawInput.trim()
          : await defaultProjectRef(ctx, config, invocation)
        const result = await statusReport(ctx, config, invocation.agent, ref)
        return { kind: 'success', text: result.message }
      } catch (error: unknown) {
        const failure = failureOf(error, invocation.signal)
        if (failure !== undefined) return failure
        throw error
      }
    },
  })

  ctx.commands.register({
    name: 'novel-write',
    description: '直接生成下一章正文（自动补细纲；可指定章号）',
    input: { hint: '章号（可选，缺省为下一章）' },
    async handler(invocation): Promise<CommandResult> {
      try {
        const raw = invocation.rawInput.trim()
        if (raw.length > 0 && !/^\d+$/u.test(raw)) {
          return { kind: 'error', text: '用法：/novel-write [章号]。写指定项目的章节请在对话里用 novel_write_chapter 工具。' }
        }
        const chapter = raw.length > 0 ? Number(raw) : undefined
        const ref = await defaultProjectRef(ctx, config, invocation)
        const plan = await ensurePlan(ctx, config, invocation.agent, invocation.signal, ref, chapter)
        const result = await writeChapter(ctx, config, invocation.agent, invocation.signal, {
          project: ref,
          chapter: plan.chapter,
        })
        return { kind: 'success', text: result.message }
      } catch (error: unknown) {
        const failure = failureOf(error, invocation.signal)
        if (failure !== undefined) return failure
        throw error
      }
    },
  })

  ctx.commands.register({
    name: 'novel-export',
    description: '合并导出全稿为单个 txt 文件（最近的项目）',
    input: { hint: '项目 id 或书名（可选）' },
    async handler(invocation): Promise<CommandResult> {
      try {
        const ref = invocation.rawInput.trim().length > 0
          ? invocation.rawInput.trim()
          : await defaultProjectRef(ctx, config, invocation)
        const result = await exportProject(ctx, config, invocation.agent, ref, 'txt')
        return { kind: 'success', text: result.message }
      } catch (error: unknown) {
        const failure = failureOf(error, invocation.signal)
        if (failure !== undefined) return failure
        throw error
      }
    },
  })
}
