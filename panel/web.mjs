// 薄面板 server（R1-3）：Studio/Review/Adopt/Versions 的数据面。
// 只读写 Library 一个真值（SQLite+Markdown 镜像）；save 带正文指纹冲突检查（保命件：「文件已被修改，未覆盖」）。
// 形态沿 NovelOS alpha68 web.mjs 薄化：单文件、无框架、无新存储形态。
import { Library } from '../lib/engine/store.js'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, lstatSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

const demo = process.argv.includes('--demo')
const port = Number(process.env.PORT || 4387)
const lib = new Library(demo ? '.preview' : process.env.NOVELOS_HOME || '.novelos')
const db = lib.db
const hash = (t) => createHash('sha256').update(t).digest('hex')
const all = (q, ...p) => db.prepare(q).all(...p)
db.exec('CREATE TABLE IF NOT EXISTS rejected(id TEXT PRIMARY KEY)')

function api({ op, book = '', id, rev, text, title, base, data }) {
  if (op === 'create') return lib.create(title)
  if (op === 'import') return lib.ingest(data)
  if (op === 'approve') return lib.approve(id)
  if (op === 'state') {
    const books = all('SELECT * FROM books')
    book = books.find((b) => b.id === book)?.id || books[0]?.id || ''
    return {
      demo, books, book,
      assets: all('SELECT a.*,s.body evidence,s.source FROM assets a JOIN samples s ON s.id=a.sample'),
      items: all("SELECT k.*,a.rule FROM knowledge k JOIN assets a ON a.id=k.asset WHERE k.book=? AND k.id NOT IN (SELECT id FROM rejected)", book),
      chapters: lib.audit(book),
    }
  }
  if (op === 'propose') return lib.propose(book, id, text)
  if (op === 'reject') return lib.tx(() => {
    if (!db.prepare("INSERT INTO rejected SELECT id FROM knowledge WHERE book=? AND id=? AND rev=? AND kind='candidate'").run(book, id, rev).changes) throw Error('候选已变更')
    lib.log(id, 'reject', '')
  })
  if (op === 'plan' || op === 'fact') {
    if (all('SELECT id FROM rejected WHERE id=?', id).length) throw Error('已拒绝')
    return lib.promote(book, id, rev, op)
  }
  if (op === 'new') return lib.chapter(book, title, '')
  if (!['load', 'save'].includes(op)) throw Error('未知操作')
  return lib.tx(() => {
    const row = all('SELECT * FROM chapters WHERE book=? AND id=?', book, id)[0]
    if (!row || !/^[a-f0-9-]+$/.test(id)) throw Error('章节不存在')
    const p = join(lib.root, id + '.md')
    if (!lstatSync(p).isFile()) throw Error('无正文')
    const raw = readFileSync(p, 'utf8'), current = hash(raw)
    if (op === 'load') return { text: raw, base: current, history: all("SELECT at,value FROM history WHERE action='snapshot' AND object=? ORDER BY seq DESC", id) }
    if (current !== base) throw Error('文件已被修改，未覆盖。请先复制草稿，再重新打开章节。')
    if (current !== row.digest) lib.log(id, 'snapshot', raw)
    if (raw !== text) { const tmp = p + randomUUID(); writeFileSync(tmp, text, { flag: 'wx' }); renameSync(tmp, p); lib.log(id, 'snapshot', text) }
    db.prepare('UPDATE chapters SET digest=? WHERE id=?').run(hash(text), id)
    return hash(text)
  })
}

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  try {
    if (req.url === '/' && req.method === 'GET') {
      res.setHeader('Content-Type', 'text/html;charset=utf-8')
      return res.end(readFileSync(new URL('./desk.html', import.meta.url)))
    }
    if (req.url !== '/api' || req.method !== 'POST' || req.headers['x-novel'] !== 'desk') throw Error('无效请求')
    let s = ''
    req.setEncoding('utf8')
    for await (const c of req) { s += c; if (s.length > 2000000) throw Error('请拆分文件') }
    res.end(JSON.stringify(api(JSON.parse(s)) ?? true))
  } catch (e) {
    res.statusCode = 400
    res.end(JSON.stringify({ error: e.message }))
  }
}).listen(port, '0.0.0.0', () => console.log('NIOS panel: http://127.0.0.1:' + port))
