# R0 代码审计：NovelOS-alpha68 逐层定级

状态：已执行（2026-12-21）。审计对象 = `google_drive/NovelOS-alpha68.zip`（12-20 最终快照，2.9MB，327 文件），解压于 `_novelos/`（gitignore，不入库）。许可：用户自项目产物，无问题。

## 0. 结论速览

| 层 | 体量 | 判定 |
|---|---|---|
| 引擎（story/ledger/sim/pipeline/store/story-tool） | ~380 行 | **保留+小重整**（十章实验验证过的核心资产） |
| 工具与宿主桥（index/bridge/serial/configure/bindings/modes） | ~300 行 | **保留**（Preset 收窄+三道门+会话路由都在） |
| 创意/方法模块（30+ 个 20-90 行小件） | ~1200 行 | **重写**为 skills/漏斗服务（方法论对，形态不合内核） |
| 认知/记忆（visibility/authority/bonds/identity/mailbox/…） | ~400 行 | **保留语义、四维归位** |
| UI（49 组件 + client.js 518KB + desk.html/web.mjs） | 编译产物 518KB | **砍至极简**（失败机理 2 载体；余者降级交互参考） |
| 测试（38 项 + browser-test.py 56KB） | — | **保留 = 最贵资产**（含 mirror/mountain/genesis-baseline 十章实验脚本） |
| skills（8） | 8 份 SKILL.md | **保留**（教学复述测试载体） |
| docs（100+）/examples（10） | — | **保留**（docs 含 M2.5-B→G1 全谱系=未粘贴讨论史的原文） |

**比例失调即失败机理 2 的度量**：引擎全量 382 行 vs client.js 编译产物 518KB。

定级四档：**保留**（原样可用）/ **重整**（语义保留、接口重接）/ **重写**（方法论对、代码形态不合）/ **砍**（反面教材或超界）。判据：六对象准入、两半区、单一真值、双重验收、极简面板裁决、失败机理六条（REVIEW §7）。

## 1. 引擎层（核心资产）

| 模块 | 行 | 判 | 理由与重整点 |
|---|---|---|---|
| story.ts | 63 | 保留 | 合同 `novelos-contract-1`（logline/promise/immediate/desire/flaw/force/rules/cast/volume/unknowns/risks/kill）= 漏斗产出物的正式载体；Rule 的 limit/cost/fail/pay/irreversible 即金手指压力测试的字段化 |
| ledger.ts | 72 | 保留 | Event/State/Delta/Pre + 折叠，与 DESIGN 事件账本同构。重整：并入知识四维（性质/成立/公开/权限）字段 |
| sim.ts | 69 | 保留 | 五闸门（夺/换/说/藏/阻 → 成立/付出代价后成立/不成立）+ options/reactions/记仇。注释即设计哲学：*「模型可以提议谁想做什么，但能不能成立、要付什么、谁会记仇，由这里算」*——三权分立的实码 |
| pipeline.ts | 34 | 保留 | Brief 组装 + confirm 章号校验（INVALID_STATE 拒收） |
| store.ts | 99 | 重整 | 12 表：books/**samples**/**assets**/knowledge(candidate\|plan\|fact)/chapter_drafts/draft_layout/draft_file/chapters/rejected/history/story_contract/story_event。**samples/assets 仍在——此前「丢件」是误判**（见 §3）。重整点：knowledge 三态并入四维；补 M2.3 试写表语义 |
| story-tool.ts | 47 | 保留 | `novel_story` 六操作（contract/ledger/settle/brief/confirm/report） |

## 2. 工具与宿主桥（保留）

index.ts（45 行，10 工具）已具备成品形态：全局只读四件（research/validate/opening/search_assets）+ serial 专用（book_facts/propose/chapter_brief/story/context）+ **novel_trial_return 试写回传单**（模型只凭作者本轮回传单交回完整候选正文，不能写主稿/确认事实——未入档好机制，升格进 DESIGN）。三道 env 门（ALLOW_PROPOSALS/AGENT_CONTEXT/TRIAL_RETURN）+ `exec.agent.session.id` 会话路由 + 未绑定拒绝。bridge.ts（91 行同源 HTTP 桥）、serial.ts 子插件、configure.mjs、bindings.mjs、modes.patch.yml（novelos-study/novelos-serial）全部保留——0.8.5→0.9.0-A 的隔离成果都在实码里。

## 3. 创意/方法模块（重写）

ability/actor/cast/decisions/desire/direction/exchange/foundation/intent/journey/opening/possibility/puzzle/reach/readback/returns/rolling/scene/space/spark/step/thread/timing/…（30+ 个，每个 20-90 行）：M2.5-C4~C7 时代的**方法论切片**（意图/欲望/价格/回合/旅程/拼图/分叉…）。方法论正确（漏斗素材），但 51 个平铺模块不是内核结构。按 DESIGN 两半区重组：漏斗侧（premise/situation/opening/bootstrap）→ D2a 服务；循环侧（scene/thread/timing/turn）→ D3；教学侧 → skills/。**不逐个移植，按方法提炼后重写。**

## 4. 认知/记忆层（保留语义、四维归位）

visibility.ts（49 行）= M2.5-A 十身份×七视图×生效失效区间，直接对齐 DESIGN 知识模型。authority/bonds/identity/mailbox/organization/crosscheck/continuity/handoff/fork-store/forks：认知隔离/关系/回信箱/交接/分叉存储——语义保留，统一并入知识四维 + Expect 台账。四时钟（事件/披露/认知/作者决定）与使用权限六档的实现以 visibility.ts 为底。

## 5. UI 层（砍至极简——默认裁决执行）

src/client/ 49 组件 + entry.js + client.js（518KB 编译产物）+ desk.html + web.mjs：
- **砍**：45 面板全集（失败机理 2 的载体，49 组件=膨胀实况）；
- **留**：极简入口（书架一行）+ 右栏薄面板（正文编辑 + 本章任务包 + 结账单 + 候选比较 ≈ Studio/Review/Adopt/Versions 四组件语义的重写）；
- **参考**：其余组件降级为交互规格，与五个 HTML 原型同待遇（规格说明书，不是遗产代码）。

## 6. 测试（保留 = 最贵资产）

38 项：engine-e2e/host-test/slot/conformance/agent-test/registry-test/skills-test/sim/ledger/pipeline/story/story-tool/library/native/bridge/draft/… + **mirror.test.mjs / mountain.test.mjs / genesis-baseline.mjs（十章实验《山门未闭》的验收脚本）** + browser-test.py（56KB Playwright）。移植第一优先级——它们是「真实使用」口径的现成执行器。

## 7. skills 与 docs/examples（保留）

- skills/ 8 件：shared{research,premise,situation,opening,asset} + serial{bootstrap,continuity,intent}——§2.3 教学内嵌 + M2.4-A 意图体系的载体，D5 教学复述测试直接用；
- docs/ 100+：含 M2.5-B→M2.6、C3-C7、G0/G1 全谱系与战略文档（减法与北极星/漂移复核/故事引擎-第一块/期待债务/首小时路径/两条路线/定位与取舍）。**「补讨论」大半可直接读档，不必逐段粘贴**；
- examples/：山门未闭十章 + 最后一炉 + 临时家人 + 六种开头十八步 + 渡口药方/船家 JSON = D2b/D5 验收夹具。

## 8. 与设计文档的差异清单（重整点）

1. **自纠**：samples/assets 表在 alpha68 store.ts 里（REVIEW 更正四的「丢件现场」是误判，已再更正）；真正缺的是试写表与知识四维字段；
2. knowledge 三态（candidate/plan/fact）vs 知识四维 → 归并（单一真值）；
3. sim 记仇/Reaction 与 Expect 台账接口对齐；
4. `novel_trial_return` 回传单机制升格进 DESIGN（Draft 试写模式的模型侧出口）；
5. 北极星口径互证：`docs/减法与北极星.md` = 我的 §0（30 分钟任务 + 确认 ≥ 2），外加**「模型搬运次数」= 剪贴板体操指标**——采纳为第三附带计数；
6. NIOS 现有 src/pipeline.ts 自研实现让位：**以 alpha68 引擎为准替换**（十章实验验证过），NIOS 干净工程壳（dsh 0.3.0-rc.4 + bundle + 42 单测）保留为壳；
7. **整合前提再更正（R1-1 实查）**：NIOS D0 代码实为**旧九件流水线**（novel_create/character/setting/outline/plan_chapter/write_chapter/revise/review/status，JSON+Markdown 存储），六对象工具面（novel_contract/event/propose/confirm）**只存在于设计文档、尚未实现**——此前把「设计目标」误说成「已实现」。这反而使整合干净：库里没有第二套账本逻辑在竞争，R1-2 按六对象新建工具面即唯一真值。conformance 记分（通过2·部分2·未支持3）如实反映的正是这个差距。

## 9. R1 计划（基座入仓，按批验收）

| 批 | 内容 | 出口 | 状态 |
|---|---|---|---|
| R1-1 引擎 | story/ledger/sim/pipeline/store/story-tool + engine-e2e/sim/ledger/pipeline/story 测试 | engine-e2e 三章闭环绿 + confirm 拒收（=D1 出口） | ✅ **已完成（2026-12-21）**：`src/engine/` 15 件（含 draft/fork-store/crosscheck/identity/continuity/actor/core/context/chapter 依赖链）+ `test/engine/` 原样 8 件；验收链新增 `npm run test:engine`（6 件 manifest 全绿 = story/ledger/sim/pipeline/story-tool/engine-e2e）；**挂账 2 件（draft/library）见 R1-2 入口** |
| R1-2 宿主桥 | index/bridge/serial/configure/bindings/modes.patch.yml + host-test/registry-test/skills-test | 假宿主冒烟绿；真机 dsh CLI 待 | ✅ **已完成（2026-12-21）**：①挂账两测收编（draft/library 逐字绿，引擎测试 8/8）②bridge 砍薄只剩草稿路由（owner/guest+会话映射+650KB 限），panel 路由不带入 ③11 工具面接引擎（4 全局读+7 串行写读；`novel_confirm` 唯一升格口=事件章号闸门+知识阶梯；story-tool event.append 补章号闸门；novel_trial_return 回传单归 D 系列试写工作台重写）④旧九件流水线+JSON demo store+prompts/llm 退役 ⑤C5 补卸载可读保命件（mirrorBook 账本镜像+rebuildDrafts）。conformance **5·1·1**（C2/C3/C4/C5/C6 升通过）。真机 dsh CLI 联调与 skills/薄面板在 R1-3 |
| R1-3 技能与薄面板 | skills/ 8 件 + Studio/Review/Adopt/Versions 语义薄面板 | conformance C1/C2/C7 记分升级 | ⬜（含真机 dsh CLI 联调、Preset 子插件拆分落位、novel_trial_return 重写评估） |
| 砍 | 45 面板全集、desk.html/web.mjs 独立服务 | 留档 `_novelos/` 参考 | ⬜ |
