import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { checkSampleBundle, SAMPLE_FILES } from '../tools/sample-bundle-check.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const GOOD_DELIVER = '4. 看 `examples/README.md`（随包样例）：拿样例对照文件树。'
const GOOD_INDEX = '# 随包样例\n\n本目录是随包样例。'

test('随包样例门：完整集合 + 路径式引用 → 通过', () => {
  const r = checkSampleBundle(new Set(SAMPLE_FILES), GOOD_DELIVER, GOOD_INDEX)
  assert.equal(r.ok, true, r.detail)
  assert.equal(r.missing.length, 0)
  assert.equal(r.refOk, true)
  assert.equal(r.titleOk, true)
})

test('随包样例门：缺索引文件必须红（负控）', () => {
  const files = new Set(SAMPLE_FILES.filter((f) => f !== 'examples/README.md'))
  const r = checkSampleBundle(files, GOOD_DELIVER, GOOD_INDEX)
  assert.equal(r.ok, false)
  assert.deepEqual(r.missing, ['examples/README.md'])
})

test('随包样例门：旧命令式引用不算可解析（负控）', () => {
  const r = checkSampleBundle(
    new Set(SAMPLE_FILES),
    '4. 看 `node bin/shumeng.mjs examples`：拿随包样例对照文件树。',
    GOOD_INDEX,
  )
  assert.equal(r.ok, false)
  assert.equal(r.refOk, false)
})

test('随包样例门：索引标题缺失必须红（负控）', () => {
  const r = checkSampleBundle(new Set(SAMPLE_FILES), GOOD_DELIVER, '# Examples\n')
  assert.equal(r.ok, false)
  assert.equal(r.titleOk, false)
})

test('examples 命令能列出随包样例文件（不只是子目录）', () => {
  const r = spawnSync(process.execPath, [path.join(REPO, 'bin', 'shumeng.mjs'), 'examples'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const d = JSON.parse(r.stdout)
  assert.equal(d.ok, true)
  assert.ok(d.examples.some((e) => e.name === 'README.md'), `未列出 README.md：${r.stdout.slice(0, 200)}`)
})

for (const [name, root] of [
  ['付费包', path.join(REPO, 'dist', 'store', 'shumeng')],
  ['免费先行版', path.join(REPO, 'dist', 'store', 'shumeng-free')],
]) {
  test(`${name}：样例文件与引用真实落地`, () => {
    const files = new Set(SAMPLE_FILES.filter((f) => fs.existsSync(path.join(root, f))))
    const deliver = fs.existsSync(path.join(root, 'modules/11-deliver.md'))
      ? fs.readFileSync(path.join(root, 'modules/11-deliver.md'), 'utf8') : ''
    const index = files.has('examples/README.md')
      ? fs.readFileSync(path.join(root, 'examples/README.md'), 'utf8') : ''
    const r = checkSampleBundle(files, deliver, index)
    assert.equal(r.ok, true, `${name}: ${r.detail}`)
  })
}
