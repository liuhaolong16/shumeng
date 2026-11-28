import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeMetrics, parseNumber, stageOf, tierOf, diagnose } from '../core/diagnose.mjs'

test('数值解析：百分比 / 比值 / 万', () => {
  assert.equal(parseNumber('25%'), 25)
  assert.equal(parseNumber('6:1'), 6)
  assert.equal(parseNumber('1.2万'), 12000)
  assert.equal(parseNumber('12,000'), 12000)
  assert.equal(parseNumber('没有数'), null)
})

test('字段名精确匹配：不把「10 万字完读率」错配成「前 10 章完读率」', () => {
  const { metrics } = normalizeMetrics({ 前10章完读率: '18%', '10万字完读率': '6%' })
  assert.equal(metrics.read10, 18)
  assert.equal(metrics.read100k, 6)
})

test('认不出的键进 unknown，不猜', () => {
  const { metrics, unknown } = normalizeMetrics({ 前10章完读率: '18%', 我的自定义指标: '9' })
  assert.deepEqual(Object.keys(metrics), ['read10'])
  assert.deepEqual(Object.keys(unknown), ['我的自定义指标'])
})

test('阶段按字数落 L1–L6', () => {
  assert.equal(stageOf(1000).id, 'L1')
  assert.equal(stageOf(90000).id, 'L2')
  assert.equal(stageOf(200000).id, 'L3')
  assert.equal(stageOf(700000).id, 'L4')
  assert.equal(stageOf(900000).id, 'L5')
  assert.equal(stageOf(2000000).id, 'L6')
})

test('分档方向：书架比越小越好，完读率越大越好', () => {
  assert.equal(tierOf('shelfRatio', 5), 'good')
  assert.equal(tierOf('shelfRatio', 20), 'bad')
  assert.equal(tierOf('read10', 30), 'good')
  assert.equal(tierOf('read10', 3), 'bad')
  assert.equal(tierOf('dailyUpdate', 6000), null, '没有核验阈值就不判档')
})

test('零数据禁止断言：只给建议，不给病灶', () => {
  const r = diagnose({ metrics: {} })
  assert.equal(r.zeroData, true)
  assert.equal(r.rows, undefined)
  assert.ok(r.advice.length >= 3)
  assert.match(r.note, /补上/)
})

test('两个口径并列：同时给且矛盾 → warn，但不换算', () => {
  const r = diagnose({ metrics: { 书架比: '6:1', 书架转化率: '5%' } })
  assert.equal(r.warnings.length, 1)
  assert.match(r.warnings[0], /不换算/)
  assert.equal(r.metrics.shelfRatio, 6)
  assert.equal(r.metrics.shelfConvert, 5)
})

test('切书判定：关键指标不足 3 项时判不了', () => {
  const r = diagnose({ metrics: { 书架比: '20:1' } })
  assert.equal(r.kill.decidable, false)
  assert.equal(r.kill.should, false)
})

test('多指标同时落「差」才提示可考虑切书，并给条件清单', () => {
  const r = diagnose({ metrics: { 点击率: '1%', 前10章完读率: '3%', 书架比: '30:1', 追更比: '200:1' } })
  assert.equal(r.kill.decidable, true)
  assert.equal(r.kill.should, true)
  assert.ok(Array.isArray(r.kill.conditions) && r.kill.conditions.length >= 3)
})

test('诊断只出建议：不返回任何 red/fail 判据字段', () => {
  const r = diagnose({ metrics: { 前10章完读率: '3%' } })
  assert.equal(r.ok, true)
  assert.ok(!('fail' in r) && !('red' in r))
})
