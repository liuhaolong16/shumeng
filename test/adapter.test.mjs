import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createFsAdapter, readBook, listChapters, countCjk } from '../adapters/fs.mjs'

const goodDir = fileURLToPath(new URL('../examples/good', import.meta.url))
const longDir = fileURLToPath(new URL('../examples/long', import.meta.url))

test('汉字计数不把标点算进去', () => {
  assert.equal(countCjk('他说：“走。”'), 3)
  assert.equal(countCjk(''), 0)
  assert.equal(countCjk('abc123'), 0)
})

test('listChapters 按章号升序，且读得到正文', () => {
  const chs = listChapters(longDir)
  assert.equal(chs.length, 1)
  assert.equal(chs[0].no, 1)
  assert.ok(chs[0].text.length > 100)
})

test('readBook：产物齐的那本，字数 > 300，缺项如实列出', () => {
  const b = readBook(goodDir)
  assert.equal(b.chapters.length, 3)
  assert.ok(b.words > 800, `字数 ${b.words}`)
  assert.ok(b.form && b.form.platform === 'fanqie')
  assert.ok(b.outline && b.outline.chapters.length === 5)
  // 没有 worldbook / 角色 / 关系 / 伏笔 → 必须显形，不补默认值
  for (const m of ['worldbook.json', 'characters/*.json', 'relation_graph.json', 'clues_foreshadow.json']) {
    assert.ok(b.missing.includes(m), `缺项里应包含 ${m}`)
  }
})

test('适配器：root 下的书目录可读；越界书名直接抛', () => {
  const ad = createFsAdapter(goodDir)
  const b = ad.readBook('')
  assert.equal(b.chapters.length, 3)
  assert.throws(() => ad.readBook('..'), /越界/)
  assert.throws(() => ad.readBook('../../etc'), /越界/)
})

test('适配器 listBooks 只认像书的目录', () => {
  const ad = createFsAdapter(fileURLToPath(new URL('../examples', import.meta.url)))
  const names = ad.listBooks().map((b) => b.name).sort()
  assert.deepEqual(names, ['good', 'long', 'weak'])
})

test('adapter.stat 缺文件时 exists=false，不抛', () => {
  const ad = createFsAdapter(goodDir)
  assert.equal(ad.stat('', 'nope.json').exists, false)
  assert.equal(ad.stat('', 'form.json').exists, true)
})
