/**
 * NIOS 领域模型：项目、大纲、人物、设定、章节的持久化结构。
 * 正文以 Markdown 存储，结构化数据以 JSON 存储（混合存储）。
 * @module dsh-plugin-nios/types
 */

/** 一本书的项目元数据（`project.json`）。 */
export interface NovelProject {
  /** 目录 slug，同时是项目引用 id。 */
  id: string
  /** 书名。 */
  title: string
  /** 一句话梗概（核心卖点）。 */
  premise: string
  /** 题材标签，如「玄幻」「都市」「科幻」。 */
  genre: string
  /** 文风描述。 */
  style: string
  /** 视角：第一人称 / 第三人称有限 / 第三人称全知…… */
  pov: string
  /** 目标章节数。 */
  targetChapters: number
  /** 单章目标字数（约）。 */
  chapterWords: number
  /** ISO-8601 创建时间。 */
  createdAt: string
  /** ISO-8601 最近更新时间。 */
  updatedAt: string
}

/** 大纲中的一章（`outline.json`）。 */
export interface ChapterOutline {
  /** 全书连续章号，从 1 开始。 */
  number: number
  title: string
  /** 一句话剧情。 */
  summary: string
  /** 情节节点（beat）：爽点 / 转折 / 伏笔等。 */
  beats: string[]
  /** 出场人物名。 */
  cast: string[]
}

/** 大纲中的一卷。 */
export interface VolumeOutline {
  number: number
  title: string
  /** 本卷阶段性目标与卷末高潮。 */
  summary: string
  chapters: ChapterOutline[]
}

/** 全书大纲（`outline.json`）。 */
export interface NovelOutline {
  /** 全书主线：核心冲突、成长线、终极目标。 */
  synopsis: string
  volumes: VolumeOutline[]
  updatedAt: string
}

/** 人物小传（`characters/<id>.json`）。 */
export interface CharacterSheet {
  id: string
  name: string
  aliases: string[]
  /** protagonist / antagonist / supporting / … */
  role: string
  /** 一句话定位。 */
  summary: string
  personality: string
  background: string
  abilities: string[]
  relationships: { name: string; relation: string }[]
  /** 人物弧光：成长/堕落路线。 */
  arc: string
  updatedAt: string
}

/** 世界观设定条目（`settings/<id>.json`）。 */
export interface SettingEntry {
  id: string
  /** location / faction / system / item / event / rule / other */
  kind: string
  title: string
  content: string
  updatedAt: string
}

/** 章节记录（`chapters/index.json` 的一行）。 */
export interface ChapterRecord {
  number: number
  title: string
  wordCount: number
  /** draft / polished */
  status: string
  summary: string
  /** 相对项目根的文件路径。 */
  file: string
  updatedAt: string
}

/** `novel_status` 的进度信息。 */
export interface NovelStatus {
  project: NovelProject
  outlinedChapters: number
  draftedChapters: number
  polishedChapters: number
  totalWords: number
  chapters: ChapterRecord[]
  characterCount: number
  settingCount: number
  /** 建议的下一步。 */
  nextStep: string
}
