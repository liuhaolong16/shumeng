#!/usr/bin/env node
/**
 * 全包引用闭包门（书梦 · 移植自绘卷 1.1.8 的 check_package_refs.py）
 * ============================================================
 * 为什么要有它：`sample-bundle-check.mjs` 只校验「样例清单 + 索引标题」，
 * 而平台判「内置文件缺失」看的是**包内文档引用链**是否都有实体。
 * 书梦 0.3.1 与绘卷 1.1.7 都栽在这里；样例齐全 ≠ 引用闭包齐全。
 *
 * 扫描范围（刻意收窄，防假红）：只扫平台会递归加载的入口链
 *   SKILL.md → references/INDEX.md（若有）→ modules/**\/*.md → 它们引用的 .md（递归 2 层）
 * 不扫 CHANGELOG.md / PUBLISHING.md / docs/store/：这些是给人读的，含大量合法外部引用。
 *
 * 判定：
 *   ① 反引号里形如 `dir/x.md` 的路径，首段属 KNOWN_DIRS；
 *   ② 包内必须存在（精确路径，或相对引用者目录）；
 *   ③ 同一行写了「开源仓 / 不在本包 / 源仓」等标注 → 豁免（与店包形态同一豁免词）。
 *
 * 用法：
 *   node tools/check-doc-refs-closure.mjs                 # 查 dist/store/shumeng
 *   node tools/check-doc-refs-closure.mjs --pkg dist/store/shumeng-free
 *   node tools/check-doc-refs-closure.mjs --json
 *   node tools/check-doc-refs-closure.mjs --selftest      # 自造坏包，必须 exit 1
 *
 * 退出码：0 = 闭包完整或显形 skip；1 = 有悬空引用；2 = 用法错。
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const KNOWN_DIRS = new Set([
  'references', 'scripts', 'templates', 'core', 'data', 'bin', 'adapters',
  'modules', 'chains', 'knowledge', 'agents', 'contracts', 'examples', 'vendor',
])
export const REF_EXEMPT = /开源仓|不在本包|不在包内|不在上架包|源仓|不随包|不在本上架包/
const REF_RE = /`([A-Za-z0-9_./\u4e00-\u9fa5-]+\.(?:md|mjs|json|yaml|yml|txt))`/g
const ROOT_ENTRIES = ['SKILL.md', 'references/INDEX.md']
const CHAIN_DIRS = ['modules', 'references', 'knowledge']

const walk = (base, rel = '', out = []) => {
  if (!fs.existsSync(path.join(base, rel))) return out
  for (const e of fs.readdirSync(path.join(base, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) walk(base, r, out); else out.push(r)
  }
  return out
}

/** 闭包检查：返回 { ok, checked, dangling, files } —— 纯函数，可测可复用 */
export function checkClosure(pkgDir, { maxDepth = 2 } = {}) {
  const all = new Set(walk(pkgDir))
  const queue = []
  for (const e of ROOT_ENTRIES) if (all.has(e)) queue.push({ rel: e, depth: 0 })
  for (const rel of all) {
    if (CHAIN_DIRS.some((d) => rel.startsWith(d + '/')) && rel.endsWith('.md')) queue.push({ rel, depth: 1 })
  }
  const seen = new Set()
  const dangling = []
  let checked = 0
  while (queue.length) {
    const { rel, depth } = queue.shift()
    if (seen.has(rel) || !all.has(rel)) continue
    seen.add(rel)
    const docDir = path.posix.dirname(rel)
    for (const [i, line] of fs.readFileSync(path.join(pkgDir, rel), 'utf8').split(/\r?\n/).entries()) {
      for (const m of line.matchAll(REF_RE)) {
        const cleaned = m[1].replace(/^skills\/[^/]+\//, '').replace(/^\.\//, '')
        if (!KNOWN_DIRS.has(cleaned.split('/')[0])) continue
        checked++
        if (all.has(cleaned)) {
          if (depth < maxDepth && cleaned.endsWith('.md')) queue.push({ rel: cleaned, depth: depth + 1 })
          continue
        }
        if (docDir !== '.' && all.has(path.posix.join(docDir, cleaned))) continue
        if (REF_EXEMPT.test(line)) continue
        dangling.push(`${rel}:${i + 1} → ${cleaned}`)
      }
    }
  }
  return { ok: dangling.length === 0, checked, dangling, files: seen.size }
}

function selftest() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shumeng-closure-'))
  const write = (rel, text) => { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text, 'utf8') }
  try {
    write('SKILL.md', '# x\n见 `references/a.md`\n')
    write('references/a.md', '# a\n')
    const good = checkClosure(dir)
    if (!good.ok) { console.error(`✗ 正控失败：${good.dangling.join(' | ')}`); return 1 }
    write('SKILL.md', '# x\n见 `references/missing.md`\n')
    const bad = checkClosure(dir)
    if (bad.ok) { console.error('✗ 负控失败：删掉实体后门仍是绿的（门是死的）'); return 1 }
    write('SKILL.md', '# x\n见 `references/missing.md`（开源仓，不在本包）\n')
    if (!checkClosure(dir).ok) { console.error('✗ 豁免失败：标注「不在本包」后仍判红'); return 1 }
    console.log('✓ 闭包门自检通过：正控绿 / 删实体必红 / 标注豁免')
    return 0
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const argv = process.argv.slice(2)
  if (argv.includes('--selftest')) process.exit(selftest())
  const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d }
  const pkgRel = arg('--pkg', 'dist/store/shumeng')
  const pkgDir = path.resolve(ROOT, pkgRel)
  if (!fs.existsSync(pkgDir)) {
    console.log(`· 包目录不存在，显形 skip：${pkgRel}（先 npm run build:store）`)
    process.exit(0)
  }
  const r = checkClosure(pkgDir)
  if (argv.includes('--json')) console.log(JSON.stringify({ pkg: pkgRel, ...r }, null, 2))
  else {
    console.log(`\n全包引用闭包：${pkgRel}`)
    console.log('─'.repeat(64))
    console.log(r.ok
      ? `✓ 闭包完整：${r.files} 份入口链文档 / ${r.checked} 条路径引用全部可达`
      : `✗ 悬空 ${r.dangling.length} 处（${r.files} 份文档 / ${r.checked} 条引用）：\n  ` + r.dangling.slice(0, 20).join('\n  '))
    console.log('─'.repeat(64))
  }
  process.exit(r.ok ? 0 : 1)
}
