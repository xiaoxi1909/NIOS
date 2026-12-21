/**
 * 运行时接线：把宿主工作目录与配置翻译成引擎约定的 NOVELOS_HOME。
 * 注册期没有 Session，取宿主的部署兜底目录（defaultDirectory）；多会话工作区隔离留待真机联调。
 * @module dsh-plugin-nios/runtime
 */

import { resolve } from 'node:path'

/** 确保引擎书库根目录已就位（NOVELOS_HOME），返回根目录路径。 */
export function ensureHome(ctx: { workingDirectory?: { defaultDirectory?: string; get(session?: unknown): string } }, config: { rootDir: string }): string {
  const wd = ctx.workingDirectory
  const base = wd?.defaultDirectory ?? (typeof wd?.get === 'function' ? wd.get(undefined) : process.cwd())
  if (!process.env.NOVELOS_HOME) process.env.NOVELOS_HOME = resolve(base, config.rootDir)
  return process.env.NOVELOS_HOME
}
