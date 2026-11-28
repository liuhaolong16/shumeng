import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const bin = fileURLToPath(new URL('../bin/shumeng.mjs', import.meta.url))
const root = fileURLToPath(new URL('..', import.meta.url))
const run = (args) => spawnSync(process.execPath, [bin, ...args], { cwd: root, encoding: 'utf8' })

test('help：无参也能跑，退出码 0', () => {
  const r = run(['help'])
  assert.equal(r.status, 0)
  assert.match(r.stdout, /书梦/)
})

test('version：输出 JSON 且带版本号', () => {
  const r = run(['version'])
  assert.equal(r.status, 0)
  const j = JSON.parse(r.stdout)
  assert.equal(j.name, 'shumeng')
  assert.match(j.version, /^\d+\.\d+\.\d+$/)
})

test('doctor：standalone 模式下 pluginLinked=false', () => {
  const r = run(['doctor'])
  assert.equal(r.status, 0)
  const j = JSON.parse(r.stdout)
  assert.equal(j.ok, true)
  assert.equal(j.pluginLinked, false)
  assert.ok(j.capabilities.standalone.length > 0)
})

test('gates：每条负控都能到达预期', () => {
  const r = run(['gates'])
  assert.equal(r.status, 0, r.stderr)
  const j = JSON.parse(r.stdout)
  assert.equal(j.falsifiable, true, JSON.stringify(j.problems))
})

test('check：好样例通过（退出码 0）', () => {
  const r = run(['check', '--root', fileURLToPath(new URL('../examples/good', import.meta.url))])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const j = JSON.parse(r.stdout)
  assert.equal(j.ok, true)
  assert.equal(j.summary.fail, 0)
})

test('check：坏样例必须红（退出码 1），且点名钩子同型', () => {
  const r = run(['check', '--root', fileURLToPath(new URL('../examples/weak', import.meta.url))])
  assert.equal(r.status, 1, r.stdout + r.stderr)
  const j = JSON.parse(r.stdout)
  assert.ok(j.summary.fail >= 1)
  assert.ok(j.items.some((i) => i.id === 'sm-hook-rotation' && i.state === 'fail'))
})

test('check：不是书的目录报用法错误（退出码 2）', () => {
  const r = run(['check', '--root', fileURLToPath(new URL('../data', import.meta.url))])
  assert.equal(r.status, 2)
})
