#!/usr/bin/env node
/**
 * 第三方来源体检（可公开分发口径）
 * ============================================================
 * 用途：判断"这个包能不能公开卖/发"，而不是"能不能在本机跑"。
 *
 * 规则（三条，全部可失败）：
 *   ① `vendor/<name>/` 下每个第三方目录，必须有 LICENSE*（或 ATTRIBUTION.md 里写明许可与上游）；
 *   ② `data/style-corpus/*.md` 只允许公有领域样本随包（与 package.json.files 对齐）；
 *   ③ 任何 `.py` 都不在 files 里（零 Python 依赖）。
 *
 * `--public` 时未知许可即失败；不加参数只警告（内部使用可接受"未知"）。
 * 退出码：0 通过 / 2 阻断（与插件侧 dist-license-audit 同口径）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const PUBLIC_MODE = process.argv.includes('--public')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const files = Array.isArray(pkg.files) ? pkg.files : []

const walk = (dir, out = []) => {
  let es = []
  try {
    es = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of es) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/')
const findings = []
const add = (level, rule, detail) => findings.push({ level, rule, detail })

/* ① vendor 下每个第三方目录的许可可查性 */
const vendorRoot = path.join(ROOT, 'vendor')
if (fs.existsSync(vendorRoot)) {
  for (const e of fs.readdirSync(vendorRoot, { withFileTypes: true })) {
    if (!e.isDirectory()) continue
    const dir = path.join(vendorRoot, e.name)
    const licence = walk(dir).find((f) => /(^|\/)(LICENSE|LICENCE|COPYING)([.-][^/]*)?$/i.test(f.replace(/\\/g, '/')))
    const attr = path.join(dir, 'ATTRIBUTION.md')
    if (licence) add('info', 'vendor-license', `${rel(dir)} 带许可文件：${rel(licence)}`)
    else if (fs.existsSync(attr) && /MIT|Apache|BSD|ISC/i.test(fs.readFileSync(attr, 'utf8'))) {
      add('warn', 'vendor-license', `${rel(dir)} 无独立 LICENSE，但 ATTRIBUTION 写明了许可（可接受，建议补 LICENSE 原文）`)
    } else {
      add(PUBLIC_MODE ? 'fail' : 'warn', 'vendor-license', `${rel(dir)} 许可未知且无 ATTRIBUTION：公开分发前必须清账`)
    }
  }
}

/* ② 语料只许公有领域随包 */
const corpusDir = path.join(ROOT, 'data', 'style-corpus')
if (fs.existsSync(corpusDir)) {
  const samples = fs.readdirSync(corpusDir).filter((f) => f.endsWith('.md'))
  const globToRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$')
  const shipped = (p) => files.some((g) => globToRe(g).test(p))
  const leaked = samples.filter((f) => !/^(04|05|06|07)-/.test(f) && shipped(`data/style-corpus/${f}`))
  if (leaked.length) add('fail', 'corpus', `非公有领域样本被 files 覆盖：${leaked.slice(0, 5).join(', ')}`)
  else add('info', 'corpus', `语料 ${samples.length} 篇在仓，随包仅公有领域样本 ✓`)
}

/* ③ 零 Python 依赖 */
const pyShipped = files.filter((f) => /\.py$/.test(f))
if (pyShipped.length) add('fail', 'python', `files 里出现 .py：${pyShipped.join(', ')}`)
else add('info', 'python', 'files 不收 .py ✓')

const fails = findings.filter((f) => f.level === 'fail')
const warns = findings.filter((f) => f.level === 'warn')
for (const f of findings) console.log(`  [${f.level}] ${f.rule}: ${f.detail}`)
console.log(`\n第三方体检：${fails.length} 阻断 / ${warns.length} 警告 / ${findings.length - fails.length - warns.length} 说明`)
console.log(fails.length ? `✗ ${PUBLIC_MODE ? '公开分发被阻断' : '有阻断项'}` : `✓ 可分发（${PUBLIC_MODE ? '公开' : '内部'}口径）`)
process.exit(fails.length ? 2 : 0)
