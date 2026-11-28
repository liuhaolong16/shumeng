import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTracks, listTracks, getTrack, pickTrack, distribution, freshness, renderTrack } from '../core/tracks.mjs'

test('赛道卡：男 14 / 女 9，id 唯一', () => {
  const t = loadTracks()
  assert.equal(t.cards.filter((c) => c.channel === 'm').length, 14)
  assert.equal(t.cards.filter((c) => c.channel === 'f').length, 9)
  assert.equal(new Set(t.cards.map((c) => c.id)).size, t.cards.length)
})

test('每张卡都有爽点 / 避雷 / 配方槽位（缺一项就是空壳）', () => {
  for (const c of loadTracks().cards) {
    assert.ok(c.sell && c.sell.length > 3, `${c.id} 缺 sell`)
    assert.ok(c.avoid && c.avoid.length > 3, `${c.id} 缺 avoid`)
    assert.ok(Array.isArray(c.formula) && c.formula.length >= 2, `${c.id} 缺 formula`)
    assert.ok(Number.isFinite(c.newbie) && c.newbie >= 1 && c.newbie <= 5, `${c.id} newbie 越界`)
  }
})

test('三态过滤与查询', () => {
  assert.ok(listTracks({ state: 'blue' }).length >= 1)
  assert.ok(listTracks({ channel: 'm', state: 'hot' }).length >= 1)
  assert.equal(getTrack('m-urban-high-martial').name, '都市高武')
  assert.equal(getTrack('nope'), null)
})

test('推荐：蓝海/均衡优先于过热，且新人适配达标', () => {
  const p = pickTrack({ channel: 'm', minNewbie: 3 })
  assert.ok(p, '应有推荐')
  assert.notEqual(p.state, 'hot')
  assert.ok(p.newbie >= 3)
})

test('分布统计与赛道卡渲染', () => {
  const d = distribution()
  assert.ok(Object.keys(d).length >= 3)
  const txt = renderTrack(getTrack('m-son-in-law'))
  assert.match(txt, /赛道：/)
  assert.match(txt, /避雷/)
})

test('新鲜度：过期只提示未核验（不判红）', () => {
  const f = freshness(loadTracks(), '2030-01-01')
  assert.equal(f.stale, true)
  assert.equal(f.label, '未核验')
  assert.equal(freshness(loadTracks(), '2026-12-01').stale, false)
})
