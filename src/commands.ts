/**
 * 斜杠命令：/novel-status（盘点）· /novel-settle（本场可执行行动）。
 * 命令只是把引擎的只读报告递到手边，不做任何写入。
 * @module dsh-plugin-nios/commands
 */

import type { CommandInvocation, CommandResult } from '@deepseek-ai/dsh-commands'

import type { Config } from './config.ts'
import { target } from './engine/index.js'
import { ensureHome } from './runtime.ts'

type Ctx = Parameters<typeof ensureHome>[0] & {
  commands: { register(command: { name: string; description: string; execute(inv: CommandInvocation): Promise<CommandResult> }): void }
}

export function registerCommands(ctx: Ctx, config: Config): void {
  const ready = (inv: CommandInvocation) => {
    const root = ensureHome(ctx, config)
    const book = target((inv.agent as { session?: { id?: string } } | undefined)?.session?.id)
    return { root, book }
  }
  ctx.commands.register({
    name: 'novel-status',
    description: '盘点当前书：账本状态、下一章必然要处理的事、陈欠点名、合同自检。可带章号：/novel-status 3',
    async execute(inv) {
      try {
        const { root, book } = ready(inv)
        const { storyTool } = await import('./engine/story-tool.js')
        const chapter = Number(String(inv.rawInput ?? '').trim()) || 0
        return { kind: 'success', text: await storyTool(root, book, 'report', JSON.stringify({ chapter })) }
      } catch (error) {
        return { kind: 'error', text: (error as Error).message }
      }
    },
  })
  ctx.commands.register({
    name: 'novel-settle',
    description: '看本场谁能做什么：/novel-settle 在场人物id（空格分隔）。结算意图用 novel_story scene。',
    async execute(inv) {
      try {
        const { root, book } = ready(inv)
        const present = String(inv.rawInput ?? '').trim().split(/\s+/).filter(Boolean)
        const { storyTool } = await import('./engine/story-tool.js')
        return { kind: 'success', text: await storyTool(root, book, 'scene', JSON.stringify({ present })) }
      } catch (error) {
        return { kind: 'error', text: (error as Error).message }
      }
    },
  })
}
