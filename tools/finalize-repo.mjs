#!/usr/bin/env node
/**
 * 出仓后收尾：把 package.json 的仓库坐标改成**独立仓**（而不是 monorepo 子目录）。
 * ============================================================
 * 为什么需要它：本仓是从插件仓 `npm pack` 出来的，源 `package.json` 里的 `repository`
 * 指向 monorepo 的 `skills/shumeng` 子目录。独立仓要用自己的坐标，否则 issue/首页都会跳错。
 * 每次重新出仓后跑一次即可（幂等）。
 *
 * 用法：node tools/finalize-repo.mjs [--url https://github.com/<owner>/<repo>]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const i = process.argv.indexOf('--url')
const URL_ = (i > 0 && process.argv[i + 1]) || 'https://github.com/liuhaolong16/shumeng'
const url = URL_.replace(/\.git$/, '')

const p = path.join(ROOT, 'package.json')
const pkg = JSON.parse(fs.readFileSync(p, 'utf8'))
const want = {
  homepage: url,
  repository: { type: 'git', url: `git+${url}.git` },
  bugs: { url: `${url}/issues` },
}
const changed = []
for (const [k, v] of Object.entries(want)) {
  const same = JSON.stringify(pkg[k]) === JSON.stringify(v)
  if (!same) {
    pkg[k] = v
    changed.push(k)
  }
}
fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + '\n', 'utf8')

/* .gitignore：出仓仓只排本地产物，不排任何源代码 */
const gi = path.join(ROOT, '.gitignore')
if (!fs.existsSync(gi)) {
  fs.writeFileSync(gi, ['node_modules/', '.index/', '*.tgz', '.tmp-*', '.DS_Store', 'Thumbs.db', ''].join('\n'), 'utf8')
  changed.push('.gitignore')
}

console.log(
  changed.length
    ? `✓ 已改：${changed.join(' / ')}（repository → ${url}）`
    : `✓ 已是独立仓坐标（${url}），无需改动`,
)
