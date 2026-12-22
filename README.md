# NIOS · 长篇网文创作工坊

一个 [DeepSeek Harness](https://www.deepseek.com/harness/) 插件：**AI 出活、代码算数、作者拍板**。它帮你把书写完，我们保证你写的始终是同一本书。

- **故事引擎内核**（来自十章连载实验验证过的 NovelOS 引擎）：故事合同 → 事件账本 → 五类意图结算（夺/换/说/藏/阻）→ 本章任务包 → 期待债务。
- **单一真值**：事实只在事件账本里；`novel_confirm` 是唯一升格口（章号校验、升格阶梯禁跳级）；拒绝 ≠ 删除。
- **正文全是候选**：草稿带版本与备用写法，不覆盖、不自动定稿；正文随时有纯文本镜像，删掉插件也读得完整。
- **算数归代码**：能不能成立、要付什么代价、谁会记仇、哪条规则失效——由引擎可复算地算出，不由模型当场编。

## 故事引擎

| 模块 | 职责 |
|---|---|
| `story.ts` | 故事合同：logline / 承诺 / 规则（limit·cost·fail）/ 人物 / 金手指压力测试 / kill 条款 |
| `ledger.ts` | 事件账本：事件折叠出状态；前提不成立拒绝入账；承诺 / 关系 / 资源皆可回溯 |
| `sim.ts` | 场景结算：五类意图 → 成立 / 付出代价后成立 / 不成立；代价、认知变化、对手反应、规则失效全由程序算 |
| `pipeline.ts` | 本章任务包：必须处理 / 禁用 / 上一章欠账（期待债务三章点名）；confirm 拒收跳章号 |
| `store.ts` | 书库（node:sqlite 十二表）+ 纯文本镜像（账本/*.json、正文/**.md）+ 指纹校验（文件被改不覆盖） |

跑 `npm run test:engine` 验证引擎（8 件全绿，含三章闭环与试写隔离）。

## 工具

**全局只读**：`novel_research`（证据定位）· `novel_validate`（依赖/禁用词；op=review 章末检查清单；op=impact 影响分析：改规则→列受影响事件/承诺/章节）· `novel_opening`（开局方案对比）· `novel_search_assets`（机制检索）· `novel_stress`（金手指卡 12 维×压力测试六问）· `novel_open`（五问 / 卷纲七问 / 行动四问 / 钩子自检 / 关系九步自检 / 配角四档自检 / 六种开头十八停笔点 onboarding / 停笔点走读 / 开局对比）

**串行写读**：`novel_create`（建书并绑定会话）· `novel_story`（十三操作：contract.get / contract.save / state / brief / scene / event.append / report / outline 三层视图 / threads 线账本 / bonds 关系账本 / world 世界观装配 / cast 人物生长轨迹 / sparks 涌现火花）· `novel_draft`（草稿十一操作：save / open / list / queue（rev 候选队列）/ history / version / alternate / recall / verify / trialSave / trialRead）· `novel_confirm`（**唯一升格口**：事件确认或知识审定）· `novel_asset`（机制卡：登记 / 生产力检验 / 变异 / 组合）· `novel_check`（就绪灯：合同+压力测试+五问+三场戏推演+卖点诊断）· `novel_propose`（候选入队）· `novel_book_facts`（已确认事实；op=honors 荣誉室=兑现记录）· `novel_context`（主题上下文；op=chapter 按章装配写作上下文）

**命令**：`/novel-status [章号]`（盘点：账本状态、欠账点名、合同自检）· `/novel-settle 在场人物id`（本场可执行行动）

## 快速上手

```
novel_create {title:"书名"}
→ novel_story contract.save {…故事合同…}        # 返回硬缺口清单
→ novel_confirm {data:{chapter:1, events:[…]}}  # 作者点头后，结账单入账（跳章号会被拒）
→ novel_draft {op:"save", data:{id,rev:0,title,text}}   # 正文候选，带版本
→ novel_story brief {chapter:2}                  # 下一章任务包（欠账、禁用、该兑现的期待）
```

绑定约定（模型不能换书，换书是作者的事）：`novel_create` 自动绑定当前会话；或以 `NOVELOS_BOOK=<id>` / `NOVELOS_SESSIONS=<json>` 指定，书库根目录在 `NOVELOS_HOME`（默认 `<工作目录>/novels`）。

## 安装

```bash
# 从 git 安装（推荐）
dsh install github:xiaoxi1909/NIOS
# 本地开发（--patch 覆盖层）
npm install && npm run build && dsh --patch ./cordis.patch.yml
```

## 目录结构

```
src/engine/     故事引擎（合同/账本/结算/任务包/草稿/书库 + 工具注册 + 砍薄 web 路由）
src/funnel/     开书前漏斗（题材路由/机制卡/金手指六问/五问/就绪灯/六种开头 onboarding）
src/            插件接线（配置、命令、运行时）
skills/         8 件方法论技能（shared 5 + serial 3，DSH skill-filesystem 装载）
panel/          薄面板（单文件 desk.html + web.mjs：Studio/Review/Adopt/Versions）
test/engine/    引擎测试（与 NovelOS-alpha68 快照逐字一致）
test/           验收链：vitest 单测 · 引擎测试 · 漏斗 e2e · 宿主冒烟 · 面板冒烟 · conformance 记分卡
docs/           设计文档（DESIGN/CONSTITUTION/ROADMAP/ADR/REVIEW/AUDIT-R0）
```

## 开发

```bash
npm ci
npm run acceptance   # typecheck → 单测 → 引擎 → 漏斗 → 宿主 → 面板 → conformance
npm start            # 薄面板：http://127.0.0.1:4387（NOVELOS_HOME 指定书库）
node test/host-test.mjs node_modules/@deepseek-ai/dsh/lib/bin.js   # 真机 DSH 装载验证（需 pnpm）
```

当前记分（`docs/ROADMAP.md` 为准）：conformance **通过 7 · 部分 0 · 未支持 0**（七条全过；「新手 < 30 分钟拿到第一章任务」的真人实测是 D5 真实使用欠账——工程绿≠教得会）。工程件全齐（D0–D4、R1-1/2/3）；剩余缺口=**D5 真人长跑**（北极星三指标的真实使用实测）——设计先行于代码，见 `docs/DESIGN.md`。
