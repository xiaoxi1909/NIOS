# 墨枢（NIOS）插件开发文档 v1.0

> 状态：**施行中**。基线 = NIOS v0.1.0（PR #1 已合并）+ NovelOS 引擎代码（`NovelOS-alpha68.zip` 之 `plugin/`，移植前核对许可）。
> 本文档与 `CONSTITUTION.md` 共同取代此前一切蓝图；冲突时以本文件为准。动手前先读 `CONSTITUTION.md`。

## 0. 定位与北极星

**定位**：面向长篇连载网文作者（含零基础新手）的 DSH/Cordis 插件——AI 负责产出与算数，作者负责一切判断。不是聊天机器人，不是自主成书机，不是功能工作台。

**北极星**（唯一考核指标，替代字数/章数/面板数）：

1. 新作者从「一段脑洞」到「**自己认可的第一章任务**」的分钟数（目标 < 30 分钟）；
2. 过程中的**确认决定数 ≥ 2**（作者真实决策点，不是点「下一步」）；
3. 长跑指标：连续 30 章实验中「断线 / 崩设定 / 忘钩子」次数 = 0。

## 1. 设计宪法

见 [`CONSTITUTION.md`](./CONSTITUTION.md)：七条铁律 + 不做清单 + 评审判据。本文档只记产品与技术形态。

## 2. 产品形态：四步窄路 + 六个动作

**四步窄路**（新手默认路径；每步可跳过，任何步可直接进正文）：

```
① 一段脑洞（示例开局喂出因果感）
 → ② 开书五问（第 5 问强制留白声明）
 → ③ 三场戏推演（成功一次/失败一次/重复一次代价变不变 → 亮「可以开书」）
 → ④ 每章任务包 → 写正文 → 每章结账 → 回到 ④
```

**六个动作**（产品的全部功能面；多一个都要过宪法审查）：

| 动作 | 内容 | 落点 |
|---|---|---|
| A1 开书五问 | 必须做什么 / 能选什么 / 哪里变了 / 为何再看 / 故意不决定 → 开书底稿（seed/promise/person/place/outside/after/open 七字段） | D2 新增；结构照 `渡口药方-开书底稿.json` |
| A2 三场戏推演 | 确定性检查机制能否撑「成功/失败/重复」三场（与金手指压力测试互补：一个测前提，一个找漏洞） | D2 新增 |
| A3 本章任务包 | `Brief{task, promise, payoff, mustHandle[], forbidden[], present[], why, blocked[], due[], stale[]}`；上章欠账必处理、三章没动点名（STALE=3） | D3 移植 `pipeline.brief()` |
| A4 期待台账 | 建立 / 强化 / 兑现 / 搁置；heat 作者手填 1–5 | D3 移植 `ledger.Expect` |
| A5 按需登记设定 | 正文缺什么补什么；入库记「哪一章依赖它」；反事实闸门拦冗余 | D3 起 `knowledge: plan→fact`（经 confirm 升格） |
| A6 每章结账 | 事件入账（`Event{participants, pre, action, result, delta, consequences, irreversible}`）→ confirm → 折叠状态 → 投出下章任务包 | D3 移植 `ledger.append` + `pipeline.confirm` |

## 3. 架构

```
墨枢 NIOS（Cordis/DSH 插件，dsh-plugin-nios）
├── 产线层（NIOS 现有，改造中）
│   ├── pipeline.ts   大纲→细纲→正文→润色流水线（产出一律候选化，不落事实）
│   ├── prompts.ts    成套提示词（角色卡/小传降级为「候选生成器」）
│   ├── llm.ts        模型调用（purpose 'novel-generate'）
│   └── commands.ts   /novel-* 命令（+ /novel-open、/novel-settle）
├── 算数层（NovelOS 移植，核心资产，D1 落地）
│   ├── story.ts      故事合同（十项必填 + describe 人话缺口）
│   ├── ledger.ts     事件账本 / 期待债务 / 状态折叠
│   ├── sim.ts        结算五闸门（规则不存在/代价付不起/不知情/不在场/已失效）
│   └── pipeline.ts   任务包 + confirm + report
├── 存储层（两制并存，文件为导出真源）
│   ├── 文件 novels/<slug>/{project.json, outline.md, chapters/NNNN.md, plans/, reviews/, exports/}
│   └── 书库 SQLite（books / knowledge[candidate|plan|fact] / chapter_drafts[rev] /
│        story_contract / story_event / rejected / history）
└── 测试（验收先行，全绿才进下一里程碑）
    ├── vitest 单测（现有 42 + 引擎用例）
    ├── test/host-test.mjs（假宿主冒烟 + 真实 DSH 装载）
    ├── test/conformance.mjs（六条验收记分卡）
    └── engine-e2e.mjs（三章闭环可重跑，D1 移植后必须先绿）
```

## 4. 数据结构（移植保持兼容，`novelos-contract-1` 系）

```ts
// 故事合同（story.ts）
Contract{ rev, logline, promise, immediate, desire, flaw,
  force:{name, goal, escalation[]},          // 对手及升级手段
  rules:Rule[],                              // 可反复用的规则 {id,name,limit,cost,fail,pay?,irreversible?}
  cast:Person[],                             // {id,name,goal,means,limit,misbelief,opposes[]}
  volume:{change, checkpoints[], endgame},   // 卷层滚动
  unknowns[], risks[], kill[] }              // 留白 / 风险 / 淘汰条件

// 事件（账本原子；状态只由事件折叠而来）
Event{ chapter, scene, participants[], pre:Pre[], action, result,
  delta:Delta[], consequences[], irreversible }

// 期待（台账一行）
Expect{ who, text, closed, heat:1-5, state, born, last }   // STALE=3 点名

// 任务包（每章入口）
Brief{ chapter, task, promise, payoff, mustHandle[], forbidden[],
  present[], why, blocked[], due[], stale[] }
```

存储铁则：`knowledge.kind ∈ {candidate, plan, fact}`，**只有 confirm 能升格 kind**；`chapter_drafts` 带 rev，正文改动走候选队列；`history` 记一切变更（影响分析的原料）。

## 5. 工具与命令（对外接口定稿）

**工具**（输出 schema 必填字段标 `required:true`；参数扁平化）：

| 工具 | 职责 | 里程碑 |
|---|---|---|
| `novel_open` | 开书五问 → 七字段底稿 | D2 |
| `novel_check` | 三场戏 + 金手指压力测试 | D2 |
| `novel_story` | 六操作：contract / ledger / settle / brief / confirm / report | D1+D3 |
| `novel_brief` | 取本章任务包 | D3 |
| `novel_draft` | 存草稿候选（rev+1，不覆盖正文） | D4 |
| `novel_confirm` | 事件/事实入账；**唯一升格入口**（章号校验，不符拒收） | D3 |
| `novel_expect` | 期待台账增改 | D3 |
| `novel_status` / `novel_export` | 进度 / 导出（已有） | 保持 |

**存量工具的改造（D3）**：`novel_character` / `novel_setting` → 生成**候选**设定卡（绝不直接落设定）；`novel_review` → 收敛为「问题 + 严重度 + 原文定位」（去掉总评/优点类无依据判断；它本就无数字评分）；`novel_outline` → 改为「卷末变化 + 未来 3–10 章滚动规划」，删除一次性全书细纲模式；`novel_revise` → 改稿写入候选（rev），不覆盖正文。

**命令**：`/novel-open` `/novel-status` `/novel-write` `/novel-settle` `/novel-export`。

## 6. 测试与验收（每里程碑的门槛）

1. `engine-e2e`：三章闭环——第 1 章欠的账成为第 2 章任务；代价真扣、规则会死、对手记仇；可重跑；
2. `confirm` 拒收测试：章号不符 / 越权升格必须抛 `INVALID_STATE`；
3. `host-test`：真实 DSH 0.3.0-rc.x 宿主注册/渲染/重启留存（NIOS 当前缺口，D0 最高优先）；
4. `conformance`：六条记分提升，D3 出口 ≥ 通过 3/部分 3，D5 出口 ≥ 通过 5/部分 1；
5. 真人测试：北极星三指标（分钟数 / 确认决定数 / 30 章断线数）。

## 7. 里程碑

见 [`ROADMAP.md`](./ROADMAP.md)。原则：**单线穿行，验收先行**——上一个里程碑的验收没绿，不开下一个；禁止 D1/D2/D3 并进（45 面板的教训）。

## 8. 风险与已知欠账（持续更新）

- **语义层是最大欠账**：系统读不懂正文语义（「苗恢复 ≠ 交付成功」），判断什么值得记仍靠作者——所以 confirm 是闸门不是流程装饰；
- **续航未实证**：一切「百万字」承诺在 30 章实验通过前不写进 README；
- NovelOS 代码移植需核对许可与署名；两套存储并存期以文件为导出真源；
- 交互粒度（「三步是否太碎」）需真人观察，断言测试不能替代。
