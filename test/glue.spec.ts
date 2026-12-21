/**
 * 胶水层单测：宿主接线（runtime）的落位与不覆盖语义。
 * 引擎语义测试在 test/engine/（npm run test:engine），注册面冒烟在 test/host-test.mjs。
 */
import { afterEach, describe, expect, it } from 'vitest'

import { ensureHome } from '../src/runtime.ts'

describe('ensureHome', () => {
  afterEach(() => {
    delete process.env.NOVELOS_HOME
  })

  it('未设置时按宿主目录 + rootDir 落位', () => {
    delete process.env.NOVELOS_HOME
    const root = ensureHome({ workingDirectory: { defaultDirectory: '/work/base', get: () => '/work/base' } }, { rootDir: 'novels' })
    expect(root).toBe('/work/base/novels')
    expect(process.env.NOVELOS_HOME).toBe('/work/base/novels')
  })

  it('已有 NOVELOS_HOME 时不覆盖（引擎约定优先）', () => {
    process.env.NOVELOS_HOME = '/kept'
    expect(ensureHome({ workingDirectory: { defaultDirectory: '/x', get: () => '/x' } }, { rootDir: 'novels' })).toBe('/kept')
  })

  it('宿主无 defaultDirectory 时退到 get()', () => {
    delete process.env.NOVELOS_HOME
    const root = ensureHome({ workingDirectory: { get: () => '/via-get' } }, { rootDir: 'lib2' })
    expect(root).toBe('/via-get/lib2')
  })

  it('无宿主信息时退到 process.cwd()', () => {
    delete process.env.NOVELOS_HOME
    expect(ensureHome({}, { rootDir: 'n' }).endsWith('/n')).toBe(true)
  })
})
