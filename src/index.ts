/**
 * NIOS · 长篇网文创作工坊（DeepSeek Harness 插件）。
 *
 * 产品内核 = NovelOS-alpha68 故事引擎（src/engine/）：故事合同、事件账本、
 * 五类意图结算、本章任务包、期待债务、草稿版本。工具只算数与记账，正文由作者与模型在会话里写。
 * @module dsh-plugin-nios
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-commands'
import type {} from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'

import { registerCommands } from './commands.ts'
import type { Config as NiosConfig } from './config.ts'
import { register } from './engine/index.js'
import { ensureHome } from './runtime.ts'

export const name = 'nios'
export const inject = ['tools', 'commands', 'workingDirectory']

/** 插件配置（schema 默认值见 `src/config.ts`）。 */
export { Config } from './config.ts'

/** 注册全局只读面、串行写入面与命令。 */
export function apply(ctx: Context, config: NiosConfig): void {
  ensureHome(ctx, config)
  register(ctx, false) // 全局只读面：research / validate / opening / search_assets
  register(ctx, true) // 串行写入面：create / story / draft / confirm / propose / book_facts / context
  registerCommands(ctx as never, config)
}
