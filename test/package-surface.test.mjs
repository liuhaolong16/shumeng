import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 发布面门（P2）
 * ============================================================
 * 为什么单独一条测试：`data/style-corpus/` 里 58 篇是**第三方节选**（其中 `01` 来自盗版站、
 * `03` 文件自己写「请勿转载或商用」）。它们只要被 `package.json.files` 覆盖，`npm publish`
 * 就等于分发未授权文本。这条测试把"哪几篇能随包"钉死成可失败判据，而不是靠人记得。
 */
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const CORPUS_DIR = path.join(ROOT, 'data', 'style-corpus')

/** 最小 glob→RegExp：支持 `*`（不跨目录）与 `**`（跨目录） */
function globToRe(glob) {
  const esc = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0000/g, '.*')
  return new RegExp(`^${esc}$`)
}

const shipped = (rel) => pkg.files.some((f) => globToRe(f).test(rel))

test('公有领域的 4 篇随包（04/05/06/07）', () => {
  for (const f of ['04-古典-红楼梦第一回.md', '05-文学简-孔乙己.md', '06-文学繁-沉沦.md', '07-古典-红楼梦第三回.md']) {
    assert.ok(fs.existsSync(path.join(CORPUS_DIR, f)), `样本不存在：${f}`)
    assert.equal(shipped(`data/style-corpus/${f}`), true, `${f} 应该随包（公有领域）`)
  }
})

test('非公有领域样本一个都不许随包（这条是法律判据，不是体积判据）', () => {
  const all = fs.readdirSync(CORPUS_DIR).filter((f) => f.endsWith('.md'))
  /* 出仓后的发布集里私有语料本来就不在（这正是本门要保证的），所以只要求 ≥4 篇公有领域，
   * 不要求"几十篇"——那条只在完整开发仓里成立。 */
  assert.ok(all.length >= 4, `至少 4 篇公有领域样本（实际 ${all.length}）`)
  /* NOTICE.md 是版权声明文档、不是语料正文，属于唯一白名单；
   * 其余任何非 04~07 的 .md 一旦被 files 覆盖，仍按「泄露未授权语料」判红。 */
  const CORPUS_DOCS = new Set(['NOTICE.md'])
  const leaked = all.filter((f) => !CORPUS_DOCS.has(f) && !/^(04|05|06|07)-/.test(f) && shipped(`data/style-corpus/${f}`))
  assert.deepEqual(leaked, [], `这些第三方节选被 files 覆盖了：${leaked.slice(0, 5).join(', ')}`)
})

test('版权声明 NOTICE.md 必须随包（署名义务）', () => {
  assert.ok(fs.existsSync(path.join(CORPUS_DIR, 'NOTICE.md')), '语料版权声明缺失')
  assert.equal(shipped('data/style-corpus/NOTICE.md'), true, 'NOTICE.md 应随包')
})

test('9 个数据表都随包（判据依赖，不能漏）', () => {
  const jsons = fs.readdirSync(path.join(ROOT, 'data')).filter((f) => f.endsWith('.json'))
  assert.ok(jsons.length >= 8, `data/ 下应有 ≥8 个 json（实际 ${jsons.length}）`)
  const missing = jsons.filter((f) => !shipped(`data/${f}`))
  assert.deepEqual(missing, [], `这些数据表没进 files：${missing.join(', ')}`)
})

test('负控：glob 覆盖判定本身能红（随便挑一篇必须被判为"不覆盖"）', () => {
  const f = '01-玄幻网文-看见血条.md'
  /* 私有语料可能不在（发布集里本就该不在）；无论在不在，这个路径都不许被 files 覆盖 */
  assert.equal(shipped(`data/style-corpus/${f}`), false, '盗版站来源的样本绝不能随包')
})

test('模拟"装包后只有 4 篇"：listSamples 标 available:false，读原文返回不适用（不是空串当成功）', async () => {
  /* 造一个"打包后"的数据目录：只放 4 篇公有领域样本 + JSON */
  const tmp = path.join(ROOT, `.tmp-pkg-${process.pid}`)
  const pubDir = path.join(tmp, 'style-corpus')
  fs.mkdirSync(pubDir, { recursive: true })
  for (const f of ['04-古典-红楼梦第一回.md', '05-文学简-孔乙己.md', '06-文学繁-沉沦.md', '07-古典-红楼梦第三回.md']) {
    const src = path.join(CORPUS_DIR, f)
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(pubDir, f))
  }
  for (const j of fs.readdirSync(path.join(ROOT, 'data')).filter((f) => f.endsWith('.json'))) {
    fs.copyFileSync(path.join(ROOT, 'data', j), path.join(tmp, j))
  }
  const prev = process.env.SHUMENG_DATA_DIR
  process.env.SHUMENG_DATA_DIR = tmp
  try {
    /* 重新 import 才会用新 env（模块用 FILE 常量在加载时求值） */
    const url = new URL(`../core/metrics/style-corpus.mjs?t=${Date.now()}`, import.meta.url).href
    const M = await import(url)
    const r = M.listSamples()
    const avail = r.items.filter((x) => x.available)
    assert.equal(avail.length, 4, `打包后应只有 4 篇可读（实际 ${avail.length}）`)
    assert.match(r.reason, /随包 4 篇/)
    const miss = M.readSampleText('01-玄幻网文-看见血条')
    assert.equal(miss.ok, false, '读者读不到非公有领域样本时要显形失败，不能返回空串当成功')
  } finally {
    if (prev === undefined) delete process.env.SHUMENG_DATA_DIR
    else process.env.SHUMENG_DATA_DIR = prev
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
