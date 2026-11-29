import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SHUMENG_GATES } from '../core/gates.mjs'
import { scanClaims, scanRepoClaims, collectClaimTargets } from '../tools/claim-scan.mjs'

/**
 * 商业事实门（P4）
 * ============================================================
 * 为什么单独一条：`COMMERCIAL.md` / `docs/store/02-provenance.md` 会交到
 * 买家与甲方法务手里，里面的数字若只是手写，改了代码文档就会漂。
 * 这里把每个数字钉到代码真源，并要求文档同步出现该数字，双向可失败。
 */
const ROOT = path.resolve(import.meta.dirname, '..')
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const json = (p) => JSON.parse(read(p))
const countFiles = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).filter((e) => e.isFile()).length

test('商业文案的数字与代码真源逐项对拍（改代码不改文档会红）', () => {
  const hitrate = json('data/hitrate.json')
  const corpus = json('data/style-corpus.json')
  const tiers = json('data/license-tiers.json')
  const publicDomain = fs.readdirSync(path.join(ROOT, 'data/style-corpus'))
    .filter((f) => /^0[4-7]-.*\.md$/.test(f)).length

  assert.equal(SHUMENG_GATES.length, 10, '判据条数')
  assert.equal(hitrate.dims.length, 15, '命中率维度')
  assert.equal(countFiles('knowledge'), 23, '知识层篇数')
  assert.equal(countFiles('modules'), 14, '阶段手册篇数')
  assert.equal(corpus.total, 59, '语料索引总数')
  assert.equal(corpus.items.length, 59, '语料 items 与 total 必须一致')
  assert.equal(publicDomain, 4, '公有领域正文篇数')
  assert.equal(corpus.total - publicDomain, 55, '仅元数据条数')
  assert.equal(tiers.pricing.amount, 6, '定价金额')
  assert.equal(tiers.pricing.mode, 'one-time', '付费方式')

  const commercial = read('COMMERCIAL.md')
  for (const s of ['10 道判据', '15 维命中率', '知识层 23 篇', '阶段手册 14 篇', '59 条', '55 条', '4 篇', '¥6', '一次性买断']) {
    assert.ok(commercial.includes(s), `COMMERCIAL.md 缺数字或口径：${s}`)
  }
  const law = read('docs/store/02-provenance.md')
  for (const s of ['10 条', '15 项', '23 篇', '14 篇', '59', '55 条', '4 篇']) {
    assert.ok(law.includes(s), `docs/store/02-provenance.md 缺数字：${s}`)
  }
})

test('随包合规物料：路径说明、可复跑验收、无空头承诺', () => {
  for (const f of ['COMMERCIAL.md', 'PROVENANCE.md', 'NOTICE.md']) {
    const t = read(f)
    assert.match(t, /路径说明/, `${f} 缺路径说明（买家会误以为包里有那些文件）`)
    assert.match(t, /不在本包|不在上架包/, `${f} 未标注「不在本包」`)
  }
  const c = read('COMMERCIAL.md')
  const version = json('package.json').version
  assert.match(c, new RegExp(`版本 ${version.replace(/\./g, '\\.')}`), '缺版本或与 package.json 不一致')
  assert.match(c, /## 何时需要这份说明 \/ 何时不需要/, '缺适用边界')
  assert.match(c, /## 验收/, '缺可复跑验收')
  assert.match(c, /node scripts\/shumeng\.mjs doctor/, '验收命令未对齐包内入口')
  for (const bogus of ['官方问题响应', '约定责任上限与售后边界', '更新随平台推送']) {
    assert.doesNotMatch(c, new RegExp(bogus), `COMMERCIAL.md 出现无条款支撑的承诺：${bogus}`)
  }
})

test('交法务版来源清单：适用范围、非法律意见、交付方式如实', () => {
  const p = read('docs/store/02-provenance.md')
  assert.match(p, /## 适用范围与不适用范围/)
  assert.match(p, /## 复核方式/)
  assert.match(p, /不构成法律意见|不是法律意见/)
  assert.match(p, /不在上架包内/, '必须写明逐文件哈希清单不在包内')
  assert.match(p, /交付方式如实写/, '书面尽调材料的交付方式不得含糊承诺')
  assert.match(p, /¥6 一次性买断/, '定价口径')
  // 旧口径「随商店版提供」若不写明交付路径，就是空头承诺
  assert.doesNotMatch(p, /\| 书面尽调材料（随商店版提供） \|/)
})

test('CHANGELOG 有文件级路径说明（开发者记录豁免悬空引用）', () => {
  const head = read('CHANGELOG.md').split('\n').slice(0, 12).join('\n')
  assert.match(head, /路径说明/)
  assert.match(head, /开源仓|不在上架包/)
})

test('随包方法论文档不得残留空头承诺（第三次漏网就在 references/monetization.md）', () => {
  // 这份文件随上架包分发，且构建器会生成 ref- 平铺副本；只修顶层文案不够
  const t = read('references/monetization.md')
  assert.equal(scanClaims(t).length, 0, `references/monetization.md 残留空头承诺：${JSON.stringify(scanClaims(t))}`)
  assert.match(t, /不承诺响应时限/, '未写明不承诺的边界')
  const v = read('tools/validate-store-package.mjs')
  assert.match(v, /随包全部文档无无条款支撑的承诺/, '校验器缺全包扫描门')
  assert.match(v, /scanClaims/, '校验器未复用纯函数判据')
})

test('负控：禁语扫描门必须能红，且否定界定不被误判', () => {
  // 真宣称 → 必红
  for (const s of ['包含官方问题响应', '随平台推送更新，不用自己 pull', '有约定责任上限', '免费档一次一本',
    '享受官方响应', '当前 0.x 版本内的更新', '更新随平台更新']) {
    assert.ok(scanClaims(s).length > 0, `真宣称被放过：${s}`)
  }
  // 否定界定 → 不误判
  for (const s of ['不承诺响应时限与问题答复频率', '不约定责任上限与赔付条款', '已删除「官方问题响应」表述', '由开放平台决定',
    '不承诺官方响应', '不承诺当前 0.x 版本内的更新']) {
    assert.equal(scanClaims(s).length, 0, `否定界定被误判：${s}`)
  }
  // 豁免词不能宽到把真宣称放过去：「删除」出现在同一行但宣称仍在
  assert.ok(scanClaims('| 官方响应与售后边界 | 有人答 |').length > 0, '表格里的真宣称必须红')
  assert.equal(scanClaims('含官方问题响应', { excludeHistory: true }).length, 0, 'CHANGELOG 历史豁免生效')
})

test('商品/发布文案不得写死测试条数（每加一条测试就改 6 处是已踩过两次的漂移源）', () => {
  const docs = ['listing.md', 'docs/store/01-listing.md', 'docs/store/04-release-notes.md', 'PUBLISHING.md', 'README.md']
  const stale = /1[0-9][0-9] 项|1[0-9][0-9]\/1[0-9][0-9]|# 1[0-9][0-9] 项/
  for (const f of docs) {
    const t = read(f)
    assert.doesNotMatch(t, stale, `${f} 又写死了测试条数；请指向 tools/verify-handoff.mjs --full 的 facts`)
  }
  // CHANGELOG 是历史记录，允许保留当时值，但必须显式标注勿复用
  assert.match(read('CHANGELOG.md'), /当时的历史快照，勿引用为当前值/, 'CHANGELOG 的历史数字须标注时效')
})

test('运行时档位数据不残留空头承诺（doctor 会把它显示给买家）', () => {
  const tiers = json('data/license-tiers.json')
  const claims = [...tiers.tiers.store.covers, ...tiers.tiers.free.covers].join(' ')
  for (const bogus of ['官方问题响应', '随平台推送更新', '约定责任上限', '批量', '团队', '断点续跑', '官方模板']) {
    assert.doesNotMatch(claims, new RegExp(bogus), `license-tiers.json covers 出现空头/虚假宣称：${bogus}`)
  }
  assert.match(claims, /不承诺响应时限/, '未写明支持边界')
  assert.match(claims, /不承诺频率/, '未写明更新边界')
})

test('全仓禁语/旧价门：不进包的销售物料必须被扫到，且门能红', () => {
  const r = scanRepoClaims(ROOT)
  assert.equal(r.hits.length, 0, `全仓残留空头承诺：${JSON.stringify(r.hits.slice(0, 4))}`)
  assert.equal(r.stale.length, 0, `全仓残留旧价：${JSON.stringify(r.stale.slice(0, 4))}`)
  for (const f of [
    'docs/store/01-listing.md', 'docs/store/02-provenance.md', 'PUBLISHING.md',
    'README.md', 'listing.md', 'data/license-tiers.json', 'CHANGELOG.md',
  ]) {
    assert.ok(r.files.includes(f), `${f} 未进入全仓扫描集合（门加了却扫不到目标文件＝新盲区）`)
  }
  const targets = collectClaimTargets(ROOT)
  assert.ok(!targets.some((f) => /^(dist|node_modules|vendor)\//.test(f)), '产物 / 依赖目录误入扫描集合')

  // 负控：临时目录里造一份「不进包」的商品页，含真宣称与旧价，门必须红
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-claim-'))
  try {
    fs.mkdirSync(path.join(tmp, 'docs'))
    fs.writeFileSync(path.join(tmp, 'docs', 'listing.md'),
      '本商品包含官方响应\n当前 0.x 版本内的更新\n售价 9 元\n', 'utf8')
    fs.writeFileSync(path.join(tmp, 'docs', 'CHANGELOG.md'),
      '包含官方响应，售价 9 元（历史快照）\n', 'utf8')
    const bad = scanRepoClaims(tmp)
    assert.ok(bad.hits.some((h) => h.file.endsWith('listing.md')), '真宣称被放过')
    assert.ok(bad.stale.some((h) => h.file.endsWith('listing.md')), '旧价被放过')
    assert.equal(bad.hits.filter((h) => h.file.endsWith('CHANGELOG.md')).length, 0, 'CHANGELOG 历史豁免失效')
    assert.equal(bad.stale.filter((h) => h.file.endsWith('CHANGELOG.md')).length, 0, '旧价豁免未随历史记录生效')
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
