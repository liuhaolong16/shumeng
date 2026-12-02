/**
 * 0.6.0 自由度预算测试
 * 负控要求：章纲被挤掉必须 fail；没有 autonomy 槽必须 warn（不能默默当没问题）。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { AUTONOMY_RATIO, AUTONOMY_FLOOR, autonomyChars, renderAutonomyBlock, checkAutonomyPack, HARD_SLOTS } from '../core/autonomy.mjs'

test('正控：比例与下限都生效', () => {
  assert.equal(autonomyChars(6000), Math.max(AUTONOMY_FLOOR, Math.round(6000 * AUTONOMY_RATIO)))
  assert.equal(autonomyChars(100), AUTONOMY_FLOOR, '小预算也要留够目录下限')
  assert.equal(autonomyChars(0), AUTONOMY_FLOOR, '预算缺失不能算出 NaN')
})

test('正控：块里同时报「本块占多少」与「另留多少」，不许只报一个数', () => {
  const t = renderAutonomyBlock({ chars: 369, reserve: 900 })
  assert.match(t, /本块 369 字/)
  assert.match(t, /另留 900 字/)
})

test('关键口径：未注入 ≠ 不许写，必须明写', () => {
  const t = renderAutonomyBlock({ chars: 10, reserve: 900 })
  assert.match(t, /没有注入，不代表不许写/)
  assert.match(t, /只约束\*\*硬设定\*\*/)
})

test('负控①：没有 autonomy 槽 → warn（不是 pass）', () => {
  const r = checkAutonomyPack({ inject: [{ slot: 'chapterplanSelf', chars: 10 }], budget: { over: false } })
  assert.equal(r.level, 'warn')
  assert.ok(r.reasons.some((x) => x.includes('autonomy')))
})

test('负控②：章纲被挤掉 → fail（施工图不可让位）', () => {
  const r = checkAutonomyPack({ inject: [{ slot: 'autonomy', chars: 10 }], budget: { over: true } })
  assert.equal(r.level, 'fail')
  assert.equal(r.ok, false)
  assert.ok(r.reasons.some((x) => x.includes('硬项')))
})

test('正控：槽齐 + 未超预算 → pass', () => {
  const inject = HARD_SLOTS.map((s) => ({ slot: s, chars: 10 })).concat([{ slot: 'autonomy', chars: 10 }])
  assert.equal(checkAutonomyPack({ inject, budget: { over: false } }).level, 'pass')
})
