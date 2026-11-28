#!/usr/bin/env node
/**
 * 三仓同步 · 开源仓 → 产品仓（技能形态）
 * ============================================================
 * 为什么要它：商品页卖的"技能形态"和开源仓的"完整工程"不是同一份东西。
 * 最怕的是**两边慢慢漂**——产品仓里多一个没人知道的旧模块，或者少一个判据。
 * 所以这里只做一件事：按白名单抽子集 → 拷进产品仓 → 生成哈希清单 → `--check` 可复算。
 *
 * 形态白名单（用户 2026-11-29 定义）：SKILL.md + 模块 + 数据 + 知识；
 *   **不含** bin/tools/test（不给工程能力）、不含位图、不含第三方原文（vendor）。
 *
 * 用法：
 *   node tools/sync-product.mjs                  # 同步到 ../../shumeng-product
 *   node tools/sync-product.mjs --out <dir>      # 指定产品仓
 *   node tools/sync-product.mjs --check          # 只校验（哈希不一致 exit 1）
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..')
const argv = process.argv.slice(2)
const argOf = (k, d = '') => {
  const i = argv.indexOf(k)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}
const CHECK = argv.includes('--check')
const OUT = path.resolve(argOf('--out', path.join(REPO, '..', 'shumeng-product')))

/** 形态白名单：目录 / 文件级 */
const SHAPE = {
  files: ['SKILL.md', 'manifest.yaml', 'LICENSE', 'README.md'],
  dirs: ['modules', 'knowledge', 'chains', 'agents', 'contracts', 'data', 'references'],
}
/** 这些即使在 data/ 里也不进形态包（位图/大样本） */
const EXCLUDE_RE = /(\/|^)(\.tmp|anchors|bitmaps|img|images)(\/|$)|\.(png|jpe?g|webp|gif|mp4|psd|zip)$/i

const walk = (dir, out = []) => {
  let es = []
  try {
    es = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of es.sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}
const rel = (p) => path.relative(REPO, p).replace(/\\/g, '/')
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

/** 抽取形态文件清单（确定性：按路径排序） */
export function shapeFiles(repo = REPO) {
  const out = []
  for (const f of SHAPE.files) {
    const p = path.join(repo, f)
    if (fs.existsSync(p)) out.push(rel(p))
  }
  for (const d of SHAPE.dirs) {
    const dir = path.join(repo, d)
    if (!fs.existsSync(dir)) continue
    for (const p of walk(dir)) {
      const r = rel(p)
      if (!EXCLUDE_RE.test(r)) out.push(r)
    }
  }
  return [...new Set(out)].sort()
}

/** 计算 { files: [{path, sha256, bytes}], aggregate } */
export function manifestOf(repo, files = shapeFiles(repo)) {
  const entries = files.map((r) => {
    const buf = fs.readFileSync(path.join(repo, r))
    return { path: r, sha256: sha(buf), bytes: buf.length }
  })
  const aggregate = sha(Buffer.from(entries.map((e) => `${e.path}\u0000${e.sha256}\n`).join(''), 'utf8'))
  return { schema: 'shumeng/shape-manifest@1', generatedFrom: '开源仓技能形态白名单', fileCount: entries.length, aggregate, files: entries }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const files = shapeFiles()
  const manifest = manifestOf(REPO, files)

  if (CHECK) {
    const stored = path.join(OUT, 'SHAPE-MANIFEST.json')
    if (!fs.existsSync(stored)) {
      console.error(`✗ 产品仓没有 SHAPE-MANIFEST.json：${stored}`)
      process.exit(1)
    }
    const prev = JSON.parse(fs.readFileSync(stored, 'utf8'))
    /* 产品仓里除了形态文件，还允许有「物料」（商品页文案等）与清单本身——它们不属于形态，
     * 所以校准时必须排除，否则一加文案就红（那是假红）。 */
    const EXTRAS = new Set(['SHAPE-MANIFEST.json', 'listing.md', 'sources.md', 'license-commercial.md', 'upgrade.md', '.git'])
    const actualFiles = walk(OUT)
      .map((p) => path.relative(OUT, p).replace(/\\/g, '/'))
      .filter((r) => !EXTRAS.has(r.split('/')[0]) && !/^\.git\//.test(r))
      .sort()
    const actual = manifestOf(OUT, actualFiles)
    const sameFiles = prev.fileCount === actual.fileCount
    const sameAgg = prev.aggregate === actual.aggregate
    if (sameFiles && sameAgg) {
      console.log(`✓ 产品仓与开源仓形态一致：${prev.fileCount} 文件 / aggregate ${prev.aggregate.slice(0, 12)}…（另有物料与清单，不计入形态）`)
      process.exit(0)
    }
    console.error(`✗ 形态不一致：清单 ${prev.fileCount} 文件 vs 实际 ${actual.fileCount}；aggregate ${prev.aggregate.slice(0, 12)}… vs ${actual.aggregate.slice(0, 12)}…`)
    process.exit(1)
  }

  /* 同步：清空产品仓（保留 .git 与 4 份物料），再按清单复制 */
  fs.mkdirSync(OUT, { recursive: true })
  const KEEP = new Set(['.git', 'SHAPE-MANIFEST.json', 'listing.md', 'sources.md', 'license-commercial.md', 'upgrade.md'])
  for (const e of fs.readdirSync(OUT, { withFileTypes: true })) {
    if (KEEP.has(e.name)) continue
    fs.rmSync(path.join(OUT, e.name), { recursive: true, force: true })
  }
  let bytes = 0
  for (const r of files) {
    const to = path.join(OUT, r)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(path.join(REPO, r), to)
    bytes += fs.statSync(to).size
  }
  fs.writeFileSync(path.join(OUT, 'SHAPE-MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  console.log(`✓ 已同步 ${files.length} 文件 / ${(bytes / 1024).toFixed(0)} KB → ${OUT}`)
  console.log(`  aggregate ${manifest.aggregate}`)
}
