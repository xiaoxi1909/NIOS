/**
 * D0 · 符合性验收记分卡（conformance）
 *
 * 对照 docs/CONSTITUTION.md 与 docs/DESIGN.md §6 的七条验收逐条判定：
 *   通过 pass / 部分 partial / 未支持 none。
 * 每条给出证据（代码位置或行为探测），不打分、不加权——只记事实。
 * 用法：node test/conformance.mjs   （输出基线记分，随 D1–D3 提升）
 */
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { execEnv, loadPlugin } from './helpers.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const src = (name) => readFileSync(join(root, 'src', name), 'utf8')
const all = ['types.ts', 'errors.ts', 'utils.ts', 'config.ts', 'store.ts', 'prompts.ts', 'llm.ts', 'pipeline.ts', 'tools.ts', 'commands.ts', 'index.ts']
    .map(src).join('\n')

const results = []
function judge(id, title, verdict, evidence) {
  results.push({ id, title, verdict, evidence })
  const mark = verdict === 'pass' ? '✅ 通过' : verdict === 'partial' ? '🟡 部分' : '⬜ 未支持'
  console.log(`${mark}  ${id} ${title}\n     证据：${evidence}`)
}

console.log('== conformance · NIOS 现状基线 ==\n')

// C1 开书窄路：一段脑洞 → 五问底稿 → 三场戏 → 第一章任务包
{
  const hasFiveQuestions = /五问|开书底稿|三场戏/.test(all)
  const hasFlow = /ensurePlan|planChapter|writeChapter/.test(all)
  judge('C1', '开书窄路（想法→第一章任务，作者确认≥2）',
    hasFlow && hasFiveQuestions ? 'pass' : hasFlow ? 'partial' : 'none',
    hasFlow
      ? `分步流水线在（pipeline.ts ensurePlan/planChapter/writeChapter）；${hasFiveQuestions ? '五问/三场戏在' : '五问底稿与三场戏亮灯缺失（D2 补）'}`
      : '无从想法到第一章的通路')
}

// C2 事实入库需确认：AI 只产候选，作者确认升格（结构化候选态，而非字样）
{
  const hasCandidateState = /'candidate'|kind.*candidate|chapter_drafts|story_event/.test(all)
  const stepwiseConfirm = /确认点/.test(all)
  const hasFreeJudgment = /总评|优点（值得保留/.test(all) // review 输出含无依据判断
  judge('C2', '候选与确认（设定/事件入账须作者确认）',
    hasCandidateState ? 'pass' : stepwiseConfirm ? 'partial' : 'none',
    hasCandidateState ? '结构化候选态存在' : `分步确认在（工具=确认点）；无候选升格态，character/setting/revise 直写产物（D4 补）${hasFreeJudgment ? '；review 输出含总评/优点类判断，D3 收敛为「问题+严重度+原文定位」' : ''}`)
}

// C3 事件账本：状态由事件折叠，可回溯原文
{
  const hasLedger = /ledger|事件账本|state\(events\)/i.test(all)
  judge('C3', '事件账本（状态可查账、可回溯）',
    hasLedger ? 'pass' : 'none',
    hasLedger ? '账本在' : '无事件账本，状态散落于 project.json/章节记录（D1 移植 ledger）')
}

// C4 期待台账：建立/推进/三章点名/兑现
{
  const hasExpect = /Expect|期待台账|STALE/.test(all)
  judge('C4', '期待台账（钩子可管理、三章点名）',
    hasExpect ? 'pass' : 'none',
    hasExpect ? '期待台账在' : '无期待对象；文风提示里仅有「章末留钩子」的要求（D3 补台账）')
}

// C5 卸载可读：作品数据全为 md/JSON 纯文本，删插件可读
{
  const plugin = await loadPlugin()
  try {
    const create = plugin.tools.find((t) => t.name === 'novel_create')
    const created = await create.execute({ title: '记分之书', premise: '一句话' }, execEnv())
    const files = []
    ;(function walk(dir) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, entry.name)
        if (entry.isDirectory()) walk(p)
        else files.push({ name: entry.name, text: readFileSync(p, 'utf8') })
      }
    })(created.path)
    const allReadable = files.length > 0
      && files.every((f) => (f.name.endsWith('.md') || f.name.endsWith('.json')) && f.text.length >= 0)
      && files.some((f) => f.name === 'project.json' && JSON.parse(f.text).title === '记分之书')
    judge('C5', '卸载可读（md/JSON 落盘、纯文本可读）',
      allReadable ? 'pass' : 'partial',
      `书库文件：${files.map((f) => f.name).join(', ')}；均可在无插件环境直读`)
  } finally {
    plugin.dispose()
  }
}

// C6 不自动成书：不自动写正文/定稿/改历史；一切产出显式触发
{
  const explicitOnly = /async execute\(args, exec\)/.test(all) // 一切产出都在显式工具调用内
  const autoWrite = /自动(写|生成|定稿|入库)/.test(all.replace(/\/\*\*[\s\S]*?\*\//g, '')) // 排除注释后的自动写入
  judge('C6', '不自动成书（产出皆显式触发；不自动定稿/改历史）',
    explicitOnly && !autoWrite ? 'pass' : explicitOnly ? 'partial' : 'none',
    explicitOnly
      ? (autoWrite ? '产出显式触发；但存在「自动…」写入路径字样，需人工复核' : '产出皆显式触发，无自动定稿/改历史路径')
      : '存在非显式触发的产出路径')
}

// C7 开书前漏斗端到端：五阶段各有产出物与停止规则，模糊脑洞可走到就绪灯
{
  const hasFunnel = /机制卡|压力测试|就绪灯|五问/.test(all)
  judge('C7', '开书前漏斗（对标→脑洞→金手指→结构→开局，端到端可达就绪灯）',
    hasFunnel ? 'partial' : 'none',
    hasFunnel ? '漏斗要素已有雏形，端到端用例待 D2a/D2b' : '漏斗未建（D2a/D2b 落地后以「模糊脑洞→就绪灯」端到端用例验收）')
}

const count = (v) => results.filter((r) => r.verdict === v).length
console.log(`\n记分：通过 ${count('pass')} · 部分 ${count('partial')} · 未支持 ${count('none')}`)
console.log('（目标见 docs/ROADMAP.md：D3 出口 ≥ 通过 3 / 部分 3；D5 出口 ≥ 通过 5 / 部分 2）')
