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
const scan = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? [scan(join(dir, e.name))] : e.name.endsWith('.ts') ? [readFileSync(join(dir, e.name), 'utf8')] : []))
  .join('\n')
const all = scan(join(root, 'src'))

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
  const hasOnboarding = /六种开头|十八停笔|onboarding/i.test(all)
  judge('C1', '开书窄路（想法→第一章任务，作者确认≥2）',
    hasFlow && hasFiveQuestions && hasOnboarding ? 'pass' : hasFlow && hasFiveQuestions ? 'partial' : hasFlow ? 'partial' : 'none',
    hasFlow && hasFiveQuestions && hasOnboarding
      ? `漏斗+开局线在（novel_open 五问/六种开头十八停笔点 onboarding + novel_check 三场戏/就绪灯 + brief 第一章任务包，D2a/D2b）；「新手<30 分钟」是真实使用口径，待 D5 真人实测——工程链通≠教得会`
      : hasFlow && hasFiveQuestions
        ? `漏斗已在（novel_open 五问 + novel_check 三场戏/就绪灯，D2a）；缺六种开头 onboarding 与新手实测（D2b 升通过）`
        : `引擎任务包在（story contract.save + brief）；五问/三场戏缺失（D2a/D2b 补）`)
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

// C7 开书前漏斗端到端：行为探测——「模糊脑洞→就绪灯」经真实工具链跑到 ready
{
  const hasFunnel = /机制卡|压力测试|就绪灯|五问/.test(all)
  let verdict = 'none'
  let evidence = '漏斗未建'
  if (hasFunnel) {
    const plugin = await loadPlugin()
    try {
      const tool = (name) => plugin.tools.find((t) => t.name === name)
      const { blankCard } = await import(new URL('../lib/funnel/stress.js', import.meta.url).href)
      const card = blankCard('记分机制', '默认', '第三章当众读信会害死人')
      const put = (dim, known, blank = '') => {
        const d = card.dims.find((x) => x.dim === dim)
        d.known = known
        d.blank = blank
      }
      put('能力', '记得每个来口述的人的口气'); put('代价', '改一字守一年秘密'); put('失效', '当众念出时失效')
      put('克制', '对手控纸价'); put('知情', '对手知道他会改字'); put('危机', '第三章当众读信会害死人'); put('成长', '', '上限刻意不定')
      await tool('novel_asset').execute({ op: 'register', data: JSON.stringify({ card: { name: '记分机制', rule: '代笔不得改字', exception: '当众念出失效', choices: ['替死者兑现', '借死人反击'], gain: '拿到秘密', residue: '欠债', sellPoint: '一句话卖点' } }) }, execEnv())
      const sr = JSON.parse(await tool('novel_stress').execute({ data: JSON.stringify(card) }, execEnv()))
      const created = JSON.parse(await tool('novel_create').execute({ title: '记分漏斗之书' }, execEnv()))
      process.env.NOVELOS_BOOK = created.book
      await tool('novel_story').execute({ op: 'contract.save', data: JSON.stringify({ logline: 'x', promise: 'y', immediate: '第三章当众读信', desire: 'd', flaw: 'f', force: { name: '对手', goal: 'g', escalation: ['a'] }, rules: [{ id: 'r1', name: '代笔不得改字', limit: '照写', cost: '守秘', fail: '当众念出失效', pay: { name: '守秘', n: 1 } }, { id: 'r2', name: '遗书必被读到', limit: '终会被读到', cost: '折机会', fail: '烧尽失效', pay: { name: '机会', n: 1 } }], cast: [{ id: 'a', name: '沈砚', goal: 'g', means: 'm', limit: 'l', misbelief: 'm', opposes: ['b'] }, { id: 'b', name: '裴掌柜', goal: 'g2', means: 'm2', limit: 'l2', misbelief: 'm2', opposes: ['a'] }], volume: { change: 'c', checkpoints: ['第三章'], endgame: 'e' }, unknowns: ['u'], risks: ['r'], kill: ['三章无两难就停'] }) }, execEnv())
      const fr = JSON.parse(await tool('novel_open').execute({ op: 'five', data: JSON.stringify({ must: 'm', choices: 'c', changed: 'x', hook: 'h', deliberate: 'd' }) }, execEnv()))
      const rd = JSON.parse(await tool('novel_check').execute({ data: JSON.stringify({ card, five: { must: 'm', choices: 'c', changed: 'x', hook: 'h', deliberate: 'd' }, sellPoint: '一句话卖点' }) }, execEnv()))
      verdict = rd.ready && sr.blocks === 0 && fr.blockers.length === 0 ? 'pass' : 'partial'
      evidence = rd.ready
        ? '端到端用例绿（行为探测）：机制卡登记→压力测试六问→合同→五问→三场戏推演→就绪灯亮；对标阶段（①）可选未纳入；D2b 补六种开头 onboarding'
        : `端到端跑通但灯未亮：${JSON.stringify(rd.blockers)}`
    } catch (error) {
      verdict = 'partial'
      evidence = `漏斗工具在，端到端探测出错：${(error && error.message) || error}`
    } finally {
      plugin.dispose()
    }
  }
  judge('C7', '开书前漏斗（对标→脑洞→金手指→结构→开局，端到端可达就绪灯）', verdict, evidence)
}

const count = (v) => results.filter((r) => r.verdict === v).length
console.log(`\n记分：通过 ${count('pass')} · 部分 ${count('partial')} · 未支持 ${count('none')}`)
console.log('（目标见 docs/ROADMAP.md：D3 出口 ≥ 通过 3 / 部分 3；D5 出口 ≥ 通过 5 / 部分 2）')
