import test from 'node:test'
import assert from 'node:assert/strict'
import * as core from '../core/index.mjs'

test('barrel 只暴露稳定出口', () => {
  assert.equal(typeof core.CORE_VERSION, 'string')
  for (const k of ['NOVEL_STAGES', 'END_HOOK_TYPES', 'aiIndex', 'checkProse', 'checkPleasureBeats', 'runGates', 'runShumengGates']) {
    assert.ok(k in core, `缺导出 ${k}`)
  }
})

test('阶段机：十三步，且「立项」排在「设定」之前', () => {
  /* 标准变更（2026-12-02）：10 → 13。九步链路新增 故事简介/卷纲/章纲 三个阶段，
   * 它们是真阶段（有产物、有暂停点），总数必然变；顺序与首尾断言仍然成立。 */
  assert.equal(core.NOVEL_STAGES.length, 13, '十三个阶段（pitch/form + 九步 + deliver）')
  const ids = core.NOVEL_STAGES.map((s) => s.id)
  assert.equal(ids[0], 'pitch', '第一步必须是立项')
  assert.ok(ids.includes('form') && ids.includes('chapter') && ids.includes('deliver'))
  assert.ok(ids.indexOf('outline') < ids.indexOf('chapter'))
})

test('钩子类型是闭集，且中文俗写能归一', () => {
  assert.equal(core.END_HOOK_TYPES.length, 5)
  assert.equal(core.normalizeHookKind('悬念'), 'suspense')
  assert.equal(core.normalizeHookKind('反转'), 'twist')
  assert.equal(core.normalizeHookKind('认不出的型'), '认不出的型')
})

test('AI 味指数：0–10 之间，短文本显形样本不足', () => {
  const long = core.aiIndex('他推开门，雨水顺着伞骨滴下来。屋里没人，灯却亮着。'.repeat(20))
  assert.ok(long.score >= 0 && long.score <= 10)
  const short = core.aiIndex('他走了。')
  assert.equal(short.insufficient, true)
})

test('文面质检：返回密度与阈值，不是只返回 ok', () => {
  const r = core.checkProse('他非常非常地感到开心，仿佛整个世界都亮了起来。'.repeat(3))
  assert.equal(typeof r.per1k, 'number')
  assert.equal(typeof r.threshold, 'number')
  assert.ok(r.total >= 1, '这段应命中词表')
})

test('平台参数是创作口径真源：番茄与起点都有 pace', () => {
  assert.ok(core.NOVEL_PLATFORMS.fanqie)
  assert.ok(core.NOVEL_PLATFORMS.qidian)
  assert.equal(typeof core.NOVEL_PLATFORMS.fanqie.pace, 'string')
})

test('注册表自检：字段/阶段/交付物互相不打架', () => {
  const v = core.validateNovelSpec()
  assert.equal(v.ok, true, v.errors.join(';'))
})
