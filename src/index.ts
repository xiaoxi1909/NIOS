/**
 * NIOS · 长篇网文小说创作工坊（DeepSeek Harness 插件）。
 *
 * 注册 novel_* 流水线工具与 /novel-* 斜杠命令：
 * 建项目 → 人物/设定 → 大纲 → 细纲 → 正文 → 润色/质检 → 导出，
 * 每一步都是独立调用，天然支持分步确认的创作工作流。
 * @module dsh-plugin-nios
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-commands'
import type {} from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'

import { registerCommands } from './commands.ts'
import type { Config as NiosConfig } from './config.ts'
import { registerTools } from './tools.ts'

export const name = 'nios'
export const inject = ['tools', 'commands', 'llm', 'workingDirectory']

/** 插件配置（schema 默认值见 `src/config.ts`）。 */
export { Config } from './config.ts'

/**
 * 注册工具与命令。
 * @throws {@link Error} provider/model 只给其一时（配置错误要响亮）。
 */
export function apply(ctx: Context, config: NiosConfig): void {
  if ((config.provider.length > 0) !== (config.model.length > 0)) {
    throw new Error('nios 配置错误：provider 与 model 必须同时设置，或同时留空（留空则跟随会话当前模型）')
  }
  registerTools(ctx, config)
  registerCommands(ctx, config)
}
