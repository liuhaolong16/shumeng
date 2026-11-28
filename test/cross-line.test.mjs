import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SHUMENG_GATES } from '../core/gates.mjs'

/**
 * 跨线契约（书梦 × 绘梦，番茄方法论「两边都留」）
 * ============================================================
 * 这条测试守的是**接口不会漂**，不是文风：
 *   ① 真源文档必须存在，且仍写着「两边都留」（有人改单边就红）；
 *   ② 书梦门 id 必须全是 `sm-`，且**不得出现绘梦前缀**（`sh-` 是绘梦分镜表的，最容易撞）；
 *   ③ 书梦 `core/` 不许 import 绘梦模块（依赖方向单向：插件→书梦，不是书梦→绘梦）；
 *   ④ 书梦侧半份 `references/cross-line.md` 必须点名「改编前的原作评估」这条裁定。
 */
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const HUIMENG_DOC = path.resolve(ROOT, '..', 'huimeng', 'references', 'cross-line-tomato-split.md')
const OWN_DOC = path.join(ROOT, 'references', 'cross-line.md')

const HUIMENG_PREFIXES = ['dp-', 'ss-', 'sb-', 'sh-', 'wr-', 'rp-', 'sf-', 'cs-']

test('真源文档存在，且仍写明「两边都留」', () => {
  assert.ok(fs.existsSync(HUIMENG_DOC), `真源缺失：${HUIMENG_DOC}`)
  const s = fs.readFileSync(HUIMENG_DOC, 'utf8')
  assert.match(s, /两边都留/, '真源必须仍写「两边都留」——改成单边归属就得同步改本包')
  assert.match(s, /改编前的原作评估/, 'pace-curve 的收窄裁定必须在真源里')
})

test('书梦门 id 全是 sm-，且不撞绘梦前缀', () => {
  const ids = SHUMENG_GATES.map((g) => g.id)
  assert.ok(ids.length >= 10, `应至少 10 条门（实际 ${ids.length}）`)
  const badPrefix = ids.filter((id) => !id.startsWith('sm-'))
  assert.deepEqual(badPrefix, [], `这些门 id 不是 sm- 前缀：${badPrefix.join(', ')}`)
  const collide = ids.filter((id) => HUIMENG_PREFIXES.some((p) => id.startsWith(p)))
  assert.deepEqual(collide, [], `与绘梦前缀撞车：${collide.join(', ')}`)
})

test('书梦 core/ 不 import 绘梦（依赖方向单向）', () => {
  const offenders = []
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) { walk(p); continue }
      if (!e.name.endsWith('.mjs')) continue
      const s = fs.readFileSync(p, 'utf8')
      if (/from\s+['"][^'"]*huimeng|require\(['"][^'"]*huimeng/.test(s)) offenders.push(path.relative(ROOT, p))
    }
  }
  walk(path.join(ROOT, 'core'))
  assert.deepEqual(offenders, [], `书梦 core 不许依赖绘梦：${offenders.join(', ')}`)
})

test('书梦侧半份契约存在，且与真源同一裁定', () => {
  assert.ok(fs.existsSync(OWN_DOC), '缺少 references/cross-line.md（书梦这半边的履行说明）')
  const s = fs.readFileSync(OWN_DOC, 'utf8')
  for (const token of ['两边都留', '改编前的原作评估', 'sm-']) {
    assert.ok(s.includes(token), `书梦侧契约缺「${token}」`)
  }
  assert.ok(s.includes('cross-line-tomato-split.md'), '必须指向唯一真源')
})
