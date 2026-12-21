/**
 * 引擎测试运行器（R1）
 *
 * 测试文件与 NovelOS-alpha68 快照逐字一致（零转写），原样拷入 lib/engine/（与编译产物同目录）
 * 用 node 直接执行：assert 失败即非零退出。
 * draft/library 两件已于 R1-2 接入（bridge 砍薄后仅存草稿路由；serial 面 11 工具）。
 */
import { copyFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const srcDir = join(root, 'test', 'engine')
const outDir = join(root, 'lib', 'engine')

const MANIFEST = ['story.test.mjs', 'ledger.test.mjs', 'sim.test.mjs', 'pipeline.test.mjs', 'story-tool.test.mjs', 'draft.test.mjs', 'library.test.mjs', 'engine-e2e.mjs']
const DEFERRED = []

const files = readdirSync(srcDir)
for (const f of files) if (f.endsWith('.mjs')) copyFileSync(join(srcDir, f), join(outDir, f))

let failed = 0
for (const name of MANIFEST) {
  const r = spawnSync(process.execPath, [join(outDir, name)], { stdio: ['ignore', 'pipe', 'inherit'] })
  const tail = (r.stdout ?? '').toString().trim().split('\n').slice(-1)[0] ?? ''
  if (r.status === 0) console.log(`✅ ${name} — ${tail}`)
  else { failed++; console.log(`❌ ${name} 退出码 ${r.status}`) }
}
for (const name of DEFERRED) console.log(`⏭  ${name} 挂账（未接通）`)

if (failed) { console.error(`\n引擎测试 ${failed} 件失败`); process.exit(1) }
console.log(`\n引擎测试 ${MANIFEST.length} 件全绿`)
