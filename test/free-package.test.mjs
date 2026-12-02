import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { stripCommands, stripHelpLines, DROP_COMMANDS, KEEP_COMMANDS } from '../tools/build-free-package.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(REPO, 'dist')
const STAGE = path.join(DIST, 'store', 'shumeng-free')
const ZIP = path.join(DIST, 'shumeng-free-0.1.0.zip')
const MANIFEST = path.join(DIST, 'BUILD-MANIFEST-free.json')
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')

test(`裁剪函数：${DROP_COMMANDS.length} 个进阶命令从真实 CLI 源码中移除，7 个基础命令保留`, () => {
  const src = fs.readFileSync(path.join(REPO, 'bin', 'shumeng.mjs'), 'utf8')
  const out = stripCommands(src, DROP_COMMANDS)
  const block = (n) => new RegExp(`^  async ['"]?${n}['"]?\\(\\) \\{`, 'm')
  for (const name of DROP_COMMANDS) {
    assert.equal(block(name).test(out), false, `${name} 未被移除`)
  }
  for (const name of KEEP_COMMANDS.filter((n) => n !== 'help')) {
    assert.match(out, new RegExp(`^  async ${name}\\(\\) \\{`, 'm'), `${name} 被误删`)
  }
})

test('裁剪函数负控：命令块缺失或未闭合必须抛错，不能静默产出坏包', () => {
  assert.throws(() => stripCommands('const COMMANDS = {}\n', ['diagnose']), /找不到命令块/)
  assert.throws(() => stripCommands('  async diagnose() {\n  const x = 1\n', ['diagnose']), /未闭合/)
  assert.equal(stripHelpLines("      '  diagnose    数据诊断',\n      '  help        用法',\n", ['diagnose']).includes('diagnose'), false)
})

test('免费包清单与 zip 逐字节对拍', () => {
  assert.ok(fs.existsSync(ZIP), '缺少免费版 zip')
  assert.ok(fs.existsSync(MANIFEST), '缺少免费版清单')
  const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
  assert.equal(m.skill, 'shumeng-free')
  assert.equal(m.version, '0.1.0')
  assert.equal(sha(fs.readFileSync(ZIP)), m.zip.sha256)
  assert.equal(m.files.length, m.fileCount)
  assert.equal(m.droppedCommands.length, DROP_COMMANDS.length)
  assert.equal(m.droppedFiles.length, 4)
  for (const e of m.files) {
    const p = path.join(STAGE, e.path)
    assert.ok(fs.existsSync(p), `清单文件缺失：${e.path}`)
    assert.equal(sha(fs.readFileSync(p)), e.sha256, `清单哈希漂移：${e.path}`)
  }
})

test('免费包运行时真裁剪：进阶命令未知、判据自证可红、doctor 身份正确', () => {
  const run = (args) => spawnSync(process.execPath, args, { cwd: STAGE, encoding: 'utf8', timeout: 30000 })
  const doctor = JSON.parse(run(['scripts/shumeng.mjs', 'doctor']).stdout)
  assert.equal(doctor.ok, true)
  assert.equal(doctor.name, 'shumeng-free')
  assert.equal(doctor.version, '0.1.0')
  const gates = JSON.parse(run(['scripts/shumeng.mjs', 'gates']).stdout)
  assert.equal(gates.ok, true)
  assert.equal(gates.count, 10)
  for (const name of DROP_COMMANDS) {
    const r = run(['scripts/shumeng.mjs', name])
    assert.equal(r.status, 2, `${name} 仍可调用`)
    assert.match(r.stderr, /未知命令/)
  }
  const help = run(['scripts/shumeng.mjs', 'help']).stdout
  for (const name of DROP_COMMANDS) assert.equal(new RegExp(`^  ${name}\\s`, 'm').test(help), false, `help 仍列 ${name}`)
})

test('免费包没有付费交付物与价格承诺', () => {
  const names = new Set(JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).files.map((e) => e.path))
  for (const f of ['COMMERCIAL.md', 'PROVENANCE.md', 'references/monetization.md', 'references/ref-monetization.md']) {
    assert.equal(names.has(f), false, `付费交付物仍在包内：${f}`)
  }
  const docs = ['SKILL.md', 'README.md', 'CHANGELOG.md', 'package.json']
    .map((f) => fs.readFileSync(path.join(STAGE, f), 'utf8')).join('\n')
  assert.doesNotMatch(docs, /¥9|¥6|一次性买断|按月付费/)
})
