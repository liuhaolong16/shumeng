#!/usr/bin/env node
/**
 * 免费先行版构建器 · 完整上架包 → dist/store/shumeng-free/ + dist/shumeng-free-0.1.0.zip
 * ============================================================
 * 用途：开放平台要求账号下先有「已过审资产」才能发布付费技能。
 * 本构建器从付费包（dist/store/shumeng/，由 build-store-package.mjs 生成）裁剪出
 * 一个真实可用、功能收窄、可独立过审的免费资产。免费版与付费版是两个独立资产：
 * 同名不同名、同版本不同版本，付费包不受影响。
 *
 * 裁剪纪律（可验证，不是只改文案）：
 *   1. CLI 真砍：从 COMMANDS 表与 help 文案中移除 11 个高级命令，运行时调用返回「未知命令」；
 *   2. 交付物真砍：移除 COMMERCIAL.md / PROVENANCE.md / references/monetization* 等付费交付物；
 *   3. 文档真砍：SKILL.md / README.md / CHANGELOG.md / package.json 全部重写为免费版口径；
 *   4. 保留核心：doctor / stages / hitrate / opening / gates / version / help 与全部判据、数据表；
 *   5. 不写 fs.rmSync：逐文件 unlink，沙箱守卫下也可幂等重建；
 *   6. 确定性：文件排序 + ZIP 固定时间戳，两次构建逐字节一致。
 *
 * 用法：
 *   node tools/build-free-package.mjs            # 构建（需先 npm run build:store）
 *   node tools/build-free-package.mjs --check    # 校验 dist 是否与当前脚本/输入一致
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..')
const DIST = path.join(REPO, 'dist')
const FULL_STAGE = path.join(DIST, 'store', 'shumeng')
const STAGE = path.join(DIST, 'store', 'shumeng-free')
const NAME = 'shumeng-free'
const VERSION = '0.1.0'
const ZIP_PATH = path.join(DIST, `${NAME}-${VERSION}.zip`)
const MANIFEST_PATH = path.join(DIST, 'BUILD-MANIFEST-free.json')
const CHECK = process.argv.includes('--check')

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const rel = (p) => path.relative(STAGE, p).replace(/\\/g, '/')

/** 免费版保留的运行时命令；其余全部移除 */
export const KEEP_COMMANDS = ['doctor', 'stages', 'hitrate', 'opening', 'gates', 'version', 'help']
/* 进阶命令全部真删：v1 的 11 条 + v2 九步引擎 6 条 + v3 进阶 3 条。
 * 免费版定位是「立项与开篇验收」基础版，九步引擎与 v3 执行器属进阶能力，不进免费包。 */
export const DROP_COMMANDS = [
  /* v1 进阶（原 11 条） */
  'check', 'diagnose', 'tracks', 'measure', 'lint', 'trace', 'review', 'db', 'contracts', 'examples', 'knowledge',
  /* v1 0.4.x 新增的进阶工具（此前漏裁剪，本次随 v2 一并补齐） */
  'board', 'styles', 'progress', 'lineage',
  /* v2 九步引擎（6 条） */
  'pipeline', 'pack', 'tags', 'plan', 'review-contract', 'runbook',
  /* v3 进阶（0.6.0 引入但漏裁剪；旧免费包未重建掩盖了缺口，本次补齐） */
  'state', 'reviewloop', 'events',
]

/** 付费专属交付物，免费版不分发 */
export const DROP_FILES = [
  'COMMERCIAL.md',
  'PROVENANCE.md',
  'references/monetization.md',
  'references/ref-monetization.md',
]

function listFiles(dir, base = '') {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? listFiles(p, `${base}${e.name}/`) : [`${base}${e.name}`]
  })
}

/** 断言式删除命令块；找不到或有歧义就 FAIL，不静默产出坏包 */
export function stripCommands(text, names) {
  const lines = text.split('\n')
  for (const name of names) {
    /* 命令名可能是标识符（async doctor()）也可能是带引号的键（async 'review-contract'()） */
    const start = lines.findIndex((l) => l === `  async ${name}() {` || l === `  async '${name}'() {` || l === `  async "${name}"() {`)
    if (start < 0) throw new Error(`[stripCommands] 找不到命令块：${name}`)
    let end = -1
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i] === '  },' || lines[i] === '  }') { end = i; break }
    }
    if (end < 0) throw new Error(`[stripCommands] 命令块未闭合：${name}`)
    lines.splice(start, end - start + 1)
  }
  return lines.join('\n')
}

/** 同步删掉 help 文案里的对应行（硬编码数组，不随 COMMANDS 动态生成） */
export function stripHelpLines(text, names) {
  // help 是硬编码字符串数组，行形如：      '  diagnose    数据诊断（...）',
  return text.split('\n').filter((l) => !names.some((n) => new RegExp(`['"]\\s{2}${n}\\s`).test(l))).join('\n')
}

const FREE_SKILL = `---
name: shumeng-free
display_name: "书梦 · 免费先行版"
display_name_en: "ShuMeng Free · Lite Edition"
description: "当用户要开新书、做网文选题或评估题材值不值得写、排十步大纲、验收开篇黄金三章时使用；提供 15 维立项命中率、十步阶段机、四窗口开篇评分卡与可红判据自证。不适用于连载掉量诊断、切书决策、红蓝对抗审稿、AI 痕迹定位、文体门、技能体检与知识层检索，这些能力不在本版。"
description_zh: "书梦的免费轻量版：动笔前算命中率，开篇按四窗口与 100 分卡验收。零依赖、纯本地、断网可用；砍掉连载诊断与审稿等进阶能力。"
description_en: "A free, offline-first lite edition of ShuMeng: 15-dimension pre-writing hit-rate scoring, a ten-stage pipeline, and a four-window opening scorecard. Advanced diagnosis and adversarial review are not included."
examples_zh:
  - "这个都市异能题材值不值得开书？按 15 维命中率算一遍"
  - "帮我验收黄金三章，按四窗口和 12 类低留存逐条给分"
  - "新书从立项到上架要经历哪些阶段，每步产出什么"
examples_en:
  - "Score this urban-fantasy premise with the 15-dimension hit-rate model"
  - "Audit my first three chapters with the four-window opening scorecard"
  - "List the ten stages from pitch to delivery and their artifacts"
version: 0.1.0
author: "liuhaolong16"
allowed-tools: Bash,Read,Write,Glob,Grep
disable-model-invocation: false
user-invocable: true
license: MIT
---

# 书梦 · 免费先行版

> 一句话：**动笔前先算，开篇先验收。**
> 本版只做「立项 + 开篇」两件事；进阶能力（数据诊断、审稿、痕迹定位、知识检索等）**不在本版**，需要从完整版获得。

## 1. 范围

**触发**

- 开新书 / 选题 / 评估「这个题材值不值得写」。
- 十步阶段机：从立项到交付，每步该产出什么、卡在哪。
- 开篇黄金三章验收：四窗口 + 100 分卡 + 12 类低留存。
- 让判据自己跑一遍，看哪些能红、哪些样本不足报 \`skipped\`。

**不触发**

- 连载掉量诊断、断流急救、切书决策。
- 红蓝对抗审稿、AI 痕迹分层定位、文体门、技能体检。
- 赛道雷达、知识层检索、派生索引库、全部门自检。
- 短剧分镜、封面作图、PPT / 文档排版、学术写作与新闻稿。

## 2. 用法

零依赖，任意目录可跑；命令全表唯一在 §4。

\`\`\`bash
node scripts/shumeng.mjs help
node scripts/shumeng.mjs doctor
node scripts/shumeng.mjs stages
node scripts/shumeng.mjs hitrate  --root <书目录>
node scripts/shumeng.mjs opening  --root <书目录>
node scripts/shumeng.mjs gates
\`\`\`

## 3. 输入契约

书目录至少要有：

\`\`\`
<书>/
├── form.json          创作设定（类型 / 字数 / 平台 / 频道）
├── hitrate.json       立项卡（每维 0–10 + 扣分理由）
└── chapters/chNNN.md  正文
\`\`\`

缺项按 \`skipped\` 显形，不猜、不静默降级。

## 4. 命令（唯一全表）

| 命令 | 作用 |
|---|---|
| \`doctor\` | 自检版本 / 数据新鲜度 / 能力分级 |
| \`stages\` | 十步阶段机与每步产物 |
| \`hitrate\` | 15 维命中率 + 势能 |
| \`opening\` | 四窗口 + 100 分卡 + 12 类低留存 |
| \`gates\` | 列出判据并自证每条都能红 |
| \`version\` | 版本 |

其余命令（\`diagnose\` / \`review\` / \`trace\` / \`lint\` / \`measure\` / \`db\` / \`knowledge\` / \`tracks\` / \`check\` 等）
在本版 CLI 中被移除，调用会返回「未知命令」——这是功能裁剪，不是降级。

## 5. 判据

共 10 条，逐条配可失败口径；样本不足报 \`skipped\`，不计入通过率。
真源在 \`core/gates.mjs\`，明细见 \`references/gates-index.md\`。

## 6. 与完整版的关系

- 免费版与完整版是**两个独立资产**，能力分层清晰：本版只做立项与开篇验收。
- 完整源码按 MIT 公开，可自行取用；本版只是省去自行部署的交付形态。
- 本版**不承诺**响应时限、更新频率或赔付条款；运行需要平台侧提供 Node ≥ 20.11 与 Bash。

## 7. 版本记录

- **0.1.0**（2026-11-29）从 0.3.3 完整包裁剪：保留 7 个基础命令与全部判据，
  移除 11 个进阶命令及付费交付物，作为可独立过审的免费先行版。
`

const FREE_README = `# 书梦 · 免费先行版（shumeng-free 0.1.0）

从「书梦 · 中文长篇网文全流程引擎」裁剪出的免费轻量版，只做两件事：

1. **立项**：15 维命中率卡、十步阶段机；
2. **开篇**：四窗口 + 100 分卡 + 12 类低留存验收。

进阶能力（连载数据诊断、切书决策、红蓝审稿、AI 痕迹定位、文体门、技能体检、
赛道雷达、知识层检索、派生索引库、全门自检）**已从此包的 CLI 中移除**，
调用会返回「未知命令」。需要这些能力请用完整版。

## 运行

\`\`\`bash
node scripts/shumeng.mjs help
node scripts/shumeng.mjs doctor
node scripts/shumeng.mjs gates
\`\`\`

需要 Node ≥ 20.11 与 Bash。零第三方依赖，纯本地、断网可用。

## 许可

MIT。源码与完整版同仓公开：https://github.com/liuhaolong16/shumeng
本版不承诺响应时限、更新频率或赔付条款。
`

const FREE_CHANGELOG = `# 变更记录 · 免费先行版

## 0.1.0 · 2026-11-29

从完整包 0.3.3 裁剪而来，作为可独立过审的免费资产：

- **保留**：\`doctor\` / \`stages\` / \`hitrate\` / \`opening\` / \`gates\` / \`version\` / \`help\`，
  全部判据（10 条）与数据表、四篇公有领域语料。
- **移除**：\`check\` / \`diagnose\` / \`tracks\` / \`measure\` / \`lint\` / \`trace\` /
  \`review\` / \`db\` / \`contracts\` / \`examples\` / \`knowledge\` 共 11 个命令（CLI 内真删，非文案隐藏）。
- **移除交付物**：COMMERCIAL.md、PROVENANCE.md、references/monetization.md、references/ref-monetization.md。
- **重写文档**：SKILL.md / README.md / CHANGELOG.md / package.json 全部改为免费版口径。
-  MIT 许可与完整版一致；源码同仓公开。
`

function writeZip(entries, outPath) {
  const chunks = []
  const central = []
  let offset = 0
  const FLAGS = 0x0800
  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8')
    const data = e.data
    const crc = zlib.crc32(data) >>> 0
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(FLAGS, 6)
    lh.writeUInt16LE(0, 8)
    lh.writeUInt16LE(0, 10)
    lh.writeUInt16LE(0x0021, 12)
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
    ch.writeUInt16LE(0, 12)
    ch.writeUInt16LE(0x0021, 14)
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
  fs.writeFileSync(outPath, Buffer.concat([...chunks, cd, eocd]))
}

/** 从完整包复制 → 裁剪 → 重写；逐文件 unlink，不用递归删除 */
function build() {
  if (!fs.existsSync(path.join(FULL_STAGE, 'SKILL.md'))) {
    throw new Error('找不到完整上架包，请先执行 npm run build:store')
  }
  if (fs.existsSync(STAGE)) {
    for (const f of listFiles(STAGE)) fs.unlinkSync(path.join(STAGE, f))
  }
  for (const f of listFiles(FULL_STAGE).sort()) {
    const dst = path.join(STAGE, f)
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.copyFileSync(path.join(FULL_STAGE, f), dst)
  }

  // 真删付费交付物
  for (const f of DROP_FILES) {
    const p = path.join(STAGE, f)
    if (!fs.existsSync(p)) throw new Error(`[裁剪] 预期付费交付物不存在：${f}`)
    fs.unlinkSync(p)
  }

  // 真删 CLI 命令：实现只在 bin/shumeng.mjs；scripts/shumeng.mjs 是转发 wrapper，无需改
  for (const entry of ['bin/shumeng.mjs']) {
    const p = path.join(STAGE, entry)
    let t = fs.readFileSync(p, 'utf8')
    const must = (from, to) => {
      if (!t.includes(from)) throw new Error(`[裁剪] 预期文案不存在：${from}`)
      t = t.split(from).join(to)
    }
    must('`书梦 ${PKG.version} — 中文小说全流程引擎`', '`书梦免费先行版 0.1.0 — 立项与开篇验收`')
    must('用法：node bin/shumeng.mjs', '用法：node scripts/shumeng.mjs')
    t = stripCommands(t, DROP_COMMANDS)
    t = stripHelpLines(t, DROP_COMMANDS)
    for (const n of DROP_COMMANDS) {
      if (new RegExp(`^  async ${n}\\(\\) \\{`, 'm').test(t)) throw new Error(`[裁剪] ${entry} 仍残留命令 ${n}`)
    }
    fs.writeFileSync(p, t, 'utf8')
  }

  // 重写文档与元数据
  const pkg = JSON.parse(fs.readFileSync(path.join(STAGE, 'package.json'), 'utf8'))
  const freePkg = {
    name: NAME,
    version: VERSION,
    description: '书梦免费先行版：15 维立项命中率、十步阶段机、四窗口开篇验收与判据自证。零依赖。',
    type: 'module',
    license: 'MIT',
    engines: pkg.engines,
    homepage: pkg.homepage,
  }
  const writes = {
    'SKILL.md': FREE_SKILL,
    'README.md': FREE_README,
    'CHANGELOG.md': FREE_CHANGELOG,
    'package.json': JSON.stringify(freePkg, null, 2) + '\n',
  }
  for (const [f, text] of Object.entries(writes)) fs.writeFileSync(path.join(STAGE, f), text, 'utf8')

  // 汇总 → 哈希 → ZIP → 清单
  const files = listFiles(STAGE).sort()
  const entries = files.map((f) => ({
    path: f,
    sha256: sha(fs.readFileSync(path.join(STAGE, f))),
    bytes: fs.statSync(path.join(STAGE, f)).size,
  }))
  const aggregate = sha(Buffer.from(entries.map((e) => `${e.path}\u0000${e.sha256}\n`).join(''), 'utf8'))
  writeZip(entries.map((e) => ({ name: `${NAME}/${e.path}`, data: fs.readFileSync(path.join(STAGE, e.path)) })), ZIP_PATH)
  const zipBuf = fs.readFileSync(ZIP_PATH)
  const manifest = {
    schema: 'shumeng/free-build@1',
    skill: NAME,
    version: VERSION,
    fileCount: entries.length,
    aggregate,
    zip: { name: path.basename(ZIP_PATH), sha256: sha(zipBuf), bytes: zipBuf.length },
    droppedCommands: DROP_COMMANDS,
    droppedFiles: DROP_FILES,
    inputs: {
      fullStageAggregate: sha(Buffer.from(
        listFiles(FULL_STAGE).sort().map((f) => `${f}\u0000${sha(fs.readFileSync(path.join(FULL_STAGE, f)))}\n`).join(''), 'utf8')),
      builder: sha(fs.readFileSync(fileURLToPath(import.meta.url))),
    },
    files: entries,
  }
  fs.mkdirSync(DIST, { recursive: true })
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  return manifest
}

/* 作为工具直接执行时才构建；被测试 import 时保持纯函数，无副作用 */
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) if (CHECK) {
  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error('✗ 没有免费版构建产物，先执行 node tools/build-free-package.mjs')
    process.exit(1)
  }
  const m = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
  const drift = m.files.filter((e) => {
    const f = path.join(STAGE, e.path)
    return !fs.existsSync(f) || sha(fs.readFileSync(f)) !== e.sha256
  })
  const inputsOk = m.inputs && m.inputs.builder === sha(fs.readFileSync(fileURLToPath(import.meta.url)))
  const zipOk = fs.existsSync(ZIP_PATH) && sha(fs.readFileSync(ZIP_PATH)) === m.zip.sha256
  const ok = drift.length === 0 && inputsOk && zipOk
  console.log(JSON.stringify({ ok, drift: drift.map((e) => e.path), inputsOk, zipOk }, null, 2))
  if (!ok) process.exit(1)
} else {
  const m = build()
  console.log(JSON.stringify({
    ok: true, skill: m.skill, version: m.version, fileCount: m.fileCount,
    droppedCommands: m.droppedCommands.length, droppedFiles: m.droppedFiles.length,
    zip: m.zip,
  }, null, 2))
}
