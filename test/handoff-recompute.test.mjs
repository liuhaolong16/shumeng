import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'

/**
 * 交接文档复算账本门
 * ============================================================
 * 为什么单独一条：交接文档曾把「路由门通过 / 工作树干净 / 64 pass」写成静态数字，
 * 14:40 全部过期。verify-handoff.mjs 把数字变成命令结果，本测试守两件事：
 *   ① 脚本本身可跑、输出契约稳定、没有本机绝对路径（换机器不能跑就白搭）；
 *   ② §三.3 的纪律「跨仓缺失显形 skipped 且不算通过」真的能红。
 */
const ROOT = path.resolve(import.meta.dirname, '..')
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const SCRIPT = 'tools/verify-handoff.mjs'
const run = (args = [], env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], {
  cwd: ROOT, encoding: 'utf8', timeout: 120000, env: { ...process.env, ...env },
})

test('账本脚本存在、无本机绝对路径、无密钥（换机器仍可跑）', () => {
  const t = read(SCRIPT)
  assert.match(t, /SHUMENG_PLUGIN_DIR/, '插件仓路径必须可覆盖，不能写死')
  assert.match(t, /path\.resolve\(REPO, '\.\.', 'aigc-plugin'\)/, '跨仓路径须相对推导')
  assert.doesNotMatch(t, /[A-Za-z]:\\(?:Users|AIGC|workbudy)/, '不得硬编码盘符绝对路径')
  assert.doesNotMatch(t, /ghp_[A-Za-z0-9]{20,}|github_pat_/, '不得含密钥')
  assert.match(t, /--gate/, '缺少门禁模式')
  assert.match(t, /--full/, '缺少全量模式')
})

test('账本输出契约稳定：counts 五态 + facts + knownIssues', () => {
  const r = run()
  assert.equal(r.status, 0, `账本模式不该非 0：${(r.stderr || '').slice(0, 200)}`)
  const d = JSON.parse(r.stdout)
  assert.equal(d.mode, 'book')
  assert.equal(d.version, JSON.parse(read('package.json')).version)
  for (const k of ['pass', 'fail', 'skipped', 'known', 'omitted']) {
    assert.equal(typeof d.counts[k], 'number', `counts.${k} 缺失`)
  }
  assert.ok(Array.isArray(d.items) && d.items.length >= 15, '复算项过少')
  assert.ok(Array.isArray(d.knownIssues), '已知项必须显形')
  assert.equal(typeof d.ok, 'boolean')
  assert.equal(d.facts.doctorOk, true)
  assert.equal(d.facts.lintFail, 0)
  assert.equal(typeof d.facts.lintNegPer1k, 'number', '负向密度必须由 lint 动态给出')
  assert.equal(typeof d.facts.residualTmpDirs, 'number', '残留夹具数必须显形，不得隐藏')
  // 动态对拍：不把条数写死在测试里，避免下次加判据又要改两处
  const report = JSON.parse(read('dist/VALIDATION-REPORT.json'))
  assert.equal(d.facts.validatePass, report.counts.pass, '账本 facts 与校验报告不一致')
  assert.ok(d.facts.englishMirrorPass >= 19, '英文镜像判据条数偏少')
  assert.ok(d.facts.zip && d.facts.zip.bytes > 0 && /^[0-9a-f]{64}$/.test(d.facts.zip.sha256))
  // facts.zip 必须与真实 zip 字节一致（文档引用它，不能是旧快照）
  const realZip = fs.readFileSync(path.join(ROOT, 'dist', `shumeng-${d.version}.zip`))
  assert.equal(d.facts.zip.bytes, realZip.length)
  assert.equal(d.facts.zip.sha256, crypto.createHash('sha256').update(realZip).digest('hex'))
  // 落盘账本与 stdout 的 facts 完全一致，否则文档引用的可能是旧值
  const ledger = JSON.parse(read('dist/HANDOFF-FACTS.json'))
  assert.deepEqual(ledger.facts, d.facts, 'HANDOFF-FACTS.json 与本次复算不一致')
  assert.match(ledger.generatedAt, /^\d{4}-\d{2}-\d{2}T/, '账本缺生成时间')
  // ok 的计算口径：skipped 必须拉红，known / omitted 不拉红
  assert.equal(d.ok, d.counts.fail === 0 && d.counts.skipped === 0)
})

test('负控 1：插件仓缺失 → 整组 skipped 且不算通过，--gate 必须 exit 1', () => {
  const missing = path.join(ROOT, '..', '__no_such_plugin_dir_for_negative_control__')
  const ledgerPath = path.join(ROOT, 'dist/HANDOFF-FACTS.json')
  const before = fs.readFileSync(ledgerPath, 'utf8')
  const r = run(['--gate', '--no-write'], { SHUMENG_PLUGIN_DIR: missing })
  const d = JSON.parse(r.stdout)
  const pluginItems = d.items.filter((i) => i.group === 'aigc-plugin')
  assert.equal(pluginItems.length, 4, '插件组应有 4 项')
  assert.ok(pluginItems.every((i) => i.status === 'skipped'), '跨仓缺失不得静默 pass')
  assert.ok(d.counts.skipped >= 4, 'skipped 计数未显形')
  assert.equal(d.ok, false, 'skipped 必须拉红 ok')
  assert.equal(r.status, 1, '--gate 下 skipped 必须阻断，否则门是摆设')
  // 模拟状态绝不能污染正式账本（--no-write 守护）：运行前后逐字节一致
  assert.equal(fs.readFileSync(ledgerPath, 'utf8'), before, '负控覆写了正式账本，文档会读到假状态')
})

test('负控 2：known 不能把新回归洗白（形态判定必须存在）', () => {
  const t = read(SCRIPT)
  assert.match(t, /registeredShape/, '缺登记形态判定')
  assert.match(t, /失败面与登记形态不符/, '失败面扩大必须升级为 fail')
  assert.match(t, /routeStatus = 'fail'/, '缺 fail 升级分支')
  // 只允许恰好 1 项 + huijuan + cov=0.06 才算 known
  assert.match(t, /routeFailM\[1\] === '1'/, 'known 必须限定「恰好 1 项」')
  assert.match(t, /cov=0\\\.06/, 'known 必须限定登记用例的覆盖度')
})

test('交接文档 §一 / §五 / §六 / §九 口径与脚本一致', () => {
  const doc = fs.readFileSync(path.join(ROOT, '..', '交接-20261129-技能治理与书梦0.3.1.md'), 'utf8')
  assert.match(doc, /## 九、复算账本/, '缺 §九')
  assert.match(doc, /verify-handoff\.mjs/, '§六/§九 未指向账本脚本')
  assert.match(doc, /84 pass/, '默认门现值未同步')
  assert.match(doc, /87 pass/, '--all 现值未同步')
  assert.match(doc, /B 级/, '书梦 lint 与插件仓文体门 A 级的口径未澄清')
  assert.match(doc, /已转绿/, 'dist-check-hardening 关闭状态未登记')
  assert.match(doc, /仍待人工|待人工/, 'v1-acceptance 不得被写成已解决')
  assert.match(doc, /路由门 ✗|路由门.*失败 1 项|新增登记/, '路由门新漂移须登记')
})
