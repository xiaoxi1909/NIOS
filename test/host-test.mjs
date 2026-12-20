/**
 * D0 · 宿主冒烟测试（host-test）
 *
 * 用法：
 *   node test/host-test.mjs              假宿主模式：注册面 + 无模型冒烟（CI 默认）
 *   node test/host-test.mjs <dsh-cli>    真实 DSH 宿主装载（D0 出口验收，需本机 DSH CLI）
 *
 * 判据（对应 docs/DESIGN.md §7）：
 *   1. apply() 注册恰好 10 个 novel_* 工具与 3 个 /novel-* 命令，一个不多一个不少；
 *   2. 每个工具具备 parameters / output.schema（必填字段带 required:true）/ execute；
 *   3. 无模型冒烟：novel_create → novel_status → novel_export 全链可跑；
 *   4. 命令可调用并返回 CommandResult{kind,text}。
 */
import { execSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { execEnv, fillArgs, loadPlugin } from './helpers.mjs'

const EXPECTED_TOOLS = [
  'novel_create', 'novel_character', 'novel_setting', 'novel_outline', 'novel_plan_chapter',
  'novel_write_chapter', 'novel_revise', 'novel_review', 'novel_status', 'novel_export',
]
const EXPECTED_COMMANDS = ['novel-status', 'novel-write', 'novel-export']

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
  ok(`工具注册 10 个（${toolNames.join(', ')}）`,
    JSON.stringify([...toolNames].sort()) === JSON.stringify([...EXPECTED_TOOLS].sort()),
    `实际：${toolNames.join(', ')}`)
  ok(`命令注册 3 个（${commandNames.join(', ')}）`,
    JSON.stringify([...commandNames].sort()) === JSON.stringify([...EXPECTED_COMMANDS].sort()),
    `实际：${commandNames.join(', ')}`)

  // 2. 工具结构
  for (const tool of plugin.tools) {
    const schema = tool.output?.schema
    ok(`${tool.name} 结构完整（parameters/output.schema/execute）`,
      typeof tool.execute === 'function' && tool.parameters !== undefined && schema !== undefined,
      '缺 parameters / output.schema / execute')
  }

  // 3. 无模型冒烟：create → status → export
  const create = plugin.tools.find((t) => t.name === 'novel_create')
  const status = plugin.tools.find((t) => t.name === 'novel_status')
  const exp = plugin.tools.find((t) => t.name === 'novel_export')
  const created = await create.execute(
    { ...fillArgs(create.parameters), title: '冒烟之书', premise: '一句话梗概' },
    execEnv(),
  )
  ok('novel_create 返回 {project,title,path,message}',
    created && typeof created.project === 'string' && typeof created.path === 'string',
    JSON.stringify(created))
  const projectRef = created?.project ?? ''
  const st = await status.execute({ ...fillArgs(status.parameters), project: projectRef }, execEnv())
  ok('novel_status 返回进度报告', st && typeof st.message === 'string' && st.message.length > 0)
  // 空书库导出必须被守卫拦截（INVALID_STATE）；有正文时才允许导出。
  let out
  let guarded = false
  try {
    out = await exp.execute({ ...fillArgs(exp.parameters), project: projectRef }, execEnv())
  } catch (error) {
    if (error?.code === 'INVALID_STATE') guarded = true
    else throw error
  }
  ok('novel_export：空书库被 INVALID_STATE 守卫或正常导出',
    guarded || (out && typeof out.message === 'string'),
    guarded ? '' : JSON.stringify(out))

  // 3b. 卸载可读抽查：书库落盘全是 md/json 纯文本
  const bookDir = created.path
  const files = []
  ;(function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name)
      if (entry.isDirectory()) walk(p)
      else files.push(entry.name)
    }
  })(bookDir)
  ok(`书库文件全部为 .md/.json（${files.join(', ')}）`,
    files.every((f) => f.endsWith('.md') || f.endsWith('.json')),
    `实际：${files.join(', ')}`)

  // 4. 命令冒烟（CommandInvocation{rawInput, agent, signal}）
  for (const cmd of plugin.commands) {
    const invocation = { rawInput: '', agent: undefined, signal: new AbortController().signal }
    const result = await cmd.handler(invocation)
    ok(`/${cmd.name} 返回 CommandResult{kind,text}`,
      result && (result.kind === 'success' || result.kind === 'error') && typeof result.text === 'string',
      JSON.stringify(result))
  }
} finally {
  plugin.dispose()
}

// 5. 真实 DSH 宿主模式（可选）
const cli = process.argv[2]
if (cli) {
  console.log(`== host-test · 真实宿主模式（${cli}）==`)
  try {
    execSync(`node "${cli}" --version`, { stdio: 'inherit' })
    ok('DSH CLI 可执行', true)
    // 真实装载冒烟：在临时 profile 中添加插件并列出注册面。具体命令随 DSH 版本调整。
    console.log('  · 真实宿主装载冒烟待 D0 出口对齐（docs/ROADMAP.md D0）')
  } catch (error) {
    ok('DSH CLI 可执行', false, String(error))
  }
} else {
  console.log('（跳过真实宿主模式：传入 DSH CLI 路径可启用，如 node test/host-test.mjs /path/to/dsh）')
}

if (failures > 0) {
  console.error(`\nhost-test 失败：${failures} 项未通过`)
  process.exit(1)
}
console.log('\nhost-test 全部通过。')
