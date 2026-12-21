/**
 * 插件配置：唯一参数是书库目录。
 * 生成参数、文风指导等随旧流水线退役——模型在会话里写作，工具只算数与记账。
 * @module dsh-plugin-nios/config
 */

import Schema from '@deepseek-ai/schemastery'

export interface Config {
  /** 工作区内小说库目录（相对会话工作目录）。 */
  rootDir: string
}

export const Config: Schema<Config> = Schema.object({
  rootDir: Schema.string().default('novels'),
})
