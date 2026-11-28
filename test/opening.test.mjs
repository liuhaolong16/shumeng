import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  stripMeta,
  stripDialogue,
  head,
  checkWindows,
  detectLowRetention,
  scoreOpening,
  LOW_RETENTION,
} from '../core/opening.mjs'

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8')

const good = () => {
  const a = read('../examples/good/chapters/ch001.md')
  const b = read('../examples/good/chapters/ch002.md')
  const c = read('../examples/good/chapters/ch003.md')
  return { chapters: [{ no: 1, text: a }, { no: 2, text: b }, { no: 3, text: c }], title: '我在废土开当铺' }
}
const weak = () => ({ chapters: [{ no: 1, text: read('../examples/weak/chapters/ch001.md') }], title: '雾起大陆' })

test('元数据剥离：anchoredTo 注释与标题行不算正文', () => {
  const s = stripMeta('<!-- anchoredTo: 1 -->\n# 第一章 雾\n他推开门。')
  assert.equal(s, '他推开门。')
})

test('台词剥离：别人嘴里说的「三年前」不算回忆抢戏', () => {
  const s = stripDialogue('“三年前你欠我一瓶水。”他推开门。')
  assert.ok(!s.includes('三年前'))
  assert.ok(s.includes('他推开门'))
})

test('四窗口按序：第一句是天气且无人物动作 → 卡在 W1', () => {
  const r = checkWindows(weak())
  assert.equal(r.items[0].id, 'W1')
  assert.equal(r.items[0].state, 'fail')
  assert.equal(r.stoppedAt, 'W1')
})

test('四窗口：合格开篇 W1/W2/W3 都过', () => {
  const r = checkWindows(good())
  const byId = Object.fromEntries(r.items.map((i) => [i.id, i.state]))
  assert.equal(byId.W1, 'pass')
  assert.equal(byId.W2, 'pass', JSON.stringify(r.items.find((i) => i.id === 'W2')))
  assert.equal(byId.W3, 'pass')
})

test('低留存：天气开场能被识别，且给修复方向', () => {
  const lr = detectLowRetention(weak())
  const hit = lr.hits.find((h) => h.id === 'LR02')
  assert.ok(hit, '应命中天气与风景镜头')
  assert.ok(hit.fix.length > 0)
})

test('低留存：12 类检测器都能给出固定 id（闭集）', () => {
  assert.equal(LOW_RETENTION.length, 12)
  assert.deepEqual(LOW_RETENTION.map((x) => x.id), ['LR01', 'LR02', 'LR03', 'LR04', 'LR05', 'LR06', 'LR07', 'LR08', 'LR09', 'LR10', 'LR11', 'LR12'])
})

test('开篇卡：弱样例 <70，且给出最弱两模块', () => {
  const r = scoreOpening(weak())
  assert.ok(r.score < 70, `实际 ${r.score}`)
  assert.equal(r.verdict.id, 'rebuild')
  assert.equal(r.weakest.length, 2)
})

test('开篇卡：合格样例 ≥85', () => {
  const r = scoreOpening(good())
  assert.ok(r.score >= 85, `实际 ${r.score}`)
  assert.equal(r.verdict.id, 'go')
})

test('开篇卡：没有正文时 blocked，不返回 0 分', () => {
  const r = scoreOpening({ chapters: [] })
  assert.equal(r.blocked, true)
  assert.equal(r.score, null)
})

test('开篇卡：8 个模块满分合计 100', () => {
  const r = scoreOpening(good())
  assert.equal(r.modules.reduce((n, m) => n + m.max, 0), 100)
  assert.equal(r.modules.length, 8)
})

test('封顶：单模块 ≤5（且满分 >5）→ 总分 ≤79', () => {
  const book = good()
  // 把首章改成「有冲突但完全没机制」的版本，压 E 模块
  book.chapters[0] = { no: 1, text: read('../examples/good/chapters/ch001.md').replace(/当铺|记忆|账本/g, '东西') }
  const r = scoreOpening(book)
  assert.ok(r.score <= 79, `实际 ${r.score}`)
})

test('head 取前 N 字，不把标题算进去', () => {
  assert.equal(head('<!-- x -->\n# 标题\n一二三四五', 3), '一二三')
})
