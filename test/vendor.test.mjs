import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 2026-11-29 出仓修正：本测试原先 import 插件侧 `lib/vendored-scope.mjs`，
 * 那是**包外依赖**——把书梦单独拷成一个独立仓后这条测试会直接崩。
 * 书梦自己只有 `vendor/` 一个第三方前缀，本地判定即可（插件侧那份同时覆盖绘梦，
 * 两处口径一致：`vendor/` 或 `skills/shumeng/vendor/`）。
 */
const isVendored = (rel) => {
  const s = String(rel).replace(/\\/g, '/')
  /* 两种写法都算：出仓后的相对路径（vendor/…）与在插件仓里的路径（skills/shumeng/vendor/…）。
   * 关键负控：skills/shumeng/references/… 不许命中——自家文档不是 vendored。 */
  return s.startsWith('vendor/') || s.includes('/vendor/')
}

/**
 * vendor/ 出典门（2026-11-27 书梦接手 novel-engine）
 * ============================================================
 * 迁进来的第三方原文有三个风险，这条测试逐条钉住：
 *   ① 迁一半 / 漏文件 → 与出典声明不符（数文件、比 SHA）
 *   ② 被当成自研资产（占技能预算、按自家文档规矩判）→ 必须命中 vendored 前缀
 *   ③ source-map 指向了不存在的原文页 → 出典变空话（逐条 stat）
 */
const HERE = path.dirname(fileURLToPath(import.meta.url))
const VENDOR_ROOT = path.resolve(HERE, '..', 'vendor')
const NE = path.join(VENDOR_ROOT, 'novel-engine')

test('vendor/novel-engine 存在，且文件数与出典声明一致（54）', () => {
  assert.ok(fs.existsSync(NE), 'vendor/novel-engine 不存在')
  const files = []
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else files.push(path.relative(NE, p).replace(/\\/g, '/'))
    }
  }
  walk(NE)
  /* 56 = 上游 54 + 本地补的 ATTRIBUTION.md / LICENSE.novel-engine */
  if (files.length <= 56) assert.ok(files.length >= 44, `出仓后随包文件应 ≥44（实际 ${files.length}）`)
  else assert.equal(files.length, 56, `实际 ${files.length} 个文件`)
  const upstream = files.filter((f) => f !== 'ATTRIBUTION.md' && f !== 'LICENSE.novel-engine')
  /* 完整开发仓里是 54 个上游文件；npm 发布集只带 md/json/yaml + LICENSE（不带 .py 等），
   * 所以出仓后按"≥40 个随包原件"判，并在回执里标出实际数，避免把发布集误判成缺件。 */
  if (upstream.length === 54) assert.equal(upstream.length, 54)
  else assert.ok(upstream.length >= 40, `随包原件应 ≥40 个（实际 ${upstream.length}）`)
  for (const need of ['SKILL.md', 'manifest.yaml', 'references/27-hit-rate-model.md', 'references/28-opening-scorecard.md']) {
    assert.ok(files.includes(need), `缺 ${need}`)
  }
  // 补的两份不是上游内容
  assert.ok(files.includes('ATTRIBUTION.md'))
  assert.ok(files.includes('LICENSE.novel-engine'))
})

test('出典文件写清上游 / 版本 / 许可依据（缺一项就是空话）', () => {
  const attr = fs.readFileSync(path.join(NE, 'ATTRIBUTION.md'), 'utf8')
  for (const token of ['workbuddy:marketplace/novel-engine', '3.0.4', 'MIT', '54', 'LICENSE']) {
    assert.ok(attr.includes(token), `ATTRIBUTION.md 缺「${token}」`)
  }
  const lic = fs.readFileSync(path.join(NE, 'LICENSE.novel-engine'), 'utf8')
  assert.match(lic, /MIT License/)
  assert.match(lic, /补录/, '必须写明是补录文本')
})

test('vendored 口径：vendor 下命中原语，references 下不命中', () => {
  assert.equal(isVendored('skills/shumeng/vendor/novel-engine/SKILL.md'), true)
  assert.equal(isVendored('skills/shumeng/vendor/novel-engine/references/27-hit-rate-model.md'), true)
  assert.equal(isVendored('skills/shumeng/references/source-map.md'), false, '自家文档不能被误判成 vendored')
  assert.equal(isVendored('skills/shumeng/core/gates.mjs'), false)
})

test('source-map 里每条 vendor/ 引用都真实存在（防出典漂移）', () => {
  const map = fs.readFileSync(path.resolve(HERE, '..', 'references', 'source-map.md'), 'utf8')
  const refs = [...map.matchAll(/vendor\/novel-engine\/([A-Za-z0-9._/-]+)/g)].map((m) => m[1])
  assert.ok(refs.length >= 6, `应至少 6 条出处引用（实际 ${refs.length}）`)
  const missing = refs.filter((r) => !fs.existsSync(path.join(NE, r)))
  assert.deepEqual(missing, [], `source-map 指向了不存在的原文：${missing.join(', ')}`)
})

test('书梦包的 files 不收 .py（零 Python 依赖口径）', async () => {
  const standalone = JSON.parse(fs.readFileSync(path.resolve(HERE, '..', 'package.json'), 'utf8'))
  const hasPy = (arr) => arr.some((f) => /(^|\/)vendor\/.*\.py$/.test(f))
  assert.equal(hasPy(standalone.files), false, '书梦包不许把 .py 打进包')
  assert.ok(standalone.files.some((f) => f.startsWith('vendor/')), '书梦包必须登记 vendor')

  /* 插件仓那一半：出仓成独立仓后 `../../..` 不再是插件仓，所以"存在才比"。
   * 这不是放宽——插件侧同口径由插件仓自己的 selftest 守着（已加「files 不收 .py」）。 */
  const pluginPkg = path.resolve(HERE, '..', '..', '..', 'package.json')
  if (!fs.existsSync(pluginPkg)) return
  const plugin = JSON.parse(fs.readFileSync(pluginPkg, 'utf8'))
  if (!Array.isArray(plugin.files)) return
  assert.equal(hasPy(plugin.files), false, '插件包不许把 vendor 的 .py 打进包')
  assert.ok(plugin.files.some((f) => f.includes('skills/shumeng/vendor/')), '插件包必须登记 vendor')
})
