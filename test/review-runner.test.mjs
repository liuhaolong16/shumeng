/**
 * 0.6.0 审查执行器测试
 * 负控要求：空回执/解析不出 verdict → skipped（绝不当通过）；判 rework 不给章号 → skipped；
 * 打回必须记「从卷审重跑」；上限触发硬闸。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { nextReviewAction, parseReviewReply, applyReviewResult, REVIEW_LOOP_LIMITS, renderDispatch } from '../core/review-runner.mjs'

const PASS = 'verdict: pass\nissues: []'
const REWORK = 'verdict: rework\nissues:\n- P0 第 3 章：衔接断裂，上一章结尾人物还在屋里，这章从街上开始\nreworkChapters: [3]'

test('正控：空回执 → skipped，不许当通过', () => {
  const r = parseReviewReply('volume', '   ')
  assert.equal(r.ok, false)
  assert.equal(r.status, 'skipped')
  assert.match(r.reason, /空输出/)
})

test('负控①：解析不出 verdict → skipped', () => {
  const r = parseReviewReply('volume', '这一卷感觉还行，但节奏有点拖。')
  assert.equal(r.ok, false)
  assert.equal(r.status, 'skipped')
})

test('负控②：判 rework 却没给章号 → skipped（不知道改哪等于没打回）', () => {
  const r = parseReviewReply('volume', 'verdict: rework\nissues:\n- P1 节奏：中段太慢')
  assert.equal(r.ok, false)
  assert.equal(r.status, 'skipped')
  assert.match(r.reason, /reworkChapters/)
})

test('正控：完整回执能解析出 verdict / issues / 章号 / P0 数', () => {
  const r = parseReviewReply('volume', REWORK)
  assert.equal(r.ok, true)
  assert.equal(r.verdict, 'rework')
  assert.deepEqual(r.reworkChapters, [3])
  assert.equal(r.p0, 1)
})

test('未知 kind → skipped，不猜', () => {
  assert.equal(parseReviewReply('random', PASS).status, 'skipped')
})

test('状态迁移：卷审 pass → 进入下一章并清零回改计数', () => {
  const { state, mustRestartFrom } = applyReviewResult({ stage: 'volume', volumeNo: 1, reworkCount: 2 }, 'volume', { verdict: 'pass' })
  assert.equal(state.stage, 'chapter')
  assert.equal(state.reworkCount, 0)
  assert.equal(mustRestartFrom, null)
})

test('负控③：打回必须记「从卷审重跑」', () => {
  const { state, mustRestartFrom } = applyReviewResult({ stage: 'volume', volumeNo: 1, reworkCount: 0 }, 'volume', parseReviewReply('volume', REWORK))
  assert.equal(mustRestartFrom, 'volume')
  assert.deepEqual(state.reworkChapters, [3])
  assert.equal(state.reworkCount, 1)
})

test('负控④：同卷回改到上限 → 硬闸 blocked', () => {
  const r = applyReviewResult({ reworkCount: REVIEW_LOOP_LIMITS.maxReworkPerVolume - 1 }, 'volume', parseReviewReply('volume', REWORK))
  assert.ok(r.blocked)
  assert.equal(r.blocked.code, 'rework-limit')
})

test('读者：pass 且无 P0 → deliver；有 P0 → 回到 full 等改稿', () => {
  const a = applyReviewResult({ stage: 'full', readerRound: 0 }, 'reader', { verdict: 'pass', p0: 0 })
  assert.equal(a.state.stage, 'deliver')
  const b = applyReviewResult({ stage: 'full', readerRound: 0 }, 'reader', { verdict: 'rework', p0: 1 })
  assert.equal(b.state.readerRound, 1)
  assert.equal(b.state.stage, 'full')
  assert.equal(b.mustRestartFrom, 'reader')
})

test('读者 5 轮仍有 P0 → nextReviewAction 直接硬闸', () => {
  const a = nextReviewAction({ state: { stage: 'full', readerRound: 5, readerP0: 2 } })
  assert.equal(a.blocked, true)
  assert.equal(a.code, 'reader-limit')
})

test('回归 pass → 交回读者；不 pass → 从卷审重跑', () => {
  const ok = applyReviewResult({ stage: 'reader-changed', reworkCount: 1 }, 'regression', { verdict: 'pass' })
  assert.equal(ok.state.stage, 'regression-pass')
  const bad = applyReviewResult({ stage: 'reader-changed', reworkCount: 1 }, 'regression', { verdict: 'rework', reworkChapters: [2] })
  assert.equal(bad.mustRestartFrom, 'volume')
})

test('派发指令包含：角色 / 只注入什么 / 返回契约；硬闸时不给派发', () => {
  const d = renderDispatch(nextReviewAction({ state: { stage: 'volume' } }))
  assert.match(d, /角色：写作专家/)
  assert.match(d, /verdict: pass\|rework\|skipped/)
  const blocked = renderDispatch({ blocked: true, code: 'x', reason: '停了' })
  assert.match(blocked, /⛔/)
})
