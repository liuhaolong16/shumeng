import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { measureSkill, SKIP_DIR_RE } from '../core/measure.mjs'
import { lintSkill } from '../core/skill-lint.mjs'

/**
 * 文体尺子的排除门（14:55 发现并修）
 * ============================================================
 * 事故：`test/skill-lint.test.mjs` 用 `.tmp-lint-${pid}` 造负控夹具，
 * 靠 test.after 清理；测试进程被中断就残留。仓里积了 8 个（负向 152/千字），
 * 加上 dist/ 的 198 个上架包副本，全被 measureSkill 的 walk() 计入正文，
 * 把 `lint` 从 B 污染成 C，**全量门禁因此变红**。
 *
 * 修法：walk 跳过构建产物 / 依赖 / 隐藏目录 / .tmp-* 夹具（与 .gitignore 对齐）。
 * 这里证明：① 恶劣夹具不参与统计；② 正常目录不被误排除；③ 真仓 lint 不再 C。
 */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-exclude-'))
const BAD = '严禁 必须 绝对 禁止 '.repeat(30) + '正文'.repeat(200)
const GOOD = '---\nname: x\ndescription: 当用户要写小说时使用；不负责分镜。\n---\n\n正文很短。\n'
const mk = (rel, text) => {
  const p = path.join(TMP, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text, 'utf8')
  return p
}

test('排除规则覆盖构建产物、依赖、隐藏目录与测试夹具', () => {
  for (const d of ['.git', '.github', 'node_modules', 'dist', 'vendor', 'coverage', '__pycache__', '.tmp-lint-123', '.hidden']) {
    assert.ok(SKIP_DIR_RE.test(d), `应排除 ${d}`)
  }
  for (const d of ['core', 'references', 'scripts', 'templates', 'data', 'skill2']) {
    assert.ok(!SKIP_DIR_RE.test(d), `不应误排除正常目录 ${d}`)
  }
})

test('负控：把恶劣夹具塞进排除目录，负向密度不受污染', () => {
  mk('SKILL.md', GOOD)
  mk('references/real.md', '这是真正的正文，写得平实，没有负向命令。' + '内容'.repeat(80))
  const clean = measureSkill(TMP)
  const cleanNeg = clean.negative.hits

  // 塞进 5 类排除目录，每份都是满屏负向词
  for (const d of ['dist', 'node_modules', '.tmp-lint-999', '.hidden', 'vendor']) mk(`${d}/bad.md`, BAD)
  const polluted = measureSkill(TMP)
  assert.equal(polluted.negative.hits, cleanNeg, '排除目录的负向词被计入了（门没生效）')
  assert.equal(polluted.negative.cjk, clean.negative.cjk, '排除目录的中文字被计入了')
  assert.equal(polluted.totals.files, clean.totals.files, '排除目录的文件数被计入了')
  assert.ok(!polluted.negative.worst.some((w) => /dist\/|tmp-lint|node_modules/.test(w.file)))
})

test('反向负控：正常目录里的恶劣文档必须仍能被量到（不能一刀切全排除）', () => {
  mk('references/really-bad.md', BAD)
  const m = measureSkill(TMP)
  assert.ok(m.negative.hits > 100, `正常目录的负向词应当被统计，实际 ${m.negative.hits}`)
  assert.ok(m.longFiles.over300.length >= 0)
})

test('真仓回归：dist 与残留 .tmp-lint-* 不再把书梦 lint 污染成 C', () => {
  const repo = path.resolve(import.meta.dirname, '..')
  const r = lintSkill(repo)
  assert.notEqual(r.grade, 'C', `书梦 lint 被构建产物污染：${JSON.stringify(r.findings)}`)
  assert.equal(r.counts.fail, 0, `fail 明细：${JSON.stringify(r.findings.filter((f) => f.level === 'fail'))}`)
  assert.ok(!r.textbookHits.some((h) => /dist\/|tmp-lint/.test(h.file)), '教科书词扫描也须排除夹具')
})

test.after(() => fs.rmSync(TMP, { recursive: true, force: true }))
