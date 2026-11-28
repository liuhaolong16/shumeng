import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SHUMENG_GATES, buildShumengGateSet, runShumengGates } from '../core/gates.mjs'
import { auditFalsifiable } from '../core/gate.mjs'

const get = (id) => SHUMENG_GATES.find((g) => g.id === id)

test('内置门全部可失败（负控自证）', () => {
  const audit = auditFalsifiable(SHUMENG_GATES)
  assert.equal(audit.ok, true, JSON.stringify(audit.problems))
})

test('钩子轮换：相邻同型必须红', () => {
  const g = get('sm-hook-rotation')
  const same = { book: { outline: { chapters: [{ no: 1, hookKind: 'suspense' }, { no: 2, hookKind: 'suspense' }] } } }
  const r = g.check(same)
  assert.equal(r.ok, false)
  assert.match(r.reason, /同型/)
})

test('钩子轮换：合法且不同型通过；非法型红', () => {
  const g = get('sm-hook-rotation')
  const ok = { book: { outline: { chapters: [{ no: 1, hookKind: 'suspense' }, { no: 2, hookKind: 'twist' }] } } }
  assert.equal(g.check(ok).ok, true)
  const bad = { book: { outline: { chapters: [{ no: 1, hookKind: 'nope' }, { no: 2, hookKind: 'twist' }] } } }
  assert.equal(g.check(bad).ok, false)
})

test('钩子轮换：不足 2 章显形 skipped，不判绿', () => {
  const g = get('sm-hook-rotation')
  const r = g.check({ book: { outline: { chapters: [{ no: 1, hookKind: 'twist' }] } } })
  assert.equal(r.skipped, true)
})

test('大纲覆盖：正文超出大纲章数必须红', () => {
  const g = get('sm-outline-coverage')
  const r = g.check({
    book: {
      outline: { chapters: [{ no: 1 }, { no: 2 }, { no: 3 }] },
      chapters: [{ no: 1 }, { no: 5 }, { no: 10 }],
    },
  })
  assert.equal(r.ok, false)
  assert.match(r.reason, /10/)
})

test('数据过期只 warn，不判红（不拿过期数字判死）', () => {
  const g = get('sm-data-fresh')
  const r = g.check({ dataFiles: [{ file: 'x.json', reviewAfter: '2000-01-01' }], today: '2026-11-27' })
  assert.equal(r.warn, true)
  assert.notEqual(r.ok, false)
})

test('阶段声明的门：本地或宿主都没有才算死 id', () => {
  const g = get('sm-stage-gate-wired')
  /* 用真的 host-gates.json，不在测试里另抄一份清单（抄一份必然漂移） */
  const host = JSON.parse(readFileSync(new URL('../data/host-gates.json', import.meta.url), 'utf8')).hostGateIds
  assert.equal(g.check({ registeredIds: ['sm-x'], hostGateIds: host }).ok, true)
  // 少登记一个 → 必须红，并点名它
  const hole = host.filter((x) => x !== 'novel-acts-structure')
  const r = g.check({ registeredIds: [], hostGateIds: hole })
  assert.equal(r.ok, false)
  assert.match(r.reason, /novel-acts-structure/)
  // 两边都空 → 红
  assert.equal(g.check({ registeredIds: [], hostGateIds: [] }).ok, false)
})

test('runShumengGates 汇总包含四态与 pendingHuman', () => {
  const r = runShumengGates({ book: { chapters: [] } })
  assert.ok(r.summary.total >= 5)
  assert.equal(r.summary.total, r.items.length)
  assert.equal(typeof r.summary.pendingHuman, 'number')
  assert.equal(r.ok, r.summary.fail === 0)
})

test('门集合 id 唯一', () => {
  const set = buildShumengGateSet()
  assert.equal(new Set(set.ids()).size, set.ids().length)
})
