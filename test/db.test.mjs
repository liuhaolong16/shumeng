import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createFsAdapter } from '../adapters/fs.mjs'
import {
  buildIndex,
  serializeIndex,
  queryIndex,
  indexStats,
  rebuildIndex,
  readIndex,
  isStale,
  sqlQuery,
  probeSqlite,
} from '../core/db.mjs'

const EXAMPLES = fileURLToPath(new URL('../examples', import.meta.url))

function tmpCopy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shumeng-db-'))
  for (const name of fs.readdirSync(EXAMPLES)) {
    const src = path.join(EXAMPLES, name)
    if (!fs.statSync(src).isDirectory()) continue
    fs.cpSync(src, path.join(dir, name), { recursive: true })
  }
  return dir
}

test('buildIndex 是确定性的：同输入两次结果逐字节一致', () => {
  const rows = [
    { name: 'b', book: { form: { platform: 'fanqie' }, chapters: [{ no: 1, text: '一二三' }] } },
    { name: 'a', book: { chapters: [{ no: 1, text: '四五六七' }, { no: 2, text: '八' }] } },
  ]
  const a = serializeIndex(buildIndex(rows))
  const b = serializeIndex(buildIndex(rows))
  assert.equal(a, b)
  const idx = buildIndex(rows)
  assert.deepEqual(idx.books.map((x) => x.book), ['a', 'b'], '按书名排序，不按输入顺序')
  assert.equal(idx.books[0].words, 5, '四五六七 + 八 = 5 个汉字')
})

test('rebuild 写 json；删库重建逐字节一致；isStale 新建后为 false', async () => {
  const dir = tmpCopy()
  const ad = createFsAdapter(dir)
  const r1 = await rebuildIndex(ad, { root: dir })
  assert.equal(r1.ok, true)
  const p = path.join(dir, '.index', 'novel-index.json')
  const first = fs.readFileSync(p, 'utf8')
  fs.rmSync(path.join(dir, '.index'), { recursive: true, force: true })
  await rebuildIndex(createFsAdapter(dir), { root: dir })
  const second = fs.readFileSync(p, 'utf8')
  assert.equal(first, second, '删库重建必须逐字节一致')
  const idx = readIndex(dir)
  assert.equal(idx.kind, 'derived-index')
  const stale = isStale(idx, createFsAdapter(dir))
  assert.equal(stale.stale, false, JSON.stringify(stale))
  fs.rmSync(dir, { recursive: true, force: true })
})

test('索引只收章号与字数，不塞正文（不当第二真相）', () => {
  const idx = buildIndex([{ name: 'x', book: { chapters: [{ no: 1, text: '一二三四五' }] } }])
  const json = serializeIndex(idx)
  assert.ok(!json.includes('一二三四五'), '正文不该进索引')
  assert.equal(idx.chapters[0].words, 5)
})

test('queryIndex：等值过滤 + count + limit', () => {
  const idx = buildIndex([
    { name: 'a', book: { chapters: [{ no: 1, text: '一' }, { no: 2, text: '二' }] } },
    { name: 'b', book: { chapters: [{ no: 1, text: '三' }] } },
  ])
  assert.equal(queryIndex(idx, { table: 'chapters', where: { book: 'a' } }).total, 2)
  assert.equal(queryIndex(idx, { table: 'chapters', count: true }).count, 3)
  assert.equal(queryIndex(idx, { table: 'chapters', limit: 1 }).rows.length, 1)
  assert.equal(queryIndex(idx, { table: 'nope' }).total, 0, '未知表返回 0 行，不抛')
})

test('indexStats：钩子分布 / 缺立项卡清单', () => {
  const idx = buildIndex([
    { name: 'a', book: { hitrate: { dims: {} }, outline: { chapters: [{ no: 1, hookKind: 'twist' }, { no: 2, hookKind: 'twist' }] }, chapters: [{ no: 1, text: '一' }, { no: 2, text: '二' }] } },
    { name: 'b', book: { chapters: [{ no: 1, text: '三' }] } },
  ])
  const st = indexStats(idx)
  assert.equal(st.books, 2)
  assert.equal(st.hookDistribution.twist, 2)
  assert.deepEqual(st.booksWithoutHitrate, ['b'])
})

test('sqlQuery：有 sqlite 时能按书聚合；没有时明确报不可用', async () => {
  const dir = tmpCopy()
  const ad = createFsAdapter(dir)
  const r = await rebuildIndex(ad, { root: dir })
  const sqlite = await probeSqlite()
  const q = await sqlQuery(dir, 'select book, count(*) as c from chapters group by book order by book')
  if (r.backend === 'sqlite+json' && sqlite) {
    assert.equal(q.ok, true, q.reason)
    assert.ok(Array.isArray(q.rows) && q.rows.length >= 3)
  } else {
    assert.equal(q.ok, false)
    assert.match(String(q.reason), /sqlite|不支持/)
  }
  fs.rmSync(dir, { recursive: true, force: true })
})
