/**
 * LLM 调用层：解析模型路由并执行一次性文本生成。
 * @module dsh-plugin-nios/llm
 */

declare module '@deepseek-ai/dsh-llm/types' {
  interface LlmRequestPurposeMap {
    'novel-generate': true
  }
}

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { BlockAssembler, LlmError, createUserMessage } from '@deepseek-ai/dsh-llm'
import type { FinishReason, GenerateOptions, ReasoningEffortId } from '@deepseek-ai/dsh-llm'

import type { Config } from './config.ts'
import { NovelError } from './errors.ts'

/** 一次生成使用的 provider/model 路由。 */
export interface NovelRoute {
  provider: string
  model: string
  reasoningEffort?: ReasoningEffortId
}

/**
 * 解析文本生成路由：优先跟随会话当前模型，其次配置的 provider/model。
 * @throws {@link NovelError} `NO_MODEL_ROUTE` 两者都不可用时。
 */
export function resolveRoute(config: Config, agent: Agent | undefined): NovelRoute {
  const current = agent?.model.current()
  if (current !== undefined && current.provider.length > 0 && current.model.length > 0) {
    return {
      provider: current.provider,
      model: current.model,
      ...(current.reasoningEffort === undefined ? {} : { reasoningEffort: current.reasoningEffort }),
    }
  }
  if (config.provider.length > 0 && config.model.length > 0) {
    return { provider: config.provider, model: config.model }
  }
  throw new NovelError(
    '没有可用的模型路由：请先在会话中选择模型，或在插件配置里设置 provider 与 model。',
    'NO_MODEL_ROUTE',
  )
}

/** 一次性文本生成的输入。 */
export interface GenerateTextInput {
  route: NovelRoute
  system: string
  prompt: string
  maxTokens: number
  temperature: number
  signal: AbortSignal
  sessionId?: GenerateOptions['sessionId']
}

/**
 * 执行一次一次性文本生成（无工具、单轮对话）。
 * @returns 拼接后的纯文本输出。
 * @throws {@link LlmError} 提供方失败时；{@link NovelError} `GENERATION_ABORTED` 取消时。
 */
export async function generateText(ctx: Context, input: GenerateTextInput): Promise<string> {
  const assembler = new BlockAssembler()
  const options: GenerateOptions = {
    provider: input.route.provider,
    model: input.route.model,
    ...(input.route.reasoningEffort === undefined ? {} : { reasoningEffort: input.route.reasoningEffort }),
    messages: [createUserMessage({ content: [{ type: 'text', text: input.prompt }], source: { kind: 'user' } })],
    system: input.system,
    temperature: input.temperature,
    maxTokens: input.maxTokens,
    signal: input.signal,
    purpose: 'novel-generate',
    ...(input.sessionId === undefined ? {} : { sessionId: input.sessionId }),
  }
  for await (const chunk of ctx.llm.stream(options)) assembler.push(chunk)
  const failure = finishFailure(assembler.finish)
  if (failure !== undefined) throw failure
  const text = assembler.blocks().map(block => ('text' in block ? block.text : '')).join('')
  if (text.trim().length === 0) {
    throw new NovelError('模型没有产出任何文本，请重试', 'GENERATION_FAILED')
  }
  return text
}

/** 把终止原因映射为失败错误；正常 stop 返回 undefined。 */
function finishFailure(finish: FinishReason): Error | undefined {
  switch (finish.kind) {
    case 'stop':
    case 'tool-calls':
      return undefined
    case 'aborted':
      return new NovelError('生成已取消', 'GENERATION_ABORTED')
    case 'max-tokens': {
      const error = new NovelError('生成在 token 上限处截断（输出不完整），请提高对应 maxTokens 后重试', 'GENERATION_FAILED')
      return error
    }
    case 'error':
      return LlmError.fromFailure(finish.failure)
    /* v8 ignore next 2 -- FinishReason 是可扩展联合，未知成员按失败处理 */
    default:
      return new NovelError(`未知的生成终止原因：${String(finish)}`, 'GENERATION_FAILED')
  }
}
