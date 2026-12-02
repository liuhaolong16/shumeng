/**
 * 书梦 · 小说线 v2 · 九步流水线（唯一真源）
 * ============================================================
 * 为什么单独一层：v1 的 NOVEL_STAGES（stages.mjs）回答「有没有写、过没过门」，
 * 回答不了三件 v2 的事——
 *   ① 每一步该看见什么（inject 注入面 / forbid 禁见面）
 *   ② 每一步该写多长（字数比例与下限）
 *   ③ 规划件怎么被正文按需取用（标签 + 路由，而非整本注入）
 *
 * 🔴 纪律（与 stages.mjs / gates.mjs 同一条）：
 *   本文件只放**声明与纯函数**（含只读盘判定），不修产物、不 import 宿主、不联网。
 *   checkPipelineBook() 只读盘算分；发现问题交人 / 交 agent，不静默替改。
 *
 * 使用者：
 *   - core/context-router.mjs 用 STAGES9 / budgetFor() 装配最小注入包
 *   - bin/shumeng.mjs 的 pipeline / pack / plan / review 命令
 *   - 插件侧经 core/index.mjs 的 re-export 获得，不在本文件里写宿主耦合
 *
 * 新增一步的标准动作：
 *   ① STAGES9 push 一条（inject/artifact/budget）② budgetFor() 加预算键
 *   ③ checkPipelineBook() 加判据  ④ test/pipeline9.test.mjs 加正控 + 负控
 */

import fs from 'node:fs'
import path from 'node:path'

/* ───────────────────── 1. 常量：五步走 / 九步 / 字数口径 ───────────────────── */

/** 五步走 = 九步里的前五步（整本书的基底）。大纲及之后全部由它派生。 */
export const FIVE_BASE = ['worldbook', 'characters', 'relations', 'clues', 'synopsis']

/**
 * 规划件字数比例（分母）。唯一真源，散落各处的数字都必须引用这里。
 * synopsis=正文总字数 1/100；outline=1/50；detail=1/25；
 * volume=本卷正文字数 1/10；chapterplan=本章正文字数 1/5。
 */
export const BUDGET_RATIO = Object.freeze({
  synopsis: 100,
  outline: 50,
  detail: 25,
  volume: 10,
  chapterplan: 5,
})

/** 下限（用户口径写死的四个；detail 无下限）。 */
export const BUDGET_FLOOR = Object.freeze({
  synopsis: 500,
  outline: 1000,
  detail: 0,
  volume: 3000,
  chapterplan: 500,
})

/** 卷纲内独立字段「本卷简介」的合法区间（用户口径 500–1000 字）。 */
export const VOLUME_SYNOPSIS_RANGE = Object.freeze([500, 1000])

/** 短篇阈值：<8 万字且不分卷 → 卷纲整段跳过，由细纲顶上。 */
export const SHORT_STORY_LIMIT = 80000

/** 超长篇阈值（用于工作流分派；与短篇阈值同源口径）。 */
export const EPIC_CHARS = 2000000
export const EPIC_VOLUMES = 8

/** 卷纲/章纲必须打的标签字段（场景 / 人物 / 线索）。 */
export const TAG_FIELDS = Object.freeze(['scenes', 'cast', 'threads'])

/**
 * 九步 + 前置 plan + 后置 chapter/deliver。
 * inject = 写这一步时允许看见的东西（注入面）；
 * forbid = 即使文件在手也不给看（防止"读了一遍"变成"塞进上下文"）。
 */
export const STAGES9 = Object.freeze([
  {
    id: 'plan', no: 0, name: '任务拆解与项目计划', artifact: 'project_plan.md',
    inject: ['brief'], forbid: [], optional: false, pause: true,
    ask: '用户到底要一本什么书？覆盖率≥0.95 且 missing=0 才放行。',
    budget: null,
  },
  {
    id: 'worldbook', no: 1, name: '世界书', artifact: 'worldbook.json',
    inject: ['plan'], forbid: [], optional: false, pause: true,
    ask: '这套规则能不能自洽地约束主角？',
    budget: null,
  },
  {
    id: 'characters', no: 2, name: '人物卡', artifact: 'characters/*.json',
    inject: ['worldbook'], forbid: [], optional: false, pause: true,
    ask: '主角要什么、谁挡着？',
    budget: null,
  },
  {
    id: 'relations', no: 3, name: '关系图', artifact: 'relation_graph.json',
    inject: ['worldbook', 'characters'], forbid: [], optional: false, pause: true,
    ask: '冲突从哪条边上长出来？',
    budget: null,
  },
  {
    id: 'clues', no: 4, name: '线索链与伏笔', artifact: 'clues_foreshadow.json',
    inject: ['worldbook', 'characters', 'relations'], forbid: [], optional: false, pause: true,
    ask: '埋了什么、在哪收、靠什么推进？',
    budget: null,
  },
  {
    id: 'synopsis', no: 5, name: '故事简介', artifact: 'synopsis.json',
    inject: FIVE_BASE.slice(0, 4), forbid: [], optional: false, pause: true,
    ask: '这本书从头到尾是什么、给谁看、什么文风？（五步走收口，整本书的基底）',
    budget: 'synopsis',
  },
  {
    id: 'outline', no: 6, name: '大纲', artifact: 'outline.json',
    inject: FIVE_BASE, forbid: [], optional: false, pause: true,
    ask: '全书分几段、每段推进什么？（只由五步走写出）',
    budget: 'outline',
  },
  {
    id: 'detail', no: 7, name: '细纲', artifact: 'detail.json',
    inject: [...FIVE_BASE, 'outline'], forbid: [], optional: false, pause: true,
    ask: '每一章到什么强度、什么时空、什么钩子？（五步走 + 大纲）',
    budget: 'detail',
  },
  {
    id: 'volume', no: 8, name: '卷纲', artifact: 'volumes/*.json',
    inject: [...FIVE_BASE, 'detail'], forbid: ['outline'], optional: true, pause: true,
    ask: '这一卷讲什么、怎么起承转合？（细纲 + 五步走，不注入大纲）',
    budget: 'volume',
  },
  {
    id: 'chapterplan', no: 9, name: '章纲', artifact: 'chapter_plans.json',
    inject: [...FIVE_BASE, 'volume'], forbid: ['outline', 'detail', 'volume.others'], optional: false, pause: true,
    ask: '这一章写什么、谁出场、在哪？（卷纲 + 五步走，不注入大纲与细纲；卷纲按所属卷注入）',
    budget: 'chapterplan',
  },
  {
    id: 'chapter', no: 10, name: '写正文', artifact: 'chapters/*.md',
    inject: [
      'chapterplan.self', 'chapterplan.neighbors', 'volume.synopsis', 'synopsis.excerpt',
      'cast', 'relations', 'scenes', 'prev.tail',
    ],
    forbid: ['outline', 'detail', 'volume.others', 'chapters.older', 'worldbook.full'],
    optional: false, pause: false,
    ask: '写出来有没有兑现章纲？多余上下文由路由器按需调取，不整本注入。',
    budget: null,
  },
  {
    id: 'deliver', no: 11, name: '交付', artifact: 'exports/',
    inject: ['all'], forbid: [], optional: false, pause: true,
    ask: '能不能直接发？',
    budget: null,
  },
])

/** 用户口径的那九步（不含前置 plan 与后置 chapter/deliver）。 */
export const NINE = STAGES9.filter((s) => s.id !== 'plan' && s.id !== 'chapter' && s.id !== 'deliver')

const byId = new Map(STAGES9.map((s) => [s.id, s]))
/** 按 id 取阶段声明（纯查询，未找到返回 null）。 */
export function stageById(id) { return byId.get(String(id)) || null }
/** 阶段序号（未找到返回 -1）。 */
export function stageOrder(id) { const s = byId.get(String(id)); return s ? s.no : -1 }

/* ───────────────────── 2. 工作流路由（按小说形态） ───────────────────── */

/**
 * 用户口径：短篇/短故事 <8 万字且不分卷 → 卷纲不写，改由细纲顶上；
 * 中篇/长篇/超长篇同一套九步流程。这里做成确定性路由，免得靠自由发挥。
 * @param {{total?:number, volumes?:number|Array, chapters?:number|Array}} scale
 */
export function pickWorkflow(scale = {}) {
  const total = Math.max(0, Number(scale.total) || 0)
  const vols = Array.isArray(scale.volumes) ? scale.volumes.length : (Number(scale.volumes) || 0)
  const chs = Array.isArray(scale.chapters) ? scale.chapters.length : (Number(scale.chapters) || 0)
  if (!total) return { id: 'unknown', stages: [], skip: [], why: '规模未知：先跑 plan 或 budget' }

  if (total < SHORT_STORY_LIMIT && vols <= 1) {
    return {
      id: 'short', name: '短篇/短故事',
      stages: NINE.filter((s) => s.id !== 'volume').map((s) => s.id),
      skip: ['volume'], substitute: { volume: 'detail' }, chapterSource: 'detail.segment',
      review: ['full-review', 'reader'],
      why: '<8 万字且不分卷：卷纲整段跳过，卷纲注入位改由「细纲·本段」顶上',
    }
  }
  if (total >= EPIC_CHARS || vols >= EPIC_VOLUMES) {
    return {
      id: 'epic', name: '超长篇', stages: NINE.map((s) => s.id), skip: [],
      chapterSource: 'chapterplan',
      review: ['volume-review', 'full-review', 'reader', 'regression'],
      why: `≥${EPIC_CHARS} 字或 ≥${EPIC_VOLUMES} 卷：每卷写完必停一次卷审查`,
    }
  }
  return {
    id: 'standard', name: '中/长篇', stages: NINE.map((s) => s.id), skip: [],
    chapterSource: 'chapterplan',
    review: ['volume-review', 'full-review', 'reader', 'regression'],
    why: `标准九步（${total} 字 / ${vols || 1} 卷 / ${chs || '?'} 章）`,
  }
}

/* ───────────────────── 3. 字数预算（比例 + 下限 + 容忍带） ───────────────────── */

/** 汉字/字母/数字计数（轻量版，与 progress-board 的 pureCount 同口径）。 */
export function countText(s) {
  const t = String(s || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^#{1,6}\s*.*$/gm, '')
    .replace(/本章完/g, '')
  return (t.match(/[\u4e00-\u9fa5]/g) || []).length +
    (t.match(/[A-Za-z0-9]/g) || []).length
}

/**
 * 一步的字数预算。
 * @param {string} kind synopsis|outline|detail|volume|chapterplan
 * @param {{total?:number, chapterChars?:number, volumeChars?:number}} ctx
 * @returns {{kind:string, target:number, floor:number, ratio:[number,number], formula:string}}
 */
export function budgetFor(kind, ctx = {}) {
  const ratio = BUDGET_RATIO[kind]
  if (!ratio) throw new Error(`未知预算类型：${kind}`)
  const total = Math.max(0, Number(ctx.total) || 0)
  const chapterChars = Math.max(0, Number(ctx.chapterChars) || 0)
  const volumeChars = Math.max(0, Number(ctx.volumeChars) || 0)

  let base
  let formula
  if (kind === 'volume') {
    base = volumeChars / ratio
    formula = `本卷正文 ${volumeChars} ÷ ${ratio}`
  } else if (kind === 'chapterplan') {
    base = chapterChars / ratio
    formula = `本章正文 ${chapterChars} ÷ ${ratio}`
  } else {
    base = total / ratio
    formula = `全书正文 ${total} ÷ ${ratio}`
  }
  const floor = BUDGET_FLOOR[kind] || 0
  const target = Math.max(floor, Math.round(base))
  /* 容忍带：下限 0.8（沿用既有「允许压 15%」偏严口径），上限 1.5 防跑题。
   * 关键：下限不得低于 floor——用户写死的 500/1000/3000 字是硬线，容忍带只压比例、不压硬线。 */
  return {
    kind,
    target,
    floor,
    ratio: [Math.max(floor, Math.round(target * 0.8)), Math.round(target * 1.5)],
    formula,
  }
}

/** 汇总一本书的全部预算（给 pipeline 命令与 pack 用）。 */
export function budgetBoard(book = {}) {
  const total = Number(book.totalChars || book.total) || 0
  const chapterChars = Number(book.chapterChars) || 0
  const chapters = Array.isArray(book.chapters) ? book.chapters : []
  const volumes = Array.isArray(book.volumes) ? book.volumes : []
  const perChapter = chapterChars || (chapters.length ? Math.round(total / chapters.length) : 0)
  const perVolume = volumes.length ? Math.round(total / volumes.length) : total

  return {
    total,
    chapterChars: perChapter,
    chapters: chapters.length || Math.round(total / (perChapter || 1)) || 0,
    volumes: volumes.length || 0,
    docs: {
      synopsis: budgetFor('synopsis', { total }),
      outline: budgetFor('outline', { total }),
      detail: budgetFor('detail', { total }),
      volume: budgetFor('volume', { volumeChars: perVolume }),
      chapterplan: budgetFor('chapterplan', { chapterChars: perChapter }),
    },
    /* 规划件占正文的比例：1/100+1/50+1/25+1/10+1/5 = 0.42（章纲按单章口径另算，见 formula） */
    planShare: Number((
      1 / BUDGET_RATIO.synopsis + 1 / BUDGET_RATIO.outline + 1 / BUDGET_RATIO.detail +
      1 / BUDGET_RATIO.volume + 1 / BUDGET_RATIO.chapterplan
    ).toFixed(3)),
    shortStory: total > 0 && total < SHORT_STORY_LIMIT && volumes.length <= 1,
  }
}

/* ───────────────────── 4. 读盘（只读） ───────────────────── */

const readJson = (p, fb = null) => {
  try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')) } catch { return fb }
}
const exists = (p) => fs.existsSync(p)

/** 读一本书的九步产物（只读；缺件返回 null/空数组，不编造）。 */
export function readBookArtifacts(dir) {
  const base = path.resolve(dir)
  const chaptersDir = path.join(base, 'chapters')
  const volumesDir = path.join(base, 'volumes')
  const chapters = exists(chaptersDir)
    ? fs.readdirSync(chaptersDir).filter((f) => /^ch\d{3,4}\.md$/i.test(f)).map((f) => ({
      no: Number((f.match(/\d+/) || [0])[0]),
      text: fs.readFileSync(path.join(chaptersDir, f), 'utf8'),
      chars: countText(fs.readFileSync(path.join(chaptersDir, f), 'utf8')),
    })).sort((a, b) => a.no - b.no)
    : []

  const volumeFiles = exists(volumesDir) ? fs.readdirSync(volumesDir).filter((f) => f.endsWith('.json')) : []
  const volumesFromDir = volumeFiles.map((f) => readJson(path.join(volumesDir, f), null)).filter(Boolean)
  const volumesJson = readJson(path.join(base, 'volumes.json'), null)
  const volumes = (Array.isArray(volumesJson) ? volumesJson : (volumesJson && volumesJson.volumes) || volumesFromDir) || []

  const synopsis = readJson(path.join(base, 'synopsis.json'), null)
  const outline = readJson(path.join(base, 'outline.json'), null)
  const detail = readJson(path.join(base, 'detail.json'), null)
  const chapterPlans = readJson(path.join(base, 'chapter_plans.json'), null)

  return {
    base,
    synopsis,
    outline,
    detail,
    chapterPlans: chapterPlans || (outline && outline.chapters ? { chapters: outline.chapters } : null),
    volumes,
    chapters,
    worldbook: readJson(path.join(base, 'worldbook.json'), null),
    relation: readJson(path.join(base, 'relation_graph.json'), null),
    clues: readJson(path.join(base, 'clues_foreshadow.json'), null),
    form: readJson(path.join(base, 'form.json'), null),
    cards: exists(path.join(base, 'characters'))
      ? fs.readdirSync(path.join(base, 'characters')).filter((f) => f.endsWith('.json'))
        .map((f) => readJson(path.join(base, 'characters', f), null)).filter(Boolean)
      : [],
  }
}

/** 从产物反推一本书的规模（预算入参）。 */
export function bookScale(art = {}) {
  const written = (art.chapters || []).reduce((s, c) => s + c.chars, 0)
  const planned = (art.chapterPlans && art.chapterPlans.chapters) || []
  const sumPlanned = planned.reduce((s, c) => s + (Number(c.words) || 0), 0)
  const formTotal = Number((art.form && (art.form.wordsTotal || art.form.totalChars)) || 0)
  const total = Math.max(written, sumPlanned, formTotal)
  const chapterChars = Number((art.form && (art.form.wordsPerChapter || art.form.chapterChars)) || 0) ||
    (planned.length ? Math.round(sumPlanned / planned.length) : 3000)
  return { total, chapterChars, volumes: art.volumes || [], chapters: planned }
}

/* ───────────────────── 5. 判定（可失败 / 可 skipped） ───────────────────── */

const stateOf = (samples) => {
  if (!samples.length) return 'skipped'
  return samples.every((s) => s.ok) ? 'pass' : 'fail'
}

function budgetCheck(name, doc, chars, budget) {
  if (!doc) return { id: name, state: 'skipped', reason: '文档缺（跳过不记通过）' }
  const lo = budget.ratio[0]
  const hi = budget.ratio[1]
  return {
    id: name, state: chars >= lo && chars <= hi ? 'pass' : 'fail',
    chars, target: budget.target, accept: [lo, hi], formula: budget.formula,
    reason: chars < lo ? `偏短：${chars} < ${lo}` : chars > hi ? `偏长：${chars} > ${hi}` : '',
  }
}

/**
 * 对一本书跑九步判据。**只读、不修**。
 * @returns {{ok:boolean, gates:Array, gaps:Array, scale:object, workflow:object}}
 */
export function checkPipelineBook(dir) {
  const art = readBookArtifacts(dir)
  const scale = bookScale(art)
  const gates = []

  /* ① 顺序与产物存在性 */
  const present = {
    plan: exists(path.join(art.base, 'project_plan.md')),
    worldbook: Boolean(art.worldbook),
    characters: (art.cards || []).length > 0,
    relations: Boolean(art.relation),
    clues: Boolean(art.clues),
    synopsis: Boolean(art.synopsis),
    outline: Boolean(art.outline),
    detail: Boolean(art.detail) || Boolean(art.outline && art.outline.detail),
    volume: (art.volumes || []).length > 0,
    chapterplan: Boolean(art.chapterPlans && (art.chapterPlans.chapters || []).length),
    chapter: (art.chapters || []).length > 0,
  }
  const workflow = pickWorkflow({ total: scale.total, volumes: scale.volumes, chapters: scale.chapters })
  const missing = []
  for (const s of STAGES9) {
    if (s.id === 'deliver') continue
    if (s.id === 'volume' && workflow.skip.includes('volume')) continue
    if (!present[s.id]) missing.push(s.id)
  }
  gates.push({
    id: 'p9-order', state: missing.length ? 'fail' : 'pass', missing,
    note: workflow.id === 'short' ? '短篇（<8 万且不分卷）：volume 记 skipped，不计通过' : '',
  })

  /* ② 字数预算：故事简介 / 大纲 / 细纲 */
  const synopsisText = art.synopsis
    ? [art.synopsis.logline, art.synopsis.synopsis, art.synopsis.style, art.synopsis.audience].filter(Boolean).join('\n')
    : ''
  gates.push(budgetCheck('p9-synopsis-budget', art.synopsis, countText(synopsisText),
    budgetFor('synopsis', { total: scale.total })))

  gates.push(budgetCheck('p9-outline-budget', art.outline, art.outline
    ? countText([art.outline.summary, art.outline.logline, art.outline.spine, JSON.stringify(art.outline.acts || [])].filter(Boolean).join('\n'))
    : 0, budgetFor('outline', { total: scale.total })))

  const detailText = art.detail ? JSON.stringify(art.detail) : (art.outline && art.outline.detail ? JSON.stringify(art.outline.detail) : '')
  gates.push(budgetCheck('p9-detail-budget', detailText || null, detailText ? countText(detailText) : 0,
    budgetFor('detail', { total: scale.total })))

  /* ③ 卷纲（本卷正文 1/10，下限 3000） */
  const volumeSamples = (art.volumes || []).map((v) => {
    const chars = countText([v.synopsis, v.goal, v.conflict, v.turn, v.climax].filter(Boolean).join('\n'))
    const budget = budgetFor('volume', {
      volumeChars: Number(v.chars) || Math.round(scale.total / Math.max(1, (art.volumes || []).length)),
    })
    return { id: v.id || `vol${v.no}`, chars, budget, ok: chars >= budget.ratio[0] }
  })
  gates.push({
    id: 'p9-volume-budget', state: stateOf(volumeSamples),
    samples: volumeSamples.map((s) => ({ id: s.id, chars: s.chars, target: s.budget.target, ok: s.ok })),
    reason: volumeSamples.filter((s) => !s.ok).map((s) => `${s.id} 偏短 ${s.chars} < ${s.budget.ratio[0]}`).join('；'),
  })

  /* ④ 卷简介 500–1000（用户口径，卷纲内独立字段） */
  const synSamples = (art.volumes || []).map((v) => {
    const chars = countText(v.synopsis || '')
    return { id: v.id || `vol${v.no}`, chars, ok: chars >= VOLUME_SYNOPSIS_RANGE[0] && chars <= VOLUME_SYNOPSIS_RANGE[1] }
  })
  gates.push({
    id: 'p9-volume-synopsis-range', state: stateOf(synSamples),
    samples: synSamples, accept: VOLUME_SYNOPSIS_RANGE,
    reason: synSamples.filter((s) => !s.ok).map((s) => `${s.id} 卷简介 ${s.chars} 字不在 500–1000`).join('；'),
  })

  /* ⑤ 章纲（本章正文 1/5，下限 500） */
  const plans = (art.chapterPlans && art.chapterPlans.chapters) || []
  const planSamples = plans.map((c) => {
    const chars = countText([c.summary, c.goal, c.conflict, c.turn, c.hook, c.beats].filter(Boolean).join('\n'))
    const budget = budgetFor('chapterplan', { chapterChars: Number(c.words) || scale.chapterChars })
    return { no: c.no, chars, budget, ok: chars >= budget.ratio[0] }
  })
  gates.push({
    id: 'p9-chapterplan-budget', state: stateOf(planSamples),
    samples: planSamples.slice(0, 20).map((s) => ({ no: s.no, chars: s.chars, target: s.budget.target, ok: s.ok })),
    total: planSamples.length,
    failures: planSamples.filter((s) => !s.ok).length,
    reason: planSamples.filter((s) => !s.ok).slice(0, 5).map((s) => `第${s.no}章 ${s.chars} < ${s.budget.ratio[0]}`).join('；'),
  })

  /* ⑥ 标签：scenes/cast/threads 非空，cast 能对上人物卡 */
  const cardNames = new Set((art.cards || []).map((c) => c.name).filter(Boolean))
  const tagProblems = []
  for (const v of art.volumes || []) {
    for (const k of TAG_FIELDS) if (!Array.isArray(v[k]) || !v[k].length) tagProblems.push(`卷 ${v.id || v.no} 缺 ${k}`)
  }
  for (const c of plans) {
    for (const k of TAG_FIELDS) if (!Array.isArray(c[k]) || !c[k].length) tagProblems.push(`第 ${c.no} 章缺 ${k}`)
    for (const n of (c.cast || [])) if (cardNames.size && !cardNames.has(n)) tagProblems.push(`第 ${c.no} 章 cast「${n}」不在人物卡`)
  }
  gates.push({
    id: 'p9-tags', state: tagProblems.length ? 'fail' : (plans.length || (art.volumes || []).length) ? 'pass' : 'skipped',
    problems: tagProblems.slice(0, 10), count: tagProblems.length,
  })

  const ok = gates.every((g) => g.state !== 'fail')
  return {
    ok, gates, workflow,
    scale: {
      total: scale.total, chapterChars: scale.chapterChars,
      chapters: plans.length || (art.chapters || []).length,
      volumes: (art.volumes || []).length,
    },
    gaps: gates.filter((g) => g.state === 'fail').map((g) => g.id),
  }
}

/** 渲染成人读的一句话（人读，不参与判定）。 */
export function renderPipeline(result) {
  const lines = [`九步流水线：${result.ok ? '通过' : '有红'}（缺口：${result.gaps.join('、') || '无'}）`]
  for (const g of result.gates) {
    const extra = g.id === 'p9-order' && g.missing && g.missing.length ? ` 缺 ${g.missing.join('、')}` : (g.reason ? ' — ' + g.reason : '')
    lines.push(`· ${g.id} ${g.state}${extra}`)
  }
  if (result.scale) lines.push(`· 规模：${result.scale.total} 字 / ${result.scale.chapters} 章 / ${result.scale.volumes} 卷`)
  if (result.workflow) lines.push(`· 工作流：${result.workflow.name || result.workflow.id} — ${result.workflow.why}`)
  return lines.join('\n')
}
