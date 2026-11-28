/**
 * 书梦 · 数据诊断（上线后定位病灶）
 * ============================================================
 * 出处：novel-engine `references/32-data-diagnosis.md`（11 项、阶段、根因树、修复七步）
 *       + tomato `references/data-diagnosis-rescue.md`（6 项、救盘三级）。
 *
 * 三条纪律：
 *   ① **显式字段名匹配**，不做子串匹配——包内那版会把「10 万字完读率」误配到「完读率」；
 *   ② **两个口径不换算**：书架比（6:1）与书架转化率（%）是不同指标，只并列 + 矛盾告警；
 *   ③ **零数据禁止断言**：没给数就只给「无论数据如何都值得做」的动作，不猜病灶。
 *
 * 本模块**只出建议，不判红**：阈值来自包内自述、未独立核验。
 */

import fs from 'node:fs'

let _cfg = null
export function loadDiagnosisConfig(cfg = null) {
  if (cfg) return cfg
  if (!_cfg) _cfg = JSON.parse(fs.readFileSync(new URL('../data/diagnosis-thresholds.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''))
  return _cfg
}

/** 精确别名表（键 = 归一化后的字段名，不做包含匹配） */
export const ALIASES = {
  clickRate: ['点击率', '曝光点击率', 'ctr'],
  read10: ['前10章完读率', '前十章完读率', '10章完读率', '前10章完读', 'read10'],
  read100k: ['10万字完读率', '十万字完读率', '10w完读率', '十万字完读'],
  shelfRatio: ['书架比'],
  shelfConvert: ['书架转化率', '加架率', '书架率'],
  chaseRatio: ['追更比'],
  chaseConvert: ['追更转化率', '追更率'],
  days7Chase: ['7日追更率', '七日追更率', '7天追更率'],
  dailyUpdate: ['日更字数', '日更'],
  score: ['评分', '读者评分'],
  gapDays: ['断更天数', '断更'],
}

const normKey = (s) => String(s || '').replace(/[\s:：()（）]/g, '').trim()
const ALIAS_INDEX = (() => {
  const m = {}
  for (const [id, list] of Object.entries(ALIASES)) for (const a of list) m[normKey(a)] = id
  return m
})()

/** 数值解析：支持 "25%" / "6:1" / "1.2万" / "12,000" */
export function parseNumber(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  const s = String(raw || '').replace(/[,\s]/g, '')
  const m = s.match(/-?\d+(?:\.\d+)?/)
  if (!m) return null
  let n = Number(m[0])
  if (/万/.test(s)) n *= 10000
  if (/千|k/i.test(s)) n *= 1000
  return Number.isFinite(n) ? n : null
}

/** 把「人给的一份数据」解析成 {id: value}；认不出的键原样放在 unknown 里（不猜） */
export function normalizeMetrics(input = {}) {
  const out = {}
  const unknown = {}
  const raw = input || {}
  for (const [k, v] of Object.entries(raw)) {
    const id = ALIAS_INDEX[normKey(k)]
    if (!id) { unknown[k] = v; continue }
    const n = parseNumber(v)
    if (n == null) { unknown[k] = v; continue }
    out[id] = n
  }
  return { metrics: out, unknown }
}

/** 阶段判定：按字数落 L1–L6 */
export function stageOf(words, cfg = loadDiagnosisConfig()) {
  const w = Number(words) || 0
  for (const s of cfg.stages) {
    if (s.maxWords == null) return { id: s.id, name: s.name, words: w }
    if (w < s.maxWords) return { id: s.id, name: s.name, words: w }
  }
  const last = cfg.stages[cfg.stages.length - 1]
  return { id: last.id, name: last.name, words: w }
}

/** 单指标分档：good / ok / watch / bad（方向由 metrics 定义决定） */
export function tierOf(id, value, cfg = loadDiagnosisConfig()) {
  const th = cfg.thresholds[id]
  if (!th || !Number.isFinite(Number(value))) return null
  const meta = cfg.metrics.find((m) => m.id === id) || {}
  const v = Number(value)
  /* 比值类（越小越好）：good ≤ th.good；watch 是「警惕线」 */
  if (meta.lowerIsBetter) {
    if (v <= th.good) return 'good'
    if (v <= th.ok) return 'ok'
    if (v <= th.watch) return 'watch'
    return 'bad'
  }
  if (v >= th.good) return 'good'
  if (v >= th.ok) return 'ok'
  if (v >= th.watch) return 'watch'
  return 'bad'
}

/**
 * 诊断。
 * @param {{metrics?:object, words?:number, cfg?:object}} input
 */
export function diagnose(input = {}) {
  const cfg = loadDiagnosisConfig(input.cfg || null)
  const { metrics, unknown } = normalizeMetrics(input.metrics || {})
  const ids = Object.keys(metrics)
  const stage = stageOf(input.words, cfg)

  /* 零数据：只给「无论数据如何都值得做」的动作 */
  if (!ids.length) {
    return {
      ok: true,
      zeroData: true,
      stage,
      reason: '没给任何后台数据：不猜病灶',
      advice: cfg.zeroDataAdvice,
      unknownKeys: Object.keys(unknown),
      note: '补上点击率 / 前 10 章完读率 / 书架比（或书架转化率）/ 追更比（或追更转化率）才能定位',
    }
  }

  const rows = ids.map((id) => {
    const meta = cfg.metrics.find((m) => m.id === id) || {}
    const tier = tierOf(id, metrics[id], cfg)
    return {
      id,
      name: meta.name || id,
      value: metrics[id],
      tier,
      note: tier ? '' : '无核验阈值：不判档（只列数值）',
    }
  })

  /* 两口径并列：同时给就查一致性，但**不换算成对方** */
  const warnings = []
  if (Number.isFinite(metrics.shelfRatio) && Number.isFinite(metrics.shelfConvert)) {
    const expect = 100 / metrics.shelfRatio
    if (Math.abs(expect - metrics.shelfConvert) > 10) {
      warnings.push(`书架比 ${metrics.shelfRatio}:1 与书架转化率 ${metrics.shelfConvert}% 互相矛盾（${metrics.shelfRatio}:1 约合 ${expect.toFixed(1)}%）：两个口径不换算，请回后台核对字段`)
    }
  }

  const bad = rows.filter((r) => r.tier === 'bad' || r.tier === 'watch')
  const roots = []
  for (const r of bad) {
    const rc = cfg.rootCause.find((x) => x.symptom === r.id)
    if (rc) roots.push({ metric: r.id, tier: r.tier, cause: rc.cause, fix: rc.fix })
  }

  /* 切书判定：数据不够就不许下结论 */
  const keyCount = ['clickRate', 'read10', 'shelfRatio', 'shelfConvert', 'chaseRatio', 'chaseConvert'].filter((k) => Number.isFinite(metrics[k])).length
  const allBad = roots.length > 0 && roots.every((r) => r.tier === 'bad')
  const kill = keyCount < 3
    ? { should: false, decidable: false, reason: `关键指标只有 ${keyCount} 项（<3）：不足以判是否切书` }
    : bad.length >= 3 && allBad
      ? { should: true, decidable: true, reason: '关键指标多项同时落到「警惕/差」：先按七步修两轮，仍无回升再考虑切书', conditions: cfg.killBook }
      : { should: false, decidable: true, reason: '未同时触发多项红线：先修最前端，不要切书' }

  return {
    ok: true,
    zeroData: false,
    stage,
    metrics,
    unknownKeys: Object.keys(unknown),
    rows,
    roots,
    fixOrder: cfg.fixOrder,
    kill,
    warnings,
    note: '只出建议不判红：阈值来自包内自述、未独立核验',
  }
}
