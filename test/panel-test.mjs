/**
 * 薄面板行为冒烟（R1-3）：起真 panel/web.mjs，走 Studio/Review/Adopt/Versions 的数据面。
 * 判据：
 *   1. create → new → load → save 正常；旧 base 再 save 必须 400「文件已被修改，未覆盖」（保命件）；
 *   2. import → approve → propose → plan → fact 知识阶梯走通（拒绝≠删除）；
 *   3. GET / 含四 tab（Studio/Review/Adopt/Versions）。
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert'

const port = 4300 + Math.floor(Math.random() * 600)
const home = mkdtempSync(join(tmpdir(), 'nios-panel-'))
const child = spawn(process.execPath, ['panel/web.mjs'], {
  env: { ...process.env, PORT: String(port), NOVELOS_HOME: home },
  stdio: ['ignore', 'pipe', 'pipe'],
})
const api = async (body) => {
  const r = await fetch(`http://127.0.0.1:${port}/api`, {
    method: 'POST', headers: { 'x-novel': 'desk' }, body: JSON.stringify(body),
  })
  const v = await r.json().catch(() => ({}))
  return { ok: r.ok, status: r.status, v }
}
try {
  await new Promise((res, rej) => {
    const t = setTimeout(() => rej(Error('panel 未在 10 秒内启动')), 10000)
    child.stdout.on('data', (d) => { if (String(d).includes('NIOS panel:')) { clearTimeout(t); res() } })
    child.on('exit', (c) => rej(Error('panel 退出 ' + c)))
  })

  // Studio：建书建章读写
  const book = await api({ op: 'create', title: '面板之书' })
  assert.ok(book.ok && /^[a-f0-9-]+$/.test(String(book.v)), JSON.stringify(book))
  const ch = await api({ op: 'new', book: book.v, title: '第一章' })
  assert.ok(ch.ok)
  const loaded = await api({ op: 'load', book: book.v, id: ch.v })
  assert.ok(loaded.ok && typeof loaded.v.base === 'string' && loaded.v.history.length >= 1, '建章即有初始快照')
  const saved = await api({ op: 'save', book: book.v, id: ch.v, text: '第一场初稿。', base: loaded.v.base })
  assert.ok(saved.ok, JSON.stringify(saved))
  // 保命件：拿旧 base 再存必须被拒
  const conflict = await api({ op: 'save', book: book.v, id: ch.v, text: '外部改法。', base: loaded.v.base })
  assert.ok(!conflict.ok && conflict.v.error.includes('文件已被修改，未覆盖'), JSON.stringify(conflict))

  // Adopt → Review：知识阶梯
  const imp = await api({ op: 'import', data: { assets: [{ name: '药圃', rule: '代价转移', text: 'P2 病害只能转移', need: '存在试错机会' }] } })
  assert.ok(imp.ok)
  await api({ op: 'approve', id: imp.v[0] })
  const prop = await api({ op: 'propose', book: book.v, id: imp.v[0], text: '病害只能转移，且每次转移都留下代价。' })
  assert.ok(prop.ok)
  const st = await api({ op: 'state', book: book.v })
  assert.ok(st.ok && st.v.items.length === 1 && st.v.items[0].kind === 'candidate', JSON.stringify(st.v.items))
  assert.ok(st.v.chapters.some((c) => c.title === '第一章'))
  await api({ op: 'plan', book: book.v, id: prop.v, rev: 1 })
  const st2 = await api({ op: 'state', book: book.v })
  assert.equal(st2.v.items[0].kind, 'plan')
  await api({ op: 'fact', book: book.v, id: prop.v, rev: 2 })
  const st3 = await api({ op: 'state', book: book.v })
  assert.equal(st3.v.items[0].kind, 'fact')

  // Versions：快照历史
  const re = await api({ op: 'load', book: book.v, id: ch.v })
  assert.ok(re.v.history.length >= 1, '保存后有快照历史')

  // 首页四 tab
  const html = await (await fetch(`http://127.0.0.1:${port}/`)).text()
  for (const tab of ['Studio', 'Review', 'Adopt', 'Versions']) assert.ok(html.includes(tab), '缺 tab ' + tab)

  console.log('Panel smoke OK：Studio 读写 + 保命件冲突拒绝 + Adopt/Review 阶梯 + Versions 快照 + 四 tab')
} finally {
  child.kill('SIGTERM')
  rmSync(home, { recursive: true, force: true })
}
