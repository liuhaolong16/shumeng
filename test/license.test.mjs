import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { resolveTier, describeTier, loadTiers } from '../core/license.mjs'

/**
 * 商店档位的判据
 * ============================================================
 * 三条硬纪律，缺一条就会把"收费"做成"锁"：
 *   ① 缺标记 → free（不报错、不阉割）；
 *   ② 只认 env 与包内标记，**不联网**（源码里连 fetch/http 都不许出现）；
 *   ③ 未知档位名 → 回落 free（不能因为写错字符串就变 store）。
 */

const HERE = import.meta.dirname
const ROOT = path.join(HERE, '..')

test('默认档 = free（没有标记、没有 env）', () => {
  const r = resolveTier({ env: {}, marker: path.join(ROOT, '__no_such_marker__') })
  assert.equal(r.tier, 'free')
  assert.equal(r.via, 'default')
  assert.equal(r.hardLock, false)
})

test('env 指定 store → store', () => {
  const r = resolveTier({ env: { SHUMENG_TIER: 'store' }, marker: path.join(ROOT, '__no_such_marker__') })
  assert.equal(r.tier, 'store')
  assert.match(r.via, /env/)
})

test('负控：未知档位名必须回落 free（写错字符串不能变成付费档）', () => {
  const r = resolveTier({ env: { SHUMENG_TIER: 'ultra-pro-max' }, marker: path.join(ROOT, '__no_such_marker__') })
  assert.equal(r.tier, 'free', `实际 ${r.tier}`)
})

test('包内 LICENSE-STORE 标记 → store', () => {
  const tmp = path.join(ROOT, `.tmp-store-${process.pid}`)
  fs.writeFileSync(tmp, 'store build\n', 'utf8')
  try {
    const r = resolveTier({ env: {}, marker: tmp })
    assert.equal(r.tier, 'store')
    assert.match(r.via, /LICENSE-STORE/)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
})

test('档位表里 free 与 store 都存在，且 free 的 covers 不为空（不阉割判据）', () => {
  const t = loadTiers()
  assert.ok(t && t.tiers && t.tiers.free && t.tiers.store)
  assert.ok(t.tiers.free.covers.length >= 4, 'free 档必须覆盖判据本体')
  assert.equal(t.resolution.network, 'none')
  assert.equal(t.resolution.hardLock, false)
})

test('档位表不得宣称代码里不存在的能力（商业合规负控）', () => {
  const t = loadTiers()
  const claims = t.tiers.store.covers.join(' ') + ' ' + t.tiers.free.covers.join(' ')
  for (const bogus of ['批量', '团队', '断点续跑', '深度数据诊断', '官方模板']) {
    assert.doesNotMatch(claims, new RegExp(bogus), `covers 又出现未实现能力宣称：${bogus}`)
  }
  assert.equal(t.resolution.hardLock, false, '本地不许硬锁')
})

test('不联网：core/license.mjs 里不许出现 fetch / http / net（静态负控）', () => {
  const src = fs.readFileSync(path.join(ROOT, 'core', 'license.mjs'), 'utf8')
  for (const bad of [/\bfetch\s*\(/, /node:https?/, /node:net/, /XMLHttpRequest/]) {
    assert.doesNotMatch(src, bad, `license.mjs 出现了网络调用：${bad}`)
  }
})

test('describeTier 给 doctor 的是显示信息，不含"是否合法购买"的判断', () => {
  const d = describeTier({ env: {}, marker: path.join(ROOT, '__no_such_marker__') })
  assert.equal(d.tier, 'free')
  assert.equal(d.network, false)
  assert.ok(!('licensed' in d), '本地不做授权合法性判断（那是平台的事）')
})
