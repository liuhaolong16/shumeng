/**
 * 上架包资产预检（2026-12-03）
 * ==================================================================
 * 为什么有它：平台连续两次按 SKILL.md 字面驳回——
 *   ① 「六套写作法则包（styles/ 下的法则包）」缺失 → 真实缺（DIRS 里没有 styles）
 *   ② 「团队成员「写作专家」」缺失 → SKILL.md 写了角色名，包里没有对应文件
 * 两次都不是 lint 能抓的：skill-forge 只查「反引号 + 带扩展名」的路径，
 * 裸目录名（styles）与中文角色名（写作专家）都不在它的射程内。
 *
 * 所以这里按**平台读 SKILL.md 的三种口径**各查一遍：
 *   A. 反引号里的路径（含目录、文件、通配符）→ 必须在包内
 *   B. 裸目录名（不带反引号也行，只要像随包目录）→ 必须在包内且非空
 *   C. 中文角色名（团队成员）→ 必须在 `agents/` 里有对应文件（按对照表）
 *
 * 判据：任何一项缺失 → exit 1，并打印「哪一条、按哪个口径、缺什么、往哪补」。
 * 用法：node tools/preflight-store-assets.mjs [--pkg dist/store/shumeng]
 */

import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const at = (name, dflt) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt
}

const REPO = path.resolve(import.meta.dirname, '..')
const PKG = path.resolve(at('--pkg', path.join(REPO, 'dist', 'store', 'shumeng')))

/** 中文角色名 → 随包文件（平台按「团队成员」追究；这里给唯一答案） */
const ROLE_FILES = {
  写作专家: 'agents/writer.md',
  改稿: 'agents/editor.md',
  审核: 'agents/reviewer.md',
  挑刺: 'agents/critic.md',
  红队: 'agents/critic.md',
  裁决: 'agents/arbiter.md',
  立项: 'agents/planner.md',
  读者: 'agents/reader.md',
}

/** 平台会按字面找的随包目录（必须存在且非空） */
const PACKAGE_DIRS = [
  'core', 'bin', 'data', 'adapters', 'modules', 'chains', 'knowledge',
  'agents', 'contracts', 'references', 'styles',
]

/** 三态记法 / 颜色对 / 复合词里的假路径——不是资源，别误报 */
const NOT_PATHS = new Set(['explicit', 'inferred', 'missing', 'red', 'blue', 'green', 'http', 'https'])

const exists = (rel) => fs.existsSync(path.join(PKG, rel))

function listDir(rel) {
  try {
    return fs.readdirSync(path.join(PKG, rel))
  } catch {
    return []
  }
}

if (!fs.existsSync(path.join(PKG, 'SKILL.md'))) {
  console.log(JSON.stringify({ ok: false, reason: `不是包目录（没有 SKILL.md）：${PKG}` }, null, 2))
  process.exit(1)
}

const skill = fs.readFileSync(path.join(PKG, 'SKILL.md'), 'utf8')
const problems = []

/* A. 反引号里的路径 */
const ticked = new Set()
for (const m of skill.matchAll(/`([^`\n]{2,120})`/g)) {
  const tok = m[1].trim()
  if (/^https?:/i.test(tok)) continue
  if (!/^[\w./\-\u4e00-\u9fa5*]+$/.test(tok)) continue
  if (!tok.includes('/') && !/\.[a-z]{2,4}$/i.test(tok)) continue // 纯词不当路径
  ticked.add(tok)
}
for (const tok of ticked) {
  if (!tok.includes('/')) continue // 单个文件名不属于 A 口径
  if (/（不在本包|用户书目录|运行期生成|不随）/.test(skill.slice(Math.max(0, skill.indexOf(tok) + tok.length), skill.indexOf(tok) + tok.length + 20))) continue
  if (tok.includes('*')) continue // 通配符交给 B 口径查目录
  if (exists(tok)) continue
  /* 区间记法（如 `modules/03`–`06`、`modules/07` `08`）不是路径：只要同目录下有 `<NN>-*` 就认。
   * 这类写法人读得懂，平台也不会当资源追究；但**必须**证明号段真有对应文件，否则就是空承诺。 */
  const m = tok.match(/^(.*?)(\d{1,3})$/)
  if (m) {
    const dir = m[1].replace(/\/$/, '')
    const num = m[2]
    const hit = listDir(dir).some((f) => f.startsWith(`${num}-`) || f.startsWith(num))
    if (hit) continue
  }
  problems.push({ gate: 'A-反引号路径', missing: tok, fix: '把文件放进包内同名位置，或改写这句为「（不在本包）」并去掉反引号' })
}

/* B. 随包目录 */
for (const d of PACKAGE_DIRS) {
  const files = listDir(d)
  if (!files.length) problems.push({ gate: 'B-随包目录', missing: `${d}/`, fix: `把 ${d}/ 加进 build-store-package.mjs 的 DIRS，或从 SKILL.md 删掉这个目录名` })
}

/* C. 中文角色名（团队成员） */
for (const [role, file] of Object.entries(ROLE_FILES)) {
  if (!skill.includes(role)) continue
  if (!exists(file)) problems.push({ gate: 'C-团队成员', missing: `${role} → ${file}`, fix: `新建 ${file}（含「这个角色管什么 / 能判什么 / 回执」三段），或把 SKILL.md 里的「${role}」改成不带角色名的动作描述` })
}

/* D. 顺带：agents/ 里每个文件都得被 SKILL.md 或 review-contract 提到，否则白随包 */
for (const f of listDir('agents')) {
  const rel = `agents/${f}`
  const name = f.replace(/\.md$/, '')
  if (!skill.includes(rel) && !skill.includes(name)) {
    problems.push({ gate: 'D-孤儿角色文件', missing: rel, fix: `SKILL.md 里点一次 ${rel}，或者别随包` })
  }
}

/* E/F. 裸路径（不带反引号也算）：平台前两次就是这么抓的——`styles`、`写作专家`。
 * 白名单来自 SKILL.md 里**任何写了「不随包」的表格行**：那行里出现的路径视为已声明不随包。 */
const declared = new Set()
let inDeclaredSection = false
for (const line of skill.split(/\r?\n/)) {
  if (/^#{1,6}\s/.test(line)) inDeclaredSection = /不随(上架)?包/.test(line)
  if (!inDeclaredSection) continue
  for (const m of line.matchAll(/([a-z][a-z0-9_.-]*\/|[a-z0-9][\w.-]*\.(?:md|json|mjs|js|py|sh|ya?ml|zip))/g)) declared.add(m[1])
}
const bareDirs = new Set()
for (const m of skill.matchAll(/(?:^|[^\w/`.-])([a-z][a-z0-9_-]*\/)/g)) {
  const d = m[1]
  if (NOT_PATHS.has(d.replace(/\/$/, ''))) continue
  if (declared.has(d)) continue
  if (!listDir(d).length) bareDirs.add(d)
}
for (const d of bareDirs) {
  problems.push({ gate: 'E-裸目录名', missing: d, fix: `把 ${d} 加进 DIRS（若确是随包资产），或在 §11.2 表里写明「${d} 不随包」` })
}
const bareFiles = new Set()
for (const m of skill.matchAll(/(?:^|[^\w/`.-])([a-z0-9][\w.-]*\.(?:md|json|mjs|js|py|sh|ya?ml|zip))\b/g)) {
  const f = m[1]
  if (NOT_PATHS.has(f)) continue
  if (declared.has(f)) continue
  if (!exists(f)) bareFiles.add(f)
}
for (const f of bareFiles) {
  problems.push({ gate: 'F-裸文件名', missing: f, fix: `把它写进 §11.2 的「用户书目录里（不随包）」表，或换成年纪名称不再带扩展名` })
}

const report = {
  ok: problems.length === 0,
  pkg: PKG,
  checked: { tickedPaths: ticked.size, dirs: PACKAGE_DIRS.length, roles: Object.keys(ROLE_FILES).filter((r) => skill.includes(r)).length, agentFiles: listDir('agents').length },
  problems,
}
console.log(JSON.stringify(report, null, 2))
process.exit(report.ok ? 0 : 1)
