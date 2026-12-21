/**
 * 宿主冒烟测试（host-test）
 *
 * 用法：
 *   node test/host-test.mjs              假宿主模式：注册面 + 无模型冒烟（CI 默认）
 *   node test/host-test.mjs <dsh-cli>    真实 DSH 宿主装载（需本机 DSH CLI）
 *
 * 判据：
 *   1. apply() 注册恰好 15 个 novel_* 工具与 2 个 /novel-* 命令，一个不多一个不少；
 *   2. 每个工具具备 parameters / output.schema / execute；
 *   3. 无模型冒烟：create → contract.save → confirm 入账（含跳章拒收）→ draft 存稿 → 读面；
 *   4. 命令可调用并返回 CommandResult{kind,text}。
 */
import { execSync } from 'node:child_process'

import { execEnv, loadPlugin } from './helpers.mjs'

const EXPECTED_TOOLS = [
  'novel_research', 'novel_validate', 'novel_opening', 'novel_search_assets',
  'novel_stress', 'novel_open',
  'novel_create', 'novel_story', 'novel_draft', 'novel_confirm', 'novel_propose',
  'novel_book_facts', 'novel_context', 'novel_asset', 'novel_check',
]
const EXPECTED_COMMANDS = ['novel-status', 'novel-settle']

let failures = 0
function ok(label, cond, detail = '') {
  if (cond) console.log(`  ✓ ${label}`)
  else { failures += 1; console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`) }
}

console.log('== host-test · 假宿主模式 ==')
const plugin = await loadPlugin()
try {
  // 1. 注册面
  const toolNames = plugin.tools.map((t) => t.name)
  const commandNames = plugin.commands.map((c) => c.name)
  ok(`工具注册 15 个（${toolNames.join(', ')}）`,
    JSON.stringify([...toolNames].sort()) === JSON.stringify([...EXPECTED_TOOLS].sort()),
    `实际：${toolNames.join(', ')}`)
  ok(`命令注册 2 个（${commandNames.join(', ')}）`,
    JSON.stringify([...commandNames].sort()) === JSON.stringify([...EXPECTED_COMMANDS].sort()),
    `实际：${commandNames.join(', ')}`)

  // 2. 工具结构
  for (const tool of plugin.tools) {
    ok(`${tool.name} 结构完整（parameters/output.schema/execute）`,
      typeof tool.execute === 'function' && tool.parameters !== undefined && tool.output?.schema !== undefined)
  }

  const tool = (name) => plugin.tools.find((t) => t.name === name)

  // 3. 无模型冒烟：建书 → 合同 → 确认入账（含跳章拒收）→ 存稿 → 读面
  const created = JSON.parse(await tool('novel_create').execute({ title: '冒烟之书' }, execEnv()))
  ok('novel_create 返回 {book,title,path,message} 并绑定会话',
    typeof created.book === 'string' && created.path === process.env.NOVELOS_HOME && process.env.NOVELOS_BOOK === created.book,
    JSON.stringify(created))

  const contract = {
    logline: '一句话', promise: '每章兑现一点', immediate: '第三章当众读信',
    desire: '赎回书坊', flaw: '不对自己说真话', force: { name: '纸行', goal: '收齐遗书', escalation: ['抬价'] },
    rules: [], cast: [], volume: { change: '转向', checkpoints: [], endgame: '赎回' },
    unknowns: [], risks: [], kill: [],
  }
  const saved = await tool('novel_story').execute({ op: 'contract.save', data: JSON.stringify(contract) }, execEnv())
  ok('novel_story contract.save 入库并报缺口', saved.includes('入库 rev 1'), saved)

  const seed = { chapter: 1, scene: 0, participants: [], pre: [], action: '开局', result: '手里还剩什么', delta: [], consequences: [], irreversible: false }
  const confirmed = JSON.parse(await tool('novel_confirm').execute({ data: JSON.stringify({ chapter: 1, events: [seed] }) }, execEnv()))
  ok('novel_confirm 事件确认入账', confirmed.confirmed === 1, JSON.stringify(confirmed))

  let jumped = false
  try {
    await tool('novel_confirm').execute({ data: JSON.stringify({ chapter: 2, events: [{ ...seed, chapter: 3 }] }) }, execEnv())
  } catch (error) { jumped = /章不一致/.test(String(error)) }
  ok('novel_confirm 拒收跳章号（INVALID_STATE）', jumped)

  const { randomUUID } = await import('node:crypto')
  const draftId = randomUUID()
  const savedDraft = JSON.parse(await tool('novel_draft').execute({
    op: 'save', data: JSON.stringify({ id: draftId, rev: 0, title: '第一章', text: '灯灭了。' }),
  }, execEnv()))
  ok('novel_draft save 返回 {id,rev}', savedDraft.rev === 1, JSON.stringify(savedDraft))

  const facts = JSON.parse(await tool('novel_book_facts').execute({}, execEnv()))
  ok('novel_book_facts 可读（事实为空则为空表）', Array.isArray(facts))
  const searched = JSON.parse(await tool('novel_search_assets').execute({ query: '代价' }, execEnv()))
  ok('novel_search_assets 可读（资产为空则为空表）', Array.isArray(searched))
  const ctxText = await tool('novel_context').execute({ topic: '书坊' }, execEnv())
  ok('novel_context 返回主题上下文', typeof ctxText === 'string' && ctxText.length > 0)

  // 4. 命令
  const status = await plugin.commands.find((c) => c.name === 'novel-status').execute({ rawInput: '1', agent: {}, signal: AbortSignal.timeout(5000) })
  ok('/novel-status 返回 CommandResult{kind:success}', status.kind === 'success' && status.text.length > 0, JSON.stringify(status))
  const settle = await plugin.commands.find((c) => c.name === 'novel-settle').execute({ rawInput: '', agent: {}, signal: AbortSignal.timeout(5000) })
  ok('/novel-settle 返回 CommandResult{kind:success}', settle.kind === 'success', JSON.stringify(settle))

  console.log(failures ? `\nhost-test ${failures} 项失败` : '\nhost-test 全部通过。')
} finally {
  plugin.dispose()
}
if (failures) {
  process.exit(1)
} else {
  // 真实宿主模式（可选）：传入 DSH CLI 路径（如 node_modules/@deepseek-ai/dsh/lib/bin.js）做真装载验证。
  const cli = process.argv[2]
  if (cli) {
    console.log(`（真实宿主模式：${cli}）`)
    execSync(`node ${cli} --version`, { stdio: 'inherit' })
    const { mkdtempSync, rmSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join, dirname } = await import('node:path')
    const { fileURLToPath } = await import('node:url')
    const repo = dirname(dirname(fileURLToPath(import.meta.url)))
    const home = mkdtempSync(join(tmpdir(), 'nios-dsh-'))
    const env = { ...process.env, DSH_HOME: home }
    try {
      execSync(`node ${cli} plugin --profile tui add ${repo}`, { env, stdio: 'inherit', timeout: 600000 })
      try { execSync('pnpm approve --all', { cwd: join(home, 'profiles', 'tui'), env, stdio: 'pipe', timeout: 300000 }) } catch { /* pnpm 版本可能无 approve 流程 */ }
      const dump = execSync(`node ${cli} --profile tui --dump-config`, { env, timeout: 300000 }).toString()
      ok('真实装载：dsh-plugin-nios 进组合配置树', dump.includes('dsh-plugin-nios'))
      ok('真实装载：preset-nios-study（墨枢·开书研究）挂载', dump.includes('preset-nios-study'))
      ok('真实装载：preset-nios-serial（墨枢·连载协作）挂载', dump.includes('preset-nios-serial'))
      ok('真实装载：skills/{shared,serial} 目录挂载', dump.includes('skills/shared') && dump.includes('skills/serial'))
      console.log(failures ? `真实宿主 ${failures} 项失败` : '真实宿主装载通过。')
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
    if (failures) process.exit(1)
  } else {
    console.log('（跳过真实宿主模式：传入 DSH CLI 路径可启用，如 node test/host-test.mjs node_modules/@deepseek-ai/dsh/lib/bin.js）')
  }
}
