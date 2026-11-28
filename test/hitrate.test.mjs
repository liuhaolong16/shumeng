import test from 'node:test'
import assert from 'node:assert/strict'
import {
  loadHitrateModel,
  validateModel,
  assessApplicability,
  scoreHitrate,
  checkMomentum,
} from '../core/hitrate.mjs'

const model = loadHitrateModel()

const fullCard = (score = 8) => ({
  dims: Object.fromEntries(model.dims.map((d) => [d.id, { score, reason: '测试理由' }])),
})

test('模型权重合计 100，且否决/天花板项都在维度里', () => {
  const v = validateModel(model)
  assert.equal(v.ok, true, v.errors.join(';'))
  assert.equal(v.weightSum, 100)
})

test('满分卡：15 维全 8 分 → 加权总分 80', () => {
  const r = scoreHitrate(fullCard(8), model)
  assert.equal(r.complete, true)
  assert.equal(r.total, 80)
  assert.equal(r.status, 'fix')
})

test('否决项为 0 → 总分封顶 59', () => {
  const card = fullCard(9)
  card.dims.D4 = { score: 0, reason: '简介只写了世界观' }
  const r = scoreHitrate(card, model)
  assert.equal(r.caps.veto, true)
  assert.ok(r.total <= 59, `实际 ${r.total}`)
})

test('天花板项 ≤2 → 总分封顶 74', () => {
  const card = fullCard(9)
  card.dims.D11 = { score: 2, reason: '章末全是总结' }
  const r = scoreHitrate(card, model)
  assert.equal(r.caps.ceiling, true)
  assert.ok(r.total <= 74, `实际 ${r.total}`)
})

test('单维满分超过 3 项 → 全部下调一档（防自欺）', () => {
  const card = fullCard(8)
  for (const id of ['D1', 'D2', 'D3', 'D5']) card.dims[id] = { score: 10, reason: '自评满分' }
  const r = scoreHitrate(card, model)
  assert.equal(r.penalize, true)
  const d1 = r.dims.find((d) => d.id === 'D1')
  assert.equal(d1.effective, 9, '满分被下调一档')
})

test('auto 维缺分 → incomplete，不按 0 分冒充结论', () => {
  const card = fullCard(8)
  delete card.dims.D3
  const r = scoreHitrate(card, model)
  assert.equal(r.status, 'incomplete')
  assert.deepEqual(r.missingAuto, ['D3'])
})

test('human 维缺分 → pendingHuman，且明确不计入通过', () => {
  const card = fullCard(8)
  delete card.dims.D2
  const r = scoreHitrate(card, model)
  assert.ok(r.pendingHuman.includes('D2'))
  assert.ok(r.notes.some((n) => /人工维度未填/.test(n)))
})

test('不适用边界：>30 万字 / 文学向 / 同人 → not-applicable（不判死）', () => {
  assert.equal(assessApplicability({ words: 400000 }, model).applicable, false)
  assert.equal(assessApplicability({ genre: '纯文学' }, model).applicable, false)
  assert.equal(assessApplicability({ ipType: 'fanfic' }, model).applicable, false)
  assert.equal(assessApplicability({ words: 1000, genre: '都市' }, model).applicable, true)
})

test('最弱两维按「缺口 × 权重」排，不是按裸分排', () => {
  const card = fullCard(9)
  card.dims.D14 = { score: 3, reason: '同赛道同款' } // 权重 5
  card.dims.D9 = { score: 8, reason: '密度略低' } // 权重 9
  const r = scoreHitrate(card, model)
  assert.equal(r.weakest.length, 2)
  assert.equal(r.weakest[0].id, 'D14', '缺口 6×5=30 > 缺口 1×9=9')
})

test('势能：第 3 章有兑现 → pass；没有大纲 → skipped', () => {
  const pass1 = checkMomentum({ chapters: [{ no: 3, payoffForeshadowIds: ['FS1'] }] })
  assert.equal(pass1.items.find((i) => i.id === 'momentum-leap1').state, 'pass')
  const empty = checkMomentum({})
  assert.equal(empty.ok, false)
  assert.equal(empty.items[0].state, 'skipped')
})

test('势能：第 3 章无兑现 → warn（不判红，但要说清后果）', () => {
  const r = checkMomentum({ chapters: [{ no: 3, summary: '他继续赶路' }] })
  const item = r.items.find((i) => i.id === 'momentum-leap1')
  assert.equal(item.state, 'warn')
  assert.match(item.reason, /完读/)
})
