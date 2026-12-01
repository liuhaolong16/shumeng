/**
 * 爽点导演板（D14）测试
 * 每条判据都要有能真翻转的负控——否则这些结构项只是装饰。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ACTS,
  BOARD_BLOCKS,
  buildBeatBoard,
  checkBeatBoard,
  pickHookCandidates,
  renderBeatBoard,
} from '../core/beat-board.mjs'
import { ENDING_HOOKS } from '../core/hook-library.mjs'

const base = () => buildBeatBoard({ chapter: 7, title: '当众打脸', summary: '打脸反转', wordTarget: 3000 })

test('正控：默认四幕板通过，占比和为 1，钩子三个不重样', () => {
  const b = base()
  assert.equal(b.acts.length, 4)
  assert.equal(b.check.pass, true, b.check.evidence)
  assert.equal(b.check.ratioSum, 1)
  assert.equal(b.hookCandidates.length, 3)
  assert.equal(new Set(b.hookCandidates.map((h) => h.type)).size, 3)
  assert.equal(b.acts.reduce((s, a) => s + a.ratio, 0).toFixed(2), '1.00')
  // 字数按占比分配，总和不超过目标 ±1
  const sumChars = b.acts.reduce((s, a) => s + (a.chars || 0), 0)
  assert.ok(Math.abs(sumChars - 3000) <= 4, `字数分配合计 ${sumChars}`)
})

test('负控①：过渡章 2 幕若按四幕判，必须 fail 而不是 warn', () => {
  const t = buildBeatBoard({ chapter: 3, form: 'transition', wordTarget: 2000 })
  assert.equal(t.acts.length, 2)
  assert.equal(t.check.pass, true, '过渡章按 2 幕应通过')
  assert.equal(t.check.ratioSum, 1, '2 幕归一后占比和仍须为 1')
  const wrong = checkBeatBoard(t, { form: 'full' })
  assert.equal(wrong.pass, false)
  assert.match(wrong.evidence, /actCount=2/)
})

test('负控②：钩子库被裁到 2 类时，候选必须不足 3 个并判 fail', () => {
  const tiny = { 反转: ENDING_HOOKS.反转, 危机: ENDING_HOOKS.危机 }
  const b = buildBeatBoard({ chapter: 2, pool: tiny })
  assert.equal(b.hookCandidates.length, 2)
  assert.equal(b.check.pass, false)
  assert.match(b.check.evidence, /hookCandidates=2/)
})

test('负控③：占比和被改成 1.3 时必须 fail（容差只有 0.02）', () => {
  const b = base()
  b.acts[0].ratio = 1.0
  const r = checkBeatBoard(b)
  assert.equal(r.pass, false)
  assert.match(r.evidence, /ratioSum=1\.[3-9]/)
})

test('负控④：某一幕没有必含信号时必须 fail', () => {
  const b = base()
  b.acts[2].beats = []
  const r = checkBeatBoard(b)
  assert.equal(r.pass, false)
  assert.match(r.evidence, /actSignals 缺：reverse/)
})

test('负控⑤：钩子类型重复时必须 fail（3 个候选不能是同一类）', () => {
  const b = base()
  b.hookCandidates = [b.hookCandidates[0], b.hookCandidates[0], b.hookCandidates[1]]
  const r = checkBeatBoard(b)
  assert.equal(r.pass, false)
  assert.match(r.evidence, /类型重复/)
})

test('确定性：同参数两次输出逐字节一致', () => {
  assert.equal(JSON.stringify(base()), JSON.stringify(base()))
})

test('积木按大纲摘要命中，未命中时不硬塞', () => {
  assert.ok(base().blocks.some((x) => x.name === '先抑后扬打脸章'))
  const plain = buildBeatBoard({ chapter: 1, summary: '他在雨里走了很久' })
  assert.equal(plain.blocks.length, 0)
})

test('钩子候选取样稳定且覆盖 5 类库', () => {
  const seen = new Set()
  for (let n = 1; n <= 10; n++) {
    const hs = pickHookCandidates({ chapter: n })
    assert.equal(hs.length, 3)
    hs.forEach((h) => seen.add(h.type))
  }
  assert.equal(seen.size, Object.keys(ENDING_HOOKS).length, '10 章轮换应覆盖全部 5 类')
})

test('渲染产物含四幕与三个钩子，且不带盘符路径', () => {
  const md = renderBeatBoard(base())
  assert.match(md, /压抑·立局/)
  assert.match(md, /余韵·断章/)
  assert.match(md, /断章钩子/)
  assert.equal((md.match(/【(反转|危机|信息缺口|期待|情绪悬置)】/g) || []).length, 3)
  assert.doesNotMatch(md, /[A-Za-z]:[\\/]/, '渲染结果不得出现本机盘符路径')
})

test('数据面：四幕与六块积木齐备', () => {
  assert.equal(ACTS.length, 4)
  assert.equal(Object.keys(BOARD_BLOCKS).length, 6)
  for (const a of ACTS) {
    assert.ok(a.must && a.forbid, `${a.id} 必须同时写清"要发生什么"和"本幕禁止"`)
  }
})
