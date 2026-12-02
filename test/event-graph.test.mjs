/**
 * 事件级大纲测试（0.6.1）
 * 负控：引用不存在 → fail；因果成环 → fail；章纲引用未登记 → fail；
 *       事件未落章 → warn；未启用 events[] → skipped（不是 pass）。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildEventGraph, contextForEvent, renderEventGraph, eventEdges, EVENT_ID_RE } from '../core/event-graph.mjs'

const ev = (id, cause = [], result = [], chapters = [], summary = '某事发生') => ({ id, summary, cause, result, chapters })

test('负控①：没有 events[] → skipped（不是 pass）', () => {
  const g = buildEventGraph({ outline: { chapters: [{ no: 1 }] } })
  assert.equal(g.present, false)
  assert.equal(g.status, 'skipped')
})

test('正控：链式因果无问题 → pass', () => {
  const g = buildEventGraph({ outline: { events: [ev('E01', [], ['E02'], [1]), ev('E02', ['E01'], ['E03'], [3]), ev('E03', ['E02'], [], [6])] } })
  assert.equal(g.status, 'pass')
  assert.equal(g.count, 3)
  assert.equal(g.edges, 4)
})

test('负控②：cause 指向不存在的事件 → fail', () => {
  const g = buildEventGraph({ outline: { events: [ev('E01', ['E99'], [])] } })
  assert.equal(g.status, 'fail')
  assert.ok(g.issues.some((i) => i.code === 'missing-ref' && i.level === 'fail'))
})

test('负控③：因果成环 → fail', () => {
  const g = buildEventGraph({ outline: { events: [ev('E01', ['E02']), ev('E02', ['E01'])] } })
  assert.equal(g.status, 'fail')
  assert.ok(g.issues.some((i) => i.code === 'cycle'))
})

test('负控④：章纲引用未登记事件 → fail', () => {
  const g = buildEventGraph({ outline: { events: [ev('E01')] }, chapterplans: [{ no: 2, events: ['E77'] }] })
  assert.equal(g.status, 'fail')
  assert.ok(g.issues.some((i) => i.code === 'plan-ref-missing'))
})

test('负控⑤：事件没落章 → warn（不是 fail，也不是 ok）', () => {
  const g = buildEventGraph({ outline: { events: [ev('E01')] } })
  assert.equal(g.status, 'warn')
  assert.ok(g.issues.some((i) => i.code === 'unassigned'))
})

test('id 不合规 / 重复 → fail', () => {
  assert.equal(buildEventGraph({ outline: { events: [ev('X1')] } }).status, 'fail')
  assert.equal(buildEventGraph({ outline: { events: [ev('E01'), ev('E01')] } }).status, 'fail')
  assert.equal(EVENT_ID_RE.test('E123'), true)
  assert.equal(EVENT_ID_RE.test('E0001'), false)
})

test('章纲写了 events 且落章 → 不再 warn', () => {
  const g = buildEventGraph({ outline: { events: [ev('E01')] }, chapterplans: [{ no: 4, events: ['E01'] }] })
  assert.equal(g.status, 'pass')
})

test('contextForEvent：给出回看章与前瞻章', () => {
  const events = [ev('E01', [], ['E02'], [1]), ev('E02', ['E01'], [], [5])]
  const c = contextForEvent(events, 'E02')
  assert.equal(c.ok, true)
  assert.deepEqual(c.lookBackChapters, [1])
  assert.deepEqual(c.lookAheadChapters, [])
  const c2 = contextForEvent(events, 'E01')
  assert.deepEqual(c2.lookAheadChapters, [5])
  assert.deepEqual(c2.lookBackChapters, [])
})

test('contextForEvent：未登记 → ok=false（不编）', () => {
  assert.equal(contextForEvent([], 'E09').ok, false)
})

test('eventEdges：cause 与 result 都生成边且方向正确', () => {
  const e = eventEdges([ev('E02', ['E01'], ['E03'])])
  assert.deepEqual(e, [{ from: 'E01', to: 'E02', kind: 'cause' }, { from: 'E02', to: 'E03', kind: 'result' }])
})

test('渲染：未启用时说清楚，不返回空串', () => {
  assert.match(renderEventGraph({ present: false }), /未启用/)
  assert.match(renderEventGraph(buildEventGraph({ outline: { events: [ev('E01', [], [], [1])] } })), /E01/)
})
