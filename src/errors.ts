/**
 * NIOS 预期失败的稳定错误码（HarnessError 子类）。
 * @module dsh-plugin-nios/errors
 */

import { HarnessError } from '@deepseek-ai/dsh-llm'

/** NIOS 业务错误码。 */
export type NovelErrorCode =
  | 'NOVEL_NOT_FOUND'
  | 'NOVEL_EXISTS'
  | 'OUTLINE_NOT_FOUND'
  | 'CHAPTER_NOT_FOUND'
  | 'CHAPTER_EXISTS'
  | 'INVALID_STATE'
  | 'NO_MODEL_ROUTE'
  | 'GENERATION_FAILED'
  | 'GENERATION_ABORTED'
  | 'OUTLINE_PARSE_FAILED'

/** 抛出即成为工具调用的 `isError` 结果，`code` 保持稳定可判别。 */
export class NovelError extends HarnessError {
  constructor(message: string, code: NovelErrorCode, options?: ErrorOptions) {
    super(message, code, options)
  }
}
