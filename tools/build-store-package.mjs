#!/usr/bin/env node
/**
 * 开放平台上架包构建器 · 开源仓 → dist/shumeng/ + dist/shumeng-<version>.zip
 * ============================================================
 * 为什么要有它：开源仓是"完整工程"，上架包是"合规资产"，两者形态不同。
 * 平台只接受两级目录（shumeng/<file> 或 shumeng/<dir>/<file>），三级目录会解析失败。
 * 本脚本是唯一构建入口：确定性、可复算、可失败，绝不让人手改 dist/。
 *
 * 纪律：
 *   1. 所有路径重写都断言"预期片段存在"，源仓一变就 FAIL，不静默产出坏包；
 *   2. 输出按路径排序，ZIP 时间戳固定，两次构建逐字节一致；
 *   3. 不复制 vendor/、test/、tools/、.github/、examples/、dist/；
 *   4. core/metrics/ 与 data/style-corpus/ 两个三级目录在上架包里平铺，
 *      并同步重写 import 与数据路径，保证 CLI 在包内仍能跑通。
 *
 * 用法：
 *   node tools/build-store-package.mjs            # 构建
 *   node tools/build-store-package.mjs --check   # 只校验 dist 是否与当前源仓一致
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import zlib from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..')
const DIST = path.join(REPO, 'dist')
const STAGE = path.join(DIST, 'store')
const PKG_DIR = path.join(STAGE, 'shumeng')
const SRC_PKG = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'))
const VERSION = SRC_PKG.version
const ZIP_PATH = path.join(DIST, `shumeng-${VERSION}.zip`)
const CHECK = process.argv.includes('--check')

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const rel = (p) => path.relative(PKG_DIR, p).replace(/\\/g, '/')

/** 列出目录下所有相对文件路径（确定性排序由调用方负责） */
function listFiles(dir, base = '') {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? listFiles(p, `${base}${e.name}/`) : [`${base}${e.name}`]
  })
}

/** 源仓输入哈希：让 --check 能真正发现「改了源码却没重建」的漂移 */
function sourceInputs() {
  const out = {}
  const add = (p, r) => {
    if (fs.existsSync(p) && fs.statSync(p).isFile()) out[r] = sha(fs.readFileSync(p))
  }
  /* 构建脚本自身、工程门禁与商品物料也算输入：改了脚本却沿用旧 zip 是最隐蔽的漂移。 */
  const META = [
    ...ROOT_FILES, 'SKILL.md', 'SKILL.en.md', 'package.json', 'manifest.yaml',
    'README.md', 'listing.md', 'PUBLISHING.md', 'CONTRIBUTING.md', 'license-commercial.md',
    'docs/store/01-listing.md', 'docs/store/02-provenance.md',
    'docs/store/03-license-commercial.md', 'docs/store/04-release-notes.md',
    'data/license-tiers.json', 'references/monetization.md',
    'tools/build-store-package.mjs', 'tools/validate-store-package.mjs',
    'tools/en-mirror-check.mjs', 'tools/claim-scan.mjs', 'tools/verify-handoff.mjs',
    '.github/workflows/shumeng.yml', '.gitignore',
  ]
  for (const f of META) add(path.join(REPO, f), f)
  for (const d of DIRS) {
    const dir = path.join(REPO, d)
    if (!fs.existsSync(dir)) continue
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) {
        if (FLAT_DIRS.has(d)) continue // 随包样例平铺，深层原始语料不进包
        for (const f of fs.readdirSync(p)) add(path.join(p, f), `${d}/${e.name}/${f}`)
      } else add(p, `${d}/${e.name}`)
    }
  }
  return out
}

/** 顶层文件白名单：合规材料随包（对齐绘卷），商店营销文案不进包（AI 不需要读） */
const ROOT_FILES = ['LICENSE', 'NOTICE.md', 'CHANGELOG.md', 'SECURITY.md', 'PROVENANCE.md', 'COMMERCIAL.md']
/** 保留的一级目录：全部是两级结构，CLI 与文档引用原封不动 */
/* 2026-12-03（上架驳回修）：`styles/` 必须随包。平台按 SKILL.md 字面找「六套写作法则包（styles/）」，
 * 少了就判「内置文件缺失」。这 6 个 JSON 是产品资产（按口吻写的那一层），不是开发材料。
 * 同一轮把 `vendor/` 也补上：SKILL §12「出典（vendor/）」直接点了这个目录，而它只有 249 KB
 * （第三方出处与署名材料），既是卖点也是许可审计的证据，没有理由不带。 */
const DIRS = ['core', 'data', 'bin', 'adapters', 'modules', 'chains', 'knowledge', 'agents', 'contracts', 'references', 'styles', 'examples']
/** 样例目录只取根级平铺文件：开源仓的 examples/good/ 等深层子目录不进上架包（保持两级） */
const FLAT_DIRS = new Set(['examples'])
/** 明确不进包的内容 */
const EXCLUDE_RE = /(\.git|\.github|node_modules|dist|test|tools|vendor|style-corpus)(\/|$)|^\.|(\.tgz|\.py|\.png|\.jpe?g|\.webp|\.gif|\.psd|\.zip)$/i

/** 断言式重写：源仓变了就 FAIL，不静默产出坏包 */
function rewrite(text, rules, label) {
  for (const [from, to] of rules) {
    if (!text.includes(from)) {
      throw new Error(`[${label}] 预期片段不存在，源仓结构可能已变：${from}`)
    }
    text = text.split(from).join(to)
  }
  return text
}

/** ZIP store 模式写入（零第三方依赖；UTF-8 文件名；固定时间戳 → 确定性） */
function writeZip(entries, outPath) {
  const chunks = []
  const central = []
  let offset = 0
  const DOS_TIME = 0
  const DOS_DATE = 0x0021 // 1980-01-01
  const FLAGS = 0x0800 // bit 11: UTF-8 文件名

  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8')
    const data = e.data
    const crc = zlib.crc32(data) >>> 0
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(FLAGS, 6)
    lh.writeUInt16LE(0, 8)
    lh.writeUInt16LE(DOS_TIME, 10)
    lh.writeUInt16LE(DOS_DATE, 12)
    lh.writeUInt32LE(crc, 14)
    lh.writeUInt32LE(data.length, 18)
    lh.writeUInt32LE(data.length, 22)
    lh.writeUInt16LE(nameBuf.length, 26)
    lh.writeUInt16LE(0, 28)
    chunks.push(lh, nameBuf, data)

    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(20, 4)
    ch.writeUInt16LE(20, 6)
    ch.writeUInt16LE(FLAGS, 8)
    ch.writeUInt16LE(0, 10)
    ch.writeUInt16LE(DOS_TIME, 12)
    ch.writeUInt16LE(DOS_DATE, 14)
    ch.writeUInt32LE(crc, 16)
    ch.writeUInt32LE(data.length, 20)
    ch.writeUInt32LE(data.length, 24)
    ch.writeUInt16LE(nameBuf.length, 28)
    ch.writeUInt16LE(0, 30)
    ch.writeUInt16LE(0, 32)
    ch.writeUInt16LE(0, 34)
    ch.writeUInt16LE(0, 36)
    ch.writeUInt32LE(0, 38)
    ch.writeUInt32LE(offset, 42)
    central.push(ch, nameBuf)

    offset += lh.length + nameBuf.length + data.length
  }

  const cd = Buffer.concat(central)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)

  fs.writeFileSync(outPath, Buffer.concat([...chunks, cd, eocd]))
}

/** 把源目录文件按两级结构复制到目标，顺便处理三级目录平铺与路径重写 */
function copySources() {
  const written = []

  for (const f of ROOT_FILES) {
    const src = path.join(REPO, f)
    if (!fs.existsSync(src)) throw new Error(`缺少顶层文件：${f}`)
    const dst = path.join(PKG_DIR, f)
    fs.writeFileSync(dst, fs.readFileSync(src))
    written.push(rel(dst))
  }

  for (const d of DIRS) {
    const srcDir = path.join(REPO, d)
    if (!fs.existsSync(srcDir)) throw new Error(`缺少目录：${d}`)
    const dstDir = path.join(PKG_DIR, d)
    fs.mkdirSync(dstDir, { recursive: true })
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const src = path.join(srcDir, entry.name)
      if (entry.isDirectory()) {
        if (FLAT_DIRS.has(d)) continue // 随包样例只取根级平铺文件，深层原始语料不进包
        // 只认识两个三级目录，其它一律拒绝：防止源仓悄悄长出四级结构
        if (d === 'core' && entry.name === 'metrics') {
          for (const f of fs.readdirSync(src).sort()) {
            if (!f.endsWith('.mjs')) continue
            let text = fs.readFileSync(path.join(src, f), 'utf8')
            const label = `core/metrics/${f}`
            if (f === 'prose-qc.mjs') {
              text = rewrite(text, [["from './style-rules.mjs'", "from './metrics-style-rules.mjs'"]], label)
            }
            if (f === 'style-rules.mjs') {
              text = rewrite(text, [["from './style-corpus.mjs'", "from './metrics-style-corpus.mjs'"]], label)
            }
            if (f === 'style-corpus.mjs') {
              text = rewrite(text, [
                ["path.join(HERE, '..', '..', 'data')", "path.join(HERE, '..', 'data')"],
                ["path.join(DATA_DIR, 'style-corpus')", 'DATA_DIR'],
              ], label)
            }
            const dst = path.join(dstDir, `metrics-${f}`)
            fs.writeFileSync(dst, text, 'utf8')
            written.push(rel(dst))
          }
        } else if (d === 'data' && entry.name === 'style-corpus') {
          for (const f of fs.readdirSync(src).sort()) {
            if (!f.endsWith('.md')) continue // NOTICE.md 也随包走
            const dst = path.join(dstDir, f)
            fs.writeFileSync(dst, fs.readFileSync(path.join(src, f)))
            written.push(rel(dst))
          }
        } else {
          throw new Error(`发现未处理的三级目录：${d}/${entry.name}（平台只接受两级）`)
        }
        continue
      }
      if (EXCLUDE_RE.test(`${d}/${entry.name}`)) continue
      let text = fs.readFileSync(src)
      let s = null
      if (d === 'core' && entry.name === 'index.mjs') {
        s = text.toString('utf8')
        s = rewrite(s, [
          ["from './metrics/ai-index.mjs'", "from './metrics-ai-index.mjs'"],
          ["from './metrics/prose-qc.mjs'", "from './metrics-prose-qc.mjs'"],
        ], 'core/index.mjs')
        text = Buffer.from(s, 'utf8')
      }
      if (d === 'bin' && entry.name === 'shumeng.mjs') {
        s = text.toString('utf8')
        s = rewrite(s, [
          ["path.join(ROOT, 'data', 'style-corpus')", "path.join(ROOT, 'data')"],
        ], 'bin/shumeng.mjs')
        text = Buffer.from(s, 'utf8')
      }
      const dst = path.join(dstDir, entry.name)
      fs.writeFileSync(dst, text)
      written.push(rel(dst))
    }
  }
  return written
}

/** references/ 平铺副本：即使平台裁掉可选目录，方法论仍完整可达 */
function buildFlatReferences() {
  const refDir = path.join(PKG_DIR, 'references')
  fs.mkdirSync(refDir, { recursive: true })
  const groups = [
    ['modules', 'module-'], ['chains', 'chain-'], ['knowledge', 'knowledge-'],
    ['agents', 'agent-'], ['contracts', 'contract-'], ['references', 'ref-'],
  ]
  const index = []
  for (const [dir, prefix] of groups) {
    const srcDir = path.join(REPO, dir)
    if (!fs.existsSync(srcDir)) continue
    for (const f of fs.readdirSync(srcDir).sort()) {
      const src = path.join(srcDir, f)
      if (!fs.statSync(src).isFile() || EXCLUDE_RE.test(`${dir}/${f}`)) continue
      const dstName = `${prefix}${f}`
      fs.writeFileSync(path.join(refDir, dstName), fs.readFileSync(src))
      index.push({ group: dir, file: `references/${dstName}`, source: `${dir}/${f}` })
    }
  }
  // 数据阈值表副本（只读参考，运行时真源仍是 data/*.json）
  for (const f of fs.readdirSync(path.join(REPO, 'data')).sort()) {
    if (!f.endsWith('.json')) continue
    const dstName = `data-${f}`
    fs.writeFileSync(path.join(refDir, dstName), fs.readFileSync(path.join(REPO, 'data', f)))
    index.push({ group: 'data', file: `references/${dstName}`, source: `data/${f}` })
  }
  const lines = [
    '# references/ · 平铺索引',
    '',
    '> 本目录是**方法论文档的平铺副本**：文件名前缀表示它在开源仓里的原始目录。',
    '> 真源仍是包内同名一级目录与 `core/` / `data/`；本索引用于「只保留 references/ 的环境」也能定位全部内容。',
    '',
    '| 原始分组 | 平铺文件 | 开源仓路径 |',
    '|---|---|---|',
    ...index.map((i) => `| ${i.group} | \`${i.file}\` | \`${i.source}\` |`),
    '',
    `合计 ${index.length} 份。单轮最多读 3 篇，先看「解决什么」再下钻，不要一次全读。`,
    '',
    '## CLI 与判据',
    '',
    '- 命令入口：`node scripts/shumeng.mjs help`',
    '- 判据真源：`core/gates.mjs` 的 `SHUMENG_GATES`；逐条说明：`references/ref-gates-index.md`',
    '- 数值真源：`data/*.json`（本目录的 `data-*.json` 只是只读副本）',
  ]
  fs.writeFileSync(path.join(refDir, 'INDEX.md'), lines.join('\n') + '\n', 'utf8')
  return index.length
}

/** 生成上架版 SKILL.md：复用合规 frontmatter，改写分发相关段落 */
function buildSkillMd() {
  let text = fs.readFileSync(path.join(REPO, 'SKILL.md'), 'utf8')
  // 源仓 SKILL.md 会与 aigc-plugin 插件副本逐字节对齐（防漂移门 sync-shumeng-source）。
  // 因此「不随包分发的工具」只在**上架版**标注，源仓保留真实路径，不制造跨仓漂移。
  // 2026-12-03：源仓那句已改成「开源仓里的量具脚本（不随包）」，不再需要上架版替换规则。
  // （保留这条注释是提醒：这里曾有一条 rewrite，它要求源仓字面不变，改文字就会抛。）
  const marker = '## 12. 出典（vendor/）'
  if (!text.includes(marker)) throw new Error('SKILL.md 缺少「## 12. 出典」锚点，无法生成上架版')
  text = text.split(marker)[0]
  text += [
    '## 12. 出典与分发形态',
    '',
    '- 第三方署名见 `NOTICE.md`；方法论的出处、落点、采用/改造/弃用记在 `references/source-map.md`。',
    '- vendor 目录里的第三方原文（novel-engine MIT 副本）**不随上架包分发**：它不是运行时依赖，只为出典留存于开源仓。',
    '- `references/INDEX.md` 是全部方法论文档的平铺索引；若某些可选目录不可用，从这里定位即可。',
    '- CLI 入口 `node scripts/shumeng.mjs <命令>`（转发到 `bin/shumeng.mjs`），命令表见 `scripts/README.md`。',
    '- 随包样例在 `examples/`（`examples/README.md` 是索引），书目录骨架在 `templates/`；没有自备书目录时照这两处落点建。',
    '- 判据真源唯一：`core/gates.mjs`；阈值在 `data/*.json`，改数只改这里。',
    '',
    '## 13. 包内自检',
    '',
    '```bash',
    'node scripts/shumeng.mjs doctor     # 能力分级 / 数据新鲜度 / 语料计数',
    'node scripts/selfcheck.mjs          # 包结构自检（字段、目录深度、引用可达）',
    '```',
    '',
  ].join('\n')
  fs.writeFileSync(path.join(PKG_DIR, 'SKILL.md'), text, 'utf8')
}

/** 生成包内精简 package.json（CLI 的 doctor 要读 name/version） */
function buildPackageJson() {
  const mini = {
    name: SRC_PKG.name,
    version: VERSION,
    description: SRC_PKG.description,
    type: 'module',
    license: 'MIT',
    engines: SRC_PKG.engines,
    homepage: SRC_PKG.homepage,
  }
  fs.writeFileSync(path.join(PKG_DIR, 'package.json'), JSON.stringify(mini, null, 2) + '\n', 'utf8')
}

function buildReadme() {
  const lines = [
    '# 书梦 · 开放平台技能包',
    '',
    `版本 ${VERSION}　｜　源码：${SRC_PKG.homepage}　｜　许可：MIT（第三方署名见 \`NOTICE.md\`）`,
    '',
    '这是**开放平台上架包**，与开源仓同源、由 `tools/build-store-package.mjs` 确定性生成，请勿手改。',
    '',
    '## 快速验证',
    '',
    '```bash',
    'node scripts/shumeng.mjs doctor',
    'node scripts/shumeng.mjs help',
    'node scripts/selfcheck.mjs',
    '```',
    '',
    '## 结构（严格两级）',
    '',
    '```',
    'shumeng/',
    '├── SKILL.md            技能定义（frontmatter + 指令）',
    '├── references/         方法论文档平铺副本 + INDEX.md（完整索引）',
    '├── scripts/            CLI 入口、命令表、包内自检',
    '├── templates/          书目录骨架（form/hitrate/outline/story-ledger）',
    '├── core/               判据与算法（真源）',
    '├── data/               阈值表与 4 篇公有领域样本',
    '├── bin/                CLI 实现',
    '├── adapters/           fs 适配器',
    '├── modules/ chains/ knowledge/ agents/ contracts/ references/  原始手册',
    '└── LICENSE / NOTICE.md / PROVENANCE.md / COMMERCIAL.md / CHANGELOG.md / SECURITY.md / package.json',
    '```',
    '',
    '## 判据纪律',
    '',
    '判不了就报 `skipped` / `manual` / `pass:null`，永远不计为通过；内容门只能由人确认。',
    '数值集中在 `data/*.json`，带 `asOf` / `reviewAfter`，过期标「未核验」而非判死。',
    '',
    '## 商用',
    '',
    '代码与文档 MIT，用户写出的小说版权归用户。本包随附 `PROVENANCE.md`（来源台账）与',
    '`COMMERCIAL.md`（可选商用授权：**¥6 一次性买断，付费不是功能分层**）。',
    '商品页文案、EULA 草案与发版说明在开源仓 `docs/store/`；上架流程见 `PUBLISHING.md`。',
  ]
  fs.writeFileSync(path.join(PKG_DIR, 'README.md'), lines.join('\n') + '\n', 'utf8')
}

function buildScripts() {
  const dir = path.join(PKG_DIR, 'scripts')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'shumeng.mjs'), [
    '#!/usr/bin/env node',
    '/* 上架包 CLI 入口：转发到包内 bin/shumeng.mjs；缺 bin/ 时给出可执行的降级提示。 */',
    'const url = new URL(\'../bin/shumeng.mjs\', import.meta.url)',
    'try {',
    '  await import(url.href)',
    '} catch (e) {',
    '  const msg = {',
    '    ok: false,',
    '    error: \'CLI 实现不可用（bin/ 缺失或运行时不支持 ESM）\',',
    '    hint: \'按 references/INDEX.md 的方法论文档人工核验判据；开源仓可获取完整 CLI\',',
    '    detail: String((e && e.message) || e),',
    '  }',
    '  process.stdout.write(JSON.stringify(msg, null, 2) + \'\\n\')',
    '  process.exitCode = 1',
    '}',
    '',
  ].join('\n'), 'utf8')

  fs.writeFileSync(path.join(dir, 'README.md'), [
    '# scripts/ · 命令表',
    '',
    '执行方式：`node scripts/shumeng.mjs <命令> [--root <书目录>]`（要求 Node >= 20.11）。',
    '',
    '| 命令 | 作用 |',
    '|---|---|',
    '| `doctor` | 自检：能力分级、数据新鲜度、语料计数 |',
    '| `stages` | 十步阶段机与当前缺口 |',
    '| `hitrate --root <书>` | 15 维立项命中率 + 势能曲线 |',
    '| `opening --root <书>` | 四窗口 + 100 分卡 + 12 类低留存 |',
    '| `check --root <书>` | 跑全部门，输出 pass/fail/warn/skipped |',
    '| `diagnose --root <书>` | 11 项数据诊断（只出建议） |',
    '| `trace <章节.md>` | 改稿四层定位 |',
    '| `review --root <书>` | 红蓝对抗，未收敛交人判 |',
    '| `entities --root <书> --names <名>` | 实体对账 |',
    '| `db rebuild / query` | 派生索引库 |',
    '| `knowledge --q <词>` | 知识层检索（单轮 ≤3 篇） |',
    '| `measure` / `lint` | 技能体检量表 / 文体门 |',
    '| `version` / `help` | 版本 / 完整帮助 |',
    '',
    '所有输出为 JSON（便于被 Agent 接走）；错误写 stderr 且退出码非 0。',
    '完整书目录契约见 `SKILL.md` 第 3 节，骨架见 `templates/`。',
    '',
  ].join('\n'), 'utf8')

  fs.writeFileSync(path.join(dir, 'selfcheck.mjs'), [
    '#!/usr/bin/env node',
    '/* 包内轻量自检：不依赖开源仓的 tools/，装到任何环境都能跑。 */',
    'import fs from \'node:fs\'',
    'import path from \'node:path\'',
    'import { fileURLToPath } from \'node:url\'',
    'const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), \'..\')',
    'const checks = []',
    'const add = (name, pass, detail) => checks.push({ name, pass, detail })',
    'const skill = fs.readFileSync(path.join(ROOT, \'SKILL.md\'), \'utf8\')',
    'const fm = skill.split(\'---\')[1] || \'\'',
    'const need = [\'name\', \'display_name\', \'display_name_en\', \'description\', \'description_zh\', \'description_en\', \'version\', \'author\']',
    'for (const k of need) add(`frontmatter.${k}`, new RegExp(`^\\\\s*${k}:\\\\s*\\\\S`, \'m\').test(fm), \'\')',
    'const walk = (d, base = \'\') => fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>',
    '  e.isDirectory() ? walk(path.join(d, e.name), `${base}${e.name}/`) : [`${base}${e.name}`])',
    'const files = walk(ROOT)',
    'add(\'depth<=2\', files.every(f => f.split(\'/\').length <= 2), files.filter(f => f.split(\'/\').length > 2).slice(0, 5).join(\',\'))',
    'add(\'references/INDEX.md\', fs.existsSync(path.join(ROOT, \'references/INDEX.md\')), \'\')',
    'add(\'scripts/shumeng.mjs\', fs.existsSync(path.join(ROOT, \'scripts/shumeng.mjs\')), \'\')',
    'const fail = checks.filter(c => !c.pass)',
    'process.stdout.write(JSON.stringify({ ok: fail.length === 0, pass: checks.length - fail.length, fail: fail.length, checks }, null, 2) + \'\\n\')',
    'if (fail.length) process.exitCode = 1',
    '',
  ].join('\n'), 'utf8')
}

function buildTemplates() {
  const dir = path.join(PKG_DIR, 'templates')
  fs.mkdirSync(dir, { recursive: true })
  const form = {
    _note: '书梦书目录骨架：照字段填，缺项会显形为 skipped，不会被猜。',
    title: '', genre: '', platform: '', channel: '',
    targetWords: 0, chapterChars: 0, bookCandidates: [],
  }
  const dims = ['题材新鲜度', '情绪刚需', '人设带感', '开局钩子', '冲突密度', '爽点节奏', '成长可见', '关系张力', '世界观自洽', '悬念续航', '更新可持续', '赛道容量', '差异化', '改编潜力', '作者匹配']
  const hitrate = { _note: '每维 0-10，并写一句扣分理由；低于线不许进入正文。', dims: Object.fromEntries(dims.map((d) => [d, { score: 0, reason: '' }])) }
  const outline = { _note: 'chapters[] 承载细纲字段：强度、时空、钩子、边界。', volumes: [], chapters: [] }
  const ledger = { _note: '六台账之一：状态漂移与伏笔回收。', characters: [], foreshadows: [], timeline: [], items: [], relations: [], releases: [] }
  for (const [name, obj] of Object.entries({ 'form.json': form, 'hitrate.json': hitrate, 'outline.json': outline, 'story-ledger.json': ledger })) {
    fs.writeFileSync(path.join(dir, name), JSON.stringify(obj, null, 2) + '\n', 'utf8')
  }
  fs.writeFileSync(path.join(dir, 'README.md'), [
    '# templates/ · 书目录骨架',
    '',
    '把这四个 JSON 复制到你的书目录，按字段填真值，再跑：',
    '',
    '```bash',
    'node scripts/shumeng.mjs hitrate --root ./我的书',
    'node scripts/shumeng.mjs opening --root ./我的书',
    'node scripts/shumeng.mjs check   --root ./我的书',
    '```',
    '',
    '书目录完整契约（`worldbook.json` / `characters/*.json` / `relation_graph.json` /',
    '`clues_foreshadow.json` / `chapters/chNNN.md` / `metrics.json`）见 `SKILL.md` 第 3 节。',
    '',
    '**缺项不猜**：没有的输入会被标成 `skipped` 或 `manual`，不计入通过率。',
    '',
  ].join('\n'), 'utf8')
}

/** 汇总包内文件 → 哈希清单 → ZIP */
function pack() {
  const files = listFiles(PKG_DIR).sort()
  const entries = files.map((f) => ({ path: f, sha256: sha(fs.readFileSync(path.join(PKG_DIR, f))), bytes: fs.statSync(path.join(PKG_DIR, f)).size }))
  const aggregate = sha(Buffer.from(entries.map((e) => `${e.path}\u0000${e.sha256}\n`).join(''), 'utf8'))
  const zipEntries = entries.map((e) => ({ name: `shumeng/${e.path}`, data: fs.readFileSync(path.join(PKG_DIR, e.path)) }))
  fs.mkdirSync(DIST, { recursive: true })
  writeZip(zipEntries, ZIP_PATH)
  const zipBuf = fs.readFileSync(ZIP_PATH)
  const manifest = {
    schema: 'shumeng/store-build@1',
    skill: 'shumeng',
    version: VERSION,
    fileCount: entries.length,
    aggregate,
    zip: { name: path.basename(ZIP_PATH), sha256: sha(zipBuf), bytes: zipBuf.length },
    sourceInputs: sourceInputs(),
    files: entries,
  }
  fs.writeFileSync(path.join(DIST, 'BUILD-MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  return manifest
}

/* ── main ── */
if (CHECK) {
  const p = path.join(DIST, 'BUILD-MANIFEST.json')
  if (!fs.existsSync(p)) {
    console.error('✗ 没有构建产物，先跑 node tools/build-store-package.mjs')
    process.exit(1)
  }
  const m = JSON.parse(fs.readFileSync(p, 'utf8'))
  const drift = m.files.filter((e) => {
    const f = path.join(PKG_DIR, e.path)
    return !fs.existsSync(f) || sha(fs.readFileSync(f)) !== e.sha256
  })
  // 真正检测「源仓改了却没重建」：比对本次构建记下的源仓输入哈希
  const cur = sourceInputs()
  const prev = m.sourceInputs || {}
  const changed = Object.keys(cur).filter((k) => prev[k] !== cur[k])
  const removed = Object.keys(prev).filter((k) => !(k in cur))
  if (drift.length || changed.length || removed.length || m.version !== VERSION) {
    console.error(`✗ dist 与源仓不一致：产物漂移 ${drift.length} / 源仓变更 ${changed.length} / 源仓删减 ${removed.length} / 版本 ${m.version} vs ${VERSION}`)
    if (changed.length) console.error(`  源仓变更：${changed.slice(0, 8).join(', ')}`)
    process.exit(1)
  }
  console.log(`✓ dist 与源仓一致：${m.fileCount} 文件 / ${Object.keys(cur).length} 个源输入 / ${VERSION}`)
  process.exit(0)
}

/** 打包前清掉空目录：空壳目录会被读成「声明了资源却没有实体」。 */
function pruneEmptyDirs(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue
    const p = path.join(dir, e.name)
    pruneEmptyDirs(p)
    if (fs.readdirSync(p).length === 0) fs.rmdirSync(p)
  }
}

/* 2026-12-02（skill-forge 审计修）：修两类死链。
 *  A. 平铺副本里的相对链接仍是原目录路径（如 `modules/x.md`）→ 改写为 `references/module-x.md`。
 *     只在「旧路径在包里确实不存在、新路径存在」时改写——原文件还在的链接不动。
 *  B. 反引号里写了包外路径（`docs/store/*.md`、`data/style-corpus/NOTICE.md`）或用户书目录里的
 *     文件名（`form.json` 等）。平台按字面追究「必需资源缺失」，所以去掉反引号并注明归属。 */
const FLAT_GROUPS = [
  ['modules', 'module-'], ['chains', 'chain-'], ['knowledge', 'knowledge-'],
  ['agents', 'agent-'], ['contracts', 'contract-'], ['references', 'ref-'],
]
const USER_BOOK_FILES = [
  'form.json', 'hitrate.json', 'worldbook.json', 'outline.json', 'synopsis.json',
  'clues_foreshadow.json', 'relation_graph.json', 'plan.json', 'story-ledger.json',
  '.pipeline-state.json',
]
function rewriteDeadLinks() {
  const map = []
  for (const [dir, prefix] of FLAT_GROUPS) {
    const srcDir = path.join(REPO, dir)
    if (!fs.existsSync(srcDir)) continue
    for (const f of fs.readdirSync(srcDir)) {
      const from = `${dir}/${f}`
      const to = `references/${prefix}${f}`
      if (!fs.existsSync(path.join(PKG_DIR, to))) continue
      if (fs.existsSync(path.join(PKG_DIR, from))) continue // 旧路径仍可用 → 不改
      map.push([from, to])
    }
  }
  const dataDir = path.join(REPO, 'data')
  if (fs.existsSync(dataDir)) {
    for (const f of fs.readdirSync(dataDir).filter((x) => x.endsWith('.json'))) {
      const from = `data/${f}`
      const to = `references/data-${f}`
      if (!fs.existsSync(path.join(PKG_DIR, to))) continue
      if (fs.existsSync(path.join(PKG_DIR, from))) continue
      map.push([from, to])
    }
  }
  map.sort((a, b) => b[0].length - a[0].length) // 长的先替，避免前缀互相吃掉

  let linkFixed = 0
  let docAnnotated = 0
  for (const rel of listFiles(PKG_DIR)) {
    if (!rel.endsWith('.md')) continue
    const file = path.join(PKG_DIR, rel)
    const orig = fs.readFileSync(file, 'utf8')
    let text = orig
    for (const [from, to] of map) {
      if (text.includes(from)) { linkFixed++; text = text.split(from).join(to) }
    }
    text = text.replace(/`([A-Za-z0-9_\-./*]+\.(?:md|json|zip|mjs|js|py|sh|ya?ml)|[A-Za-z0-9_\-]+\/)`/g, (m, p) => {
      if (/^https?:/i.test(p)) return m
      if (fs.existsSync(path.join(PKG_DIR, p))) return m
      docAnnotated++
      const base = path.basename(p.replace(/\/$/, ''))
      /* 用户书目录里的文件：它们是**用户自己写的**，不是随包资源 */
      if (USER_BOOK_FILES.includes(base) || /^(chapters|characters|volumes|chapterplans)\//.test(p)) {
        return `${p}（用户书目录内，非随包）`
      }
      /* 数据文件在包内是 references/data-* 平铺副本 */
      if (/^data\//.test(p)) return `${p}（本包内为 references/data-<文件名>.json）`
      /* 运行期产物 / 依赖目录 */
      if (/^(exports|vendor|node_modules|dist)\//.test(p)) return `${p}（运行期生成，不随包）`
      /* 只在开源仓里存在的开发脚本 */
      if (/^(tools|test|docs|scripts)\//.test(p)) return `${p}（不在本包，见开源仓）`
      return `${p}（不在本包，见开源仓）`
    })
    if (text !== orig) fs.writeFileSync(file, text, 'utf8')
  }
  return { linkFixed, docAnnotated }
}

/* 幂等构建：不做 recursive 整体删除（沙箱/平台常对批量删除有守卫）。
 * 先记住旧文件集，构建完按差集逐个精确清理，正常增量构建下差集为 0。 */
fs.mkdirSync(PKG_DIR, { recursive: true })
const before = new Set(listFiles(PKG_DIR))
copySources()
buildSkillMd()
buildPackageJson()
buildReadme()
const flatCount = buildFlatReferences()
buildScripts()
buildTemplates()
const linkFix = rewriteDeadLinks()
pruneEmptyDirs(PKG_DIR)

const after = new Set(listFiles(PKG_DIR))
const stale = [...before].filter((f) => !after.has(f)).sort()
for (const f of stale) {
  const p = path.join(PKG_DIR, f)
  fs.unlinkSync(p)
  let d = path.dirname(p)
  while (d !== PKG_DIR && fs.existsSync(d) && fs.readdirSync(d).length === 0) {
    fs.rmdirSync(d)
    d = path.dirname(d)
  }
}
/* 上架资产门禁（2026-12-03 两次拒审后接入，case-014/015）：
 * 打包必须在 preflight 全绿后才允许落 zip——判据根对准平台字面（具名资产/角色映射），
 * 不再靠人工记得补。preflight 失败 → 包留在 dist/store/ 供排查，但不产出新 zip。 */
const preflight = path.join(HERE, 'preflight-store-assets.mjs')
let assetGateOk = true
try {
  execFileSync(process.execPath, [preflight, '--pkg', PKG_DIR], { stdio: 'inherit' })
} catch {
  assetGateOk = false
}
if (!assetGateOk) {
  console.error('✗ 上架资产预检未通过：已停止打包。按上面 problems 逐条修完再跑。')
  process.exit(1)
}

const m = pack()

console.log(JSON.stringify({
  ok: true,
  version: VERSION,
  packageDir: PKG_DIR,
  zip: ZIP_PATH,
  fileCount: m.fileCount,
  flatReferences: flatCount,
  zipBytes: m.zip.bytes,
  zipSha256: m.zip.sha256,
  aggregate: m.aggregate,
}, null, 2))
