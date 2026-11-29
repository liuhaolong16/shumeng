import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { checkEnMirror } from '../tools/en-mirror-check.mjs'

/**
 * 英文镜像门（交接文档 §五 P3#2）
 * ============================================================
 * 纪律：只加不加判据不算完工，必须证明每扇门「改坏了能红」。
 * 负控直接喂纯函数，不落盘、不影响 dist，也不依赖平台环境。
 */
const ROOT = path.resolve(import.meta.dirname, '..')
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const pkg = JSON.parse(read('package.json'))
const skillText = read('SKILL.md')
const scalar = (text, key) => {
  const m = text.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))
  return m ? m[1].trim().replace(/^"|"$/g, '') : ''
}
const real = {
  text: read('SKILL.en.md'),
  version: pkg.version,
  npmFiles: pkg.files || [],
  author: scalar(skillText, 'author'),
  license: scalar(skillText, 'license'),
}
const failNames = (r) => r.filter((c) => !c.pass).map((c) => c.name)
const expectRed = (mutate, expected) => {
  const r = checkEnMirror({ ...real, ...mutate })
  assert.ok(failNames(r).some((n) => n.includes(expected)),
    `改坏后仍全绿（门是摆设）：${expected}；结果=${JSON.stringify(failNames(r))}`)
}

test('正控：真实 SKILL.en.md 通过全部英文镜像判据', () => {
  const r = checkEnMirror(real)
  assert.deepEqual(failNames(r), [], `真实文件不该红：${failNames(r).join(' | ')}`)
  assert.ok(r.length >= 15, `判据条数偏少：${r.length}`)
})

test('负控 1：版本号漂移必红', () => {
  expectRed({ version: '9.9.9' }, 'version 与源仓一致')
  const r = checkEnMirror({ ...real, text: real.text.replace(`version: ${real.version}`, 'version: 9.9.9') })
  assert.ok(failNames(r).some((n) => n.includes('version 与源仓一致')), '镜像自身写错版本也必须红')
})

test('负控 2：description 缺「何时不用」必红', () => {
  const t = real.text.replace(/Not for[^"]*/, '')
  expectRed({ text: t }, '何时不用')
})

test('负控 3：混入本机绝对路径必红', () => {
  expectRed({ text: real.text + '\n\nLocal path: D:\\AIGC\\shumeng\\secret.md\n' }, '本机绝对路径')
})

test('负控 4：npm files 未收录 SKILL.en.md 必红', () => {
  expectRed({ npmFiles: real.npmFiles.filter((f) => f !== 'SKILL.en.md') }, 'npm files 收录')
})

test('负控 5：与主技能撞名（误路由）必红', () => {
  const t = real.text.replace('name: shumeng-en', 'name: shumeng')
  expectRed({ text: t }, '不与主技能撞名')
})

test('负控 6：删掉 Verification 章节必红', () => {
  const t = real.text.replace(/## Verification[\s\S]*?(?=\n## License)/, '')
  expectRed({ text: t }, 'Verification')
})

test('负控 7：硬编码密钥必红', () => {
  expectRed({ text: real.text + '\nToken: ghp_abcdefghijklmnopqrstuvwxyz0123456789\n' }, '硬编码密钥')
})

test('结构门：纯函数可被命令行自检复用，且 import 零副作用', () => {
  assert.equal(typeof checkEnMirror, 'function')
  const r = checkEnMirror({})
  assert.ok(r.length > 0, '空输入也要返回判据而不是抛异常')
  assert.ok(r.every((c) => !c.pass), '空输入应全部判红')
})
