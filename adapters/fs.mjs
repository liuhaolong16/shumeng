/**
 * 书梦 · 文件系统适配器（独立模式）
 * ============================================================
 * 书梦不认识「插件」：它只认识一个目录，目录里按 <书>/ 的约定放 JSON 与 Markdown。
 * 插件模式由 `adapters/aigc.mjs` 注入同一个契约，因此上层（core/ 与 CLI）不需要分叉。
 *
 * 契约（宿主只要实现这六个方法）：
 *   listBooks()            -> [{ name, dir }]
 *   readBook(name)         -> { form, hitrate, worldbook, characters, relation, foreshadow, outline, chapters, missing }
 *   readJson(book, rel)    -> object | null
 *   writeJson(book, rel, data) -> { path }
 *   listChapters(book)     -> [{ no, file, text }]
 *   stat(book, rel)        -> { exists, mtimeMs, bytes }
 */

import fs from 'node:fs'
import path from 'node:path'

const readJsonSafe = (p) => {
  try {
    if (!fs.existsSync(p)) return null
    const raw = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')
    return JSON.parse(raw)
  } catch {
    return null
  }
}

const CH_RE = /^ch(\d{1,4})\.md$/i

/** 列出 chapters/ 下的章节，按章号升序。 */
export function listChapters(dir) {
  const d = path.join(dir, 'chapters')
  if (!fs.existsSync(d)) return []
  return fs
    .readdirSync(d)
    .map((f) => ({ f, m: CH_RE.exec(f) }))
    .filter((x) => x.m)
    .map((x) => {
      const no = Number(x.m[1])
      const file = path.join(d, x.f)
      let text = ''
      try { text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '') } catch { /* 读不到就留空 */ }
      return { no, file, text }
    })
    .sort((a, b) => a.no - b.no)
}

/** 读一本书的全部已知产物；缺的记进 missing，不猜、不补默认值。 */
export function readBook(dir) {
  const json = (rel) => readJsonSafe(path.join(dir, rel))
  const charactersDir = path.join(dir, 'characters')
  const characters = fs.existsSync(charactersDir)
    ? fs.readdirSync(charactersDir).filter((f) => f.endsWith('.json')).map((f) => readJsonSafe(path.join(charactersDir, f))).filter(Boolean)
    : []
  const chapters = listChapters(dir)
  const out = {
    dir,
    form: json('form.json'),
    hitrate: json('hitrate.json'),
    worldbook: json('worldbook.json'),
    characters,
    relation: json('relation_graph.json'),
    foreshadow: json('clues_foreshadow.json'),
    outline: json('outline.json'),
    storyLedger: json('story-ledger.json'),
    metrics: json('metrics.json'),
    chapters,
  }
  const missing = []
  if (!out.form) missing.push('form.json')
  if (!out.hitrate) missing.push('hitrate.json')
  if (!out.worldbook) missing.push('worldbook.json')
  if (!out.characters.length) missing.push('characters/*.json')
  if (!out.relation) missing.push('relation_graph.json')
  if (!out.foreshadow) missing.push('clues_foreshadow.json')
  if (!out.outline) missing.push('outline.json')
  if (!out.chapters.length) missing.push('chapters/chNNN.md')
  out.missing = missing
  out.words = out.chapters.reduce((n, c) => n + countCjk(c.text), 0)
  return out
}

/** 汉字计数（不含标点/空白），与宿主 `cnChars` 口径一致。 */
export function countCjk(text) {
  const m = String(text || '').match(/[\u4e00-\u9fa5]/g)
  return m ? m.length : 0
}

/** 独立模式适配器。 */
export function createFsAdapter(root) {
  const base = path.resolve(root || process.cwd())
  const bookDir = (name) => {
    const d = name ? path.join(base, name) : base
    /* 越界保护：书名不允许跳出 root */
    const rel = path.relative(base, d)
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`书目录越界：${name}`)
    return d
  }
  return {
    kind: 'fs',
    root: base,
    listBooks() {
      if (!fs.existsSync(base)) return []
      return fs
        .readdirSync(base, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
        .map((d) => ({ name: d.name, dir: path.join(base, d.name) }))
        .filter((b) => fs.existsSync(path.join(b.dir, 'form.json')) || fs.existsSync(path.join(b.dir, 'outline.json')) || fs.existsSync(path.join(b.dir, 'chapters')))
    },
    readBook: (name) => readBook(bookDir(name)),
    readJson(name, rel) {
      return readJsonSafe(path.join(bookDir(name), rel))
    },
    writeJson(name, rel, data) {
      const p = path.join(bookDir(name), rel)
      fs.mkdirSync(path.dirname(p), { recursive: true })
      fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf8')
      return { path: p }
    },
    listChapters: (name) => listChapters(bookDir(name)),
    stat(name, rel) {
      const p = path.join(bookDir(name), rel)
      if (!fs.existsSync(p)) return { exists: false, mtimeMs: 0, bytes: 0 }
      const s = fs.statSync(p)
      return { exists: true, mtimeMs: s.mtimeMs, bytes: s.size }
    },
  }
}
