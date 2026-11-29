#!/usr/bin/env node
/**
 * 交接文档复算账本 · 一次复算「书梦 + 插件仓」全部状态
 * ============================================================
 * 为什么要有它：仓库同级目录的「交接-20261129-技能治理与书梦0.3.1.md」是**一次性快照**，
 * 里面的 pass 数、lint 评级、路由门结论、工作树状态在并行会话推进后会漂。
 * 手写数字第二遍就会过期。本脚本把每个数字变成可复跑的命令结果，
 * 文档只引用它，不再手抄。
 *
 * 纪律（沿用交接文档 §三.3）：跨仓路径找不到时显形 `skipped`，**不算通过**。
 * 账本模式主动省略耗时项记 `omitted`，不参与 ok 判定；`--full` 时该项必须真跑。
 * 已在交接文档登记、待用户裁定的项记 `known`（显形但非回归）；**只有与登记形态
 * 完全一致**才允许 known，失败面一扩大或换用例立即升级为 `fail`。
 *
 * 用法：
 *   node tools/verify-handoff.mjs              # 账本模式：输出 JSON，exit 0（如实反映）
 *   node tools/verify-handoff.mjs --full       # 再加 npm test / release:check --all / dist-check-hardening
 *   node tools/verify-handoff.mjs --gate       # 门禁模式：有 fail / skipped 即 exit 1
 *   node tools/verify-handoff.mjs --no-write   # 不覆写 dist/HANDOFF-FACTS.json（负控 / 探测用）
 *   SHUMENG_PLUGIN_DIR=<dir> ...              # 覆盖插件仓位置（负控测试用）
 *
 * 零第三方依赖；只用 Node 内置模块；不含任何本机绝对路径。
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..')
const ARGS = new Set(process.argv.slice(2))
const FULL = ARGS.has('--full')
const GATE = ARGS.has('--gate')
const NO_WRITE = ARGS.has('--no-write')
/** 相对推导，不硬编码盘符；换机器或改目录仍可跑 */
const PLUGIN = process.env.SHUMENG_PLUGIN_DIR || path.resolve(REPO, '..', 'aigc-plugin')
const HANDOFF = path.resolve(REPO, '..', '交接-20261129-技能治理与书梦0.3.1.md')

const items = []
const add = (group, name, status, detail = '') => items.push({ group, name, status, detail: String(detail).slice(0, 400) })
const run = (cwd, args, timeout = 120000) => spawnSync(args[0], args.slice(1), { cwd, encoding: 'utf8', timeout })
const node = (cwd, args, timeout) => run(cwd, [process.execPath, ...args], timeout)
const jsonOut = (r) => { try { return JSON.parse(r.stdout) } catch { return null } }
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')

/** 插件仓整组：目录不存在 → 每项 skipped（不算通过） */
function pluginMissing(group, names) {
  for (const n of names) add(group, n, 'skipped', `插件仓不存在或未配置：${path.basename(PLUGIN)}`)
}

/* ── A. 书梦：版本六处 ── */
const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'))
const VERSION = pkg.version
const scalar = (t, k) => {
  const m = t.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : null
}
const skillText = fs.readFileSync(path.join(REPO, 'SKILL.md'), 'utf8')
const manifestText = fs.readFileSync(path.join(REPO, 'manifest.yaml'), 'utf8')
const enText = fs.readFileSync(path.join(REPO, 'SKILL.en.md'), 'utf8')
const coreText = fs.readFileSync(path.join(REPO, 'core/index.mjs'), 'utf8')
const buildManifest = (() => { try { return JSON.parse(fs.readFileSync(path.join(REPO, 'dist/BUILD-MANIFEST.json'), 'utf8')) } catch { return null } })()
const versionMap = {
  'package.json': VERSION,
  'SKILL.md': scalar(skillText, 'version'),
  'manifest.yaml': scalar(manifestText, 'version'),
  'SKILL.en.md': scalar(enText, 'version'),
  'CORE_VERSION': (coreText.match(/CORE_VERSION\s*=\s*'([^']+)'/) || [])[1] || null,
  'BUILD-MANIFEST.json': buildManifest && buildManifest.version,
}
for (const [k, v] of Object.entries(versionMap)) add('shumeng', `版本一致 · ${k}`, v === VERSION ? 'pass' : 'fail', `${v} → 期望 ${VERSION}`)

/* ── B. 书梦：CLI / 门禁 / 产物 ── */
const doctor = node(REPO, ['bin/shumeng.mjs', 'doctor'])
const dj = jsonOut(doctor)
add('shumeng', 'doctor', doctor.status === 0 && dj && dj.ok === true ? 'pass' : 'fail',
  dj ? `ok=${dj.ok} version=${dj.version} core=${dj.coreVersion}` : (doctor.stderr || doctor.stdout || '').slice(0, 160))

const lint = node(REPO, ['bin/shumeng.mjs', 'lint'])
const lj = jsonOut(lint)
add('shumeng', 'lint（书梦自身文体门）', lint.status === 0 && lj && lj.counts && lj.counts.fail === 0 ? 'pass' : 'fail',
  lj ? `grade=${lj.grade} ${JSON.stringify(lj.counts)}` : (lint.stderr || lint.stdout || '').slice(0, 160))

const validate = node(REPO, ['tools/validate-store-package.mjs'])
const vj = jsonOut(validate)
add('shumeng', 'validate-store-package（默认门）', validate.status === 0 && vj && vj.counts.fail === 0 ? 'pass' : 'fail',
  vj ? `${vj.counts.pass} pass / ${vj.counts.warn} warn / ${vj.counts.fail} fail` : (validate.stderr || validate.stdout || '').slice(0, 160))

const enCheck = node(REPO, ['tools/en-mirror-check.mjs'])
const ej = jsonOut(enCheck)
add('shumeng', '英文镜像门', enCheck.status === 0 && ej && ej.ok === true ? 'pass' : 'fail',
  ej ? `${ej.pass} pass / ${ej.fail} fail` : (enCheck.stderr || enCheck.stdout || '').slice(0, 160))

const buildCheck = node(REPO, ['tools/build-store-package.mjs', '--check'])
add('shumeng', 'dist 与源仓无漂移', buildCheck.status === 0 ? 'pass' : 'fail', (buildCheck.stdout || buildCheck.stderr || '').trim().slice(0, 200))

const zipPath = path.join(REPO, 'dist', `shumeng-${VERSION}.zip`)
if (fs.existsSync(zipPath)) {
  const buf = fs.readFileSync(zipPath)
  const hash = sha(zipPath)
  const manifestMatches = !buildManifest || (buildManifest.zip && buildManifest.zip.sha256 === hash && buildManifest.zip.bytes === buf.length)
  add('shumeng', 'zip 哈希与 BUILD-MANIFEST 一致', manifestMatches ? 'pass' : 'fail',
    `${buf.length} B / sha256 ${hash.slice(0, 12)}…`)
} else add('shumeng', 'zip 存在', 'fail', zipPath)

/* ── C. --full 才跑的耗时项 ── */
if (FULL) {
  const testFiles = fs.readdirSync(path.join(REPO, 'test')).filter((f) => f.endsWith('.test.mjs')).sort().map((f) => `test/${f}`)
  const t = node(REPO, ['--test', ...testFiles])
  const passM = [...(t.stdout || '').matchAll(/^# pass (\d+)$/gm)].at(-1)
  const failM = [...(t.stdout || '').matchAll(/^# fail (\d+)$/gm)].at(-1)
  add('shumeng', 'npm test 等价全量单测', t.status === 0 && failM && failM[1] === '0' ? 'pass' : 'fail', `${passM && passM[1]} pass / ${failM && failM[1]} fail`)

  const all = node(REPO, ['tools/validate-store-package.mjs', '--all'])
  const aj = jsonOut(all)
  add('shumeng', 'release:check --all', all.status === 0 && aj && aj.counts.fail === 0 ? 'pass' : 'fail',
    aj ? `${aj.counts.pass} pass / ${aj.counts.warn} warn / ${aj.counts.fail} fail` : (all.stderr || '').slice(0, 160))
}

/* ── D. 插件仓：三道门 + dist-check ── */
const PLUGIN_ITEMS = ['文体门 context_audit', '路由门 audit-skill-routes', '防漂移门 sync-shumeng-source', 'dist-check-hardening']
if (!fs.existsSync(PLUGIN)) {
  pluginMissing('aigc-plugin', PLUGIN_ITEMS)
} else {
  const audit = run(PLUGIN, ['python', 'tools/context_audit.py', 'skills', '--all'])
  const aout = (audit.stdout || '') + (audit.stderr || '')
  const gradeM = aout.match(/A (\d+) \/ B (\d+) \/ C (\d+)/)
  const charsM = aout.match(/正文合计 (\d+) 字/)
  const auditOk = audit.status === 0 && gradeM && gradeM[1] === '15' && gradeM[2] === '0' && gradeM[3] === '0'
  add('aigc-plugin', PLUGIN_ITEMS[0], auditOk ? 'pass' : 'fail',
    gradeM ? `A${gradeM[1]}/B${gradeM[2]}/C${gradeM[3]} · ${charsM ? charsM[1] + ' 字' : '字数未取到'}` : aout.slice(0, 160))

  // 路由门：交接文档 §五 P3 已登记 1 项失败（huijuan 用例 cov=0.06），待用户拍板。
  // 只有「恰好这 1 项、且就是该用例」才算 known；失败面扩大/换用例 → fail（防把新回归洗成已知项）。
  const routes = node(PLUGIN, ['tools/audit-skill-routes.mjs'])
  const rout = (routes.stdout || '') + (routes.stderr || '')
  const routeFailM = rout.match(/失败 (\d+) 项/)
  const registeredShape = routeFailM && routeFailM[1] === '1' && /huijuan/.test(rout) && /cov=0\.06/.test(rout)
  let routeStatus, routeDetail
  if (!routeFailM && routes.status === 0) { routeStatus = 'pass'; routeDetail = '路由门通过' }
  else if (registeredShape) { routeStatus = 'known'; routeDetail = '1 项失败（huijuan 用例 cov=0.06）· 交接文档 §五 P3 已登记待拍板，禁止下调阈值' }
  else { routeStatus = 'fail'; routeDetail = `失败面与登记形态不符：${(rout.match(/失败 \d+ 项[^\n]*/) || ['未知'])[0].slice(0, 180)}` }
  add('aigc-plugin', PLUGIN_ITEMS[1], routeStatus, routeDetail)

  const sync = node(PLUGIN, ['tools/sync-shumeng-source.mjs', '--check'])
  const sj = jsonOut(sync)
  add('aigc-plugin', PLUGIN_ITEMS[2], sync.status === 0 && sj && sj['一致'] === true ? 'pass' : 'fail',
    sj ? `一致=${sj['一致']}` : (sync.stdout || sync.stderr || '').slice(0, 160))

  if (FULL) {
    const dh = node(PLUGIN, ['--test', 'test/dist-check-hardening.test.mjs'])
    const failM = [...(dh.stdout || '').matchAll(/^# fail (\d+)$/gm)].at(-1)
    add('aigc-plugin', PLUGIN_ITEMS[3], dh.status === 0 && failM && failM[1] === '0' ? 'pass' : 'fail',
      failM ? `fail=${failM[1]}` : (dh.stderr || '').slice(0, 160))
  } else add('aigc-plugin', PLUGIN_ITEMS[3], 'omitted', '账本模式主动省略（--full 才跑，约 19 秒）；不参与 ok 判定')
}

/* ── E. 交接文档自身：必须引用本账本，且不得写死 pass 数为唯一真源 ── */
if (fs.existsSync(HANDOFF)) {
  const doc = fs.readFileSync(HANDOFF, 'utf8')
  add('handoff', '交接文档引用复算账本', /verify-handoff\.mjs/.test(doc) && /## 九/.test(doc) ? 'pass' : 'fail',
    '文档须含 §九 并指向本脚本，否则数字又会变成手写快照')
  add('handoff', '交接文档标注复算时间', /14:40|复算现值|接管复算/.test(doc) ? 'pass' : 'fail', '状态须带复算时点')
} else {
  add('handoff', '交接文档存在', 'skipped', `未找到交接文档（${path.basename(HANDOFF)}）；跨机器允许缺失，但不算通过`)
}

/* ── 汇总 ── */
const counts = { pass: 0, fail: 0, skipped: 0, known: 0, omitted: 0 }
for (const it of items) counts[it.status] = (counts[it.status] || 0) + 1
const report = {
  generatedAt: new Date().toISOString(),
  mode: FULL ? 'full' : 'book',
  version: VERSION,
  repos: { shumeng: path.basename(REPO), 'aigc-plugin': path.basename(PLUGIN) },
  // skipped = 该跑没跑（环境缺失）必须拉红；omitted / known = 显形但不算回归缺陷
  ok: counts.fail === 0 && counts.skipped === 0,
  counts,
  knownIssues: items.filter((i) => i.status === 'known' || i.status === 'fail').map((i) => ({ status: i.status, group: i.group, name: i.name, detail: i.detail })),
  items,
  facts: {
    doctorOk: dj && dj.ok === true,
    lintGrade: lj && lj.grade,
    lintFail: lj && lj.counts && lj.counts.fail,
    lintNegPer1k: lj && lj.negatives && lj.negatives.per1k,
    validatePass: vj && vj.counts.pass,
    releaseAllPass: null,
    englishMirrorPass: ej && ej.pass,
    // 仓内残留的测试夹具目录：显形但不自动删除（清理需用户确认）
    residualTmpDirs: fs.readdirSync(REPO, { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^\.tmp-lint-/.test(e.name)).length,
    zip: fs.existsSync(zipPath) ? { bytes: fs.statSync(zipPath).size, sha256: sha(zipPath) } : null,
  },
}
if (FULL) {
  const aj = items.find((i) => i.name === 'release:check --all')
  report.facts.releaseAllPass = aj ? Number((aj.detail.match(/^(\d+) pass/) || [])[1]) : null
}
/* 把 facts 落成机器可读账本：交接文档只引用字段名与文件名，不再手抄数字。
   不改写仓外文档（越权且易覆盖人工内容），只写本仓 dist/ 下的确定性产物。
   --no-write 用于负控 / 探测：否则「模拟插件仓缺失」的假状态会覆写正式账本。 */
if (!NO_WRITE) {
  fs.mkdirSync(path.join(REPO, 'dist'), { recursive: true })
  fs.writeFileSync(path.join(REPO, 'dist/HANDOFF-FACTS.json'),
    JSON.stringify({ generatedAt: report.generatedAt, version: VERSION, mode: report.mode, counts, facts: report.facts }, null, 2) + '\n', 'utf8')
}
process.stderr.write(`复算完成：${counts.pass} pass / ${counts.fail} fail / ${counts.skipped} skipped（模式 ${report.mode}）\n`)
console.log(JSON.stringify(report, null, 2))
if (GATE && !report.ok) process.exit(1)
