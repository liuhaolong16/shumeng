import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeResult,
  defineGate,
  createGateSet,
  runGates,
  auditFalsifiable,
  checkVetoes,
} from '../core/gate.mjs'

test('四态归一：pass / warn / skipped / fail，缺结果按未判处理', () => {
  assert.equal(normalizeResult({ ok: true }).state, 'pass')
  assert.equal(normalizeResult({ ok: true, warn: true, reason: 'x' }).state, 'warn')
  assert.equal(normalizeResult({ ok: true, skipped: true, reason: '样本不足' }).state, 'skipped')
  assert.equal(normalizeResult({ ok: false, reason: '红' }).state, 'fail')
  // 负控：没有返回结果不能算通过
  assert.equal(normalizeResult(null).state, 'skipped')
  assert.equal(normalizeResult('ok').state, 'skipped')
})

test('blocked 归 skipped，不归 pass（absence-implies-pass 的防线）', () => {
  const n = normalizeResult({ ok: false, blocked: true, reason: '前置未满足' })
  assert.equal(n.state, 'skipped')
  assert.equal(n.blocked, true)
})

test('没有 negativeControl 的门不许建（空壳混不进来）', () => {
  assert.throws(() => defineGate({ id: 'x', check: () => ({ ok: true }) }), /negativeControl/)
  assert.throws(() => defineGate({ id: 'x', negativeControl: () => ({ ok: false }) }), /check/)
  assert.throws(() => defineGate({ check: () => ({}), negativeControl: () => ({}) }), /id/)
})

test('id 重复直接抛（不做静默覆盖）', () => {
  const g = (id) => ({ id, check: () => ({ ok: true }), negativeControl: () => ({ ok: false }) })
  assert.throws(() => createGateSet([g('a'), g('a')]), /重复/)
})

test('human 门没签字一律 skipped，且标 signoffRequired', () => {
  const set = createGateSet([
    { id: 'h', level: 'human', check: () => ({ ok: true }), negativeControl: () => ({ ok: false }) },
  ])
  const r = runGates(set.gates, {})
  assert.equal(r.items[0].state, 'skipped')
  assert.equal(r.items[0].signoffRequired, true)
  const r2 = runGates(set.gates, { signoffs: { h: { signedBy: '人' } } })
  assert.equal(r2.items[0].state, 'pass')
})

test('判据抛错按 skipped 处理，不按通过', () => {
  const set = createGateSet([
    { id: 'boom', check: () => { throw new Error('炸了') }, negativeControl: () => ({ ok: false }) },
  ])
  const r = runGates(set.gates, {})
  assert.equal(r.items[0].state, 'skipped')
  assert.match(r.items[0].reason, /炸了/)
})

test('ok 只由 fail 决定：只有 warn/skipped 时仍算通过（但汇总里看得见）', () => {
  const set = createGateSet([
    { id: 'w', level: 'warn', check: () => ({ ok: true, warn: true }), negativeControl: () => ({ ok: true, warn: true }) },
    { id: 's', check: () => ({ ok: true, skipped: true }), negativeControl: () => ({ ok: false }) },
  ])
  const r = runGates(set.gates, {})
  assert.equal(r.ok, true)
  assert.equal(r.summary.warn, 1)
  assert.equal(r.summary.skipped, 1)
})

test('负控自证：假门（负控也返回 pass）必须被点名', () => {
  const good = { id: 'g', check: () => ({ ok: true }), negativeControl: () => ({ ok: false }) }
  const fake = { id: 'f', check: () => ({ ok: true }), negativeControl: () => ({ ok: true }) }
  const audit = auditFalsifiable([good, fake])
  assert.equal(audit.ok, false)
  assert.deepEqual(audit.problems.map((p) => p.id), ['f'])
})

test('warn 门的负控允许「warn」——逼它 fail 等于改判据语义', () => {
  const w = { id: 'w', level: 'warn', check: () => ({ ok: true }), negativeControl: () => ({ ok: true, warn: true }) }
  assert.equal(auditFalsifiable([w]).ok, true)
})

test('一票否决：没立项卡就开写', () => {
  assert.equal(checkVetoes({ form: { savedAt: '2026-01-01' }, hitrate: null }).ok, false)
  assert.equal(checkVetoes({ form: { savedAt: '2026-01-01' }, hitrate: { total: 80 } }).ok, true)
})
