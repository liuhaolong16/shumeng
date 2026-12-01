/**
 * 开篇 5 维摘要（D15）测试
 * 关键约束：**缺分项必须记 null，不许给 0 分冒充**——那会把"没判"说成"做得很差"。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { BRIEF_DIMS, briefOpening, renderBrief } from '../core/opening-brief.mjs'

const mk = (items) => ({
  score: 80,
  modules: items.map(([id, got, max]) => ({ id, name: id, got, max, ratio: got / max })),
})

const FULL = mk([
  ['A', 15, 15],
  ['B', 15, 15],
  ['C', 15, 15],
  ['D', 15, 15],
  ['E', 15, 15],
  ['F', 10, 10],
  ['G', 10, 10],
  ['H', 5, 5],
])

test('五维齐全：满分文本应全维 100', () => {
  const b = briefOpening(FULL)
  assert.equal(b.partial, false)
  assert.equal(b.score, 80, '总分沿用 scoreOpening，不重算')
  for (const d of b.dims) assert.equal(d.score, 100, `${d.name} 应 100`)
})

test('折算数学可复算：抓人度 = (A×3 + F×1) / (15×3 + 10×1) × 100', () => {
  const b = briefOpening(mk([['A', 7.5, 15], ['B', 15, 15], ['C', 15, 15], ['D', 15, 15], ['E', 15, 15], ['F', 5, 10], ['G', 10, 10], ['H', 5, 5]]))
  const grab = b.dims.find((d) => d.id === 'grab')
  const expect = Math.round(((7.5 * 3 + 5 * 1) / (15 * 3 + 10 * 1)) * 1000) / 10
  assert.equal(grab.score, expect)
})

test('约束①：缺分项时该维为 null 且整卡 partial，不是 0 分', () => {
  const noF = mk([['A', 15, 15], ['B', 15, 15], ['C', 15, 15], ['D', 15, 15], ['E', 15, 15], ['G', 10, 10], ['H', 5, 5]])
  const b = briefOpening(noF)
  assert.equal(b.partial, true)
  const grab = b.dims.find((d) => d.id === 'grab')
  assert.equal(grab.score, null)
  assert.deepEqual(grab.missing, ['F'])
  assert.match(b.note, /null/)
})

test('约束②：完全没有 modules 时全维 null，不炸', () => {
  const b = briefOpening({ score: null })
  assert.equal(b.partial, true)
  assert.equal(b.dims.every((d) => d.score === null), true)
})

test('约束③：五维定义只引用既有分项（不出现未知 id）', () => {
  const known = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'])
  for (const d of BRIEF_DIMS) for (const [id] of d.from) assert.ok(known.has(id), `${d.id} 引用了不存在的分项 ${id}`)
})

test('约束④：未知分项被记录而不是被吃掉', () => {
  const b = briefOpening(mk([['A', 15, 15], ['Z', 9, 9]]))
  assert.deepEqual(b.unknownModules, ['Z'])
})

test('渲染：null 显示为「判不了」，不是 0', () => {
  const md = renderBrief(briefOpening({ score: null }))
  assert.match(md, /null（判不了）/)
  assert.doesNotMatch(md, /：0$/)
})
