# NIOS · 长篇网文小说创作工坊

一个 [DeepSeek Harness](https://www.deepseek.com/harness/) 插件：把长篇网文的创作流水线——**大纲 → 细纲 → 正文 → 润色/质检 → 导出**——搬进 Agent 工作区，人物、世界观与正文全部持久化在项目目录里，随时可以人工接管修改。

- **全流程工具**：10 个 `novel_*` 工具覆盖建项目、人物/设定档案、大纲、章节细纲、正文生成、润色、质检、进度与导出。
- **分步确认**：每一步是独立的工具调用，Agent 生成、你确认、再进下一步；也可以用斜杠命令一键出下一章。
- **混合存储**：正文与细纲是 Markdown，人物/设定/大纲是 JSON——既能读又能程序化检查。
- **一致性注入**：写正文时自动注入全书主线、本章大纲与细纲、出场人物小传、世界观条目与上一章结尾；质检时按同一套设定挑刺。
- **通用题材**：不绑定题材，通过项目设定（题材/文风/视角）与配置适配任意类型；文风指导可在配置中整体替换。

## 现状（R1 基座已入仓）

产品核心已切换为 **NovelOS-alpha68 故事引擎**（`src/engine/`，来自十章实验验证过的快照，见 `docs/AUDIT-R0.md`）：

- **故事合同**（`story.ts`）：logline/承诺/规则（limit/cost/fail）/人物/金手指压力测试——开书漏斗的正式产出物；
- **事件账本**（`ledger.ts`）：事件折叠出状态，前提不成立拒绝入账，承诺/关系/资源皆可回溯；
- **场景结算**（`sim.ts`）：夺/换/说/藏/阻 五类意图 → 成立 / 付出代价后成立 / 不成立，代价、认知变化、对手反应、规则失效全由程序算；
- **本章任务包**（`pipeline.ts`）：必须处理/禁用/上一章欠账（期待债务三章点名），confirm 拒收跳章号；
- **书库**（`store.ts`）：node:sqlite 十二表（books/samples/assets/knowledge/chapter_drafts/…），候选→规划→事实三态、拒绝≠删除。

跑 `npm run test:engine` 验证引擎（6 件全绿，含三章闭环）。下方流水线九件（novel_create 等）为旧面，将按六对象工具面重接引擎（R1-2）后退役——单一真值在引擎账本。

## 创作流水线

```
novel_create ──► novel_character / novel_setting ──► novel_outline
                                                        │
                          ┌─────────────────────────────┤
                          ▼                             ▼
                  novel_plan_chapter            （可跳过细纲）
                          │                             │
                          └──────────► novel_write_chapter ◄── 自动注入：大纲/细纲/小传/设定/上文
                                            │
                              ┌─────────────┼─────────────┐
                              ▼             ▼             ▼
                        novel_review   novel_revise   下一章……
                              │             │
                              └──────► novel_export
```

每一步产物都落盘在 `<工作目录>/novels/<书名>/` 下，随时可手工编辑后再继续。

## 安装

前置：已安装 [DeepSeek Harness](https://www.deepseek.com/harness/)（`dsh` CLI 或桌面端），并配置好模型。

### 从 git 安装（推荐）

```sh
dsh plugin --profile <你的 profile> add github:xiaoxi1909/NIOS
```

git 安装拉取的是源码，pnpm 会运行本包的 `prepare` 脚本构建 `lib/`。pnpm ≥10 首次会要求你授权运行构建脚本——把 pnpm 打印的包键 `dsh-plugin-nios` 复制进该 profile 的 `pnpm-workspace.yaml`：

```yaml
allowBuilds:
  dsh-plugin-nios: true
```

然后重新执行 `add`。请只对可信来源授权，并考虑锁定 commit（`github:xiaoxi1909/NIOS#<sha>`）。

### 本地开发（--patch 覆盖层）

在源码目录安装依赖后，直接以源码方式加载（DSH 原生支持 TypeScript 插件）：

```sh
npm install
```

创建 `scratch.patch.yml`（插件路径必须是绝对路径）：

```yaml
- insert:
    - id: nios
      name: '/absolute/path/to/NIOS/src/index.ts'
```

启动 Web UI：

```sh
npx @deepseek-ai/dsh web --patch ./scratch.patch.yml
```

## 快速上手

在任意会话里对 Agent 说：

> 帮我开一本玄幻长篇《凡人修仙传》，一句话梗概是「山村少年偶入修仙界，凭坚韧与机缘一步步登顶」，第三人称，目标 300 章、每章约 3000 字。

Agent 会调用 `novel_create` 建好项目骨架。接着：

1. **补设定**：「给主角韩立建一份人物小传：谨慎坚毅的草根修士，机缘是掌天瓶」→ `novel_character`（生成模式，也可以直接给字段直录）。
2. **出大纲**：「生成全书大纲，节奏快一些」→ `novel_outline`，产出 `outline.json` 与 `outline.md`。
3. **连载**：「先写第 1 章的细纲」→ `novel_plan_chapter`；「好，写正文」→ `novel_write_chapter`。
4. **打磨**：「质检一下这一章」→ `novel_review`；「对话太多了，压缩一下」→ `novel_revise`。
5. **收工**：「导出全稿」→ `novel_export`。

每一步生成后停下来等你确认；对结果不满意就直接说改法，Agent 会带上你的意见重跑对应步骤。

也可以用斜杠命令走「一键路径」（直接触发流水线，不经过对话模型）：

| 命令 | 作用 |
| --- | --- |
| `/novel-status [项目]` | 查看进度（缺省用最近更新的项目） |
| `/novel-write [章号]` | 直接生成下一章正文（细纲缺失时自动补细纲） |
| `/novel-export [项目]` | 合并导出全稿为 txt |

## 工具参考

| 工具 | 作用 | 调模型 |
| --- | --- | --- |
| `novel_create` | 创建项目：书名、梗概、题材、文风、视角、目标章数、单章字数 | 否 |
| `novel_character` | 人物小传：生成模式（`brief`）或直录模式（`name` + 内容字段） | 生成模式是 |
| `novel_setting` | 世界观条目（地点/势力/体系/道具/事件/规则）：生成或直录 | 生成模式是 |
| `novel_outline` | 生成全书大纲（卷 → 章：标题、一句话剧情、情节节点、出场人物） | 是 |
| `novel_plan_chapter` | 生成某章细纲：场景序列、信息投放、章末钩子、篇幅规划 | 是 |
| `novel_write_chapter` | 生成某章正文并保存（自动注入大纲/细纲/小传/设定/上一章结尾） | 是 |
| `novel_revise` | 按修改意见润色/改写某章（`instruction` 必填） | 是 |
| `novel_review` | 质检某章：设定一致性、大纲偏差、节奏爽点、文笔、章末钩子 | 是 |
| `novel_status` | 进度：章数、字数、人物/设定数量、最近章节、下一步建议 | 否 |
| `novel_export` | 合并导出全稿（txt / md） | 否 |

通用约定：

- `project` 参数接受项目 id（目录 slug，如 `凡人修仙传`）、精确书名或唯一书名片段。
- `chapter` 缺省时取大纲中第一个未起草的章（`novel_revise` / `novel_review` 取最新已起草章）。
- 生成类工具的结果直接写盘；正文写入 `chapters/NNNN.md` 并更新 `chapters/index.json`。
- 已有大纲再生成需 `regen: true`；已起草章节重写需 `overwrite: true`。

## 目录结构

每本书一个目录，Markdown 与 JSON 混合存储：

```
novels/
└── 凡人修仙传/
    ├── project.json        # 项目档案：书名/梗概/题材/文风/视角/目标
    ├── outline.json        # 结构化大纲（卷/章/情节节点/出场人物）
    ├── outline.md          # 人类可读大纲
    ├── characters/
    │   └── 韩立.json        # 人物小传
    ├── settings/
    │   └── 修仙境界.json    # 世界观条目
    ├── plans/
    │   └── 0001.md          # 第 1 章细纲
    ├── chapters/
    │   ├── index.json       # 章节索引：标题/字数/状态/摘要
    │   └── 0001.md          # 第 1 章正文（# 第N章 标题 + 正文）
    ├── reviews/
    │   └── 0001.md          # 第 1 章质检报告
    └── exports/
        └── 凡人修仙传-2026-12-20.txt
```

正文文件第一行是 `# 第N章 标题`，其余为纯正文，方便人工编辑与导出。

## 配置

在插件行的 `config` 中设置（用户可在 profile 的 `cordis.patch.yml` 按 id 覆盖）：

```yaml
- insert:
    - id: nios
      name: dsh-plugin-nios
      config:
        rootDir: novels          # 工作区内的小说库目录
        provider: ''             # 生成用 provider；留空跟随会话当前模型
        model: ''                # 生成用模型 id；留空跟随会话当前模型
        temperature: 0.9         # 采样温度（润色时自动降 0.3）
        outlineMaxTokens: 8192   # 大纲输出上限
        planMaxTokens: 2048      # 细纲输出上限
        chapterMaxTokens: 8192   # 正文输出上限
        reviseMaxTokens: 8192    # 润色输出上限
        reviewMaxTokens: 2048    # 质检输出上限
        sheetMaxTokens: 1024     # 人物/设定生成输出上限
        maxPromptChars: 60000    # 写作上下文字符预算
        styleGuide: |            # 附加文风指导（整体替换默认指导）
          ……
```

- `provider` 与 `model` 必须同时设置或同时留空；留空时生成调用跟随会话当前选择的模型路由。
- `styleGuide` 的默认值见 `src/config.ts` 中的 `DEFAULT_STYLE_GUIDE`（短段落强代入、章末留钩子、人设一致等通用网文要求）。

## 开发

```sh
npm install        # 安装开发依赖（@deepseek-ai/* 对齐 dsh 0.3.0-rc.4）
npm run typecheck  # tsc --noEmit
npm test           # vitest（纯逻辑单测：存储/提示词/输出解析）
npm run build      # tsc 构建到 lib/（prepare 脚本同款）
```

代码结构：

```
src/
├── index.ts      # 插件入口：apply(ctx, config) 注册工具与命令
├── config.ts     # Schemastery 配置 schema（一切可调参数）
├── types.ts      # 领域模型：项目/大纲/人物/设定/章节
├── store.ts      # JSON + Markdown 持久化
├── prompts.ts    # 提示词模板（纯函数，可单测）
├── llm.ts        # 模型路由解析 + 一次性文本生成
├── pipeline.ts   # 流水线编排（工具与命令共用）
├── tools.ts      # defineTool 注册
├── commands.ts   # 斜杠命令注册
├── errors.ts     # NovelError（稳定错误码）
└── utils.ts      # slug/字数/JSON 抽取等纯工具
```

架构约定（遵循 [DSH 插件开发指南](https://deepseek-harness.github.io/deepseek-harness/develop/basic/)）：

- 插件通过 `ctx.tools` / `ctx.commands` 注册能力，经 `inject` 声明对 `tools`、`commands`、`llm`、`workingDirectory` 服务的依赖。
- 生成调用走 `ctx.llm.stream()`（`purpose: 'novel-generate'`），模型路由优先取 `agent.model.current()`；预期失败抛带稳定 `code` 的 `NovelError`。
- 所有可调参数都是配置字段，配置错误在插件加载时响亮失败。
- 注册皆为副作用，插件卸载自动清理。

## 开发文档

产品与工程的正式规范在 [`docs/`](./docs/)，与本 README 冲突时以 docs 为准：

- [`docs/DESIGN.md`](./docs/DESIGN.md) — 开发文档 v1.1（定位/北极星/两半区：开书前漏斗 × 连载循环/六对象内核/架构/数据结构/接口/验收）
- [`docs/POSITIONING.md`](./docs/POSITIONING.md) — 定位与差异：它是什么、与同类 AI 网文软件的区别、优势与诚实边界
- [`docs/CONSTITUTION.md`](./docs/CONSTITUTION.md) — 设计宪法：七条铁律 + 不做清单 + PR 自检三问
- [`docs/ROADMAP.md`](./docs/ROADMAP.md) — 里程碑 D0–D5 与出口验收（当前进度）
- [`docs/REVIEW.md`](./docs/REVIEW.md) — 四层复盘：铁律 / 证伪 / 悬空欠账
- [`docs/ADR-001.md`](./docs/ADR-001.md) · [`ADR-002`](./docs/ADR-002.md) · [`ADR-003`](./docs/ADR-003.md) · [`ADR-004`](./docs/ADR-004.md) — 架构决策记录（最小可写设定 / 判断权三权分立 / 事件账本唯一真值 / 宿主形态：DSH 插件优先+无头内核）

验收命令：`npm run acceptance`（typecheck + 42 单测 + 宿主冒烟 + 符合性记分卡）。

## License

MIT
