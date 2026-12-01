/**
 * 风格法则包（D16）测试
 * 重点不是「六个包都在」，而是**缺一个、写死一个 profileRef、少一条禁做时必须判红**。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  REQUIRED_PACKS,
  buildStyleBlock,
  checkStylePack,
  checkStylePacks,
  loadProfileIds,
  loadStylePacks,
  pickPacks,
} from '../core/style-pack.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PACKS = loadStylePacks(path.join(ROOT, 'styles'))
/* 文风档案表真源在插件仓；按相对推导，不写死盘符 */
const PROFILES = process.env.SHUMENG_STYLE_PROFILES || path.resolve(ROOT, '..', 'aigc-plugin', 'lib', 'style-profiles.json')
const IDS = loadProfileIds(PROFILES)

test('六个法则包齐全且各自过校验', () => {
  assert.equal(PACKS.length, 6, 'styles/ 下应恰好 6 个 json')
  const r = checkStylePacks(PACKS, { profileIds: IDS || [] })
  assert.equal(r.pass, true, r.evidence)
  assert.equal(r.rows.every((x) => x.pass), true)
})

test('profileRef 全部指向真实存在的文风档案（没有死链）', (t) => {
  if (!IDS) {
    t.skip(`未找到 style-profiles.json（${PROFILES}）——显形跳过，不算通过`)
    return
  }
  for (const p of PACKS) {
    assert.ok(IDS.includes(p.profileRef), `${p.id} 的 profileRef「${p.profileRef}」不在档案表里`)
  }
})

test('负控①：少一个包必须 fail 并点名', () => {
  const cut = PACKS.filter((p) => p.id !== 'battle-hype')
  const r = checkStylePacks(cut, { profileIds: IDS || [] })
  assert.equal(r.pass, false)
  assert.match(r.evidence, /缺包：battle-hype/)
})

test('负控②：profileRef 写成不存在的档案必须 fail', () => {
  const bad = PACKS.map((p) => (p.id === 'deai-web' ? { ...p, profileRef: 'no-such-profile' } : p))
  const r = checkStylePacks(bad, { profileIds: IDS || ['fast-web'] })
  assert.equal(r.pass, false)
  assert.match(r.evidence, /死链/)
})

test('负控③：禁做少于 3 条必须 fail（只写"要怎样"的包等于没说）', () => {
  const bad = { ...PACKS[0], forbid: ['只有一条'] }
  const r = checkStylePack(bad, { profileIds: IDS || [] })
  assert.equal(r.pass, false)
  assert.match(r.fails.join(), /forbid 只有 1 条/)
})

test('负控④：machine 为空必须 fail（空头承诺）', () => {
  const bad = { ...PACKS[0], machine: [] }
  const r = checkStylePack(bad, { profileIds: IDS || [] })
  assert.equal(r.pass, false)
  assert.match(r.fails.join(), /machine 为空/)
})

test('负控⑤：machine.owned 越界必须 fail', () => {
  const bad = { ...PACKS[0], machine: [{ rule: 'x', check: 'y', owned: 'someone-else' }] }
  const r = checkStylePack(bad, { profileIds: IDS || [] })
  assert.equal(r.pass, false)
  assert.match(r.fails.join(), /owned/)
})

test('负控⑥：id 重复必须 fail', () => {
  const dup = [...PACKS, { ...PACKS[0] }]
  const r = checkStylePacks(dup, { profileIds: IDS || [] })
  assert.equal(r.pass, false)
  assert.match(r.evidence, /id 重复|未登记的包/)
})

test('按平台挑包：番茄书只拿番茄包 + 通配包，不拿起点包', () => {
  const got = pickPacks(PACKS, { platform: '番茄' }).map((p) => p.id)
  assert.ok(got.includes('fast-tomato'))
  assert.ok(got.includes('deai-web'))
  assert.equal(got.includes('qidian-refined'), false)
})

test('提示块只给法则，不给范文，且不带盘符路径', () => {
  const block = buildStyleBlock(PACKS, { platform: '番茄' })
  assert.match(block, /必做：/)
  assert.match(block, /禁做：/)
  assert.doesNotMatch(block, /[A-Za-z]:[\\/]/)
})

test('REQUIRED_PACKS 与磁盘上的包一一对应', () => {
  assert.deepEqual(PACKS.map((p) => p.id).sort(), [...REQUIRED_PACKS].sort())
})

test('包文件是合法 JSON 且没有 BOM/解析失败', () => {
  const dir = path.join(ROOT, 'styles')
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const raw = fs.readFileSync(path.join(dir, f))
    assert.notEqual(raw[0], 0xef, `${f} 带 BOM，构建产物里不要有 BOM`)
    assert.doesNotThrow(() => JSON.parse(raw.toString('utf8')), `${f} 解析失败`)
  }
})
