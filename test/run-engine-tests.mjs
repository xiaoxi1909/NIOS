/**
 * 引擎测试运行器（R1-1）
 *
 * 测试文件与 NovelOS-alpha68 快照逐字一致（零转写），原样拷入 lib/engine/（与编译产物同目录）
 * 用 node 直接执行：assert 失败即非零退出。
 *
 * 挂账清单：draft.test.mjs / library.test.mjs 依赖 bridge/serial（宿主桥与面板路由，
 * 按 AUDIT-R0 属 R1-2「砍薄重写」范围）——R1-2 接通后移入 manifest，未接通前每次运行都点名。
 */
import { copyFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const srcDir = join(root, 'test', 'engine')
const outDir = join(root, 'lib', 'engine')

// R1-1 manifest：引擎核心语义（合同/账本/结算/任务包/工具六操作/三章闭环）
const MANIFEST = ['story.test.mjs', 'ledger.test.mjs', 'sim.test.mjs', 'pipeline.test.mjs', 'story-tool.test.mjs', 'engine-e2e.mjs']
// 挂账（R1-2 入口）：依赖 bridge/serial 的两件
const DEFERRED = ['draft.test.mjs', 'library.test.mjs']

const files = readdirSync(srcDir)
for (const f of files) if (f.endsWith('.mjs')) copyFileSync(join(srcDir, f), join(outDir, f))

let failed = 0
for (const name of MANIFEST) {
  const r = spawnSync(process.execPath, [join(outDir, name)], { stdio: ['ignore', 'pipe', 'inherit'] })
  const tail = (r.stdout ?? '').toString().trim().split('\n').slice(-1)[0] ?? ''
  if (r.status === 0) console.log(`✅ ${name} — ${tail}`)
  else { failed++; console.log(`❌ ${name} 退出码 ${r.status}`) }
}
for (const name of DEFERRED) console.log(`⏭  ${name} 挂账 R1-2（依赖 bridge/serial，砍薄重写后接入）`)

if (failed) { console.error(`\n引擎测试 ${failed} 件失败`); process.exit(1) }
console.log(`\n引擎测试 ${MANIFEST.length} 件全绿（挂账 ${DEFERRED.length} 件在 R1-2 点名）`)
