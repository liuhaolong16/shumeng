import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

/**
 * 商业结构门（P3）
 * ============================================================
 * 为什么单独一条测试：绘卷与书梦是**同源产品线**，商业物料必须同构；
 * 且「¥6 一次性买断」是上架后不可更改的决策，全仓只能有一个口径。
 * 上一轮漏掉了随包分发的 references/monetization.md，里面还留着
 * 「批量 / 团队 / 免费档只给 3 个指标」这类代码里不存在的能力宣称——
 * 这既是虚假宣传风险，也会让买家对付费档产生错误预期。这里把它钉成可失败判据。
 */
const ROOT = path.resolve(import.meta.dirname, '..')
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const exists = (p) => fs.existsSync(path.join(ROOT, p))

const SIX = [
  'COMMERCIAL.md',
  'PROVENANCE.md',
  'docs/store/01-listing.md',
  'docs/store/02-provenance.md',
  'docs/store/03-license-commercial.md',
  'docs/store/04-release-notes.md',
]

test('同源商业结构：六件套齐全，章节锚点与绘卷逐节对应', () => {
  for (const f of SIX) assert.ok(exists(f), `缺少同源商业物料：${f}`)

  const anchors = {
    'COMMERCIAL.md': ['## 开源版已经允许商用', '## 付费买的是什么', '## 使用边界（买方义务）', '## 免责', '## 退款与试用'],
    'PROVENANCE.md': ['# 来源与吸收台账', '## 处置规则', '## 不入库'],
    'docs/store/01-listing.md': ['## 一句话', '## 买家拿到什么', '## 它解决什么', '## 它不做什么', '## 试用与验货', '## 适合谁', '## 不适合谁'],
    'docs/store/02-provenance.md': ['**结论：', '## 处理规则', '## 出货形态'],
    'docs/store/03-license-commercial.md': ['## 1. 开源许可', '## 2. 付费买的是什么', '## 3. 使用边界', '## 4. 免责', '## 5. 退款与试用', '## 6. 联系'],
    'docs/store/04-release-notes.md': ['### 能力', '### 相对开发期的变化', '### 升级注意', '### 已知限制'],
  }
  for (const [f, keys] of Object.entries(anchors)) {
    const t = read(f)
    for (const k of keys) assert.ok(t.includes(k), `${f} 缺少同源章节锚点：${k}`)
  }
})

const PRICE_DOCS = [
  'COMMERCIAL.md',
  'docs/store/01-listing.md',
  'docs/store/03-license-commercial.md',
  'docs/store/04-release-notes.md',
  'listing.md',
  'license-commercial.md',
  'PUBLISHING.md',
  'README.md',
  'references/monetization.md',
]

test('定价唯一口径：¥6 一次性买断，全仓无旧价位残留', () => {
  const tiers = JSON.parse(read('data/license-tiers.json'))
  assert.equal(tiers.pricing.mode, 'one-time', '付费方式必须是买断')
  assert.equal(tiers.pricing.amount, 6)
  assert.equal(tiers.pricing.currency, 'CNY')
  assert.match(tiers.pricing.label, /¥6/)
  assert.match(tiers.tiers.store.price, /¥6/)
  assert.equal(tiers.tiers.free.price, '0', '开源版必须免费')

  // 改价后旧值不能留在活文档里：CHANGELOG 是历史记录，不在 PRICE_DOCS 中，由全仓扫描器豁免
  const STALE = [/¥9|9\s*元/, /79\s*元/, /19\.9/, /29[–~\-]59/, /29~99/, /39\s*元/, /0\.2\s*元\/次/, /三位数量级/]
  for (const f of PRICE_DOCS) {
    const t = read(f)
    assert.match(t, /¥6|6\s*元/, `${f} 未写明 ¥6`)
    assert.match(t, /一次性买断/, `${f} 未写明买断模式`)
    for (const bad of STALE) {
      assert.doesNotMatch(t, bad, `${f} 残留旧价位 / 旧档位表述：${bad}`)
    }
  }
})

test('随包商业化文档：付费不是功能分层，且不宣称未实现能力', () => {
  const t = read('references/monetization.md')
  for (const bogus of ['免费档一次一本', '免费档只给 3 个基础指标', '一个人用不上，工作室必须要', '商店档的增量能力在插件里同样生效']) {
    assert.doesNotMatch(t, new RegExp(bogus), `随包文档出现虚假档位宣称：${bogus}`)
  }
  assert.match(t, /MIT 已经允许商用/)
  assert.match(t, /不是功能分层/)
  assert.match(t, /不卖的/)

  // 结构化 covers 与文档口径对拍：文档改回去了、数据没改也必须红
  const tiers = JSON.parse(read('data/license-tiers.json'))
  const claims = tiers.tiers.store.covers.join(' ') + ' ' + tiers.tiers.free.covers.join(' ')
  for (const bogus of ['批量', '团队', '断点续跑', '深度数据诊断', '官方模板', '官方问题响应', '随平台推送更新']) {
    assert.doesNotMatch(claims, new RegExp(bogus), `covers 出现未实现能力宣称：${bogus}`)
  }
})
