import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { lintSkill, LINT_LIMITS, TEXTBOOK_WORDS } from '../core/skill-lint.mjs'

/**
 * 文体门的判据 —— 每条都必须能红
 * ============================================================
 * 这个门是拿"Skill 为什么越写越蠢"的结论做的，最容易犯的错是**只对别人的技能红、对自己不红**
 * （阈值宽松、或者压根没接上）。所以这里先造坏夹具证明它会红，再拿本仓真技能出分级。
 */

/* 2026-11-29 修：夹具原先落在仓内 `.tmp-lint-${pid}`，靠 test.after 清理；
 * 测试进程被中断（超时 / 并行会话）就残留，8 个残留目录一度把 lint 污染成 C 级。
 * 改到系统临时目录：即使进程被杀，残留也在仓外，不会进入任何门禁的扫描面。 */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-skill-lint-'))
const mkSkill = (name, skillMd, extra = {}) => {
  const dir = path.join(TMP, name)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'SKILL.md'), skillMd, 'utf8')
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, version: '0.0.0', files: ['SKILL.md'] }), 'utf8')
  for (const [rel, text] of Object.entries(extra)) {
    const p = path.join(dir, rel)
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, text, 'utf8')
  }
  return dir
}
const goodDesc = '当用户要写小说时使用；不负责分镜与出片。'

test('好技能 = A（有 description、行数低、负向少）', () => {
  const d = mkSkill('a-skill', `---\nname: a\ndescription: ${goodDesc}\n---\n\n# A\n\n正文很短。\n`)
  const r = lintSkill(d)
  assert.equal(r.grade, 'A', JSON.stringify(r.findings))
})

test('负控 ①：SKILL.md 超 500 行 → C', () => {
  const body = `---\nname: b\ndescription: ${goodDesc}\n---\n` + Array.from({ length: LINT_LIMITS.linesFail + 10 }, (_, i) => `第 ${i} 行`).join('\n')
  const r = lintSkill(mkSkill('b-skill', body))
  assert.equal(r.grade, 'C')
  assert.ok(r.findings.some((f) => f.rule === 'lines' && f.level === 'fail'))
})

test('负控 ②：description 缺触发条件 → 至少 B', () => {
  const r = lintSkill(mkSkill('c-skill', '---\nname: c\ndescription: 一个技能\n---\n\n正文。\n'))
  assert.notEqual(r.grade, 'A')
  assert.ok(r.findings.some((f) => f.rule === 'description'))
})

test('负控 ③：负向命令过密 → C（4/千字以上）', () => {
  const negs = '严禁 必须 绝对 禁止 '.repeat(12) // 48 个负向词
  const body = `---\nname: d\ndescription: ${goodDesc}\n---\n${negs}` + '正文'.repeat(100)
  const r = lintSkill(mkSkill('d-skill', body))
  assert.equal(r.grade, 'C', `实际 ${r.grade} / ${r.negatives.per1k}/千字`)
  assert.ok(r.findings.some((f) => f.rule === 'negatives' && f.level === 'fail'))
})

test('案例占比过高 → 黄（逐字范例挤占正文）', () => {
  const fenced = Array.from({ length: 40 }, () => '```\n示例正文一行\n```').join('\n')
  const body = `---\nname: e\ndescription: ${goodDesc}\n---\n${fenced}\n短正文。\n`
  const r = lintSkill(mkSkill('e-skill', body))
  assert.ok(r.findings.some((f) => f.rule === 'case-ratio' && f.level === 'warn'), JSON.stringify(r.findings))
})

test('教科书词只显形（info），不判红', () => {
  const r = lintSkill(mkSkill('f-skill', `---\nname: f\ndescription: ${goodDesc}\n---\n这里讲${TEXTBOOK_WORDS[0]}。\n`))
  assert.equal(r.grade, 'A', JSON.stringify(r.findings))
  assert.ok(r.textbookHits.length > 0, '应显形命中教科书词')
})

test('判不了的三项显形（不当通过、也不当失败）', () => {
  const r = lintSkill(mkSkill('g-skill', `---\nname: g\ndescription: ${goodDesc}\n---\n正文。\n`))
  assert.deepEqual(r.notJudgeable, ['写得好不好', '案例贴不贴切', '模型是否已经知道该内容'])
})

test('拿本仓真技能跑一遍：至少能出分级，且书梦自己不可能是 A 之外的假绿', () => {
  const self = path.join(import.meta.dirname, '..')
  const r = lintSkill(self)
  assert.ok(['A', 'B', 'C'].includes(r.grade))
  assert.ok(r.skillMdLines > 0 && r.skillMdLines <= LINT_LIMITS.linesFail, `书梦 SKILL.md ${r.skillMdLines} 行应在 500 内`)
  assert.equal(r.description.hasTrigger, true, '书梦 description 必须说清何时用')
})

test.after(() => fs.rmSync(TMP, { recursive: true, force: true }))
