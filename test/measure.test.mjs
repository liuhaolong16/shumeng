import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { measureSkill, measureFile, parseDescription, stableStringify } from '../core/measure.mjs'

/**
 * 量表自身的判据（不是业务判据）
 * ============================================================
 * 一把尺子最容易犯的错：数字看着合理但算错、或两次跑不一样。
 * 所以先钉确定性，再钉算法：负向密度按中文字算、案例占比按行算、可发布面按 files 覆盖算。
 */

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-measure-'))
const mk = (rel, text) => {
  const p = path.join(TMP, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text, 'utf8')
  return p
}

test('负向密度按中文字算：3 次负向 / 1000 中文字 = 3.0', () => {
  const f = mk('a.md', '必须做。严禁这样。绝对不行。' + '字'.repeat(980))
  const m = measureFile(f)
  assert.equal(m.neg, 3)
  assert.equal(m.cjk, 991) // 「必须做」3 + 「严禁这样」4 + 「绝对不行」4 + 980 个「字」
  assert.ok(m.negPer1k > 2.9 && m.negPer1k < 3.1, `实际 ${m.negPer1k}`)
})

test('案例占比按行算：围栏块与「> 示例」引用行都计入', () => {
  const body = ['# t', '```', 'code', '```', '> 示例：某某', '', '正文一行'].join('\n')
  const m = measureFile(mk('b.md', body))
  // 围栏 2 行 + 示例引用 1 行 = 3 / 7 行
  assert.equal(m.caseLines, 3)
  assert.equal(m.caseRatio, 42.9)
})

test('description 解析与「有没有说何时用」', () => {
  const trueCase = '---\nname: x\ndescription: 当用户要写小说时使用\n---\n'
  const noTrigger = '---\nname: x\ndescription: 一个很好的技能\n---\n'
  assert.equal(parseDescription(trueCase), '当用户要写小说时使用')
  const d1 = measureSkill(setup(trueCase)).description
  assert.equal(d1.hasTrigger, true)
  const d2 = measureSkill(setup(noTrigger)).description
  assert.equal(d2.hasTrigger, false, '没写触发条件的必须判 false（不能默认真）')
})

test('「适合…／不负责…」也算说清何时用（尺子不能只认「当用户」）', () => {
  const d = measureSkill(setup('---\nname: x\ndescription: 适合开新书与选题评估；不负责短剧分镜。\n---\n')).description
  assert.equal(d.hasTrigger, true)
})

test('超长文件分档：>300 记 over300，>500 同时记 over500', () => {
  const skill = setup('---\nname: x\ndescription: 用于测试\n---\n')
  mk(path.join('skill2', 'long.md'), Array.from({ length: 520 }, (_, i) => `第 ${i} 行文字内容`).join('\n'))
  const r = measureSkill(TMP)
  assert.ok(r.longFiles.over300.some((x) => x.file.endsWith('long.md')))
  assert.ok(r.longFiles.over500.some((x) => x.file.endsWith('long.md')))
  assert.ok(r.totals.files >= 2, `实际 ${r.totals.files}`)
})

test('可发布面：files 覆盖的目录才 shipped=true', () => {
  const skill = setup('---\nname: x\ndescription: 用于测试\n---\n')
  fs.writeFileSync(
    path.join(TMP, 'package.json'),
    JSON.stringify({ name: 'x', version: '0.0.0', files: ['SKILL.md', 'core/**'] }),
    'utf8',
  )
  fs.mkdirSync(path.join(TMP, 'core'), { recursive: true })
  fs.writeFileSync(path.join(TMP, 'core', 'a.mjs'), 'export const a = 1\n', 'utf8')
  fs.mkdirSync(path.join(TMP, 'secret'), { recursive: true })
  fs.writeFileSync(path.join(TMP, 'secret', 'b.md'), '# b\n', 'utf8')
  const r = measureSkill(TMP)
  const core = r.publish.dirs.find((d) => d.dir === 'core')
  const secret = r.publish.dirs.find((d) => d.dir === 'secret')
  assert.equal(core.shipped, true)
  assert.equal(secret.shipped, false, '没写进 files 的目录必须判 false')
})

test('确定性：同一输入两次序列化逐字节相同', () => {
  setup('---\nname: x\ndescription: 用于测试确定性\n---\n')
  const a = stableStringify(measureSkill(TMP))
  const b = stableStringify(measureSkill(TMP))
  assert.equal(a, b)
  assert.match(a, /"notJudgeable"/, '判不了的项目必须显形进 JSON')
})

test('判不了的项目不冒充通过（notJudgeable 非空）', () => {
  const r = measureSkill(setup('---\nname: x\ndescription: 用于测试\n---\n'))
  assert.ok(Array.isArray(r.notJudgeable) && r.notJudgeable.length >= 3)
})

/* 工具：建一个最小技能目录（用独立子目录，避免与上面用例互相污染） */
let n = 0
function setup(skillMd) {
  n += 1
  const dir = path.join(TMP, `skill${n}`)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'SKILL.md'), skillMd, 'utf8')
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: `s${n}`, version: '0.0.0', files: ['SKILL.md'] }), 'utf8')
  return dir
}
