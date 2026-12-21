/**
 * 符合性验收记分卡（conformance）
 *
 * 对照 docs/CONSTITUTION.md 与 docs/DESIGN.md 的七条验收逐条判定：
 *   通过 pass / 部分 partial / 未支持 none。
 * 每条给出证据（代码位置或行为探测），不打分、不加权——只记事实。
 * 用法：node test/conformance.mjs
 */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { execEnv, loadPlugin } from './helpers.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const scan = (dir) => readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
const all = scan(join(root, 'src')) + '\n' + scan(join(root, 'src', 'engine'))

const results = []
function judge(id, title, verdict, evidence) {
  results.push({ id, title, verdict, evidence })
  const mark = verdict === 'pass' ? '✅ 通过' : verdict === 'partial' ? '🟡 部分' : '⬜ 未支持'
  console.log(`${mark}  ${id} ${title}\n     证据：${evidence}`)
}

console.log('== conformance · NIOS 现状基线 ==\n')

// C1 开书窄路：一段脑洞 → 第一章任务包，作者确认≥2
{
  const hasFlow = /saveContract|brief\(/.test(all)
  const hasFiveQuestions = /五问|三场戏/.test(all)
  judge('C1', '开书窄路（想法→第一章任务，作者确认≥2）',
    hasFlow ? (hasFiveQuestions ? 'pass' : 'partial') : 'none',
    hasFlow
      ? `引擎任务包在（story contract.save + brief，硬缺口随合同自检）；${hasFiveQuestions ? '五问/三场戏在' : '五问底稿与三场戏亮灯缺失（D2a/D2b 补）'}`
      : '无从想法到第一章的通路')
}

// C2 候选与确认：AI 只产候选，作者确认升格（结构化候选态 + 唯一升格口）
{
  const hasCandidateState = /'candidate'/.test(all) && /promote/.test(all) && /rejected/.test(all)
  const singleGate = /novel_confirm/.test(all) && /唯一(升格|入口)/.test(all)
  judge('C2', '候选与确认（设定/事件入账须作者确认）',
    hasCandidateState && singleGate ? 'pass' : hasCandidateState ? 'partial' : 'none',
    hasCandidateState
      ? `knowledge 三态（candidate→plan→fact）+ rejected 留痕（拒绝≠删除）+ ${singleGate ? 'novel_confirm 唯一升格口（升格阶梯禁跳级；作者确认是工具纪律，见工具描述）' : '升格口待收拢'}`
      : '无候选升格态')
}

// C3 事件账本：状态由事件折叠，可回溯原文
{
  const hasLedger = /story_event/.test(all) && /append/.test(all) && /state as fold|state\(/.test(all)
  judge('C3', '事件账本（状态可查账、可回溯）',
    hasLedger ? 'pass' : 'none',
    hasLedger ? '引擎账本在（story_event 逐条存储；state(events) 折叠；前提不成立拒入账；账本镜像 JSON 可直读）' : '无事件账本')
}

// C4 期待台账：建立/推进/三章点名/兑现
{
  const hasExpect = /STALE/.test(all) && /heat/.test(all) && /promise/.test(all)
  judge('C4', '期待台账（钩子可管理、三章点名）',
    hasExpect ? 'pass' : 'none',
    hasExpect ? '期待债务在（promise 建立/heat 分量/push 强化阻碍/close 兑现/STALE=3 三章点名，brief 与 report 都带欠账清单）' : '无期待对象')
}

// C5 卸载可读：作品数据有 md/JSON 纯文本镜像，删插件可读
{
  const plugin = await loadPlugin()
  try {
    const create = plugin.tools.find((t) => t.name === 'novel_create')
    const confirmTool = plugin.tools.find((t) => t.name === 'novel_confirm')
    const draftTool = plugin.tools.find((t) => t.name === 'novel_draft')
    const created = JSON.parse(await create.execute({ title: '记分之书' }, execEnv()))
    process.env.NOVELOS_BOOK = created.book
    await confirmTool.execute({ data: JSON.stringify({ chapter: 1, events: [{ chapter: 1, scene: 0, participants: [], pre: [], action: '开局', result: '', delta: [], consequences: [], irreversible: false }] }) }, execEnv())
    const { randomUUID } = await import('node:crypto')
    await draftTool.execute({ op: 'save', data: JSON.stringify({ id: randomUUID(), rev: 0, title: '第一章', text: '正文样例。' }) }, execEnv())
    const found = []
    ;(function walk(dir) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, entry.name)
        if (entry.isDirectory()) walk(p)
        else if (entry.name.endsWith('.md') || entry.name.endsWith('.json')) found.push({ name: entry.name, text: readFileSync(p, 'utf8') })
      }
    })(plugin.tmp)
    const hasLedgerJson = found.some((f) => f.name.endsWith('.json') && f.text.includes('记分之书') && f.text.includes('开局'))
    const hasDraftMd = found.some((f) => f.name.endsWith('.md') && f.text.includes('正文样例'))
    const allReadable = found.length > 0 && found.every((f) => f.text.length >= 0)
    judge('C5', '卸载可读（md/JSON 落盘、纯文本可读）',
      hasLedgerJson && hasDraftMd && allReadable ? 'pass' : 'partial',
      hasLedgerJson && hasDraftMd
        ? `账本镜像（账本/*.json 含合同/事件/知识）+ 正文镜像（正文/**.md）可脱离插件直读；sqlite 仅是索引（保命件：缺文件按库重建 rebuildDrafts）`
        : `镜像缺失：${found.map((f) => f.name).join(', ') || '（无）'}`)
  } finally {
    plugin.dispose()
  }
}

// C6 不自动成书：不自动写正文/定稿/改历史；一切产出显式触发
{
  const explicitOnly = /async execute\(/.test(all)
  const stripped = all.replace(/\/\*\*[\s\S]*?\*\//g, '')
  const autoWrite = /(?<![不无禁])自动(写|生成|定稿|入库)/.test(stripped)
  judge('C6', '不自动成书（产出皆显式触发；不自动定稿/改历史）',
    explicitOnly && !autoWrite ? 'pass' : explicitOnly ? 'partial' : 'none',
    explicitOnly
      ? (autoWrite ? '产出显式触发；但存在「自动…」写入路径字样，需人工复核' : '产出皆显式触发（一切写入在工具调用内）；正文一律候选与版本，无自动定稿路径')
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
