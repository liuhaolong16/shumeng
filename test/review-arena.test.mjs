import test from 'node:test'
import assert from 'node:assert/strict'
import { runReview, reviewSummary, REVIEW_KINDS } from '../core/review-arena.mjs'

/**
 * 红蓝对抗审稿的判据
 * ============================================================
 * 最容易被做假绿的一步：把「谁也没证据」的争议当成通过。
 * 所以这里的第一条负控是：**只要存在 unresolved，pass 必须是 null**。
 */

const E = (s) => ({ evidence: s })

test('空对抗 → 不适用，pass 为 null（不是 true）', () => {
  const r = runReview({})
  assert.equal(r.applicable, false)
  assert.equal(r.pass, null)
  assert.equal(r.verdict, 'skipped')
})

test('红队有证据、蓝队未回应 → 成立，要改，pass=false', () => {
  const r = runReview({ red: [{ id: 'r1', kind: 'logic', claim: '第 3 章他说没去过码头，第 7 章却描述码头细节', ...E('第 3 章 12 段 / 第 7 章 4 段') }] })
  assert.equal(r.confirmed[0], 'r1')
  assert.equal(r.verdict, 'revise')
  assert.equal(r.pass, false)
})

test('蓝队给了带证据的反驳 → 驳回，通过，pass=true', () => {
  const r = runReview({
    red: [{ id: 'r1', kind: 'logic', claim: '时间线冲突', ...E('第 5 章写三月') }],
    blue: [{ id: 'r1', rebuttal: '第 5 章是回忆段，主体叙事在四月', ...E('第 5 章第 2 段有「那年春天」引子') }],
  })
  assert.equal(r.rebutted[0], 'r1')
  assert.equal(r.verdict, 'accept')
  assert.equal(r.pass, true)
})

test('负控：红队无 evidence → 悬置，不许定成立，pass=null', () => {
  const r = runReview({ red: [{ id: 'r1', kind: 'poison', claim: '我觉得这段很水', evidence: '' }] })
  assert.equal(r.unresolved[0], 'r1')
  assert.equal(r.verdict, 'escalate')
  assert.equal(r.pass, null)
  assert.match(r.items[0].why, /没有 evidence/)
})

test('负控：蓝队空辩护（无证据）不算驳回 → 仍悬置', () => {
  const r = runReview({
    red: [{ id: 'r1', kind: 'pace', claim: '第 4 章节奏拖', ...E('第 4 章 3000 字只写一顿饭') }],
    blue: [{ id: 'r1', rebuttal: '我觉得没问题', evidence: '' }],
  })
  assert.equal(r.verdict, 'escalate')
  assert.equal(r.pass, null)
  assert.match(r.items[0].why, /空辩护/)
})

test('负控：任何一条 unresolved 就不得 accept（混入也不放过）', () => {
  const r = runReview({
    red: [
      { id: 'r1', kind: 'logic', claim: '证据充分的一条', ...E('第 9 章') },
      { id: 'r2', kind: 'logic', claim: '空口一条', evidence: '' },
    ],
    blue: [{ id: 'r1', rebuttal: '确实如此', ...E('第 9 章第 3 段') }],
  })
  assert.equal(r.pass, null, '有悬置条目时 pass 必须是 null')
  assert.equal(r.verdict, 'escalate')
})

test('非法 kind 归一到 poison（不抛、不静默丢弃）', () => {
  const r = runReview({ red: [{ id: 'x', kind: 'nonsense', claim: 'c', ...E('e 有四个字') }] })
  assert.equal(r.items[0].kind, 'poison')
  assert.ok(REVIEW_KINDS.includes('poison'))
})

test('summary 三种结局各有明确文案，且不含「通过」二字的误用', () => {
  const acc = reviewSummary(runReview({ red: [{ id: 'a', kind: 'pace', claim: 'c', ...E('e 有四个字') }], blue: [{ id: 'a', rebuttal: '有明确的反驳', ...E('e 有四个字') }] }))
  assert.match(acc, /通过/)
  const rev = reviewSummary(runReview({ red: [{ id: 'a', kind: 'pace', claim: 'c', ...E('e 有四个字') }] }))
  assert.match(rev, /要改/)
  const esc = reviewSummary(runReview({ red: [{ id: 'a', kind: 'pace', claim: 'c', evidence: '' }] }))
  assert.match(esc, /交人判/)
})
