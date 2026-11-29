#!/usr/bin/env node
/**
 * 开放平台上架包 · 字段级校验器（FAIL 即 exit 1，可直接进 CI）
 * ============================================================
 * 校验的是"能不能被平台解析、能不能被买家真的用起来"，不是"代码写得好不好"。
 * 检查分三级：pass / warn / fail；任何 fail 阻断发版，warn 只提示。
 *
 * 用法：
 *   node tools/validate-store-package.mjs           # 校验包 + zip + CLI 冒烟
 *   node tools/validate-store-package.mjs --all     # 再加源仓 npm test / lint / 构建一致性
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { checkEnMirror } from './en-mirror-check.mjs'
import { scanClaims, scanRepoClaims } from './claim-scan.mjs'
import { checkSampleBundle, SAMPLE_FILES } from './sample-bundle-check.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..')
const DIST = path.join(REPO, 'dist')
const PKG_DIR = path.join(DIST, 'store', 'shumeng')
const ALL = process.argv.includes('--all')
const SRC_PKG = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'))
const VERSION = SRC_PKG.version
const ZIP_PATH = path.join(DIST, `shumeng-${VERSION}.zip`)

const checks = []
const check = (name, pass, detail = '', level = 'fail') => checks.push({ name, pass: Boolean(pass), level, detail: String(detail) })
const warn = (name, pass, detail = '') => check(name, pass, detail, 'warn')
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

/** 极简 YAML 标量读取（只取 key: value 与带引号的值，够校验元数据用） */
function yamlScalar(text, key) {
  const m = text.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))
  if (!m) return null
  let v = m[1].trim()
  if (v.length >= 2 && ((v[0] === '"' && v.at(-1) === '"') || (v[0] === "'" && v.at(-1) === "'"))) v = v.slice(1, -1)
  return v
}
function frontmatter(text) {
  const parts = text.split('---')
  return parts.length >= 3 ? parts[1] : ''
}
function walk(dir, base = '') {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? walk(p, `${base}${e.name}/`) : [`${base}${e.name}`]
  })
}
function zipNames(buf) {
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('找不到 ZIP EOCD')
  const n = buf.readUInt16LE(eocd + 10)
  let off = buf.readUInt32LE(eocd + 16)
  const names = []
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error(`ZIP 中央目录损坏 @${off}`)
    const nameLen = buf.readUInt16LE(off + 28)
    const extraLen = buf.readUInt16LE(off + 30)
    const commentLen = buf.readUInt16LE(off + 32)
    names.push(buf.subarray(off + 46, off + 46 + nameLen).toString('utf8'))
    off += 46 + nameLen + extraLen + commentLen
  }
  return names
}
function run(cwd, args) {
  return spawnSync(process.execPath, args, { cwd, encoding: 'utf8', timeout: 60000 })
}

/* ── 0. 产物存在 ── */
const hasDir = fs.existsSync(PKG_DIR)
check('产物：上架包目录存在', hasDir, PKG_DIR)
check('产物：zip 存在', fs.existsSync(ZIP_PATH), ZIP_PATH)
check('产物：BUILD-MANIFEST.json 存在', fs.existsSync(path.join(DIST, 'BUILD-MANIFEST.json')))
if (!hasDir) {
  console.log(JSON.stringify({ ok: false, counts: { pass: 0, warn: 0, fail: checks.filter((c) => !c.pass && c.level === 'fail').length }, checks }, null, 2))
  process.exit(1)
}

const files = walk(PKG_DIR).sort()
const manifest = fs.existsSync(path.join(DIST, 'BUILD-MANIFEST.json'))
  ? JSON.parse(fs.readFileSync(path.join(DIST, 'BUILD-MANIFEST.json'), 'utf8')) : null

/* ── 1. SKILL.md frontmatter ── */
const skillPath = path.join(PKG_DIR, 'SKILL.md')
check('SKILL.md 存在', fs.existsSync(skillPath))
const skillText = fs.existsSync(skillPath) ? fs.readFileSync(skillPath, 'utf8') : ''
const fm = frontmatter(skillText)
const REQUIRED = ['name', 'display_name', 'display_name_en', 'description', 'description_zh', 'description_en', 'version', 'author']
for (const k of REQUIRED) {
  check(`frontmatter.${k} 必填非空`, Boolean(yamlScalar(fm, k)), yamlScalar(fm, k) || '')
}
const skillName = yamlScalar(fm, 'name')
check('name == 目录名', skillName === path.basename(PKG_DIR), `${skillName} vs ${path.basename(PKG_DIR)}`)
check('name 为 ASCII kebab-case', /^[a-z0-9]+(-[a-z0-9]+)*$/.test(skillName || ''), skillName || '')
check('version 语义化', /^\d+\.\d+\.\d+$/.test(yamlScalar(fm, 'version') || ''), yamlScalar(fm, 'version') || '')
check('description 含「何时不用」', /不适用|不负责|不触发|Not for/i.test(yamlScalar(fm, 'description') || ''))
check('examples_zh / examples_en 成对', /^examples_zh:/m.test(fm) && /^examples_en:/m.test(fm))
check('allowed-tools 已声明', Boolean(yamlScalar(fm, 'allowed-tools')))
warn('SKILL.md 主文件保持精简（< 400 行）', skillText.split('\n').length < 400, `${skillText.split('\n').length} 行`)

/* ── 1b. SKILL.en.md 英文镜像（npm 包面，不随上架 zip 分发） ──
   交接文档 §五 P3 登记的缺口：英文镜像的 name / version / description 靠手工同步，
   64 项默认门一处都不覆盖它。它随 npm 包交到开发者手里，漂移同样会造成误路由。
   判据实现在 tools/en-mirror-check.mjs（纯函数），由 test/en-mirror.test.mjs 做负控。 */
const enPath = path.join(REPO, 'SKILL.en.md')
check('英文镜像 SKILL.en.md 存在（npm 包面）', fs.existsSync(enPath), enPath)
const enText = fs.existsSync(enPath) ? fs.readFileSync(enPath, 'utf8') : ''
const enChecks = checkEnMirror({
  text: enText,
  version: VERSION,
  npmFiles: SRC_PKG.files || [],
  author: yamlScalar(fm, 'author') || '',
  license: yamlScalar(fm, 'license') || '',
})
for (const c of enChecks) check(`英文镜像 · ${c.name}`, c.pass, c.detail)

/* ── 2. 版本一致性（六处） ── */
const versions = {
  'SKILL.md': yamlScalar(fm, 'version'),
  '源仓 package.json': VERSION,
  '包内 package.json': (() => { try { return JSON.parse(fs.readFileSync(path.join(PKG_DIR, 'package.json'), 'utf8')).version } catch { return null } })(),
  'manifest.yaml': yamlScalar(fs.readFileSync(path.join(REPO, 'manifest.yaml'), 'utf8'), 'version'),
  'BUILD-MANIFEST.json': manifest && manifest.version,
  'core/index.mjs CORE_VERSION': (() => { const m = fs.readFileSync(path.join(REPO, 'core/index.mjs'), 'utf8').match(/CORE_VERSION\s*=\s*'([^']+)'/); return m && m[1] })(),
}
for (const [k, v] of Object.entries(versions)) check(`版本一致 · ${k}`, v === VERSION, `${v} → 期望 ${VERSION}`)

/* ── 3. manifest.yaml 是 SKILL.md 的镜像 ── */
const mfText = fs.readFileSync(path.join(REPO, 'manifest.yaml'), 'utf8')
for (const k of ['name', 'display_name', 'display_name_en', 'description', 'description_zh', 'description_en', 'version', 'author', 'license', 'allowed-tools']) {
  check(`manifest 镜像 · ${k}`, yamlScalar(mfText, k) === yamlScalar(fm, k), `manifest=${yamlScalar(mfText, k)} / skill=${yamlScalar(fm, k)}`)
}

/* ── 4. 目录结构：严格两级 ── */
const deep = files.filter((f) => f.split('/').length > 2)
check('目录深度 ≤ 2（平台硬约束）', deep.length === 0, deep.slice(0, 6).join(', '))
const topDirs = [...new Set(files.filter((f) => f.includes('/')).map((f) => f.split('/')[0]))].sort()
check('包含 references/ scripts/ templates/', ['references', 'scripts', 'templates'].every((d) => topDirs.includes(d)), topDirs.join(', '))
check('不含 vendor/ test/ tools/ .github/', !files.some((f) => /^(vendor|test|tools|\.github)\//.test(f)))
check('包内不含 .py / 位图 / zip', !files.some((f) => /\.(py|png|jpe?g|webp|gif|psd|zip|tgz)$/i.test(f)))

/* ── 5. SKILL.md 引用可达 ── */
const knownDirs = new Set(['references', 'scripts', 'templates', 'core', 'data', 'bin', 'adapters', 'modules', 'chains', 'knowledge', 'agents', 'contracts'])
const refs = [...skillText.matchAll(/`([a-z]+\/[A-Za-z0-9_.一-龥-]+\.(?:md|json|mjs|yaml|yml))`/g)].map((m) => m[1])
const checked = [...new Set(refs)].filter((r) => knownDirs.has(r.split('/')[0]))
const missing = checked.filter((r) => !fs.existsSync(path.join(PKG_DIR, r)))
check('SKILL.md 引用的包内路径全部存在', missing.length === 0, `${checked.length} 条引用 / 缺失：${missing.join(', ') || '无'}`)
check('references/INDEX.md 存在且非空', (() => { const p = path.join(PKG_DIR, 'references/INDEX.md'); return fs.existsSync(p) && fs.statSync(p).size > 200 })())

/* ── 5b. 随包根物料引用可达（上一轮门禁盲区） ──
   SKILL.md 之外的合规物料同样会到买家手里。规则：反引号里带扩展名的路径，
   若包内不存在，则同一行必须标注「开源仓 / 不在本包 / 源仓」等；
   CHANGELOG 是开发者记录，允许用文件头「路径说明」整份豁免。 */
const ROOT_DOCS = ['COMMERCIAL.md', 'PROVENANCE.md', 'NOTICE.md', 'README.md', 'SECURITY.md', 'CHANGELOG.md']
const DOC_PATH_RE = /`([A-Za-z0-9_./一-龥-]+\.(?:md|mjs|json|yaml|yml))`/g
const DOC_ANN_RE = /开源仓|不在本包|不在包内|不在上架包|源仓|不随包|不在本上架包/
const dangling = []
for (const f of ROOT_DOCS) {
  const fp = path.join(PKG_DIR, f)
  if (!fs.existsSync(fp)) continue
  const lines = fs.readFileSync(fp, 'utf8').split('\n')
  const header = lines.slice(0, 12).join('\n')
  const headerScope = /路径说明/.test(header) && /开源仓|不在/.test(header)
  lines.forEach((line, i) => {
    for (const m of line.matchAll(DOC_PATH_RE)) {
      if (fs.existsSync(path.join(PKG_DIR, m[1]))) continue
      if (DOC_ANN_RE.test(line) || headerScope) continue
      dangling.push(`${f}:${i + 1} → ${m[1]}`)
    }
  })
}
check('随包根物料：悬空路径全部显式标注开源仓', dangling.length === 0, `${ROOT_DOCS.length} 份文档 / 未标注 ${dangling.length} 处：${dangling.slice(0, 8).join(' | ') || '无'}`)

/* ── 5c. 随包样例资源门（平台 2026-11-29 23:56 判「内置文件缺失」的修复门） ── */
const sampleSet = new Set(walk(PKG_DIR))
const sampleDeliver = sampleSet.has('modules/11-deliver.md')
  ? fs.readFileSync(path.join(PKG_DIR, 'modules/11-deliver.md'), 'utf8') : ''
const sampleIndex = sampleSet.has('examples/README.md')
  ? fs.readFileSync(path.join(PKG_DIR, 'examples/README.md'), 'utf8') : ''
const sampleResult = checkSampleBundle(sampleSet, sampleDeliver, sampleIndex)
check('随包样例真实存在且 modules/11-deliver.md 引用可解析', sampleResult.ok, sampleResult.detail)
const zipEntryNames = new Set(zipNames(fs.readFileSync(ZIP_PATH)).map((n) => n.replace(/^[^/]+\//, '')))
check('zip 内含随包样例且不超过两级', SAMPLE_FILES.every((f) => zipEntryNames.has(f)),
  `${SAMPLE_FILES.filter((f) => zipEntryNames.has(f)).length}/${SAMPLE_FILES.length} 份在 zip 内`)

/* ── 5c. 商用说明的可信度：有版本、有可复跑验收、无空头承诺 ── */
const commercialText = fs.existsSync(path.join(PKG_DIR, 'COMMERCIAL.md'))
  ? fs.readFileSync(path.join(PKG_DIR, 'COMMERCIAL.md'), 'utf8') : ''
const versionRe = new RegExp(`版本 ${VERSION.replace(/\./g, '\\.')}`)
check('COMMERCIAL.md 标注版本与 ¥6 买断', versionRe.test(commercialText) && /¥6 一次性买断/.test(commercialText))
check('COMMERCIAL.md 含可复跑的验收章节', /## 验收/.test(commercialText) && /node scripts\/shumeng\.mjs doctor/.test(commercialText))

/* 5c-2. 空头承诺扫描扩到**全部随包文档**（第三次漏网就在 references/monetization.md）。
   CHANGELOG.md 是开发者记录，「删除了『官方问题响应』」属否定语境，整份豁免。
   注意 references/ 下的文档会生成 ref-* 平铺副本，两份都要扫到。 */
const claimHits = []
for (const f of files) {
  if (!/\.md$/i.test(f)) continue
  const t = fs.readFileSync(path.join(PKG_DIR, f), 'utf8')
  // CHANGELOG 是「删除了什么」的历史记录，整份豁免；判据与豁免词都在 claim-scan.mjs，测试做负控
  for (const h of scanClaims(t, { excludeHistory: f === 'CHANGELOG.md' })) {
    claimHits.push(`${f}:${h.line} → ${h.text.slice(0, 90)}`)
  }
}
check('随包全部文档无无条款支撑的承诺', claimHits.length === 0,
  `${files.filter((f) => /\.md$/i.test(f)).length - 1} 份文档 / 命中 ${claimHits.length} 处：${claimHits.slice(0, 6).join(' | ') || '无'}`)

/* 5c-3. 全仓扫描（第四次漏网：不进包的商品页 / PUBLISHING.md 才是审核员读的那份）。
   扫描集合含 CHANGELOG.md 但按历史豁免；销售物料、运行时数据必须真实进入集合，
   否则「加了一条门却扫不到目标文件」会再次变成盲区。判据与豁免词在 claim-scan.mjs，测试做负控。 */
const repoScan = scanRepoClaims(REPO)
const REPO_REQUIRED = [
  'docs/store/01-listing.md', 'docs/store/02-provenance.md', 'PUBLISHING.md',
  'README.md', 'listing.md', 'data/license-tiers.json', 'CHANGELOG.md',
]
check('全仓扫描集合覆盖不进包的销售物料与运行时数据',
  REPO_REQUIRED.every((f) => repoScan.files.includes(f)),
  `${repoScan.files.length} 份候选 / 缺失：${REPO_REQUIRED.filter((f) => !repoScan.files.includes(f)).join(', ') || '无'}`)
check('全仓（含不进包销售物料）无无条款支撑的承诺', repoScan.hits.length === 0,
  `命中 ${repoScan.hits.length} 处：${repoScan.hits.slice(0, 6).map((h) => `${h.file}:${h.line}`).join(' | ') || '无'}`)
check('全仓定价唯一口径：无旧价残留', repoScan.stale.length === 0,
  `命中 ${repoScan.stale.length} 处：${repoScan.stale.slice(0, 6).map((h) => `${h.file}:${h.line}`).join(' | ') || '无'}`)

/* ── 6. 安全与版权 ── */
const SECRET_RE = /(github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/g
const ABS_RE = /([A-Za-z]:\\(Users|home|AIGC|workbudy)|(?:^|\s)\/Users\/|(?:^|\s)\/home\/[a-z])/gm
const textFiles = files.filter((f) => /\.(md|json|mjs|yaml|yml|txt)$/i.test(f))
const leaks = []
for (const f of textFiles) {
  const t = fs.readFileSync(path.join(PKG_DIR, f), 'utf8')
  for (const m of t.matchAll(SECRET_RE)) leaks.push(`${f}: ${m[0].slice(0, 12)}…`)
  for (const m of t.matchAll(ABS_RE)) leaks.push(`${f}: 本机绝对路径 ${m[0].trim().slice(0, 24)}`)
}
check('无硬编码密钥 / 本机绝对路径', leaks.length === 0, leaks.slice(0, 6).join(' | '))
check('data/style-corpus/ 三级目录已消除', !fs.existsSync(path.join(PKG_DIR, 'data/style-corpus')))
const corpusMd = files.filter((f) => /^data\/0[4-7]-.*\.md$/.test(f))
check('公有领域样本恰好 4 篇', corpusMd.length === 4, corpusMd.join(', '))
check('data/style-corpus.json 存在（59 条仅元数据）', fs.existsSync(path.join(PKG_DIR, 'data/style-corpus.json')))
check('NOTICE.md 随包', fs.existsSync(path.join(PKG_DIR, 'NOTICE.md')))
check('LICENSE 随包', fs.existsSync(path.join(PKG_DIR, 'LICENSE')))

/* ── 7. CLI 冒烟（真的能跑） ── */
const doctor = run(PKG_DIR, ['scripts/shumeng.mjs', 'doctor'])
let doctorJson = null
try { doctorJson = JSON.parse(doctor.stdout) } catch { /* 下面统一判定 */ }
check('CLI 冒烟 · doctor exit 0', doctor.status === 0, (doctor.stderr || doctor.stdout || '').slice(0, 220))
check('CLI 冒烟 · doctor ok=true', doctorJson && doctorJson.ok === true, doctorJson ? `version=${doctorJson.version}` : 'no JSON')
check('CLI 冒烟 · doctor 版本一致', doctorJson && doctorJson.version === VERSION, doctorJson && doctorJson.version)
check('CLI 冒烟 · 公有领域语料计数 4', doctorJson && doctorJson.corpus && doctorJson.corpus.publicDomain === 4, doctorJson && JSON.stringify(doctorJson.corpus))
const selfcheck = run(PKG_DIR, ['scripts/selfcheck.mjs'])
let selfJson = null
try { selfJson = JSON.parse(selfcheck.stdout) } catch { /* noop */ }
check('包内 selfcheck 全绿', selfcheck.status === 0 && selfJson && selfJson.ok === true, (selfcheck.stdout || selfcheck.stderr || '').slice(0, 200))
const imports = run(PKG_DIR, ['-e', "import('./core/index.mjs').then(m=>{const n=['measureSkill','traceLayers','runReview','trackEntities','runShumengGates','aiIndex','loadTiers'];const miss=n.filter(k=>typeof m[k]==='undefined');if(miss.length){console.error('missing:'+miss.join(','));process.exit(1)}console.log('exports ok:'+n.length)}).catch(e=>{console.error(e.message);process.exit(1)})"])
check('core/index.mjs 全量 import 成功（metrics 平铺无遗漏）', imports.status === 0, (imports.stderr || imports.stdout || '').slice(0, 220))

/* ── 8. ZIP 结构 ── */
if (fs.existsSync(ZIP_PATH)) {
  const buf = fs.readFileSync(ZIP_PATH)
  let names = []
  let zipErr = ''
  try { names = zipNames(buf) } catch (e) { zipErr = e.message }
  check('ZIP 中央目录可解析', !zipErr, zipErr)
  check('ZIP 顶层目录为 shumeng/', names.length > 0 && names.every((n) => n.startsWith('shumeng/')), names.slice(0, 3).join(', '))
  check('ZIP 含 shumeng/SKILL.md', names.includes('shumeng/SKILL.md'))
  const zipDeep = names.filter((n) => n.replace(/^shumeng\//, '').split('/').length > 2)
  check('ZIP 内目录深度 ≤ 2', zipDeep.length === 0, zipDeep.slice(0, 5).join(', '))
  check('ZIP 条目数 == 包内文件数', names.length === files.length, `${names.length} vs ${files.length}`)
  check('ZIP 哈希与 BUILD-MANIFEST 一致', manifest && manifest.zip.sha256 === sha(buf), manifest && manifest.zip.sha256)
  warn('ZIP 体积 < 2 MiB（平台上传友好）', buf.length < 2 * 1024 * 1024, `${(buf.length / 1024).toFixed(0)} KiB`)
}

/* ── 9. --all：源仓全量门禁 ── */
if (ALL) {
  // 直接调 Node 测试运行器：跨平台，不依赖 npm / npm.cmd 是否在 PATH 里
  const testFiles = fs.readdirSync(path.join(REPO, 'test'))
    .filter((f) => f.endsWith('.test.mjs')).sort().map((f) => `test/${f}`)
  const t = spawnSync(process.execPath, ['--test', ...testFiles], { cwd: REPO, encoding: 'utf8', timeout: 120000 })
  // 取最后一处汇总行：TAP 输出里可能夹带子测试注释，第一个匹配不一定是全量结论
  const passMatches = [...(t.stdout || '').matchAll(/^# pass (\d+)$/gm)]
  const failMatches = [...(t.stdout || '').matchAll(/^# fail (\d+)$/gm)]
  const passCount = passMatches.length ? passMatches.at(-1)[1] : null
  const failCount = failMatches.length ? failMatches.at(-1)[1] : null
  check('--all · 源仓测试全绿', t.status === 0 && failCount === '0', `pass=${passCount} fail=${failCount} stderr=${(t.stderr || '').slice(0, 120)}`)
  const l = run(REPO, ['bin/shumeng.mjs', 'lint'])
  check('--all · 源仓 lint 无 C 级阻断', l.status === 0, (l.stdout || l.stderr || '').slice(0, 200))
  const b = run(REPO, ['tools/build-store-package.mjs', '--check'])
  check('--all · dist 与源仓无漂移', b.status === 0, (b.stdout || b.stderr || '').slice(0, 200))
}

/* ── 汇总 ── */
const fails = checks.filter((c) => !c.pass && c.level === 'fail')
const warns = checks.filter((c) => !c.pass && c.level === 'warn')
const passes = checks.filter((c) => c.pass)
const report = {
  ok: fails.length === 0,
  version: VERSION,
  counts: { pass: passes.length, warn: warns.length, fail: fails.length },
  checks,
}
fs.mkdirSync(DIST, { recursive: true })
fs.writeFileSync(path.join(DIST, 'VALIDATION-REPORT.json'), JSON.stringify(report, null, 2) + '\n', 'utf8')
console.log(JSON.stringify({ ok: report.ok, counts: report.counts, failed: fails.map((c) => c.name), warned: warns.map((c) => c.name) }, null, 2))
if (!report.ok) {
  console.error('\n失败明细：')
  for (const c of fails) console.error(`  ✗ ${c.name}${c.detail ? ` — ${c.detail}` : ''}`)
  process.exit(1)
}
