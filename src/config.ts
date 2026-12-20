/**
 * 插件配置：所有可调参数都在这里声明默认值（无硬编码）。
 * @module dsh-plugin-nios/config
 */

import Schema from '@deepseek-ai/schemastery'

/** 通用网文默认文风指导（可在配置中整体替换）。 */
export const DEFAULT_STYLE_GUIDE = [
  '网文节奏：短段落、强代入感、对话推动剧情，避免大段静态描写。',
  '每章都要有明确的冲突推进，并在结尾留下钩子（悬念/反转/新目标）。',
  '人物言行符合各自小传的性格与能力，杜绝战力崩坏与人设漂移。',
  '避免重复用词与口头禅滥用；战斗与情绪场景用动作与细节呈现，少用抽象总结。',
].join('\n')

export interface Config {
  /** 工作区内小说库目录（相对会话工作目录）。 */
  rootDir: string
  /** 文本生成的 provider 路由；留空则跟随当前会话的模型路由。 */
  provider: string
  /** 文本生成的模型 id；留空则跟随当前会话的模型路由。 */
  model: string
  /** 采样温度（网文创作偏高）。 */
  temperature: number
  /** 大纲生成输出 token 上限。 */
  outlineMaxTokens: number
  /** 章节细纲输出 token 上限。 */
  planMaxTokens: number
  /** 正文生成输出 token 上限。 */
  chapterMaxTokens: number
  /** 润色输出 token 上限。 */
  reviseMaxTokens: number
  /** 质检报告输出 token 上限。 */
  reviewMaxTokens: number
  /** 人物/设定自动生成输出 token 上限。 */
  sheetMaxTokens: number
  /** 组装写作上下文时的字符预算上限。 */
  maxPromptChars: number
  /** 附加文风指导（通用模板之外的补充）。 */
  styleGuide: string
}

export const Config: Schema<Config> = Schema.object({
  rootDir: Schema.string().default('novels'),
  provider: Schema.string().default(''),
  model: Schema.string().default(''),
  temperature: Schema.number().default(0.9),
  outlineMaxTokens: Schema.number().default(8192),
  planMaxTokens: Schema.number().default(2048),
  chapterMaxTokens: Schema.number().default(8192),
  reviseMaxTokens: Schema.number().default(8192),
  reviewMaxTokens: Schema.number().default(2048),
  sheetMaxTokens: Schema.number().default(1024),
  maxPromptChars: Schema.number().default(60000),
  styleGuide: Schema.string().default(DEFAULT_STYLE_GUIDE),
})
