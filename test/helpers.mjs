/**
 * 测试骨架共享加载器：以「假宿主」装载 NIOS 插件并收集注册面。
 * 真实 DSH 宿主的联调见 test/host-test.mjs 的真实宿主模式。
 */
import { execSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))

/** 若 lib/ 缺失则先构建。 */
export function ensureBuilt() {
  if (!existsSync(join(root, 'lib', 'index.js'))) {
    execSync('npx tsc -p tsconfig.build.json', { cwd: root, stdio: 'inherit' })
  }
}

/** 测试用配置（与 src/config.ts 默认值保持一致，rootDir 指向临时书库）。 */
export function testConfig(overrides = {}) {
  return { rootDir: 'novels', ...overrides }
}

/** 假 Cordis 上下文：只提供 NIOS 用到的注册面。 */
export function fakeContext() {
  const tools = []
  const commands = []
  return {
    tools: { register: (t) => tools.push(t) },
    commands: { register: (c) => commands.push(c) },
    workingDirectory: { get: () => process.cwd() },
    effect: () => {},
    on: () => () => {},
    _collected: { tools, commands },
  }
}

/**
 * 装载插件：在临时目录里 apply(ctx, config)，返回收集到的工具/命令。
 * 每次装载清掉 NOVELOS_* 绑定，保证测试之间不串书。调用方用完请自行 rmSync(tmp)。
 */
export async function loadPlugin(overrides = {}) {
  ensureBuilt()
  const mod = await import(pathToFileURL(join(root, 'lib', 'index.js')).href)
  const tmp = mkdtempSync(join(tmpdir(), 'nios-host-'))
  const prevCwd = process.cwd()
  process.chdir(tmp)
  delete process.env.NOVELOS_HOME
  delete process.env.NOVELOS_BOOK
  delete process.env.NOVELOS_SESSIONS
  const ctx = fakeContext()
  const config = testConfig(overrides)
  mod.apply(ctx, config)
  return {
    ...ctx._collected,
    ctx,
    config,
    tmp,
    module: mod,
    dispose() {
      process.chdir(prevCwd)
      delete process.env.NOVELOS_HOME
      delete process.env.NOVELOS_BOOK
      delete process.env.NOVELOS_SESSIONS
      rmSync(tmp, { recursive: true, force: true })
    },
  }
}

/** 按工具的 parameters 声明生成最小冒烟参数（必填项给占位值）。 */
export function fillArgs(parameters = {}) {
  const args = {}
  for (const [key, schema] of Object.entries(parameters)) {
    const type = schema?.type
    if (type === 'string') args[key] = `测试-${key}`
    else if (type === 'number') args[key] = 1
    else if (type === 'boolean') args[key] = true
    else if (type === 'array') args[key] = []
    else if (type === 'object') args[key] = {}
  }
  return args
}

/** 工具执行环境。 */
export function execEnv() {
  return { signal: new AbortController().signal }
}
