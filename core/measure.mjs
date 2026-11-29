/**
 * 书梦 · 技能体检量表（measure）
 * ============================================================
 * 为什么要它：工业化需要一把**可复算的尺子**。以前判断"技能写得好不好"
 * 靠感觉，改完没法证明变好。这里只量能机械数的东西，输出确定性 JSON。
 *
 * 量什么（全部可复算、不调模型）：
 *   ① 分目录：文件数 / 总行数 / 总字节
 *   ② SKILL.md：行数、中文字数、字节（对齐官方 500 行 / 单次读取上限）
 *   ③ 负向密度：严禁/必须/绝对/禁止/不得/务必 每千中文字出现次数
 *   ④ 案例占比：``` 代码块与 "> 示例" 引用行占正文行数的比例
 *   ⑤ description：字符数与是否含触发条件（何时用）
 *   ⑥ 超长文件：>300 / >500 行清单
 *   ⑦ 可发布面：哪些目录在 package.json files 里（决定"装包后拿不拿得到"）
 *
 * 不量什么：写得好不好、案例贴不贴切、"模型知不知道"——这些判不了，显式 null。
 */
import fs from 'node:fs'
import path from 'node:path'

const NEG = /(严禁|必须(?![的])|绝对|禁止|不得|务必|切记)/g
const CJK = /[\u4e00-\u9fa5]/g
/* 是否说清「什么时候用它」。
 * 2026-11-29 修：原先只认「当用户/用于/触发」这类词，把「适合开新书、选题评估；不负责短剧分镜」
 * 判成"没说清"——那是尺子太窄，不是技能写错。中文 description 常见的是「适合…/不负责…」句式，
 * 「不负责/不用于」同样是边界信息（说清什么时候**别**用它）。 */
const TRIGGER = /(当用户|当你|如果用户|需要|触发|用于|适用|适合|不负责|不用于|不适合|场景|when to use|use when|suits|not for)/i
const FENCE = /^\s*```/;
const QUOTE_SAMPLE = /^\s*>\s*(示例|例|样本|节选|原文)/;

const read = (p) => {
  try {
    return fs.readFileSync(p, 'utf8')
  } catch {
    return ''
  }
}

/**
 * 构建产物 / 依赖 / 测试夹具不算技能正文。
 * 2026-11-29 修：原 walk() 无排除，把 dist/ 的 198 个上架包副本与
 * `.tmp-lint-${pid}` 负控夹具（负向 152/千字）一起计入负向密度，
 * 导致 `lint` 被污染成 C 级。口径与 .gitignore 对齐：只看真源。
 * 导出供 core/skill-lint.mjs 的教科书词扫描复用，避免两把尺子不一致。
 */
export const SKIP_DIR_RE = /^(?:\.git|\.github|node_modules|dist|vendor|coverage|__pycache__|\.tmp-.*|\..*)$/

const walk = (dir, out = []) => {
  let entries = []
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.isDirectory() && SKIP_DIR_RE.test(e.name)) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

const count = (s, re) => (s.match(re) || []).length
const round = (n, d = 1) => Number(n.toFixed(d))

/** 解析 frontmatter 里的 description（SKILL.md 顶部 --- 之间） */
export function parseDescription(text) {
  const m = String(text).match(/^---\n([\s\S]*?)\n---/)
  if (!m) return null
  const line = m[1].split('\n').find((l) => /^description\s*:/.test(l))
  if (!line) return null
  return line.replace(/^description\s*:\s*/, '').replace(/^["']|["']$/g, '').trim()
}

/** 单文件度量 */
export function measureFile(file) {
  const text = read(file)
  const lines = text.split('\n')
  const cjk = count(text, CJK)
  const neg = count(text, NEG)
  let fenced = 0
  let quoted = 0
  for (const l of lines) {
    if (FENCE.test(l)) fenced += 1
    else if (QUOTE_SAMPLE.test(l)) quoted += 1
  }
  return {
    file,
    bytes: Buffer.byteLength(text, 'utf8'),
    lines: lines.length,
    cjk,
    neg,
    negPer1k: cjk ? round((neg / cjk) * 1000, 2) : 0,
    caseLines: fenced + quoted,
    caseRatio: lines.length ? round(((fenced + quoted) / lines.length) * 100, 1) : 0,
  }
}

/**
 * 量一个技能目录。
 * @param {string} root 技能根（含 SKILL.md）
 * @param {{packageJson?:string}} [o] 可选：包清单路径，用于区分"可发布面"
 */
export function measureSkill(root, o = {}) {
  const files = walk(root)
  const rel = (p) => path.relative(root, p).replace(/\\/g, '/')

  /* ① 分目录 */
  const byDir = {}
  for (const f of files) {
    const parts = rel(f).split('/')
    const key = parts.length > 1 ? parts[0] : '(root)'
    const b = byDir[key] || (byDir[key] = { files: 0, lines: 0, bytes: 0 })
    const text = read(f)
    b.files += 1
    b.lines += text.split('\n').length
    b.bytes += Buffer.byteLength(text, 'utf8')
  }
  const dirs = Object.entries(byDir)
    .map(([dir, v]) => ({ dir, ...v, kb: round(v.bytes / 1024, 1) }))
    .sort((a, b) => b.bytes - a.bytes)

  /* ② SKILL.md */
  const skillMd = path.join(root, 'SKILL.md')
  const sm = fs.existsSync(skillMd) ? measureFile(skillMd) : null

  /* ③ description */
  const desc = sm ? parseDescription(read(skillMd)) : null

  /* ④ 全部 md 的负向密度与案例占比（只统计正文类文档） */
  const docs = files
    .filter((f) => /\.md$/.test(f))
    .map((f) => ({ ...measureFile(f), rel: rel(f) }))
    .filter((d) => d.cjk >= 100)
  const totalCjk = docs.reduce((n, d) => n + d.cjk, 0)
  const totalNeg = docs.reduce((n, d) => n + d.neg, 0)
  const worstNeg = [...docs].sort((a, b) => b.negPer1k - a.negPer1k).slice(0, 5)
  const worstCase = [...docs].sort((a, b) => b.caseRatio - a.caseRatio).slice(0, 5)

  /* ⑤ 超长文件 */
  const over300 = docs.filter((d) => d.lines > 300).map((d) => ({ file: d.rel, lines: d.lines }))
  const over500 = docs.filter((d) => d.lines > 500).map((d) => ({ file: d.rel, lines: d.lines }))

  /* ⑥ 可发布面：package.json files 是否覆盖该目录 */
  let publish = null
  const pkgPath = o.packageJson || path.join(root, 'package.json')
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(read(pkgPath))
    const patterns = Array.isArray(pkg.files) ? pkg.files : null
    const covered = (dir) => {
      if (!patterns) return false
      return patterns.some((p) => p === dir || p === `${dir}/**` || p.startsWith(`${dir}/`))
    }
    publish = {
      patterns: patterns ? patterns.length : 0,
      dirs: Object.keys(byDir)
        .sort()
        .map((d) => ({ dir: d, shipped: covered(d) })),
    }
  }

  const totalBytes = files.reduce((n, f) => n + Buffer.byteLength(read(f), 'utf8'), 0)
  return {
    root,
    totals: { files: files.length, bytes: totalBytes, kb: round(totalBytes / 1024, 1) },
    dirs,
    skillMd: sm
      ? {
          lines: sm.lines,
          cjk: sm.cjk,
          bytes: sm.bytes,
          withinOfficialLineCap: sm.lines <= 500,
        }
      : null,
    description: desc
      ? { chars: desc.length, hasTrigger: TRIGGER.test(desc), text: desc.slice(0, 120) }
      : null,
    negative: { cjk: totalCjk, hits: totalNeg, per1k: totalCjk ? round((totalNeg / totalCjk) * 1000, 2) : 0, worst: worstNeg.map((d) => ({ file: d.rel, per1k: d.negPer1k })) },
    caseRatio: { worst: worstCase.map((d) => ({ file: d.rel, ratio: d.caseRatio })) },
    longFiles: { over300, over500 },
    publish,
    /* 判不了的项目显式列出（不冒充"通过"） */
    notJudgeable: ['写得好不好', '案例贴不贴切', '模型是否已知道该内容'],
  }
}

/** 逐字节稳定序列化（键序固定，便于两次跑比对） */
export function stableStringify(obj) {
  const sort = (v) => {
    if (Array.isArray(v)) return v.map(sort)
    if (v && typeof v === 'object') {
      const o = {}
      for (const k of Object.keys(v).sort()) o[k] = sort(v[k])
      return o
    }
    return v
  }
  return JSON.stringify(sort(obj), null, 2)
}
