# 墨枢（NIOS）插件开发文档 v1.1

> 状态：**施行中**。基线 = NIOS v0.1.0（PR #1 已合并）+ NovelOS 引擎与创意模块（`NovelOS-alpha68.zip` 之 `plugin/`，移植前核对许可）。
> v1.1（2026-12-20，设计复议）：产品改画为**两半区**——「开书前漏斗」与「连载中一章循环」同权；数据内核定为**六对象**；D2 拆为 D2a/D2b。与 `CONSTITUTION.md` 共同取代此前一切蓝图，冲突以本文件为准。

## 0. 定位与北极星

**定位**：面向长篇连载网文作者（含零基础新手）的 DSH/Cordis 插件——AI 负责产出与算数，作者负责一切判断。**开书前帮作者把有效功做成可验证的资产、少做无效功；连载后用账本守住不崩。**

**北极星**（唯一考核指标）：

1. 从「一段模糊脑洞」到「自己认可的第一章任务」的分钟数（目标 < 30 分钟；起点即漏斗入口）；
2. 过程中的**确认决定数 ≥ 2**（真实决策点；日常一章一次结账 + 关键决定点名拦）；
3. 长跑指标：连续 30 章实验中「断线 / 崩设定 / 忘钩子」次数 = 0。

## 1. 设计宪法

见 [`CONSTITUTION.md`](./CONSTITUTION.md)：七条铁律 + **六对象功能准入** + 不做清单 + PR 自检。

## 2. 产品形态：两半区

### 2.1 开书前 · 漏斗（五阶段，可跳跃、可停留）

| 阶段 | 产出物（可验证） | 就绪信号 | 停止规则 | 主要动作 |
|---|---|---|---|---|
| ① 赛道与对标（可选） | 机制拆解卡（从样本提炼的可复用机制） | 找到 ≥1 个差异化空间 | 看三五本即止，禁止建数据库 | 导入式拆书（`novel_research`） |
| ② 脑洞实验室 | 机制卡（规则+例外→新选择→收益→残余问题）+ 一句话卖点 | 机制生产力检验通过（能持续产生新选择，而非消灭问题） | 一张卡，不许写第二张 | 机制生成/组合/变异（`novel_asset`） |
| ③ 金手指与世界 | 金手指卡（12 维：已确认限制 + 刻意留白） | 压力测试无「当前剧情必需却未知」项 | 局部规则够用即止（JIT） | 压力测试（`novel_stress`） |
| ④ 结构设计 | 合同（logline/promise/对手/规则/kill）+ 卷末变化 + 期待架构 | 三场戏推演通过（成功/失败/重复，代价会变） | 只定「改变后造成大量返工」的 | 合同起草（`novel_story` contract） |
| ⑤ 开局与包装 | 开局方案对比 + 五问底稿 + 卖点诊断 | **阻塞问题 = 0，就绪灯亮** | 亮灯即开写，剩余全记留白 | `novel_open` + `novel_check` |

四条定则：

- **设定陷阱的病根不是做开书前的工作，而是「在错误的阶段无限停留」**（用世界观建设代替脑洞设计、用脑洞设计代替开局验证）。每段的产出物 + 就绪信号 + 停止规则就是治疗。
- **五问是漏斗最后的闸门，不是漏斗本身**（必须做什么/能选什么/哪里变了/为何再看/故意不决定）。
- **两半区唯一通道 = 就绪灯 + 作者开书确认**（Plan 的最后一格，Canon 的第一格）。
- **漏斗带题材路由：「够了」的阈值是题材的函数。** 每个题材有自己的必答项（悬疑=谜底+线索分布；升级流=金手指代价+境界骨架；言情=人设张力+雷点；都市=现实处境+考据素材）、必白项（升级流留白境界上限、都市留白世界观）、期待主轴、崩坏模式（战力崩/逻辑崩/人设崩/数字崩）、开局结构倾向（危机/脑洞/反差/慢热/悬疑）。落地为**路由参数**（漏斗阻塞项、检查权重、开局选型、教学示例索引按题材配置），不是题材包（无 manifest/模板资产/独立工作流）。

### 2.3 教学内嵌：方法论即产品（硬需求）

插件不能假设作者会设定、会开书——**工具箱假设你会，我们带着你做**。作者的每一课由产品自己教，落成六个机制：

1. **引导式漏斗**：五问 / 压力测试 / 三场戏的每次输出都带「为什么问这个 + 好答案长什么样（示例）」；
2. **示例即入口**：六种开头·十八停笔点为 onboarding（每个停笔点标注机制与信息顺序）；「换一个条件」变量游戏教「一次有后果的选择」这一最小单位；
3. **输出即教学**：合同 `describe` 人话缺口教看「书还缺什么」；brief 亮依据教看「任务从哪来」；结账单教看「事件如何变成状态」——用一次工具，会一层方法；
4. **Agent 兼任教练**：skills/*.md 即方法论提示词（premise/situation/opening/research/asset/intent/continuity），对话按技能引导新手；
5. **停止规则即教学时刻**：就绪灯、反事实弹问、STALE 点名都在示范正确工作方式；
6. **教学验收**：新手测试除「< 30 分钟拿到第一章任务」外，须**能复述核心方法**（五问 / 三场戏验什么 / 欠账为何长出任务）——教得会才算通过（D5）。

与两半区的对应：**漏斗教「讲一个好故事」**（造核：机制/处境/取舍），**循环教「讲好并讲完」**（信息顺序/期待兑现/续航账本）。文笔不承诺、不代工——那是作者的功课。

### 2.2 连载中 · 一章循环（产品本体）

```
brief（任务包：该兑现的期待·三章没动点名·上章欠账·可用规则与失效条件；亮出依据）
   ↓
写正文（人写 / agent 起草 / 工具一键——三者同权，皆草稿候选）
   ↓
结账单（提取提案：事件+状态变化+承诺增改+点名 → 作者一次确认；不可逆事项单独拦）
   ↓
新状态折叠 → 新 brief ……
```

四动作：**任务包**（Brief）、**期待台账**（Expect，heat 手填 1–5）、**按需登记设定**（plan→fact，经确认）、**每章结账**（结账单模型）。结账单/审查附**五层重复检测**（R1 文本 / R2 场景 / R3 事件 / R4 机制 / R5 情绪——重点盯 R4：「低估→展示→震惊」连用三次这种机制层重复）；只拦「无新信息的机械重复」，核心兑现循环与有意仪式不拦。

**流水线降级说明**：「大纲→细纲→正文→润色」只是产出草稿候选的姿势之一；大纲只剩三层（合同 / 卷末变化 / 任务包），`novel_outline` 的一次性全书细纲模式删除；`novel_create` 不再询问目标章数与单章字数（终局思维不入 API）。

## 3. 架构

```
墨枢 NIOS（Cordis/DSH 插件，dsh-plugin-nios）
├── 开书前半区（漏斗）
│   ├── research   导入式拆书（novel_research 扩展 + K01–K11 拆书结构）
│   ├── asset      机制卡/金手指卡库（引用·实例化·变异·组合）
│   ├── ability    金手指压力测试（半确定性检查）
│   └── opening    开局方案对比 + 三场戏 + 五问底稿 + 合同起草
├── 连载中半区（一章循环）
│   ├── brief      任务包组装（亮依据）+ 结账单提案
│   ├── ledger     事件账本 / 期待债务 / 状态折叠
│   ├── sim        结算五闸门（夺换说藏阻 → 成立/付代价/不成立）
│   └── draft      草稿候选（rev）+ 影响分析
├── 生成工具（两半区共用，一律候选）：write / revise / outline(三层) /
│   character·setting(候选卡) / review(问题+严重度+原文定位)
├── 存储层（文件为导出真源）
│   ├── 文件 novels/<slug>/{project.json, outline.md, chapters/, plans/, reviews/, exports/, assets/}
│   └── 书库 SQLite（books / assets / knowledge[candidate|plan|fact] / chapter_drafts[rev] /
│        story_contract / story_event / rejected / history）
└── 测试（验收先行）
    ├── vitest 单测 · test/host-test.mjs · test/conformance.mjs（七条记分卡）
    └── engine-e2e.mjs（三章闭环 = 一章循环的最小验证）
```

## 4. 数据结构：六对象内核

连载中五对象 + 开书前一对象，**新功能必须是六对象上的视图或运算，否则不立项**（详见宪法）：

```ts
Contract{ rev, logline, promise, immediate, desire, flaw,
  force:{name, goal, escalation[]}, rules:Rule[], cast:Person[],   // Person{goal,means,limit,misbelief,opposes}
  volume:{change, checkpoints[], endgame}, unknowns[], risks[], kill[] }

Event{ chapter, scene, participants[], pre:Pre[], action, result,
  delta:Delta[], consequences[], irreversible,
  性质:'Constraint'|'Setting'|'Fact'|'Event'|'Plan'|'Hypothesis'|'Candidate'|'Blank'|'Belief'|'Rumor',
  成立:'草案'|'已确认'|'已入文'|'已失效',  公开:'作者/读者/主角/部分人物/公开',  权限:'AI建议'|'AI草案'|'作者确认'|'锁定' }
  // 知识四维（M1.4 遗产）：性质×成立×公开×权限不可压成单一状态字段。
  // Belief/Rumor/Blank 支撑信息差与悬念（谁骗谁、谁知道什么、刻意留白）；公开维度即认知隔离。

Expect{ who, text, closed, heat:1-5, state, born, last }            // STALE=3 点名

Brief{ chapter, task, promise, payoff, mustHandle[], forbidden[],
  present[], why, blocked[], due[], stale[] }

Draft{ id, book, chapter, text, rev, at }                           // 候选队列，不覆盖正文

Asset{ id, kind, title, mechanism, need, risk, variant, source, state,
  requires[], provides[], excludes[], effects[],                    // 组合判定：满足/未知/冲突
  usageHistory[], feedback[] }                                      // 四层模型 L1素材→L2结构化→L3机制→L4方法
```

知识链：`Research →(提炼)→ Asset →(实例化)→ Possibility →(作者选择)→ Plan →(正文实现+确认)→ Canon`。**只有 confirm 能升格**；Asset 永不自动成为作品事实。拒绝 ≠ 删除（留痕/隐藏/冻结升级；五级范围见 ADR-002）。`history` 记一切变更（影响分析的原料）。**单一真值**：设定确认与事件确认同库同闸门——旧项目的 knowledge 状态机与 story 引擎是两套平行真值（失败机理 3，REVIEW §7），本内核以 `novel_confirm` 为唯一升格口，Canon 事实须有已确认事件或作者显式设定确认背书。

## 5. 工具与命令（对外接口定稿）

**开书前（漏斗）**：`novel_research`（导入样本 → 证据定位 → 机制卡提案）· `novel_asset`（入库/检索/变异/组合）· `novel_stress`（金手指压力测试六问）· `novel_open`（五问底稿）· `novel_check`（三场戏 + 压力测试汇总）· `novel_opening`（开局方案对比，保留现有）。

**连载中（循环）**：`novel_brief`（取任务包，亮依据）· `novel_draft`（存草稿候选 rev+1）· `novel_confirm`（**结账单入账；唯一升格入口**，章号校验）· `novel_expect`（期待台账）· `novel_story`（六操作：contract/ledger/settle/brief/confirm/report）。

**生成类（两半区共用，一律候选）**：`novel_write_chapter` / `novel_revise`（写入候选，不覆盖正文）/ `novel_outline`（三层化：卷末变化 + 未来 3–10 章滚动，删全书细纲模式）/ `novel_character`·`novel_setting`（候选卡）/ `novel_review`（问题 + 严重度 + 原文定位，去总评/优点）/ `novel_status` / `novel_export`。

**存量修订**：`novel_create` 删除 `targetChapters` / `chapterWords` 参数（开书只答五问）。

**命令**：`/novel-open` `/novel-status` `/novel-write` `/novel-settle` `/novel-export`。

## 6. 测试与验收（每里程碑的门槛）

1. `engine-e2e`：三章闭环——第 1 章欠的账成为第 2 章任务；代价真扣、规则会死、对手记仇；可重跑；
2. `confirm` 拒收测试：章号不符 / 越权升格必须抛 `INVALID_STATE`；
3. `host-test`：真实 DSH 0.3.0-rc.x 宿主注册/渲染/重启留存；
4. `conformance` **七条**记分卡（C1 开书窄路 / C2 候选与确认 / C3 事件账本 / C4 期待台账 / C5 卸载可读 / C6 不自动成书 / **C7 开书前漏斗端到端**）：D3 出口 ≥ 通过 3 / 部分 3；D5 出口 ≥ 通过 5 / 部分 2；
5. 真人测试：北极星三指标。

## 7. 里程碑

见 [`ROADMAP.md`](./ROADMAP.md)：**验收先行、单线穿行**（D0 → D1 → D2a → D2b → D3 → D4 → D5），禁止并进。

## 8. 风险与已知欠账（持续更新）

- **语义层是最大欠账**：从正文提取事件可能漏、可能错——所以提案必须「原文摘录 + 提取结果」并排、一键改；brief 亮依据让漏提显形；crosscheck/continuity 是安全网。confirm 是闸门不是装饰；
- **续航未实证**：一切「百万字」承诺在 30 章实验通过前不写进 README；
- NovelOS 代码移植需核对许可与署名；两套存储并存期以文件为导出真源；
- 拆书工作台与资产中心**原型已验证**（M1.2/M1.1 交互原型即规格说明书，含证据绑定/待审核流/组合三态判定），DSH 原生化与 AI 语义提取未做（D2a）；
- 交互粒度（结账单是否过重、漏斗是否太碎）需真人观察。
