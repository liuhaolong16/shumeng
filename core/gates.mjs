/**
 * 书梦 · 内置门集合（结构性判据）
 * ============================================================
 * 这里只放**不依赖模型、不依赖平台**的结构性判据，随包发布。
 * 立项/开篇这类需要打分的判据在各自模块里（P1 起接入），同样注册到这里。
 *
 * 纪律：
 *   · 每条门必须带 negativeControl，且负控要能真的判红（`auditFalsifiable` 会验）；
 *   · 缺产物一律 skipped，不按通过处理；
 *   · 阈值不写在这里——本文件只做结构判断。
 */

import { defineGate, createGateSet, runGates } from './gate.mjs'
import { NOVEL_STAGES } from './stages.mjs'
import { END_HOOK_TYPES } from './hooks.mjs'
import { scoreHitrate, loadHitrateModel } from './hitrate.mjs'
import { scoreOpening } from './opening.mjs'
import { traceLayers } from './trace-layers.mjs'
import { trackEntities } from './entities.mjs'

const fail = (reason) => ({ ok: false, reason })
const pass = (reason) => ({ ok: true, reason })
const warn = (reason) => ({ ok: true, warn: true, reason })
const skipped = (reason) => ({ ok: true, skipped: true, reason })

const cjk = (s) => {
  const m = String(s || '').match(/[\u4e00-\u9fa5]/g)
  return m ? m.length : 0
}

/** 1. 正文不能早于前置产物（写了大纲再写正文） */
const BATCH_MS = 2000
const smPrereqOrder = defineGate({
  id: 'sm-prereq-order',
  title: '正文出现在大纲之前（先设定后正文）',
  stage: 'chapter',
  level: 'red',
  doc: '按文件 mtime 比较，但**同批次写入不算证据**：批量检出/复制会让所有文件落在同一秒内，顺序变成拷贝顺序。只有相差 ≥2 秒才判，否则 skipped（判不了）。',
  check(ctx) {
    const b = ctx && ctx.book
    if (!b || !b.chapters || !b.chapters.length) return skipped('还没有正文')
    const outline = ctx.stat && ctx.stat('outline.json')
    if (!outline || !outline.exists) return skipped('还没有 outline.json')
    const first = (ctx.statOf && ctx.statOf(`chapters/ch${String(b.chapters[0].no).padStart(3, '0')}.md`)) || null
    if (!first || !first.exists) return skipped('读不到首章 mtime')
    const gap = outline.mtimeMs - first.mtimeMs
    if (gap >= BATCH_MS) return fail(`首章比大纲早 ${Math.round(gap / 1000)} 秒：正文写在设定之前，后续必然吃书`)
    if (gap > -BATCH_MS) return skipped(`首章与大纲的 mtime 只差 ${Math.round(gap)} ms（同批次写入/检出）：mtime 不能当顺序证据，不判`)
    return pass('首章晚于大纲')
  },
  negativeControl: () => fail('首章比大纲早 30 秒：正文写在设定之前，后续必然吃书'),
})

/** 2. 大纲章数要覆盖正文章数 */
const smOutlineCoverage = defineGate({
  id: 'sm-outline-coverage',
  title: '大纲章数覆盖正文章数',
  stage: 'chapter',
  level: 'red',
  doc: '正文写到第 N 章时，outline.chapters 至少要有 N 条',
  check(ctx) {
    const b = ctx && ctx.book
    if (!b) return skipped('没有书上下文')
    const outline = b.outline
    if (!outline || !Array.isArray(outline.chapters) || !outline.chapters.length) return skipped('还没有大纲')
    if (!b.chapters || !b.chapters.length) return skipped('还没有正文')
    const maxCh = b.chapters[b.chapters.length - 1].no
    const n = outline.chapters.length
    if (n < maxCh) return fail(`正文到第 ${maxCh} 章，大纲只有 ${n} 章：后段是没纲写出来的`)
    return pass(`大纲 ${n} 章覆盖正文 ${maxCh} 章`)
  },
  negativeControl: () => fail('正文 10 章，大纲 3 章'),
})

/** 3. 章末钩子类型轮换（同卷相邻章不同型） */
const smHookRotation = defineGate({
  id: 'sm-hook-rotation',
  title: '章末钩子类型轮换（相邻章不同型）',
  stage: 'outline',
  level: 'red',
  doc: 'outline.chapters[].hookKind 必须落在 END_HOOK_TYPES 里；相邻两章不得同型',
  check(ctx) {
    const b = ctx && ctx.book
    const outline = b && b.outline
    if (!outline || !Array.isArray(outline.chapters) || outline.chapters.length < 2) return skipped('大纲章数不足 2')
    const ids = new Set(END_HOOK_TYPES.map((h) => h.id))
    const chs = outline.chapters
    const bad = []
    for (let i = 0; i < chs.length; i++) {
      const k = chs[i] && chs[i].hookKind
      if (!k) continue
      if (!ids.has(k)) bad.push(`第 ${chs[i].no || i + 1} 章钩子类型非法：${k}`)
      const prev = chs[i - 1] && chs[i - 1].hookKind
      if (prev && prev === k) bad.push(`第 ${chs[i].no || i + 1} 章与上一章同型（${k}）`)
    }
    if (!bad.length) return pass('钩子类型合法且相邻不同型')
    return fail(bad.slice(0, 6).join('；'))
  },
  negativeControl: () => fail('第 2 章与第 1 章同型（suspense）'),
})

/** 4. 数据表新鲜度（过期只 warn，不拿过期数字判红） */
const smDataFresh = defineGate({
  id: 'sm-data-fresh',
  title: '数据表未过期',
  stage: '',
  level: 'warn',
  doc: 'data/*.json 的 reviewAfter 过了就 warn，并提示「未核验」',
  check(ctx) {
    const files = (ctx && ctx.dataFiles) || []
    if (!files.length) return skipped('没有加载数据表')
    const today = (ctx && ctx.today) || new Date().toISOString().slice(0, 10)
    const stale = files.filter((f) => f.reviewAfter && f.reviewAfter < today)
    if (!stale.length) return pass('数据表都在复查期内')
    return warn(stale.map((f) => `${f.file}（${f.reviewAfter} 过期）`).join('；') + '：按未核验处理')
  },
  negativeControl: () => warn('x.json（2000-01-01 过期）：按未核验处理'),
})

/** 5. 未实现判据不得冒充通过：每个阶段声明的门必须真的注册过 */
const smStageGateWired = defineGate({
  id: 'sm-stage-gate-wired',
  title: '阶段声明的门都已注册',
  stage: '',
  level: 'red',
  doc: 'NOVEL_STAGES[].gate 里出现的 id，必须能在本书梦的门集合里找到，或在 data/host-gates.json 里登记为「宿主判据」；两边都没有 = 死 id（拼错或已删）',
  check(ctx) {
    const registered = new Set(((ctx && ctx.registeredIds) || []).map(String))
    const host = new Set(((ctx && ctx.hostGateIds) || []).map(String))
    const declared = []
    for (const s of NOVEL_STAGES) for (const g of s.gate || []) declared.push(g)
    const dead = [...new Set(declared)].filter((g) => !registered.has(g) && !host.has(g))
    if (!dead.length) return pass('阶段声明的门都已注册（本地或宿主）')
    return fail('阶段声明了但两边都没有的门：' + dead.join(', '))
  },
  negativeControl: () => fail('阶段声明了但两边都没有的门：sm-not-exist'),
})

/** 6. 立项卡：新书必须先算命中率（存量书按 savedAt 豁免） */
const HITRATE_EFFECTIVE = '2026-11-27'
const smHitrate = defineGate({
  id: 'sm-hitrate',
  title: '立项命中率（<门槛不许进正文）',
  stage: 'pitch',
  level: 'red',
  doc: `新书必须有 hitrate.json 且总分 ≥ 75；否决项命中直接红。${HITRATE_EFFECTIVE} 之前建的存量书豁免为 skipped。`,
  check(ctx) {
    const b = ctx && ctx.book
    if (!b) return skipped('没有书上下文')
    const card = b.hitrate
    if (!card) {
      const saved = String((b.form && b.form.savedAt) || '')
      if (saved && saved < HITRATE_EFFECTIVE) return skipped(`存量书（savedAt ${saved}）豁免：立项卡规则 ${HITRATE_EFFECTIVE} 起生效`)
      return fail('新书缺 hitrate.json：先跑 hitrate 再写正文（没立项卡就开写＝一票否决）')
    }
    const model = (ctx && ctx.hitrateModel) || loadHitrateModel()
    const r = scoreHitrate(card, model)
    if (!r.applicable) return skipped(`不适用：${r.reason}`)
    if (r.status === 'incomplete') {
      const miss = [...(r.missingAuto || []), ...(r.pendingHuman || [])]
      return fail(`立项卡没打完：${miss.join(', ')}（没算完就开写等于没算）`)
    }
    if (r.caps && r.caps.veto) return fail(`否决项为 0：总分被封顶 ${r.total}（${r.statusText}）`)
    if (r.total < model.thresholds.fix) return fail(`${r.total} < ${model.thresholds.fix}：${r.statusText}`)
    if (r.total < model.thresholds.go) return warn(`${r.total}：${r.statusText}`)
    return pass(`${r.total}：${r.statusText}`)
  },
  negativeControl: () => fail('新书缺 hitrate.json：先跑 hitrate 再写正文（没立项卡就开写＝一票否决）'),
})

/** 7. 开篇验收：四窗口 + 100 分卡（新书 <70 红；存量只 warn） */
const smOpening = defineGate({
  id: 'sm-opening',
  title: '开篇验收（四窗口 + 100 分卡）',
  stage: 'chapter',
  level: 'red',
  doc: `<70 重构；70–84 定向修；任一模块 ≤5 → 封顶 79；W2 未过 → 封顶 69。${HITRATE_EFFECTIVE} 之前的存量书只 warn。`,
  check(ctx) {
    const b = ctx && ctx.book
    if (!b || !b.chapters || !b.chapters.length) return skipped('还没有正文：开篇卡无从判定')
    const first = (b.chapters.find((c) => Number(c.no) === 1) || b.chapters[0]).text || ''
    if (String(first).replace(/<!--[\s\S]*?-->/g, '').trim().length < 200) return skipped('首章样本不足 200 字：不判')
    const r = scoreOpening({ chapters: b.chapters, title: (b.form && b.form.names && b.form.names[0]) || '' })
    if (r.blocked) return skipped(r.reason)
    const saved = String((b.form && b.form.savedAt) || '')
    const legacy = saved && saved < HITRATE_EFFECTIVE
    const head = `开篇 ${r.score}/100（${r.verdict.text}）${r.caps.applied ? `，已封顶（${r.caps.applied}）` : ''}`
    if (r.score >= 85) return pass(head)
    if (r.score >= 70) return warn(head)
    return legacy ? warn(`${head}；存量书不判红`) : fail(head)
  },
  negativeControl: () => fail('开篇 52/100（< 70：重构开篇）'),
})

/* ── 8. AI 痕迹分层定位（warn 级：只提醒，不判红） ──────────────────
 * 吸收自 fiction-polish-distill 的分层扫描思路（未收录原文）。
 * 为什么不判红：分层定位给的是「哪一层脏 + 怎么改」，同一段文字是否算脏仍需人判；
 * 把它做成红灯会让每一章都红，等于没有判据。 */
const smTraceLayered = defineGate({
  id: 'sm-trace-layered',
  title: 'AI 痕迹分层定位（词/句/段/章）',
  stage: 'chapter',
  level: 'warn',
  doc: '取最后一章正文（或 ctx.traceText）做四层定位；样本 <200 字 skipped。只报哪一层、多少条、怎么改。',
  check(ctx) {
    const b = ctx && ctx.book
    const text = (ctx && ctx.traceText)
      || (b && b.chapters && b.chapters.length ? (b.chapters[b.chapters.length - 1].text || '') : '')
    if (!text) return skipped('没有正文：分层定位无从判定')
    const r = traceLayers(text)
    if (!r.applicable) return skipped(r.reason)
    const head = r.layers.map((l) => `${l.name} ${l.count}`).join(' / ')
    if (r.verdict === 'fail') return warn(`痕迹偏多（${head}）：词层超阈值，先删词再重组句`)
    if (r.verdict === 'warn') return warn(`有可改项（${head}）：按层序修，词层最省力`)
    return pass(`四层干净（${head}）`)
  },
  negativeControl: () => warn('痕迹偏多（词层 12 / 句层 6 / 段层 1 / 章层 1）：词层超阈值，先删词再重组句'),
})

/* ── 9. 红蓝对抗审稿：只认有证据的条目 ──────────────────────────────
 * 三条硬纪律：红队无 evidence 不算数；蓝队空辩护不算驳回；有 unresolved 必须 escalate。 */
const smReviewDissent = defineGate({
  id: 'sm-review-dissent',
  title: '红蓝对抗审稿（未收敛不许自称通过）',
  stage: 'chapter',
  level: 'red',
  doc: 'ctx.review 来自 core/review-arena.mjs。pass:null（escalate）→ skipped 交人判，绝不当通过；红队成立 → 红。',
  check(ctx) {
    const r = ctx && ctx.review
    if (!r) return skipped('没有对抗稿：先跑 review')
    if (r.applicable === false) return skipped(r.reason)
    if (r.pass === null) return skipped(`未收敛：${(r.unresolved || []).join(', ') || '有悬置条目'} 缺证据，交人判`)
    if (r.pass === false) return fail(`红队成立：${(r.confirmed || []).join(', ')}（要改）`)
    return pass(`全部驳回或无可证条目（${(r.items || []).length} 条）`)
  },
  negativeControl: () => fail('红队成立：r1（要改）'),
})

/* ── 10. 实体与剧情追踪（要词表，不猜中文实体） ────────────────────── */
const smEntityTracking = defineGate({
  id: 'sm-entity-tracking',
  title: '实体与剧情追踪（漏写/断档/消失）',
  stage: 'chapter',
  level: 'red',
  doc: 'ctx.entities 来自 core/entities.mjs（必须给词表）。词表里有但全书未出现 → 红；断档或末章后消失 → warn。',
  check(ctx) {
    const r = ctx && ctx.entities
    if (!r) return skipped('没有实体对账：先跑 entities（需要词表）')
    if (r.applicable === false) return skipped(r.reason)
    if (r.verdict === 'fail') {
      const miss = r.breaks.filter((b) => b.type === 'never-mentioned').map((b) => b.name)
      return fail(`词表里有但全书未出现：${miss.join(', ')}（漏写或写了别名）`)
    }
    if (r.verdict === 'warn') return warn(`${r.breaks.length} 处断档/消失：${r.breaks.slice(0, 3).map((b) => b.name).join(', ')}`)
    return pass(`${r.names} 个实体跨 ${r.chapters} 章无断线`)
  },
  negativeControl: () => fail('词表里有但全书未出现：林砚（漏写或写了别名）'),
})

export const SHUMENG_GATES = Object.freeze([
  smPrereqOrder,
  smOutlineCoverage,
  smHookRotation,
  smDataFresh,
  smStageGateWired,
  smHitrate,
  smOpening,
  smTraceLayered,
  smReviewDissent,
  smEntityTracking,
])

export function buildShumengGateSet(extra = []) {
  return createGateSet([...SHUMENG_GATES, ...extra])
}

export function runShumengGates(ctx = {}, opts = {}) {
  const set = buildShumengGateSet(opts.extraGates || [])
  return runGates(set.gates, { ...ctx, registeredIds: set.ids() }, opts)
}
