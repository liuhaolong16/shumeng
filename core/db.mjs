/**
 * 书梦 · 派生索引库（db）
 * ============================================================
 * 定位：**派生索引，不是第二真相**。
 *   · 唯一真相永远是 `novelDir/<书>/` 下的 JSON + Markdown；
 *   · 本模块只做「扫目录 → 建索引 → 查询」，删掉索引库不丢任何信息；
 *   · rebuild 幂等且**确定性**：同样输入 → 同样字节（时间戳取文件最大 mtime，不取 now）。
 *
 * 双后端：
 *   · sqlite（node:sqlite，Node ≥22.5）→ 支持 `--sql`；
 *   · json（默认兜底）→ 支持 table/where/limit 的结构化查询。
 *   两个后端从同一份 index 对象生成，所以「删库重建逐字节一致」对 json 可直接断言。
 */

import fs from 'node:fs'
import path from 'node:path'

export const INDEX_DIR = '.index'
export const JSON_FILE = 'novel-index.json'
export const SQLITE_FILE = 'novel-index.sqlite'

/** 动态探测 sqlite：不可用就返回 null（不抛，不阻塞） */
export async function probeSqlite() {
  try {
    const mod = await import('node:sqlite')
    if (!mod || typeof mod.DatabaseSync !== 'function') return null
    const db = new mod.DatabaseSync(':memory:')
    db.exec('create table t(a)')
    db.close()
    return mod
  } catch {
    return null
  }
}

const cjk = (s) => {
  const m = String(s || '').match(/[\u4e00-\u9fa5]/g)
  return m ? m.length : 0
}

/**
 * 纯函数：把一组书对象拍成索引。同样输入必然同样输出（键顺序固定、数组排序固定）。
 * @param {Array<{name:string, book:object, mtimeMs?:number}>} books
 * @param {{asOf?:string}} opts
 */
export function buildIndex(books = [], opts = {}) {
  const list = books.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'en'))
  const out = {
    schema: 1,
    kind: 'derived-index',
    asOf: opts.asOf || '',
    books: [],
    chapters: [],
    foreshadows: [],
    entities: [],
    metrics: [],
  }
  let maxMtime = 0
  for (const { name, book, mtimeMs } of list) {
    const b = book || {}
    const chapters = Array.isArray(b.chapters) ? b.chapters : []
    const words = chapters.reduce((n, c) => n + cjk(c.text || c.body || ''), 0)
    out.books.push({
      book: name,
      type: (b.form && b.form.typeId) || '',
      platform: (b.form && b.form.platform) || '',
      audience: (b.form && b.form.audience) || '',
      chapters: chapters.length,
      words,
      hasHitrate: Boolean(b.hitrate),
    })
    for (const c of chapters) {
      out.chapters.push({ book: name, no: Number(c.no) || 0, words: cjk(c.text || c.body || '') })
    }
    const fsd = (b.foreshadow && Array.isArray(b.foreshadow.foreshadows)) ? b.foreshadow.foreshadows : []
    for (const f of fsd) {
      out.foreshadows.push({
        book: name,
        id: String(f.id || ''),
        state: String(f.state || ''),
        planted: Number(f.plantedAt) || 0,
        payoff: Number(f.plannedPayoffAt) || 0,
      })
    }
    const chars = Array.isArray(b.characters) ? b.characters : []
    for (const c of chars) out.entities.push({ book: name, kind: 'character', id: String(c.id || c.name || ''), name: String(c.name || '') })
    const outline = b.outline && Array.isArray(b.outline.chapters) ? b.outline.chapters : []
    for (const o of outline) {
      if (!o || !o.no) continue
      const hook = String(o.hookKind || '')
      if (hook) out.chapters.find((x) => x.book === name && x.no === Number(o.no)) && (out.chapters.find((x) => x.book === name && x.no === Number(o.no)).hook = hook)
      if (Number.isFinite(Number(o.intensity))) {
        const row = out.chapters.find((x) => x.book === name && x.no === Number(o.no))
        if (row) row.intensity = Number(o.intensity)
      }
    }
    if (Number.isFinite(mtimeMs)) maxMtime = Math.max(maxMtime, mtimeMs)
  }
  for (const c of out.chapters) {
    c.hook = c.hook || ''
    c.intensity = Number.isFinite(c.intensity) ? c.intensity : null
  }
  out.chapters.sort((a, b) => a.book.localeCompare(b.book, 'en') || a.no - b.no)
  if (!out.asOf) out.asOf = maxMtime ? new Date(maxMtime).toISOString() : ''
  return out
}

/** 序列化成稳定字节：键顺序固定，缩进 2，末尾换行 */
export function serializeIndex(index) {
  const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]))
  const stable = {
    schema: index.schema,
    kind: index.kind,
    asOf: index.asOf,
    books: index.books.map((b) => pick(b, ['book', 'type', 'platform', 'audience', 'chapters', 'words', 'hasHitrate'])),
    chapters: index.chapters.map((c) => pick(c, ['book', 'no', 'words', 'hook', 'intensity'])),
    foreshadows: index.foreshadows.map((f) => pick(f, ['book', 'id', 'state', 'planted', 'payoff'])),
    entities: index.entities.map((e) => pick(e, ['book', 'kind', 'id', 'name'])),
    metrics: index.metrics.map((m) => pick(m, ['book', 'name', 'value'])),
  }
  return JSON.stringify(stable, null, 2) + '\n'
}

/** 结构化查询（两后端都支持）：表 + 等值条件 + 上限 */
export function queryIndex(index, { table, where = {}, limit = 50, count = false } = {}) {
  const rows = Array.isArray(index && index[table]) ? index[table] : []
  const hit = rows.filter((r) => Object.entries(where).every(([k, v]) => String(r[k]) === String(v)))
  if (count) return { table, count: hit.length }
  return { table, total: hit.length, rows: hit.slice(0, Math.max(1, Number(limit) || 50)) }
}

/** 只读统计：让「20 本书一起看」这件事有入口 */
export function indexStats(index) {
  const by = (arr, key) => {
    const m = {}
    for (const x of arr) m[x[key]] = (m[x[key]] || 0) + 1
    return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]))
  }
  const paid = (index.foreshadows || []).filter((f) => /回收|paid|已回收/.test(String(f.state)))
  return {
    asOf: index.asOf,
    books: (index.books || []).length,
    chapters: (index.chapters || []).length,
    words: (index.books || []).reduce((n, b) => n + (b.words || 0), 0),
    hookDistribution: by((index.chapters || []).filter((c) => c.hook), 'hook'),
    foreshadow: { total: (index.foreshadows || []).length, paid: paid.length, open: (index.foreshadows || []).length - paid.length },
    booksWithoutHitrate: (index.books || []).filter((b) => !b.hasHitrate).map((b) => b.book),
  }
}

/** 从适配器扫全库 → 建索引对象（不写盘） */
export function collectBooks(adapter) {
  const rows = []
  for (const meta of adapter.listBooks()) {
    let book = null
    let mtimeMs = 0
    try {
      book = adapter.readBook(meta.name)
      for (const rel of ['form.json', 'outline.json']) {
        const st = adapter.stat(meta.name, rel)
        if (st && st.exists) mtimeMs = Math.max(mtimeMs, st.mtimeMs)
      }
      for (const c of (book.chapters || [])) {
        const st = adapter.stat(meta.name, `chapters/ch${String(c.no).padStart(3, '0')}.md`)
        if (st && st.exists) mtimeMs = Math.max(mtimeMs, st.mtimeMs)
      }
    } catch {
      continue
    }
    rows.push({ name: meta.name, book, mtimeMs })
  }
  return rows
}

const indexPath = (root, ext) => path.join(root, INDEX_DIR, ext)

/** 重建：json 必写；sqlite 可用时同时写（失败不影响 json） */
export async function rebuildIndex(adapter, opts = {}) {
  const root = opts.root || adapter.root || process.cwd()
  const rows = collectBooks(adapter)
  const index = buildIndex(rows)
  fs.mkdirSync(path.join(root, INDEX_DIR), { recursive: true })
  const jsonPath = indexPath(root, JSON_FILE)
  const text = serializeIndex(index)
  fs.writeFileSync(jsonPath, text, 'utf8')

  let sqlitePath = null
  let backend = 'json'
  const sqlite = await probeSqlite()
  if (sqlite) {
    try {
      sqlitePath = indexPath(root, SQLITE_FILE)
      try { fs.unlinkSync(sqlitePath) } catch { /* 不存在就算了 */ }
      const db = new sqlite.DatabaseSync(sqlitePath)
      db.exec(`
        create table books(book text primary key, type text, platform text, audience text, chapters int, words int, hasHitrate int);
        create table chapters(book text, no int, words int, hook text, intensity int);
        create table foreshadows(book text, id text, state text, planted int, payoff int);
        create table entities(book text, kind text, id text, name text);
      `)
      const ins = (sql, rows) => { const st = db.prepare(sql); for (const r of rows) st.run(...r) }
      ins('insert into books values(?,?,?,?,?,?,?)', index.books.map((b) => [b.book, b.type, b.platform, b.audience, b.chapters, b.words, b.hasHitrate ? 1 : 0]))
      ins('insert into chapters values(?,?,?,?,?)', index.chapters.map((c) => [c.book, c.no, c.words, c.hook, c.intensity]))
      ins('insert into foreshadows values(?,?,?,?,?)', index.foreshadows.map((f) => [f.book, f.id, f.state, f.planted, f.payoff]))
      ins('insert into entities values(?,?,?,?)', index.entities.map((e) => [e.book, e.kind, e.id, e.name]))
      db.close()
      backend = 'sqlite+json'
    } catch {
      sqlitePath = null
    }
  }
  return { ok: true, backend, root, json: jsonPath, sqlite: sqlitePath, counts: { books: index.books.length, chapters: index.chapters.length }, index }
}

/** 读索引（不存在返回 null） */
export function readIndex(root) {
  const p = indexPath(root, JSON_FILE)
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return null }
}

/** 索引是否过期：任一书的产物 mtime 晚于索引 asOf 就算 stale */
export function isStale(index, adapter) {
  if (!index || !index.asOf) return { stale: true, reason: '没有索引或 asOf 缺失' }
  const asOf = Date.parse(index.asOf)
  /* 2026-11-29：同批次写入不算证据。批量检出/复制会让书文件与索引落在毫秒级同一时刻，
   * 严格 `>` 会把「刚建好的库」判成 stale（实测 weak/form.json 与 asOf 完全同值仍判 stale）。
   * 1 秒内的差视为噪声；真人改稿至少是秒级之后的事。 */
  const STALE_TOLERANCE_MS = 1000
  let newest = 0
  let newestBook = ''
  for (const meta of adapter.listBooks()) {
    for (const rel of ['form.json', 'outline.json', 'hitrate.json']) {
      const st = adapter.stat(meta.name, rel)
      if (st && st.exists && st.mtimeMs > newest) { newest = st.mtimeMs; newestBook = `${meta.name}/${rel}` }
    }
  }
  if (newest > asOf + STALE_TOLERANCE_MS) {
    return { stale: true, reason: `${newestBook} 比索引新`, newest: new Date(newest).toISOString(), asOf: index.asOf }
  }
  return { stale: false, asOf: index.asOf }
}

/** sqlite 只读查询（仅当 sqlite 后端存在） */
export async function sqlQuery(root, sql) {
  const p = indexPath(root, SQLITE_FILE)
  if (!fs.existsSync(p)) return { ok: false, reason: '没有 sqlite 索引（Node <22.5 或尚未 rebuild）；改用 table 查询' }
  const sqlite = await probeSqlite()
  if (!sqlite) return { ok: false, reason: '当前 Node 不支持 node:sqlite' }
  const db = new sqlite.DatabaseSync(p, { readOnly: true })
  try {
    const rows = db.prepare(sql).all()
    return { ok: true, rows }
  } catch (e) {
    return { ok: false, reason: `SQL 失败：${e && e.message ? e.message : e}` }
  } finally {
    db.close()
  }
}
