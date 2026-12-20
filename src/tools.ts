/**
 * Agent 工具注册：novel_* 全流程工具（每个工具 = 流水线的一个确认点）。
 * @module dsh-plugin-nios/tools
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { defineTool } from '@deepseek-ai/dsh-tools'

import type { Config } from './config.ts'
import {
  addCharacter, addSetting, createProject, exportProject, generateOutline, planChapter, reviewChapter,
  reviseChapter, statusReport, writeChapter,
} from './pipeline.ts'

/** 工具执行环境。 */
function envOf(exec: { agent?: Agent; signal: AbortSignal }): { agent: Agent | undefined; signal: AbortSignal } {
  return { agent: exec.agent, signal: exec.signal }
}

/** 统一的纯文本渲染。 */
function text(value: { message: string }): [{ type: 'text'; text: string }] {
  return [{ type: 'text', text: value.message }]
}

/** 注册全部 novel_* 工具。 */
export function registerTools(ctx: Context, config: Config): void {
  ctx.tools.register(defineTool({
    name: 'novel_create',
    description: '创建一个新的长篇小说项目（建立目录骨架与项目档案）。不调用模型。下一步通常是 novel_outline、novel_character 或 novel_setting。',
    parameters: {
      title: { type: 'string', required: true, description: '书名' },
      premise: { type: 'string', required: true, description: '一句话梗概（核心卖点）' },
      genre: { type: 'string', description: '题材标签，如「玄幻」「都市」；默认「通用」' },
      style: { type: 'string', description: '文风描述；默认网络小说主流风格' },
      pov: { type: 'string', description: '叙述视角，如「第三人称」「第一人称」；默认第三人称' },
      targetChapters: { type: 'number', description: '目标章节数，默认 300' },
      chapterWords: { type: 'number', description: '单章目标字数，默认 3000' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', description: '项目 id（后续工具用它引用本书）', required: true },
          title: { type: 'string', required: true },
          path: { type: 'string', description: '项目目录绝对路径', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => text(value),
    },
    async execute(args, exec) {
      const { agent } = envOf(exec)
      return createProject(ctx, config, agent, {
        title: args.title,
        premise: args.premise,
        ...(args.genre === undefined ? {} : { genre: args.genre }),
        ...(args.style === undefined ? {} : { style: args.style }),
        ...(args.pov === undefined ? {} : { pov: args.pov }),
        ...(args.targetChapters === undefined ? {} : { targetChapters: args.targetChapters }),
        ...(args.chapterWords === undefined ? {} : { chapterWords: args.chapterWords }),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_character',
    description: '创建或更新人物小传。两种模式：生成模式（给 name/brief，调用模型生成完整小传）；直录模式（给 name 与 personality 等内容字段，直接保存）。同一 name 再次调用会覆盖旧档案。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
      name: { type: 'string', description: '人物名（直录模式必填）' },
      brief: { type: 'string', description: '人物梗概（生成模式输入）' },
      role: { type: 'string', description: '直录：角色定位 protagonist/antagonist/supporting' },
      summary: { type: 'string', description: '直录：一句话定位' },
      personality: { type: 'string', description: '直录：性格' },
      background: { type: 'string', description: '直录：背景经历' },
      aliases: { type: 'array', items: { type: 'string' }, description: '直录：别名列表' },
      abilities: { type: 'array', items: { type: 'string' }, description: '直录：能力列表' },
      relationships: { type: 'array', items: { type: 'string' }, description: '直录：关系条目「名称：关系」' },
      arc: { type: 'string', description: '直录：人物弧光' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          character: { type: 'string', description: '人物名', required: true },
          id: { type: 'string', required: true },
          path: { type: 'string', required: true },
          generated: { type: 'boolean', description: '是否由模型生成', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => text(value),
    },
    async execute(args, exec) {
      const { agent, signal } = envOf(exec)
      return addCharacter(ctx, config, agent, signal, {
        project: args.project,
        ...(args.name === undefined ? {} : { name: args.name }),
        ...(args.brief === undefined ? {} : { brief: args.brief }),
        ...(args.role === undefined ? {} : { role: args.role }),
        ...(args.summary === undefined ? {} : { summary: args.summary }),
        ...(args.personality === undefined ? {} : { personality: args.personality }),
        ...(args.background === undefined ? {} : { background: args.background }),
        ...(args.aliases === undefined ? {} : { aliases: args.aliases }),
        ...(args.abilities === undefined ? {} : { abilities: args.abilities }),
        ...(args.relationships === undefined ? {} : { relationships: args.relationships }),
        ...(args.arc === undefined ? {} : { arc: args.arc }),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_setting',
    description: '创建或更新世界观设定条目（地点/势力/力量体系/道具/事件/规则等）。给 content 直接保存；只给 brief 则调用模型生成。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
      title: { type: 'string', description: '条目名（直录模式必填）' },
      brief: { type: 'string', description: '设定梗概（生成模式输入）' },
      kind: {
        type: 'string',
        enum: ['location', 'faction', 'system', 'item', 'event', 'rule', 'other'],
        description: '条目类型，默认 other',
      },
      content: { type: 'string', description: '直录：设定正文' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          entry: { type: 'string', description: '条目名', required: true },
          id: { type: 'string', required: true },
          path: { type: 'string', required: true },
          generated: { type: 'boolean', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => text(value),
    },
    async execute(args, exec) {
      const { agent, signal } = envOf(exec)
      return addSetting(ctx, config, agent, signal, {
        project: args.project,
        ...(args.title === undefined ? {} : { title: args.title }),
        ...(args.brief === undefined ? {} : { brief: args.brief }),
        ...(args.kind === undefined ? {} : { kind: args.kind }),
        ...(args.content === undefined ? {} : { content: args.content }),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_outline',
    description: '根据项目设定生成全书大纲（卷 → 章：标题、一句话剧情、情节节点、出场人物），保存 outline.json 与 outline.md。生成前建议先补充核心人物与关键设定。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
      instruction: { type: 'string', description: '对大纲的补充要求（如剧情节奏、卷数偏好、雷点规避）' },
      volumeCount: { type: 'number', description: '期望卷数（可选）' },
      chaptersPerVolume: { type: 'number', description: '每卷章数（可选）' },
      regen: { type: 'boolean', description: '已有大纲时是否覆盖重写，默认否' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          synopsis: { type: 'string', description: '全书主线（截断）', required: true },
          volumes: { type: 'integer', required: true },
          chapters: { type: 'integer', required: true },
          path: { type: 'string', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => text(value),
    },
    async execute(args, exec) {
      const { agent, signal } = envOf(exec)
      return generateOutline(ctx, config, agent, signal, {
        project: args.project,
        ...(args.instruction === undefined ? {} : { instruction: args.instruction }),
        ...(args.volumeCount === undefined ? {} : { volumeCount: args.volumeCount }),
        ...(args.chaptersPerVolume === undefined ? {} : { chaptersPerVolume: args.chaptersPerVolume }),
        ...(args.regen === undefined ? {} : { regen: args.regen }),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_plan_chapter',
    description: '为某一章生成细纲（场景序列、信息投放、章末钩子、篇幅规划），保存到 plans/。缺省章节号时取大纲中第一个未起草的章。写正文前调用可以让成稿更稳。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
      chapter: { type: 'number', description: '章号；缺省为下一个未起草的章' },
      instruction: { type: 'string', description: '本章细纲的特别要求' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          chapter: { type: 'integer', required: true },
          title: { type: 'string', required: true },
          path: { type: 'string', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => text(value),
    },
    async execute(args, exec) {
      const { agent, signal } = envOf(exec)
      return planChapter(ctx, config, agent, signal, {
        project: args.project,
        ...(args.chapter === undefined ? {} : { chapter: args.chapter }),
        ...(args.instruction === undefined ? {} : { instruction: args.instruction }),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_write_chapter',
    description: '生成某一章正文并保存到 chapters/。自动注入大纲、细纲、人物小传、世界观与上一章结尾。缺省章节号时取大纲中第一个未起草的章。生成后用 novel_review 质检、novel_revise 润色。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
      chapter: { type: 'number', description: '章号；缺省为下一个未起草的章' },
      instruction: { type: 'string', description: '本章特别指示（情绪基调、POV、情节微调等）' },
      wordTarget: { type: 'number', description: '本章目标字数；缺省用项目设定' },
      overwrite: { type: 'boolean', description: '允许覆盖已起草章节，默认否' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          chapter: { type: 'integer', required: true },
          title: { type: 'string', required: true },
          wordCount: { type: 'integer', required: true },
          path: { type: 'string', required: true },
          excerpt: { type: 'string', description: '正文开头片段', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{ type: 'text', text: `${value.message}\n\n【片段】\n${value.excerpt}` }],
    },
    async execute(args, exec) {
      const { agent, signal } = envOf(exec)
      return writeChapter(ctx, config, agent, signal, {
        project: args.project,
        ...(args.chapter === undefined ? {} : { chapter: args.chapter }),
        ...(args.instruction === undefined ? {} : { instruction: args.instruction }),
        ...(args.wordTarget === undefined ? {} : { wordTarget: args.wordTarget }),
        ...(args.overwrite === undefined ? {} : { overwrite: args.overwrite }),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_revise',
    description: '按修改意见润色/改写某一章并保存（状态置为 polished）。缺省章节号时取最新已起草章节。instruction 是必填的修改要求。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
      chapter: { type: 'number', description: '章号；缺省为最新章节' },
      instruction: { type: 'string', required: true, description: '修改意见（如：压缩对话、强化战斗画面、修复人设漂移）' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          chapter: { type: 'integer', required: true },
          wordCount: { type: 'integer', required: true },
          path: { type: 'string', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => text(value),
    },
    async execute(args, exec) {
      const { agent, signal } = envOf(exec)
      return reviseChapter(ctx, config, agent, signal, {
        project: args.project,
        instruction: args.instruction,
        ...(args.chapter === undefined ? {} : { chapter: args.chapter }),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_review',
    description: '质检某一章：设定一致性、大纲偏差、节奏爽点、文笔、章末钩子，输出问题清单式报告并保存到 reviews/。缺省章节号时取最新已起草章节。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
      chapter: { type: 'number', description: '章号；缺省为最新章节' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          chapter: { type: 'integer', required: true },
          path: { type: 'string', required: true },
          report: { type: 'string', description: '质检报告（截断）', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{ type: 'text', text: `${value.message}\n\n${value.report}` }],
    },
    async execute(args, exec) {
      const { agent, signal } = envOf(exec)
      return reviewChapter(ctx, config, agent, signal, {
        project: args.project,
        ...(args.chapter === undefined ? {} : { chapter: args.chapter }),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_status',
    description: '查看小说项目的创作进度：大纲章数、已起草/已润色数、总字数、人物与设定数量、最近章节与下一步建议。不调用模型。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          title: { type: 'string', required: true },
          chapters: { type: 'integer', description: '已写正文章数', required: true },
          words: { type: 'integer', required: true },
          outlinedChapters: { type: 'integer', required: true },
          draftedChapters: { type: 'integer', required: true },
          polishedChapters: { type: 'integer', required: true },
          characters: { type: 'integer', required: true },
          settings: { type: 'integer', required: true },
          nextStep: { type: 'string', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => text(value),
    },
    async execute(args, exec) {
      const { agent } = envOf(exec)
      return statusReport(ctx, config, agent, args.project)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'novel_export',
    description: '把全部章节合并导出为单个文件（txt 纯文本或 md Markdown），保存到项目 exports/ 目录。不调用模型。',
    parameters: {
      project: { type: 'string', required: true, description: '项目 id 或书名' },
      format: { type: 'string', enum: ['txt', 'md'], description: '导出格式，默认 txt' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: { type: 'string', required: true },
          format: { type: 'string', required: true },
          path: { type: 'string', required: true },
          chapters: { type: 'integer', required: true },
          words: { type: 'integer', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => text(value),
    },
    async execute(args, exec) {
      const { agent } = envOf(exec)
      return exportProject(ctx, config, agent, args.project, args.format ?? 'txt')
    },
  }))
}
